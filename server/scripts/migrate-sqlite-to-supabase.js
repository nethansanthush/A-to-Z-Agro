import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config, ROOT_DIR } from '../config.js';
import { getPgPool, testPostgresConnection, closePgPool } from '../postgres.js';
import {
  isSupabaseStorageConfigured,
  ensurePublicBucket,
  uploadBufferToStorage,
  getPublicStorageUrl,
} from '../supabaseStorage.js';
import { validateImageMagicBytes } from '../security.js';

function parseArgs(argv) {
  const args = {
    mode: 'dry-run',
    sourceDb: (process.env.MIGRATION_SOURCE_DB || '').trim(),
    sourceUploads: (process.env.MIGRATION_SOURCE_UPLOADS || '').trim(),
  };

  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--mode' && argv[i + 1]) {
      args.mode = argv[++i];
    } else if (flag === '--source-db' && argv[i + 1]) {
      args.sourceDb = argv[++i];
    } else if (flag === '--source-uploads' && argv[i + 1]) {
      args.sourceUploads = argv[++i];
    }
  }
  return args;
}

function toIsoUtc(value) {
  if (!value) return null;
  const s = String(value).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) {
    return `${s.replace(' ', 'T')}Z`;
  }
  return s;
}

function parseJsonSafe(raw, fallback = {}) {
  if (raw && typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw || JSON.stringify(fallback)));
  } catch {
    return fallback;
  }
}

function inspectSqliteBackup(sqliteDbPath, uploadsDir) {
  if (!sqliteDbPath) {
    throw new Error('Source SQLite path missing. Provide --source-db <path> or MIGRATION_SOURCE_DB env var.');
  }
  if (!fs.existsSync(sqliteDbPath)) {
    throw new Error(`Source SQLite file not found: ${sqliteDbPath}`);
  }

  // Strictly read-only so source/backup SQLite files are never modified.
  const sqlite = new DatabaseSync(sqliteDbPath, { readOnly: true });

  const tableNames = [
    'users',
    'categories',
    'profiles',
    'profile_images',
    'products',
    'product_images',
    'orders',
    'comments',
    'profile_edit_requests',
    'profile_update_history',
    'product_edit_requests',
    'messages',
    'announcements',
    'advertisements',
    'notifications',
    'audit_logs',
    'otp_verifications',
    'sessions',
  ];

  const data = {};
  const counts = {};
  for (const table of tableNames) {
    const rows = sqlite.prepare(`SELECT * FROM "${table}"`).all();
    data[table] = rows;
    counts[table] = rows.length;
  }

  const uploadRefs = [];
  for (const row of data.profile_images) {
    if (String(row.image_url || '').startsWith('/uploads/')) {
      uploadRefs.push({
        table: 'profile_images',
        id: row.id,
        folder: 'profiles',
        oldUrl: row.image_url,
        filename: path.basename(row.image_url),
      });
    }
  }
  for (const row of data.product_images) {
    if (String(row.image_url || '').startsWith('/uploads/')) {
      uploadRefs.push({
        table: 'product_images',
        id: row.id,
        folder: 'products',
        oldUrl: row.image_url,
        filename: path.basename(row.image_url),
      });
    }
  }

  const uploadPlan = uploadRefs.map((ref) => {
    const localPath = uploadsDir ? path.join(uploadsDir, ref.filename) : '';
    const exists = Boolean(localPath && fs.existsSync(localPath));
    const mimeType = exists ? validateImageMagicBytes(localPath) : null;
    return {
      ...ref,
      localPath,
      exists,
      mimeType,
      bytes: exists ? fs.statSync(localPath).size : 0,
      targetObjectPath: `${ref.folder}/${ref.filename}`,
    };
  });

  sqlite.close();
  return { data, counts, uploadPlan };
}

