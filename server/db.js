import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { config, ROOT_DIR, getActiveDbEngine } from './config.js';
import { getPgPool } from './postgres.js';
import { initSqliteSchema } from './sqliteSchema.js';

const txStorage = new AsyncLocalStorage();
let sqliteDb = null;

const BOOLEAN_COLUMNS = {
  users: new Set(['is_active', 'phone_verified']),
  otp_verifications: new Set(['verified', 'used']),
  categories: new Set(['is_active']),
  profiles: new Set(['is_agri_tourism', 'featured', 'phone_verified']),
  comments: new Set(['is_verified_order']),
  notifications: new Set(['is_read']),
  location_towns: new Set(['is_verified']),
};

const JSON_COLUMNS = {
  profile_edit_requests: new Set(['requested_changes', 'previous_snapshot']),
  profile_update_history: new Set(['previous_data', 'new_data']),
  product_edit_requests: new Set(['requested_changes', 'previous_snapshot']),
  audit_logs: new Set(['details']),
};

export function fromJsonCol(val, fallback = {}) {
  if (val && typeof val === 'object') return val;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function parseDbTimestampMs(val) {
  if (!val) return 0;
  if (val instanceof Date) return val.getTime();
  const s = String(val).trim();
  if (!s) return 0;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?$/.test(s)) {
    return new Date(`${s.replace(' ', 'T')}Z`).getTime();
  }
  return new Date(s).getTime();
}

function isBoolCol(table, col) {
  return Boolean(BOOLEAN_COLUMNS[table]?.has(col));
}

function isJsonCol(table, col) {
  return Boolean(JSON_COLUMNS[table]?.has(col));
}

function normalizeRow(table, row) {
  if (!row) return null;
  const out = { ...row };
  for (const col of BOOLEAN_COLUMNS[table] || []) {
    if (col in out && out[col] !== null && out[col] !== undefined) {
      out[col] = Boolean(out[col]);
    }
  }
  for (const col of JSON_COLUMNS[table] || []) {
    if (col in out) {
      out[col] = fromJsonCol(out[col], {});
    }
  }
  if (table === 'products' && out.price !== undefined && out.price !== null) {
    out.price = Number(out.price);
  }
  return out;
}

function encodeRowForEngine(table, row, engine) {
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    if (v === undefined) continue;
    if (isBoolCol(table, k) && v !== null) {
      out[k] = engine === 'sqlite' ? (v ? 1 : 0) : Boolean(v);
    } else if (isJsonCol(table, k)) {
      if (engine === 'supabase') {
        out[k] = fromJsonCol(v, {});
      } else {
        out[k] = typeof v === 'string' ? v : JSON.stringify(v ?? {});
      }
    } else {
      out[k] = v;
    }
  }
  return out;
}

