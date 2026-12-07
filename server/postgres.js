import { Pool } from 'pg';
import { config } from './config.js';

let pool = null;

/**
 * Determine TLS configuration for PostgreSQL connection strings.
 * Defaults to SSL enabled (rejectUnauthorized: false) for Supabase / cloud URLs unless DATABASE_SSL=false.
 */
export function resolvePgSslConfig(databaseUrl = config.databaseUrl, sslEnv = config.databaseSsl) {
  if (sslEnv === 'false' || sslEnv === '0' || sslEnv === 'disable') {
    return false;
  }
  if (sslEnv === 'true' || sslEnv === '1' || sslEnv === 'require') {
    return { rejectUnauthorized: false };
  }
  if (databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')) {
    return false;
  }
  return { rejectUnauthorized: false };
}

/**
 * Return a singleton PostgreSQL Pool instance configured from DATABASE_URL.
 */
export function getPgPool() {
  if (!config.databaseUrl) {
    throw new Error('DATABASE_URL environment variable is not configured.');
  }
  if (!pool) {
    pool = new Pool({
      connectionString: config.databaseUrl,
      ssl: resolvePgSslConfig(config.databaseUrl, config.databaseSsl),
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return pool;
}

/**
 * Verify connectivity against PostgreSQL without altering any schema or rows.
 */
export async function testPostgresConnection() {
  const activePool = getPgPool();
  const { rows } = await activePool.query(
    'SELECT current_database() AS database_name, current_user AS database_user, version() AS server_version'
  );
  return rows[0] || null;
}

/**
 * Gracefully close the shared PostgreSQL pool (used by CLI scripts and shutdown hooks).
 */
export async function closePgPool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
