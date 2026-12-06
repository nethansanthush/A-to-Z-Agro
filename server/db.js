import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

fs.mkdirSync(path.dirname(config.sqliteDbPath), { recursive: true });
fs.mkdirSync(config.uploadsDir, { recursive: true });

export const db = new DatabaseSync(config.sqliteDbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
`);

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      phone TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'producer' CHECK (role IN ('admin', 'producer', 'customer')),
      is_active INTEGER NOT NULL DEFAULT 1,
      phone_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS otp_verifications (
      id TEXT PRIMARY KEY,
      phone TEXT NOT NULL,
      purpose TEXT NOT NULL CHECK (purpose IN ('registration', 'profile_edit', 'portal_login')),
      code_hash TEXT NOT NULL,
      verification_token_hash TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      verified INTEGER NOT NULL DEFAULT 0,
      used INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_otp_phone_purpose ON otp_verifications(phone, purpose);

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name_en TEXT NOT NULL,
      name_si TEXT NOT NULL,
      name_ta TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      description_si TEXT NOT NULL DEFAULT '',
      description_ta TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT 'sprout',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      profile_type TEXT NOT NULL CHECK (profile_type IN ('farmer', 'entrepreneur', 'organization')),
      name TEXT NOT NULL,
      business_name TEXT NOT NULL DEFAULT '',
      category_slug TEXT REFERENCES categories(slug) ON UPDATE CASCADE,
      is_agri_tourism INTEGER NOT NULL DEFAULT 0,
      agri_tourism_services TEXT NOT NULL DEFAULT '',
      village TEXT NOT NULL,
      district TEXT NOT NULL,
      divisional_secretariat TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      products TEXT NOT NULL DEFAULT '',
      services TEXT NOT NULL DEFAULT '',
      external_link TEXT NOT NULL DEFAULT '',
      external_link_type TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'hidden')),
      rejection_reason TEXT NOT NULL DEFAULT '',
      featured INTEGER NOT NULL DEFAULT 0,
      phone_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_profiles_status ON profiles(status);
    CREATE INDEX IF NOT EXISTS idx_profiles_district ON profiles(district);
    CREATE INDEX IF NOT EXISTS idx_profiles_type ON profiles(profile_type);
    CREATE INDEX IF NOT EXISTS idx_profiles_category ON profiles(category_slug);

    CREATE TABLE IF NOT EXISTS profile_images (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS profile_edit_requests (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      requested_changes TEXT NOT NULL,
      previous_snapshot TEXT NOT NULL,
      verified_phone TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      review_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT,
      reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS profile_update_history (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      edit_request_id TEXT REFERENCES profile_edit_requests(id) ON DELETE SET NULL,
      changed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      previous_data TEXT NOT NULL,
      new_data TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      visitor_name TEXT NOT NULL,
      visitor_phone TEXT NOT NULL DEFAULT '',
      rating INTEGER CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
      comment TEXT NOT NULL,
      order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
      order_code TEXT NOT NULL DEFAULT '',
      is_verified_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'hidden')),
      moderation_note TEXT NOT NULL DEFAULT '',
      reviewed_at TEXT,
      reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_comments_profile_status ON comments(profile_id, status);

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_code TEXT UNIQUE NOT NULL,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT NOT NULL DEFAULT '',
      product_or_service TEXT NOT NULL,
      quantity TEXT NOT NULL,
      required_date TEXT NOT NULL,
      delivery_location TEXT NOT NULL,
      message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'processing', 'completed', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_orders_profile ON orders(profile_id);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      message_type TEXT NOT NULL DEFAULT 'profile_inquiry' CHECK (message_type IN ('profile_inquiry', 'contact_form')),
      profile_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      sender_name TEXT NOT NULL,
      sender_phone TEXT NOT NULL,
      sender_email TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read', 'resolved')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'agriculture_notice',
      content TEXT NOT NULL,
      media_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'unpublished')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS advertisements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'promotional',
      video_url TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'unpublished')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      recipient_role TEXT NOT NULL CHECK (recipient_role IN ('admin', 'producer')),
      recipient_profile_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      related_type TEXT NOT NULL DEFAULT '',
      related_id TEXT NOT NULL DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_role ON notifications(recipient_role, is_read);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      admin_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      category_slug TEXT NOT NULL REFERENCES categories(slug) ON UPDATE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL CHECK (price >= 0),
      currency TEXT NOT NULL DEFAULT 'LKR',
      unit TEXT NOT NULL,
      available_quantity TEXT NOT NULL,
      quantity_unit TEXT NOT NULL DEFAULT '',
      cultivation_type TEXT NOT NULL DEFAULT 'natural' CHECK (cultivation_type IN ('organic', 'natural', 'conventional')),
      contact_order_info TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'hidden')),
      rejection_reason TEXT NOT NULL DEFAULT '',
      reviewed_at TEXT,
      reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_products_profile_status ON products(profile_id, status);
    CREATE INDEX IF NOT EXISTS idx_products_category_status ON products(category_slug, status);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_products_unique_name_per_profile ON products(profile_id, lower(trim(name)));

    CREATE TABLE IF NOT EXISTS product_images (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_edit_requests (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      requested_changes TEXT NOT NULL,
      previous_snapshot TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      review_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT,
      reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_product_edit_requests_status ON product_edit_requests(status, product_id);
  `);

  // Safe non-destructive column migrations for existing SQLite databases
  const catCols = db.prepare(`PRAGMA table_info(categories)`).all().map((c) => c.name);
  if (!catCols.includes('name_ta')) {
    db.exec(`ALTER TABLE categories ADD COLUMN name_ta TEXT NOT NULL DEFAULT '';`);
  }
  if (!catCols.includes('description_ta')) {
    db.exec(`ALTER TABLE categories ADD COLUMN description_ta TEXT NOT NULL DEFAULT '';`);
  }
  const prodCols = db.prepare(`PRAGMA table_info(products)`).all().map((c) => c.name);
  if (!prodCols.includes('quantity_unit')) {
    db.exec(`ALTER TABLE products ADD COLUMN quantity_unit TEXT NOT NULL DEFAULT '';`);
  }

  // Safe non-destructive migration for existing comments table (preserves all existing comments)
  const commentsMeta = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'comments'`)
    .get();
  if (commentsMeta?.sql && (!commentsMeta.sql.includes("'rejected'") || !commentsMeta.sql.includes('order_id'))) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      BEGIN IMMEDIATE;
      ALTER TABLE comments RENAME TO comments_legacy_backup;
      CREATE TABLE comments (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        visitor_name TEXT NOT NULL,
        visitor_phone TEXT NOT NULL DEFAULT '',
        rating INTEGER CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
        comment TEXT NOT NULL,
        order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
        order_code TEXT NOT NULL DEFAULT '',
        is_verified_order INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'hidden')),
        moderation_note TEXT NOT NULL DEFAULT '',
        reviewed_at TEXT,
        reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO comments (id, profile_id, user_id, visitor_name, visitor_phone, rating, comment, status, created_at)
      SELECT id, profile_id, user_id, visitor_name, visitor_phone, rating, comment, status, created_at
      FROM comments_legacy_backup;
      DROP TABLE comments_legacy_backup;
      CREATE INDEX IF NOT EXISTS idx_comments_profile_status ON comments(profile_id, status);
      COMMIT;
      PRAGMA foreign_keys = ON;
    `);
  }
}

export function queryAll(sql, params = []) {
  return db.prepare(sql).all(...params);
}

export function queryOne(sql, params = []) {
  return db.prepare(sql).get(...params) || null;
}

export function execute(sql, params = []) {
  return db.prepare(sql).run(...params);
}

export function withTransaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function createNotification({
  recipientRole,
  recipientProfileId = null,
  type,
  title,
  message,
  relatedType = '',
  relatedId = '',
}) {
  const id = crypto.randomUUID();
  execute(
    `INSERT INTO notifications (id, recipient_role, recipient_profile_id, type, title, message, related_type, related_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, recipientRole, recipientProfileId, type, title, message, relatedType, relatedId]
  );
  return id;
}

export function createAuditLog({ adminId, action, targetType, targetId, details = {} }) {
  const id = crypto.randomUUID();
  execute(
    `INSERT INTO audit_logs (id, admin_id, action, target_type, target_id, details)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, adminId, action, targetType, targetId, JSON.stringify(details)]
  );
  return id;
}