async function getSqliteDb() {
  if (!sqliteDb) {
    const { DatabaseSync } = await import('node:sqlite');
    fs.mkdirSync(path.dirname(config.sqliteDbPath), { recursive: true });
    sqliteDb = new DatabaseSync(config.sqliteDbPath);
    sqliteDb.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
    `);
  }
  return sqliteDb;
}

async function getPgExecutor() {
  const txClient = txStorage.getStore();
  if (txClient) return txClient;
  return getPgPool();
}

function assertIdent(name) {
  if (!/^[a-z_][a-z0-9_]*$/i.test(String(name))) {
    throw new Error(`Invalid SQL identifier: ${name}`);
  }
  return name;
}

function parseSelectCols(select) {
  if (!select || select === '*') return '*';
  return String(select)
    .split(',')
    .map((s) => assertIdent(s.trim()))
    .join(',');
}

// ----------------------------------------------------------------------------
// Supabase PostgREST Engine (used when DATABASE_URL is absent & SUPABASE_* set)
// ----------------------------------------------------------------------------
function supabaseHeaders(extra = {}) {
  return {
    Authorization: `Bearer ${config.supabase.serviceRoleKey}`,
    apikey: config.supabase.serviceRoleKey,
    ...extra,
  };
}

function sanitizePostgrestPattern(raw) {
  return String(raw || '')
    .replace(/[*%,()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatSupabaseScalar(table, col, val) {
  if (isBoolCol(table, col)) return val ? 'true' : 'false';
  return String(val);
}

function buildSupabaseQueryParams(table, opts = {}, { includeOrderLimit = true } = {}) {
  const params = new URLSearchParams();
  params.set('select', parseSelectCols(opts.select));

  if (opts.where) {
    for (const [col, val] of Object.entries(opts.where)) {
      if (val === undefined) continue;
      if (val === null) {
        params.append(col, 'is.null');
      } else {
        params.append(col, `eq.${formatSupabaseScalar(table, col, val)}`);
      }
    }
  }
  if (opts.neq) {
    for (const [col, val] of Object.entries(opts.neq)) {
      if (val !== undefined && val !== null) {
        params.append(col, `neq.${formatSupabaseScalar(table, col, val)}`);
      }
    }
  }
  if (opts.notNull) {
    for (const col of opts.notNull) {
      params.append(col, 'not.is.null');
    }
  }
  if (opts.inFilters) {
    for (const [col, vals] of Object.entries(opts.inFilters)) {
      if (!vals || vals.length === 0) return null;
      const list = vals.map((v) => `"${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`).join(',');
      params.append(col, `in.(${list})`);
    }
  }
  if (opts.whereLowerEq) {
    for (const [col, val] of Object.entries(opts.whereLowerEq)) {
      if (val !== undefined && val !== '') {
        params.append(col, `ilike.${sanitizePostgrestPattern(val)}`);
      }
    }
  }
  if (opts.whereIlike) {
    for (const [col, val] of Object.entries(opts.whereIlike)) {
      const cleaned = sanitizePostgrestPattern(val);
      if (cleaned) {
        params.append(col, `ilike.*${cleaned}*`);
      }
    }
  }
  const orClausesList = [];
  const ilikeGroups = [...(opts.ilikeGroups || []), ...(opts.ilikeOr ? [opts.ilikeOr] : [])];
  for (const grp of ilikeGroups) {
    if (grp?.pattern && grp?.cols?.length) {
      const cleaned = sanitizePostgrestPattern(grp.pattern);
      if (cleaned) {
        orClausesList.push(`or(${grp.cols.map((col) => `${col}.ilike.*${cleaned}*`).join(',')})`);
      }
    }
  }
  if (opts.orFilters?.length) {
    const clauses = opts.orFilters
      .map((f) => {
        if (f.op === 'ilike') {
          const cleaned = sanitizePostgrestPattern(f.val);
          return cleaned ? `${f.col}.ilike.*${cleaned}*` : null;
        }
        if (f.op === 'lowerEq') {
          const cleaned = sanitizePostgrestPattern(f.val);
          return cleaned ? `${f.col}.ilike.${cleaned}` : null;
        }
        if (f.val === null) return `${f.col}.is.null`;
        return `${f.col}.eq.${formatSupabaseScalar(table, f.col, f.val)}`;
      })
      .filter(Boolean);
    if (clauses.length > 0) {
      orClausesList.push(`or(${clauses.join(',')})`);
    }
  }
  if (orClausesList.length === 1) {
    params.append('or', orClausesList[0].slice(2));
  } else if (orClausesList.length > 1) {
    params.append('and', `(${orClausesList.join(',')})`);
  }

  if (includeOrderLimit) {
    if (opts.orderBy?.length) {
      params.set('order', opts.orderBy.map((o) => `${o.col}.${o.asc ? 'asc' : 'desc'}`).join(','));
    }
    if (opts.limit !== undefined) {
      params.set('limit', String(opts.limit));
    }
    if (opts.offset !== undefined) {
      params.set('offset', String(opts.offset));
    }
  }

  return params;
}

