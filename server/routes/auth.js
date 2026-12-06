import express from 'express';
import crypto from 'node:crypto';
import { queryOne, queryAll, execute } from '../db.js';
import { hashPassword, verifyPassword, normalizePhone, cleanText } from '../security.js';
import { createSession, setSessionCookie, clearSessionCookie, requireAuth } from '../middleware/auth.js';
import { consumeVerificationToken } from '../otpService.js';
import { getOwnedProfilesForUser } from '../helpers/productHelpers.js';

const router = express.Router();

router.post('/login', (req, res) => {
  const identifier = cleanText(req.body?.identifier || req.body?.email || '', 150);
  const password = String(req.body?.password || '');

  if (!identifier || !password) {
    return res.status(400).json({ error: 'Email/phone and password are required.' });
  }

  const normalizedEmail = identifier.toLowerCase();
  const normalizedPhone = normalizePhone(identifier);

  const user = queryOne(
    `SELECT * FROM users WHERE lower(email) = ? OR phone = ? LIMIT 1`,
    [normalizedEmail, normalizedPhone]
  );

  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials.' });
  }

  if (!user.is_active) {
    return res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
  }

  const { rawToken } = createSession(user.id);
  setSessionCookie(res, rawToken);

  const profiles = queryAll(
    `SELECT id, name, business_name, status, profile_type FROM profiles WHERE user_id = ?`,
    [user.id]
  );

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      phoneVerified: Boolean(user.phone_verified),
    },
    profiles,
  });
});

router.post('/logout', (req, res) => {
  if (req.user?.sessionId) {
    execute(`DELETE FROM sessions WHERE id = ?`, [req.user.sessionId]);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  if (!req.user) {
    return res.json({ authenticated: false, user: null, profiles: [] });
  }
  const profiles = getOwnedProfilesForUser(req.user).map((p) => ({
    id: p.id,
    name: p.name,
    business_name: p.business_name,
    status: p.status,
    profile_type: p.profile_type,
    phone: p.phone,
  }));
  res.json({
    authenticated: true,
    user: req.user,
    profiles,
  });
});

// Producer portal password setup / reset using verified Phone OTP
router.post('/producer-otp-login', (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const verificationToken = cleanText(req.body?.verificationToken, 200);
  const newPassword = req.body?.newPassword ? String(req.body.newPassword) : '';

  if (!phone || !verificationToken) {
    return res.status(400).json({ error: 'Verified phone OTP token is required.' });
  }

  const valid = consumeVerificationToken({
    token: verificationToken,
    expectedPhone: phone,
    purpose: 'portal_login',
  });

  if (!valid) {
    return res.status(403).json({ error: 'Invalid or expired phone verification token.' });
  }

  const matchingProfiles = queryAll(`SELECT * FROM profiles WHERE phone = ?`, [phone]);
  if (!matchingProfiles.length) {
    return res.status(404).json({ error: 'No registered farmer or business profile found for this phone number.' });
  }

  let user = queryOne(`SELECT * FROM users WHERE phone = ? LIMIT 1`, [phone]);
  if (!user) {
    const primary = matchingProfiles[0];
    const passwordToSet = newPassword.length >= 6 ? newPassword : crypto.randomBytes(16).toString('hex');
    const userId = crypto.randomUUID();
    execute(
      `INSERT INTO users (id, name, email, phone, password_hash, role, is_active, phone_verified)
       VALUES (?, ?, ?, ?, ?, 'producer', 1, 1)`,
      [userId, primary.name, primary.email || null, phone, hashPassword(passwordToSet)]
    );
    execute(`UPDATE profiles SET user_id = ?, phone_verified = 1 WHERE phone = ?`, [userId, phone]);
    user = queryOne(`SELECT * FROM users WHERE id = ?`, [userId]);
  } else {
    if (newPassword.length >= 6) {
      execute(
        `UPDATE users SET password_hash = ?, phone_verified = 1, updated_at = datetime('now') WHERE id = ?`,
        [hashPassword(newPassword), user.id]
      );
    } else {
      execute(`UPDATE users SET phone_verified = 1 WHERE id = ?`, [user.id]);
    }
    execute(`UPDATE profiles SET user_id = COALESCE(user_id, ?), phone_verified = 1 WHERE phone = ?`, [
      user.id,
      phone,
    ]);
  }

  if (!user.is_active) {
    return res.status(403).json({ error: 'Account is deactivated.' });
  }

  const { rawToken } = createSession(user.id);
  setSessionCookie(res, rawToken);

  res.json({
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      phoneVerified: true,
    },
    profiles: matchingProfiles.map((p) => ({
      id: p.id,
      name: p.name,
      business_name: p.business_name,
      status: p.status,
      profile_type: p.profile_type,
    })),
  });
});

router.post('/change-password', requireAuth, (req, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }
  const user = queryOne(`SELECT * FROM users WHERE id = ?`, [req.user.id]);
  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  execute(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`, [
    hashPassword(newPassword),
    user.id,
  ]);
  res.json({ ok: true });
});

export default router;
