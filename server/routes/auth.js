import express from 'express';
import crypto from 'node:crypto';
import { findOne, findMany, insertRow, updateRows, deleteRows } from '../db.js';
import { hashPassword, verifyPassword, normalizePhone, cleanText } from '../security.js';
import { createSession, setSessionCookie, clearSessionCookie, requireAuth } from '../middleware/auth.js';
import { consumeVerificationToken } from '../otpService.js';
import { getOwnedProfilesForUser } from '../helpers/productHelpers.js';

const router = express.Router();
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const identifier = cleanText(req.body?.identifier || req.body?.email || '', 150);
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/phone and password are required.' });
    }

    const normalizedEmail = identifier.toLowerCase();
    const normalizedPhone = normalizePhone(identifier);

    const orFilters = [{ col: 'email', op: 'lowerEq', val: normalizedEmail }];
    if (normalizedPhone) {
      orFilters.push({ col: 'phone', op: 'eq', val: normalizedPhone });
    }

    const user = await findOne('users', { orFilters });

    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    if (!user.is_active) {
      return res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
    }

    const { rawToken } = await createSession(user.id);
    setSessionCookie(res, rawToken);

    const profiles = await findMany('profiles', {
      select: 'id,name,business_name,status,profile_type',
      where: { user_id: user.id },
    });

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
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    if (req.user?.sessionId) {
      await deleteRows('sessions', { where: { id: req.user.sessionId } });
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  })
);

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    if (!req.user) {
      return res.json({ authenticated: false, user: null, profiles: [] });
    }
    const owned = await getOwnedProfilesForUser(req.user);
    const profiles = owned.map((p) => ({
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
  })
);

// Producer portal password setup / reset using verified Phone OTP
router.post(
  '/producer-otp-login',
  asyncHandler(async (req, res) => {
    const phone = normalizePhone(req.body?.phone);
    const verificationToken = cleanText(req.body?.verificationToken, 200);
    const newPassword = req.body?.newPassword ? String(req.body.newPassword) : '';

    if (!phone || !verificationToken) {
      return res.status(400).json({ error: 'Verified phone OTP token is required.' });
    }

    const valid = await consumeVerificationToken({
      token: verificationToken,
      expectedPhone: phone,
      purpose: 'portal_login',
    });

    if (!valid) {
      return res.status(403).json({ error: 'Invalid or expired phone verification token.' });
    }

    const matchingProfiles = await findMany('profiles', { where: { phone } });
    if (!matchingProfiles.length) {
      return res.status(404).json({ error: 'No registered farmer or business profile found for this phone number.' });
    }

    let user = await findOne('users', { where: { phone } });
    if (!user) {
      const primary = matchingProfiles[0];
      const passwordToSet = newPassword.length >= 6 ? newPassword : crypto.randomBytes(16).toString('hex');
      const userId = crypto.randomUUID();
      await insertRow('users', {
        id: userId,
        name: primary.name,
        email: primary.email || null,
        phone,
        password_hash: hashPassword(passwordToSet),
        role: 'producer',
        is_active: true,
        phone_verified: true,
      });
      await updateRows('profiles', {
        where: { phone },
        data: { user_id: userId, phone_verified: true, updated_at: new Date().toISOString() },
      });
      user = await findOne('users', { where: { id: userId } });
    } else {
      const userPatch =
        newPassword.length >= 6
          ? { password_hash: hashPassword(newPassword), phone_verified: true, updated_at: new Date().toISOString() }
          : { phone_verified: true, updated_at: new Date().toISOString() };
      await updateRows('users', { where: { id: user.id }, data: userPatch });

      for (const mp of matchingProfiles) {
        await updateRows('profiles', {
          where: { id: mp.id },
          data: { user_id: mp.user_id || user.id, phone_verified: true },
        });
      }
    }

    if (!user.is_active) {
      return res.status(403).json({ error: 'Account is deactivated.' });
    }

    const { rawToken } = await createSession(user.id);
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
  })
);

router.post(
  '/change-password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }
    const user = await findOne('users', { where: { id: req.user.id } });
    if (!user || !verifyPassword(currentPassword, user.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    await updateRows('users', {
      where: { id: user.id },
      data: { password_hash: hashPassword(newPassword), updated_at: new Date().toISOString() },
    });
    res.json({ ok: true });
  })
);

export default router;