async function supabaseFetch(table, queryString, fetchOpts = {}) {
  const res = await fetch(`${config.supabase.url}/rest/v1/${table}${queryString ? `?${queryString}` : ''}`, {
    ...fetchOpts,
    headers: supabaseHeaders(fetchOpts.headers || {}),
  });
  if (!res.ok) {
    const body = await res.text();
    const err = new Error(`Supabase REST error on ${table} (${res.status}): ${body}`);
    err.statusCode = res.status;
    throw err;
  }
  return res;
}

// ----------------------------------------------------------------------------
// Unified SQL WHERE Builder for SQLite and PostgreSQL (pg)
// ----------------------------------------------------------------------------
function buildSqlWhere(table, opts, engine) {
  const clauses = [];
  const params = [];
  const p = () => (engine === 'postgres' ? `$${params.length}` : '?');

  if (opts.where) {
    for (const [rawCol, val] of Object.entries(opts.where)) {
      if (val === undefined) continue;
      const col = assertIdent(rawCol);
      if (val === null) {
        clauses.push(`"${col}" IS NULL`);
      } else {
        params.push(isBoolCol(table, col) ? (engine === 'sqlite' ? (val ? 1 : 0) : Boolean(val)) : val);
        clauses.push(`"${col}" = ${p()}`);
      }
    }
  }
  if (opts.neq) {
    for (const [rawCol, val] of Object.entries(opts.neq)) {
      if (val === undefined || val === null) continue;
      const col = assertIdent(rawCol);
      params.push(isBoolCol(table, col) ? (engine === 'sqlite' ? (val ? 1 : 0) : Boolean(val)) : val);
      clauses.push(`"${col}" != ${p()}`);
    }
  }
  if (opts.notNull) {
    for (const rawCol of opts.notNull) {
      clauses.push(`"${assertIdent(rawCol)}" IS NOT NULL`);
    }
  }
  if (opts.inFilters) {
    for (const [rawCol, vals] of Object.entries(opts.inFilters)) {
      if (!vals || vals.length === 0) return { empty: true, sql: '', params: [] };
      const col = assertIdent(rawCol);
      if (engine === 'postgres') {
        params.push(vals.map(String));
        clauses.push(`"${col}" = ANY(${p()}::text[])`);
      } else {
        const marks = vals.map((v) => {
          params.push(v);
          return '?';
        });
        clauses.push(`"${col}" IN (${marks.join(',')})`);
      }
    }
  }
  if (opts.whereLowerEq) {
    for (const [rawCol, val] of Object.entries(opts.whereLowerEq)) {
      if (val === undefined || val === '') continue;
      const col = assertIdent(rawCol);
      params.push(String(val));
      clauses.push(`LOWER("${col}") = LOWER(${p()})`);
    }
  }
  if (opts.whereIlike) {
    for (const [rawCol, val] of Object.entries(opts.whereIlike)) {
      const cleaned = String(val || '').trim();
      if (!cleaned) continue;
      const col = assertIdent(rawCol);
      params.push(`%${cleaned}%`);
      clauses.push(engine === 'postgres' ? `"${col}" ILIKE ${p()}` : `LOWER("${col}") LIKE LOWER(${p()})`);
    }
  }
  const ilikeGroups = [...(opts.ilikeGroups || []), ...(opts.ilikeOr ? [opts.ilikeOr] : [])];
  for (const grp of ilikeGroups) {
    if (grp?.pattern && grp?.cols?.length) {
      const cleaned = String(grp.pattern || '').trim();
      if (cleaned) {
        const orParts = grp.cols.map((rawCol) => {
          const col = assertIdent(rawCol);
          params.push(`%${cleaned}%`);
          return engine === 'postgres' ? `"${col}" ILIKE ${p()}` : `LOWER("${col}") LIKE LOWER(${p()})`;
        });
        clauses.push(`(${orParts.join(' OR ')})`);
      }
    }
  }
  if (opts.orFilters?.length) {
    const orParts = [];
    for (const f of opts.orFilters) {
      const col = assertIdent(f.col);
      if (f.op === 'ilike') {
        const cleaned = String(f.val || '').trim();
        if (!cleaned) continue;
        params.push(`%${cleaned}%`);
        orParts.push(engine === 'postgres' ? `"${col}" ILIKE ${p()}` : `LOWER("${col}") LIKE LOWER(${p()})`);
      } else if (f.op === 'lowerEq') {
        if (!f.val) continue;
        params.push(String(f.val));
        orParts.push(`LOWER("${col}") = LOWER(${p()})`);
      } else if (f.val === null) {
        orParts.push(`"${col}" IS NULL`);
      } else {
        params.push(isBoolCol(table, col) ? (engine === 'sqlite' ? (f.val ? 1 : 0) : Boolean(f.val)) : f.val);
        orParts.push(`"${col}" = ${p()}`);
      }
    }
    if (orParts.length > 0) clauses.push(`(${orParts.join(' OR ')})`);
  }

  return {
    empty: false,
    sql: clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '',
    params,
  };
}