async function applySupabaseSchema(pool) {
  const schemaPath = path.join(ROOT_DIR, 'database', 'supabase_schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(schemaSql);
}

async function migrateStorageFiles(uploadPlan) {
  if (uploadPlan.length === 0) {
    return new Map();
  }
  if (!isSupabaseStorageConfigured()) {
    throw new Error('Supabase Storage credentials (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) are required to upload images.');
  }

  const missing = uploadPlan.filter((item) => !item.exists || !item.mimeType);
  if (missing.length > 0) {
    throw new Error(`Missing or invalid source upload files: ${missing.map((m) => m.filename).join(', ')}`);
  }

  await ensurePublicBucket();
  const urlMap = new Map();
  for (const item of uploadPlan) {
    const buffer = fs.readFileSync(item.localPath);
    const { publicUrl } = await uploadBufferToStorage({
      buffer,
      mimeType: item.mimeType,
      objectPath: item.targetObjectPath,
    });
    urlMap.set(item.oldUrl, publicUrl);
  }
  return urlMap;
}

async function migrateDataTransaction(pool, data, urlMap) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const u of data.users) {
      await client.query(
        `INSERT INTO users (id, name, email, phone, password_hash, role, is_active, phone_verified, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO NOTHING`,
        [
          u.id,
          u.name,
          u.email,
          u.phone,
          u.password_hash,
          u.role,
          Boolean(u.is_active),
          Boolean(u.phone_verified),
          toIsoUtc(u.created_at),
          toIsoUtc(u.updated_at),
        ]
      );
    }

    for (const c of data.categories) {
      await client.query(
        `INSERT INTO categories (id, slug, name_en, name_si, name_ta, description_en, description_si, description_ta, icon, sort_order, is_active, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         ON CONFLICT (id) DO NOTHING`,
        [
          c.id,
          c.slug,
          c.name_en,
          c.name_si,
          c.name_ta || '',
          c.description_en || '',
          c.description_si || '',
          c.description_ta || '',
          c.icon || 'sprout',
          c.sort_order ?? 0,
          Boolean(c.is_active),
          toIsoUtc(c.created_at),
        ]
      );
    }

    for (const p of data.profiles) {
      await client.query(
        `INSERT INTO profiles (
           id, user_id, profile_type, name, business_name, category_slug, is_agri_tourism,
           agri_tourism_services, village, district, divisional_secretariat, phone, email,
           description, products, services, external_link, external_link_type, status,
           rejection_reason, featured, phone_verified, created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
         ON CONFLICT (id) DO NOTHING`,
        [
          p.id,
          p.user_id,
          p.profile_type,
          p.name,
          p.business_name || '',
          p.category_slug,
          Boolean(p.is_agri_tourism),
          p.agri_tourism_services || '',
          p.village,
          p.district,
          p.divisional_secretariat,
          p.phone,
          p.email || '',
          p.description,
          p.products || '',
          p.services || '',
          p.external_link || '',
          p.external_link_type || '',
          p.status,
          p.rejection_reason || '',
          Boolean(p.featured),
          Boolean(p.phone_verified),
          toIsoUtc(p.created_at),
          toIsoUtc(p.updated_at),
        ]
      );
    }

    for (const img of data.profile_images) {
      const mappedUrl = urlMap.get(img.image_url) || img.image_url;
      await client.query(
        `INSERT INTO profile_images (id, profile_id, image_url, sort_order, created_at)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (id) DO NOTHING`,
        [img.id, img.profile_id, mappedUrl, img.sort_order ?? 0, toIsoUtc(img.created_at)]
      );
    }

    for (const pr of data.products) {
      await client.query(
        `INSERT INTO products (
           id, profile_id, category_slug, name, description, price, currency, unit,
           available_quantity, quantity_unit, cultivation_type, contact_order_info, status,
           rejection_reason, reviewed_at, reviewed_by, created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
         ON CONFLICT (id) DO NOTHING`,
        [
          pr.id,
          pr.profile_id,
          pr.category_slug,
          pr.name,
          pr.description,
          Number(pr.price),
          pr.currency || 'LKR',
          pr.unit,
          pr.available_quantity,
          pr.quantity_unit || '',
          pr.cultivation_type || 'natural',
          pr.contact_order_info || '',
          pr.status,
          pr.rejection_reason || '',
          toIsoUtc(pr.reviewed_at),
          pr.reviewed_by,
          toIsoUtc(pr.created_at),
          toIsoUtc(pr.updated_at),
        ]
      );
    }

    for (const img of data.product_images) {
      const mappedUrl = urlMap.get(img.image_url) || img.image_url;
      await client.query(
        `INSERT INTO product_images (id, product_id, image_url, sort_order, created_at)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (id) DO NOTHING`,
        [img.id, img.product_id, mappedUrl, img.sort_order ?? 0, toIsoUtc(img.created_at)]
      );
    }

    for (const o of data.orders) {
      await client.query(
        `INSERT INTO orders (
           id, order_code, profile_id, customer_name, customer_phone, customer_email,
           product_or_service, quantity, required_date, delivery_location, message,
           status, created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (id) DO NOTHING`,
        [
          o.id,
          o.order_code,
          o.profile_id,
          o.customer_name,
          o.customer_phone,
          o.customer_email || '',
          o.product_or_service,
          o.quantity,
          o.required_date,
          o.delivery_location,
          o.message || '',
          o.status,
          toIsoUtc(o.created_at),
          toIsoUtc(o.updated_at),
        ]
      );
    }

    for (const cm of data.comments) {
      await client.query(
        `INSERT INTO comments (
           id, profile_id, user_id, visitor_name, visitor_phone, rating, comment,
           order_id, order_code, is_verified_order, status, moderation_note,
           reviewed_at, reviewed_by, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         ON CONFLICT (id) DO NOTHING`,
        [
          cm.id,
          cm.profile_id,
          cm.user_id,
          cm.visitor_name,
          cm.visitor_phone || '',
          cm.rating,
          cm.comment,
          cm.order_id,
          cm.order_code || '',
          Boolean(cm.is_verified_order),
          cm.status,
          cm.moderation_note || '',
          toIsoUtc(cm.reviewed_at),
          cm.reviewed_by,
          toIsoUtc(cm.created_at),
        ]
      );
    }

    for (const req of data.profile_edit_requests) {
      await client.query(
        `INSERT INTO profile_edit_requests (
           id, profile_id, requested_changes, previous_snapshot, verified_phone,
           status, review_note, created_at, reviewed_at, reviewed_by
         ) VALUES ($1,$2,$3::jsonb,$4::jsonb,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO NOTHING`,
        [
          req.id,
          req.profile_id,
          JSON.stringify(parseJsonSafe(req.requested_changes, {})),
          JSON.stringify(parseJsonSafe(req.previous_snapshot, {})),
          req.verified_phone,
          req.status,
          req.review_note || '',
          toIsoUtc(req.created_at),
          toIsoUtc(req.reviewed_at),
          req.reviewed_by,
        ]
      );
    }

    for (const hist of data.profile_update_history) {
      await client.query(
        `INSERT INTO profile_update_history (
           id, profile_id, edit_request_id, changed_by, previous_data, new_data, created_at
         ) VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7)
         ON CONFLICT (id) DO NOTHING`,
        [
          hist.id,
          hist.profile_id,
          hist.edit_request_id,
          hist.changed_by,
          JSON.stringify(parseJsonSafe(hist.previous_data, {})),
          JSON.stringify(parseJsonSafe(hist.new_data, {})),
          toIsoUtc(hist.created_at),
        ]
      );
    }

    for (const req of data.product_edit_requests) {
      await client.query(
        `INSERT INTO product_edit_requests (
           id, product_id, profile_id, requested_changes, previous_snapshot,
           status, review_note, created_at, reviewed_at, reviewed_by
         ) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO NOTHING`,
        [
          req.id,
          req.product_id,
          req.profile_id,
          JSON.stringify(parseJsonSafe(req.requested_changes, {})),
          JSON.stringify(parseJsonSafe(req.previous_snapshot, {})),
          req.status,
          req.review_note || '',
          toIsoUtc(req.created_at),
          toIsoUtc(req.reviewed_at),
          req.reviewed_by,
        ]
      );
    }

    for (const m of data.messages) {
      await client.query(
        `INSERT INTO messages (
           id, message_type, profile_id, sender_name, sender_phone, sender_email,
           subject, message, status, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO NOTHING`,
        [
          m.id,
          m.message_type,
          m.profile_id,
          m.sender_name,
          m.sender_phone,
          m.sender_email || '',
          m.subject || '',
          m.message,
          m.status,
          toIsoUtc(m.created_at),
        ]
      );
    }

    for (const a of data.announcements) {
      await client.query(
        `INSERT INTO announcements (id, title, category, content, media_url, status, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (id) DO NOTHING`,
        [
          a.id,
          a.title,
          a.category,
          a.content,
          a.media_url || '',
          a.status,
          toIsoUtc(a.created_at),
          toIsoUtc(a.updated_at),
        ]
      );
    }

    for (const ad of data.advertisements) {
      await client.query(
        `INSERT INTO advertisements (id, title, category, video_url, description, status, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (id) DO NOTHING`,
        [
          ad.id,
          ad.title,
          ad.category,
          ad.video_url,
          ad.description || '',
          ad.status,
          toIsoUtc(ad.created_at),
          toIsoUtc(ad.updated_at),
        ]
      );
    }

    for (const n of data.notifications) {
      await client.query(
        `INSERT INTO notifications (
           id, recipient_role, recipient_profile_id, type, title, message,
           related_type, related_id, is_read, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO NOTHING`,
        [
          n.id,
          n.recipient_role,
          n.recipient_profile_id,
          n.type,
          n.title,
          n.message,
          n.related_type || '',
          n.related_id || '',
          Boolean(n.is_read),
          toIsoUtc(n.created_at),
        ]
      );
    }

    for (const log of data.audit_logs) {
      await client.query(
        `INSERT INTO audit_logs (id, admin_id, action, target_type, target_id, details, created_at)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)
         ON CONFLICT (id) DO NOTHING`,
        [
          log.id,
          log.admin_id,
          log.action,
          log.target_type,
          log.target_id,
          JSON.stringify(parseJsonSafe(log.details, {})),
          toIsoUtc(log.created_at),
        ]
      );
    }

    for (const otp of data.otp_verifications) {
      await client.query(
        `INSERT INTO otp_verifications (
           id, phone, purpose, code_hash, verification_token_hash, attempts,
           verified, used, expires_at, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO NOTHING`,
        [
          otp.id,
          otp.phone,
          otp.purpose,
          otp.code_hash,
          otp.verification_token_hash,
          otp.attempts ?? 0,
          Boolean(otp.verified),
          Boolean(otp.used),
          toIsoUtc(otp.expires_at),
          toIsoUtc(otp.created_at),
        ]
      );
    }

    for (const s of data.sessions) {
      await client.query(
        `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (id) DO NOTHING`,
        [s.id, s.user_id, s.token_hash, toIsoUtc(s.expires_at), toIsoUtc(s.created_at)]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function verifyPostgresParity(pool, sqliteCounts) {
  const parity = {};
  for (const table of Object.keys(sqliteCounts)) {
    const { rows } = await pool.query(`SELECT COUNT(*)::int AS c FROM "${table}"`);
    const pgCount = rows[0]?.c ?? 0;
    parity[table] = {
      sqlite: sqliteCounts[table],
      postgres: pgCount,
      matched: pgCount >= sqliteCounts[table],
    };
  }
  return parity;
}

function supabaseRestHeaders(extra = {}) {
  return {
    Authorization: `Bearer ${config.supabase.serviceRoleKey}`,
    apikey: config.supabase.serviceRoleKey,
    ...extra,
  };
}

async function restInsertIgnoreDuplicates(table, rows) {
  if (!rows || rows.length === 0) return;
  const res = await fetch(`${config.supabase.url}/rest/v1/${table}?on_conflict=id`, {
    method: 'POST',
    headers: supabaseRestHeaders({
      'Content-Type': 'application/json',
      Prefer: 'resolution=ignore-duplicates,return=minimal',
    }),
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`REST insert failed for table "${table}" (${res.status}): ${errText}`);
  }
}

async function verifySupabaseRestParity(sqliteCounts) {
  const parity = {};
  for (const table of Object.keys(sqliteCounts)) {
    const res = await fetch(`${config.supabase.url}/rest/v1/${table}?select=id&limit=1`, {
      method: 'GET',
      headers: supabaseRestHeaders({ Prefer: 'count=exact' }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`REST count failed for "${table}" (${res.status}): ${errText}`);
    }
    const contentRange = res.headers.get('content-range') || '';
    const pgCount = contentRange.includes('/') ? Number(contentRange.split('/')[1]) : 0;
    parity[table] = {
      sqlite: sqliteCounts[table],
      postgres: pgCount,
      matched: pgCount >= sqliteCounts[table],
    };
  }
  return parity;
}

async function migrateViaSupabaseRest(data, urlMap) {
  const tablePayloads = [
    [
      'users',
      data.users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        password_hash: u.password_hash,
        role: u.role,
        is_active: Boolean(u.is_active),
        phone_verified: Boolean(u.phone_verified),
        created_at: toIsoUtc(u.created_at),
        updated_at: toIsoUtc(u.updated_at),
      })),
    ],
    [
      'categories',
      data.categories.map((c) => ({
        id: c.id,
        slug: c.slug,
        name_en: c.name_en,
        name_si: c.name_si,
        name_ta: c.name_ta || '',
        description_en: c.description_en || '',
        description_si: c.description_si || '',
        description_ta: c.description_ta || '',
        icon: c.icon || 'sprout',
        sort_order: Number(c.sort_order ?? 0),
        is_active: Boolean(c.is_active),
        created_at: toIsoUtc(c.created_at),
      })),
    ],
    [
      'profiles',
      data.profiles.map((p) => ({
        id: p.id,
        user_id: p.user_id,
        profile_type: p.profile_type,
        name: p.name,
        business_name: p.business_name || '',
        category_slug: p.category_slug,
        is_agri_tourism: Boolean(p.is_agri_tourism),
        agri_tourism_services: p.agri_tourism_services || '',
        village: p.village,
        district: p.district,
        divisional_secretariat: p.divisional_secretariat,
        phone: p.phone,
        email: p.email || '',
        description: p.description,
        products: p.products || '',
        services: p.services || '',
        external_link: p.external_link || '',
        external_link_type: p.external_link_type || '',
        status: p.status,
        rejection_reason: p.rejection_reason || '',
        featured: Boolean(p.featured),
        phone_verified: Boolean(p.phone_verified),
        created_at: toIsoUtc(p.created_at),
        updated_at: toIsoUtc(p.updated_at),
      })),
    ],
    [
      'profile_images',
      data.profile_images.map((img) => ({
        id: img.id,
        profile_id: img.profile_id,
        image_url: urlMap.get(img.image_url) || img.image_url,
        sort_order: Number(img.sort_order ?? 0),
        created_at: toIsoUtc(img.created_at),
      })),
    ],
    [
      'products',
      data.products.map((pr) => ({
        id: pr.id,
        profile_id: pr.profile_id,
        category_slug: pr.category_slug,
        name: pr.name,
        description: pr.description,
        price: Number(pr.price),
        currency: pr.currency || 'LKR',
        unit: pr.unit,
        available_quantity: pr.available_quantity,
        quantity_unit: pr.quantity_unit || '',
        cultivation_type: pr.cultivation_type || 'natural',
        contact_order_info: pr.contact_order_info || '',
        status: pr.status,
        rejection_reason: pr.rejection_reason || '',
        reviewed_at: toIsoUtc(pr.reviewed_at),
        reviewed_by: pr.reviewed_by,
        created_at: toIsoUtc(pr.created_at),
        updated_at: toIsoUtc(pr.updated_at),
      })),
    ],
    [
      'product_images',
      data.product_images.map((img) => ({
        id: img.id,
        product_id: img.product_id,
        image_url: urlMap.get(img.image_url) || img.image_url,
        sort_order: Number(img.sort_order ?? 0),
        created_at: toIsoUtc(img.created_at),
      })),
    ],
    [
      'orders',
      data.orders.map((o) => ({
        id: o.id,
        order_code: o.order_code,
        profile_id: o.profile_id,
        customer_name: o.customer_name,
        customer_phone: o.customer_phone,
        customer_email: o.customer_email || '',
        product_or_service: o.product_or_service,
        quantity: o.quantity,
        required_date: o.required_date,
        delivery_location: o.delivery_location,
        message: o.message || '',
        status: o.status,
        created_at: toIsoUtc(o.created_at),
        updated_at: toIsoUtc(o.updated_at),
      })),
    ],
    [
      'comments',
      data.comments.map((cm) => ({
        id: cm.id,
        profile_id: cm.profile_id,
        user_id: cm.user_id,
        visitor_name: cm.visitor_name,
        visitor_phone: cm.visitor_phone || '',
        rating: cm.rating === null || cm.rating === undefined ? null : Number(cm.rating),
        comment: cm.comment,
        order_id: cm.order_id,
        order_code: cm.order_code || '',
        is_verified_order: Boolean(cm.is_verified_order),
        status: cm.status,
        moderation_note: cm.moderation_note || '',
        reviewed_at: toIsoUtc(cm.reviewed_at),
        reviewed_by: cm.reviewed_by,
        created_at: toIsoUtc(cm.created_at),
      })),
    ],
    [
      'profile_edit_requests',
      data.profile_edit_requests.map((req) => ({
        id: req.id,
        profile_id: req.profile_id,
        requested_changes: parseJsonSafe(req.requested_changes, {}),
        previous_snapshot: parseJsonSafe(req.previous_snapshot, {}),
        verified_phone: req.verified_phone,
        status: req.status,
        review_note: req.review_note || '',
        created_at: toIsoUtc(req.created_at),
        reviewed_at: toIsoUtc(req.reviewed_at),
        reviewed_by: req.reviewed_by,
      })),
    ],
    [
      'profile_update_history',
      data.profile_update_history.map((hist) => ({
        id: hist.id,
        profile_id: hist.profile_id,
        edit_request_id: hist.edit_request_id,
        changed_by: hist.changed_by,
        previous_data: parseJsonSafe(hist.previous_data, {}),
        new_data: parseJsonSafe(hist.new_data, {}),
        created_at: toIsoUtc(hist.created_at),
      })),
    ],
    [
      'product_edit_requests',
      data.product_edit_requests.map((req) => ({
        id: req.id,
        product_id: req.product_id,
        profile_id: req.profile_id,
        requested_changes: parseJsonSafe(req.requested_changes, {}),
        previous_snapshot: parseJsonSafe(req.previous_snapshot, {}),
        status: req.status,
        review_note: req.review_note || '',
        created_at: toIsoUtc(req.created_at),
        reviewed_at: toIsoUtc(req.reviewed_at),
        reviewed_by: req.reviewed_by,
      })),
    ],
    [
      'messages',
      data.messages.map((m) => ({
        id: m.id,
        message_type: m.message_type,
        profile_id: m.profile_id,
        sender_name: m.sender_name,
        sender_phone: m.sender_phone,
        sender_email: m.sender_email || '',
        subject: m.subject || '',
        message: m.message,
        status: m.status,
        created_at: toIsoUtc(m.created_at),
      })),
    ],
    [
      'announcements',
      data.announcements.map((a) => ({
        id: a.id,
        title: a.title,
        category: a.category,
        content: a.content,
        media_url: urlMap.get(a.media_url) || a.media_url || '',
        status: a.status,
        created_at: toIsoUtc(a.created_at),
        updated_at: toIsoUtc(a.updated_at),
      })),
    ],
    [
      'advertisements',
      data.advertisements.map((ad) => ({
        id: ad.id,
        title: ad.title,
        category: ad.category,
        video_url: ad.video_url,
        description: ad.description || '',
        status: ad.status,
        created_at: toIsoUtc(ad.created_at),
        updated_at: toIsoUtc(ad.updated_at),
      })),
    ],
    [
      'notifications',
      data.notifications.map((n) => ({
        id: n.id,
        recipient_role: n.recipient_role,
        recipient_profile_id: n.recipient_profile_id,
        type: n.type,
        title: n.title,
        message: n.message,
        related_type: n.related_type || '',
        related_id: n.related_id || '',
        is_read: Boolean(n.is_read),
        created_at: toIsoUtc(n.created_at),
      })),
    ],
    [
      'audit_logs',
      data.audit_logs.map((log) => ({
        id: log.id,
        admin_id: log.admin_id,
        action: log.action,
        target_type: log.target_type,
        target_id: log.target_id,
        details: parseJsonSafe(log.details, {}),
        created_at: toIsoUtc(log.created_at),
      })),
    ],
    [
      'otp_verifications',
      data.otp_verifications.map((otp) => ({
        id: otp.id,
        phone: otp.phone,
        purpose: otp.purpose,
        code_hash: otp.code_hash,
        verification_token_hash: otp.verification_token_hash,
        attempts: Number(otp.attempts ?? 0),
        verified: Boolean(otp.verified),
        used: Boolean(otp.used),
        expires_at: toIsoUtc(otp.expires_at),
        created_at: toIsoUtc(otp.created_at),
      })),
    ],
    [
      'sessions',
      data.sessions.map((s) => ({
        id: s.id,
        user_id: s.user_id,
        token_hash: s.token_hash,
        expires_at: toIsoUtc(s.expires_at),
        created_at: toIsoUtc(s.created_at),
      })),
    ],
  ];

  for (const [table, rows] of tablePayloads) {
    await restInsertIgnoreDuplicates(table, rows);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  console.log(`Migration Script Mode: ${args.mode}`);
  console.log(`PostgreSQL DATABASE_URL configured: ${Boolean(config.databaseUrl)}`);
  console.log(`Supabase Storage configured: ${isSupabaseStorageConfigured()} (bucket=${config.supabase.storageBucket})`);

  const { data, counts, uploadPlan } = inspectSqliteBackup(args.sourceDb, args.sourceUploads);
  console.log('SQLite Source Counts (Read-Only):', counts);
  console.log(
    'Upload Migration Plan:',
    uploadPlan.map((u) => ({
      table: u.table,
      id: u.id,
      oldUrl: u.oldUrl,
      existsOnDisk: u.exists,
      mimeType: u.mimeType,
      bytes: u.bytes,
      targetUrl: config.supabase.url ? getPublicStorageUrl(u.targetObjectPath) : `(requires SUPABASE_URL)/${u.targetObjectPath}`,
    }))
  );

  if (args.mode === 'dry-run') {
    if (config.databaseUrl) {
      const info = await testPostgresConnection();
      console.log('PostgreSQL Connection Check:', info);
    } else if (isSupabaseStorageConfigured()) {
      const parity = await verifySupabaseRestParity(counts);
      console.log('Supabase REST Dry-Run Parity:', parity);
    } else {
      console.log('Dry-run completed (local SQLite inspection OK).');
    }
    return;
  }

  if (config.databaseUrl) {
    const pool = getPgPool();
    const connInfo = await testPostgresConnection();
    console.log('Connected to PostgreSQL:', connInfo);

    if (args.mode === 'apply-schema') {
      await applySupabaseSchema(pool);
      console.log('Applied database/supabase_schema.sql cleanly.');
      return;
    }

    if (args.mode === 'migrate') {
      await applySupabaseSchema(pool);
      const urlMap = await migrateStorageFiles(uploadPlan);
      await migrateDataTransaction(pool, data, urlMap);
      const parity = await verifyPostgresParity(pool, counts);
      console.log('Migration Parity Verification:', parity);
      return;
    }

    if (args.mode === 'verify') {
      const parity = await verifyPostgresParity(pool, counts);
      console.log('Read-Only Parity Check:', parity);
      return;
    }
  } else if (isSupabaseStorageConfigured()) {
    if (args.mode === 'apply-schema') {
      throw new Error('DATABASE_URL is required for apply-schema. Run database/supabase_schema.sql in Supabase SQL Editor.');
    }

    if (args.mode === 'verify') {
      const parity = await verifySupabaseRestParity(counts);
      console.log('Read-Only REST Parity Check:', parity);
      return;
    }

    if (args.mode === 'migrate') {
      const preParity = await verifySupabaseRestParity(counts);
      const alreadyPopulated = Object.values(preParity).every((entry) => entry.matched);
      if (alreadyPopulated) {
        console.log('Migration skipped: all 18 tables already match or exceed SQLite backup counts.', preParity);
        return;
      }

      const urlMap = await migrateStorageFiles(uploadPlan);
      await migrateViaSupabaseRest(data, urlMap);
      const postParity = await verifySupabaseRestParity(counts);
      console.log('Migration Parity Verification (REST + Storage):', postParity);
      return;
    }
  } else {
    throw new Error('Either DATABASE_URL or SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY is required.');
  }

  throw new Error(`Unsupported --mode "${args.mode}". Use dry-run | apply-schema | migrate | verify.`);
}

main()
  .catch((err) => {
    console.error('Migration tool error:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePgPool();
  });
