import crypto from 'node:crypto';
import { config } from '../config.js';
import { findOne, insertRow, deleteRows, parseDbTimestampMs } from '../db.js';
import { generateToken, hashToken } from '../security.js';

export const SESSION_COOKIE_NAME = 'atoz_session';
const SESSION_TTL_DAYS = 7;

export async function createSession(userId) {
  const rawToken = generateToken(32);
  const id = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await insertRow('sessions', {
    id,
    user_id: userId,
    token_hash: hashToken(rawToken),
    expires_at: expiresAt,
  });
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

export async function attachAuth(req, _res, next) {
  req.user = null;
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken) return next();

    const session = await findOne('sessions', {
      where: { token_hash: hashToken(rawToken) },
      select: 'id,user_id,expires_at',
    });
    if (!session) return next();

    const user = await findOne('users', {
      where: { id: session.user_id },
      select: 'id,name,email,phone,role,is_active,phone_verified',
    });

    if (!user || parseDbTimestampMs(session.expires_at) < Date.now() || !user.is_active) {
      await deleteRows('sessions', { where: { id: session.id } });
      return next();
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      phoneVerified: Boolean(user.phone_verified),
      sessionId: session.id,
    };
    return next();
  } catch (err) {
    return next(err);
  }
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