// ----------------------------------------------------------------------------
// Public Unified Database API
// ----------------------------------------------------------------------------
export async function initSchema() {
  const engine = getActiveDbEngine();
  if (engine === 'sqlite') {
    const db = await getSqliteDb();
    initSqliteSchema(db);
    return;
  }

  if (engine === 'postgres') {
    const pool = getPgPool();
    const { rows } = await pool.query(`SELECT to_regclass('public.users') AS tbl`);
    if (!rows[0]?.tbl) {
      const schemaSql = fs.readFileSync(path.join(ROOT_DIR, 'database', 'supabase_schema.sql'), 'utf8');
      await pool.query(schemaSql);
    }
    return;
  }

  // Supabase REST mode: schema already exists & must not be altered here; verify read access cleanly
  await supabaseFetch('categories', 'select=id&limit=1', { method: 'GET' });
}

export async function findMany(table, opts = {}) {
  const cleanTable = assertIdent(table);
  const engine = getActiveDbEngine();

  if (engine === 'supabase') {
    const params = buildSupabaseQueryParams(cleanTable, opts, { includeOrderLimit: true });
    if (params === null) return [];
    const res = await supabaseFetch(cleanTable, params.toString(), { method: 'GET' });
    const rows = await res.json();
    return rows.map((r) => normalizeRow(cleanTable, r));
  }

  const whereObj = buildSqlWhere(cleanTable, opts, engine);
  if (whereObj.empty) return [];

  const cols = opts.select
    ? String(opts.select)
        .split(',')
        .map((c) => `"${assertIdent(c.trim())}"`)
        .join(', ')
    : '*';
  const params = [...whereObj.params];
  let sql = `SELECT ${cols} FROM "${cleanTable}"${whereObj.sql}`;

  if (opts.orderBy?.length) {
    const orderSql = opts.orderBy
      .map((o) => `"${assertIdent(o.col)}" ${o.asc ? 'ASC' : 'DESC'}`)
      .join(', ');
    sql += ` ORDER BY ${orderSql}`;
  }
  if (opts.limit !== undefined) {
    params.push(Number(opts.limit));
    sql += engine === 'postgres' ? ` LIMIT $${params.length}` : ' LIMIT ?';
  }
  if (opts.offset !== undefined) {
    params.push(Number(opts.offset));
    sql += engine === 'postgres' ? ` OFFSET $${params.length}` : ' OFFSET ?';
  }

  if (engine === 'postgres') {
    const exec = await getPgExecutor();
    const { rows } = await exec.query(sql, params);
    return rows.map((r) => normalizeRow(cleanTable, r));
  }

  const db = await getSqliteDb();
  return db.prepare(sql).all(...params).map((r) => normalizeRow(cleanTable, r));
}

