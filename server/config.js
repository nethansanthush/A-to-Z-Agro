import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');

function loadEnvFile() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

const isProd = process.env.NODE_ENV === 'production';

if (isProd && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET environment variable is required in production.');
}

const smsProvider = (process.env.SMS_PROVIDER || '').trim().toLowerCase() || 'disabled';
const allowDevOtpPreviewEnv = (process.env.ALLOW_DEV_OTP_PREVIEW || '').trim().toLowerCase();

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  sessionSecret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  adminEmail: (process.env.ADMIN_EMAIL || 'admin@atozagro.lk').toLowerCase(),
  adminName: process.env.ADMIN_NAME || 'D. M. J. Nilan Priya',
  adminPhone: process.env.ADMIN_PHONE || '0775554515',
  adminInitialPassword: process.env.ADMIN_INITIAL_PASSWORD || '',
  sqliteDbPath: path.resolve(ROOT_DIR, process.env.SQLITE_DB_PATH || './server/data/atozagro.db'),
  dbEngine: (process.env.DB_ENGINE || 'auto').trim().toLowerCase(),
  storageEngine: (process.env.STORAGE_ENGINE || 'auto').trim().toLowerCase(),
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  databaseSsl: (process.env.DATABASE_SSL || '').trim().toLowerCase(),
  supabase: {
    url: (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
    serviceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
    storageBucket: (process.env.SUPABASE_STORAGE_BUCKET || 'atoz-agro-media').trim() || 'atoz-agro-media',
  },
  uploadsDir: path.join(ROOT_DIR, 'server', 'uploads'),
  smsProvider,
  // Show Development / Testing OTP on screen only when SMS_PROVIDER is disabled unless explicitly turned off.
  // Automatically disabled whenever a live SMS_PROVIDER (notify_lk / twilio) is configured.
  allowDevOtpPreview: smsProvider === 'disabled' && allowDevOtpPreviewEnv !== 'false',
  notifyLk: {
    userId: process.env.NOTIFY_LK_USER_ID || '',
    apiKey: process.env.NOTIFY_LK_API_KEY || '',
    senderId: process.env.NOTIFY_LK_SENDER_ID || 'AtoZAgro',
  },
  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    fromNumber: process.env.TWILIO_FROM_NUMBER || '',
  },
};

export function getActiveDbEngine() {
  const mode = (process.env.DB_ENGINE || config.dbEngine || 'auto').trim().toLowerCase();
  if (mode === 'sqlite') return 'sqlite';
  if (mode === 'postgres' || (mode === 'auto' && config.databaseUrl)) return 'postgres';
  if (mode === 'supabase' || (mode === 'auto' && config.supabase.url && config.supabase.serviceRoleKey)) {
    return 'supabase';
  }
  return 'sqlite';
}

export function getActiveStorageEngine() {
  const mode = (process.env.STORAGE_ENGINE || config.storageEngine || 'auto').trim().toLowerCase();
  if (mode === 'local') return 'local';
  if (mode === 'supabase' || (mode === 'auto' && config.supabase.url && config.supabase.serviceRoleKey)) {
    return 'supabase';
  }
  return 'local';
}
