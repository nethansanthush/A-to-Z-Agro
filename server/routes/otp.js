import express from 'express';
import { requestPhoneOtp, verifyPhoneOtp } from '../otpService.js';
import { isValidSriLankanOrIntlPhone, cleanText, normalizePhone } from '../security.js';
import { findOne } from '../db.js';

const router = express.Router();
const ALLOWED_PURPOSES = new Set(['registration', 'profile_edit', 'portal_login']);

router.post('/request', async (req, res, next) => {
  try {
    const rawPhone = cleanText(req.body?.phone, 30);
    const purpose = cleanText(req.body?.purpose || 'profile_edit', 30);
    const profileId = cleanText(req.body?.profileId || '', 80);

    if (!ALLOWED_PURPOSES.has(purpose)) {
      return res.status(400).json({ error: 'Invalid OTP verification purpose.' });
    }
    if (!isValidSriLankanOrIntlPhone(rawPhone)) {
      return res.status(400).json({ error: 'Please enter a valid Sri Lankan or international telephone number.' });
    }

    const normalized = normalizePhone(rawPhone);

    // If editing a specific profile, ensure the phone actually matches the registered profile phone!
    if (purpose === 'profile_edit' && profileId) {
      const profile = await findOne('profiles', { where: { id: profileId }, select: 'id,phone' });
      if (!profile) {
        return res.status(404).json({ error: 'Profile not found.' });
      }
      if (normalizePhone(profile.phone) !== normalized) {
        return res.status(403).json({
          error: 'The telephone number entered does not match the registered telephone number for this profile.',
        });
      }
    }

    const result = await requestPhoneOtp({ rawPhone: normalized, purpose });
    if (!result.ok) {
      return res.status(429).json({ error: result.error });
    }
    res.json(result);
  } catch (err) {
    console.error('OTP request error:', err);
    res.status(500).json({ error: 'Unable to dispatch verification code.' });
  }
});

router.post('/verify', async (req, res, next) => {
  try {
    const rawPhone = cleanText(req.body?.phone, 30);
    const purpose = cleanText(req.body?.purpose || 'profile_edit', 30);
    const code = cleanText(req.body?.code, 10);

    if (!ALLOWED_PURPOSES.has(purpose)) {
      return res.status(400).json({ error: 'Invalid verification purpose.' });
    }

    const result = await verifyPhoneOtp({ rawPhone, purpose, code });
    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