export async function findOne(table, opts = {}) {
  const rows = await findMany(table, { ...opts, limit: 1 });
  return rows[0] || null;
}

export async function countRows(table, opts = {}) {
  const cleanTable = assertIdent(table);
  const engine = getActiveDbEngine();

  if (engine === 'supabase') {
    const params = buildSupabaseQueryParams(
      cleanTable,
      { ...opts, select: 'id' },
      { includeOrderLimit: false }
    );
    if (params === null) return 0;
    params.set('limit', '1');
    const res = await supabaseFetch(cleanTable, params.toString(), {
      method: 'GET',
      headers: { Prefer: 'count=exact' },
    });
    const range = res.headers.get('content-range') || '';
    return range.includes('/') ? Number(range.split('/')[1]) : 0;
  }

  const whereObj = buildSqlWhere(cleanTable, opts, engine);
  if (whereObj.empty) return 0;
  const sql = `SELECT COUNT(*) AS c FROM "${cleanTable}"${whereObj.sql}`;

  if (engine === 'postgres') {
    const exec = await getPgExecutor();
    const { rows } = await exec.query(sql, whereObj.params);
    return Number(rows[0]?.c || 0);
  }

  const db = await getSqliteDb();
  const row = db.prepare(sql).get(...whereObj.params);
  return Number(row?.c || 0);
}

export async function insertRow(table, row, { ignoreConflict = false } = {}) {
  const cleanTable = assertIdent(table);
  const engine = getActiveDbEngine();
  const payload = encodeRowForEngine(cleanTable, row, engine);

  if (engine === 'supabase') {
    const query = ignoreConflict ? 'on_conflict=id' : '';
    const prefer = ignoreConflict ? 'resolution=ignore-duplicates,return=minimal' : 'return=minimal';
    await supabaseFetch(cleanTable, query, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: prefer },
      body: JSON.stringify(payload),
    });
    return;
  }

  const keys = Object.keys(payload).map(assertIdent);
  const vals = keys.map((k) => payload[k]);

  if (engine === 'postgres') {
    const colsSql = keys.map((k) => `"${k}"`).join(', ');
    const valsSql = keys.map((k, idx) => (isJsonCol(cleanTable, k) ? `$${idx + 1}::jsonb` : `$${idx + 1}`)).join(', ');
    const conflictSql = ignoreConflict ? ' ON CONFLICT DO NOTHING' : '';
    const exec = await getPgExecutor();
    await exec.query(`INSERT INTO "${cleanTable}" (${colsSql}) VALUES (${valsSql})${conflictSql}`, vals);
    return;
  }

  const db = await getSqliteDb();
  const colsSql = keys.map((k) => `"${k}"`).join(', ');
  const marksSql = keys.map(() => '?').join(', ');
  const ignoreSql = ignoreConflict ? 'OR IGNORE ' : '';
  db.prepare(`INSERT ${ignoreSql}INTO "${cleanTable}" (${colsSql}) VALUES (${marksSql})`).run(...vals);
}

