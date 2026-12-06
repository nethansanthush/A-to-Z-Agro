import crypto from 'node:crypto';
import { config } from '../config.js';
import { queryOne, execute } from '../db.js';
import { generateToken, hashToken } from '../security.js';

export const SESSION_COOKIE_NAME = 'atoz_session';
const SESSION_TTL_DAYS = 7;

export function createSession(userId) {
  const rawToken = generateToken(32);
  const id = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  execute(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`,
    [id, userId, hashToken(rawToken), expiresAt]
  );
  return { rawToken, expiresAt };
}

export function setSessionCookie(res, rawToken) {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/',
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/',
  });
}

export function attachAuth(req, _res, next) {
  req.user = null;
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (!rawToken) return next();

  const row = queryOne(
    `SELECT s.id AS session_id, s.expires_at, u.id, u.name, u.email, u.phone, u.role, u.is_active, u.phone_verified
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`,
    [hashToken(rawToken)]
  );

  if (!row) return next();
  if (new Date(row.expires_at).getTime() < Date.now() || !row.is_active) {
    execute(`DELETE FROM sessions WHERE id = ?`, [row.session_id]);
    return next();
  }

  req.user = {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    phoneVerified: Boolean(row.phone_verified),
    sessionId: row.session_id,
  };
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Administrator authentication required.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: Administrator privileges required.' });
  }
  next();
}

export function requireProducerOrAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.user.role !== 'producer' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: Producer or administrator access required.' });
  }
  next();
}