export async function updateRows(table, { where = {}, inFilters = {}, data = {} }) {
  const cleanTable = assertIdent(table);
  const engine = getActiveDbEngine();
  const encoded = encodeRowForEngine(cleanTable, data, engine);
  const dataKeys = Object.keys(encoded).map(assertIdent);
  if (dataKeys.length === 0) return;

  if (engine === 'supabase') {
    const params = buildSupabaseQueryParams(cleanTable, { where, inFilters }, { includeOrderLimit: false });
    if (params === null) return;
    params.delete('select');
    await supabaseFetch(cleanTable, params.toString(), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(encoded),
    });
    return;
  }

  const setParams = [];
  const setSql = dataKeys
    .map((k, idx) => {
      setParams.push(encoded[k]);
      if (engine === 'postgres') {
        return isJsonCol(cleanTable, k) ? `"${k}" = $${idx + 1}::jsonb` : `"${k}" = $${idx + 1}`;
      }
      return `"${k}" = ?`;
    })
    .join(', ');

  // Build WHERE placeholders offset after SET parameters
  const whereClauses = [];
  const allParams = [...setParams];
  const p = () => (engine === 'postgres' ? `$${allParams.length}` : '?');

  for (const [rawCol, val] of Object.entries(where)) {
    if (val === undefined) continue;
    const col = assertIdent(rawCol);
    if (val === null) {
      whereClauses.push(`"${col}" IS NULL`);
    } else {
      allParams.push(isBoolCol(cleanTable, col) ? (engine === 'sqlite' ? (val ? 1 : 0) : Boolean(val)) : val);
      whereClauses.push(`"${col}" = ${p()}`);
    }
  }
  for (const [rawCol, vals] of Object.entries(inFilters)) {
    if (!vals || vals.length === 0) return;
    const col = assertIdent(rawCol);
    if (engine === 'postgres') {
      allParams.push(vals.map(String));
      whereClauses.push(`"${col}" = ANY(${p()}::text[])`);
    } else {
      const marks = vals.map((v) => {
        allParams.push(v);
        return '?';
      });
      whereClauses.push(`"${col}" IN (${marks.join(',')})`);
    }
  }

  const whereSql = whereClauses.length ? ` WHERE ${whereClauses.join(' AND ')}` : '';
  const sql = `UPDATE "${cleanTable}" SET ${setSql}${whereSql}`;

  if (engine === 'postgres') {
    const exec = await getPgExecutor();
    await exec.query(sql, allParams);
    return;
  }

  const db = await getSqliteDb();
  db.prepare(sql).run(...allParams);
}

export async function deleteRows(table, { where = {}, inFilters = {} }) {
  const cleanTable = assertIdent(table);
  const engine = getActiveDbEngine();

  if (engine === 'supabase') {
    const params = buildSupabaseQueryParams(cleanTable, { where, inFilters }, { includeOrderLimit: false });
    if (params === null) return;
    params.delete('select');
    await supabaseFetch(cleanTable, params.toString(), {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' },
    });
    return;
  }

  const whereObj = buildSqlWhere(cleanTable, { where, inFilters }, engine);
  if (whereObj.empty) return;
  const sql = `DELETE FROM "${cleanTable}"${whereObj.sql}`;

  if (engine === 'postgres') {
    const exec = await getPgExecutor();
    await exec.query(sql, whereObj.params);
    return;
  }

  const db = await getSqliteDb();
  db.prepare(sql).run(...whereObj.params);
}

export async function withTransaction(fn) {
  const engine = getActiveDbEngine();

  if (engine === 'postgres') {
    const existingClient = txStorage.getStore();
    if (existingClient) return fn();
    const client = await getPgPool().connect();
    try {
      await client.query('BEGIN');
      const result = await txStorage.run(client, fn);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  if (engine === 'sqlite') {
    const db = await getSqliteDb();
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = await fn();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  return await fn();
}

export async function createNotification({
  recipientRole,
  recipientProfileId = null,
  type,
  title,
  message,
  relatedType = '',
  relatedId = '',
}) {
  const id = crypto.randomUUID();
  await insertRow('notifications', {
    id,
    recipient_role: recipientRole,
    recipient_profile_id: recipientProfileId,
    type,
    title,
    message,
    related_type: relatedType,
    related_id: relatedId,
    is_read: false,
  });
  return id;
}

export async function createAuditLog({ adminId, action, targetType, targetId, details = {} }) {
  const id = crypto.randomUUID();
  await insertRow('audit_logs', {
    id,
    admin_id: adminId,
    action,
    target_type: targetType,
    target_id: targetId,
    details,
  });
  return id;
}
