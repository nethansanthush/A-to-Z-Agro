import crypto from 'node:crypto';
import { config } from './config.js';
import { findOne, insertRow, updateRows, parseDbTimestampMs } from './db.js';
import { generateOtpCode, generateToken, hashToken, normalizePhone } from './security.js';

const OTP_TTL_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

async function dispatchSms(phone, message) {
  if (config.smsProvider === 'notify_lk') {
    if (!config.notifyLk.userId || !config.notifyLk.apiKey) {
      throw new Error('Notify.lk credentials (NOTIFY_LK_USER_ID, NOTIFY_LK_API_KEY) are missing.');
    }
    const intlPhone = phone.startsWith('0') ? `94${phone.slice(1)}` : phone;
    const url = new URL('https://app.notify.lk/api/v1/send');
    url.searchParams.set('user_id', config.notifyLk.userId);
    url.searchParams.set('api_key', config.notifyLk.apiKey);
    url.searchParams.set('sender_id', config.notifyLk.senderId);
    url.searchParams.set('to', intlPhone);
    url.searchParams.set('message', message);

    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Notify.lk SMS dispatch failed with HTTP ${res.status}`);
    }
    return { delivered: true, provider: 'notify_lk' };
  }

  if (config.smsProvider === 'twilio') {
    if (!config.twilio.accountSid || !config.twilio.authToken || !config.twilio.fromNumber) {
      throw new Error('Twilio credentials are missing.');
    }
    const intlPhone = phone.startsWith('0') ? `+94${phone.slice(1)}` : `+${phone}`;
    const body = new URLSearchParams({
      To: intlPhone,
      From: config.twilio.fromNumber,
      Body: message,
    });
    const authHeader = Buffer.from(`${config.twilio.accountSid}:${config.twilio.authToken}`).toString('base64');
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${config.twilio.accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
      }
    );
    if (!res.ok) {
      throw new Error(`Twilio SMS dispatch failed with HTTP ${res.status}`);
    }
    return { delivered: true, provider: 'twilio' };
  }

  return { delivered: false, provider: 'disabled' };
}

export async function requestPhoneOtp({ rawPhone, purpose }) {
  const phone = normalizePhone(rawPhone);
  if (!phone) {
    return { ok: false, error: 'Invalid telephone number.' };
  }

  // Rate limit per phone: prevent spamming within 45 seconds
  const recent = await findOne('otp_verifications', {
    where: { phone, purpose },
    select: 'id,created_at',
    orderBy: [{ col: 'created_at', asc: false }],
  });
  if (recent) {
    const elapsedMs = Date.now() - parseDbTimestampMs(recent.created_at);
    if (elapsedMs < 45_000) {
      return { ok: false, error: 'Please wait 45 seconds before requesting another OTP.' };
    }
  }

  const code = generateOtpCode();
  const id = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60_000).toISOString();

  await insertRow('otp_verifications', {
    id,
    phone,
    purpose,
    code_hash: hashToken(`${phone}:${purpose}:${code}`),
    expires_at: expiresAt,
  });

  const smsText = `A to Z Agro verification code: ${code}. Valid for ${OTP_TTL_MINUTES} minutes. Do not share this code.`;
  const dispatchResult = await dispatchSms(phone, smsText);

  if (!dispatchResult.delivered) {
    console.info(`[OTP:${purpose}] Phone=${phone} Code=${code} (SMS_PROVIDER=${config.smsProvider})`);
  }

  const isDevTestingMode =
    !dispatchResult.delivered &&
    config.smsProvider === 'disabled' &&
    config.allowDevOtpPreview;

  return {
    ok: true,
    phone,
    expiresInMinutes: OTP_TTL_MINUTES,
    smsProviderConfigured: dispatchResult.delivered,
    provider: dispatchResult.provider,
    devTestingMode: isDevTestingMode,
    // Strictly never exposed when a live SMS provider is active or preview is disabled
    ...(isDevTestingMode ? { devOtpPreview: code } : {}),
  };
}

export async function verifyPhoneOtp({ rawPhone, purpose, code }) {
  const phone = normalizePhone(rawPhone);
  const cleanCode = String(code || '').trim();
  if (!phone || !/^\d{6}$/.test(cleanCode)) {
    return { ok: false, error: 'Please enter a valid 6-digit verification code.' };
  }

  const record = await findOne('otp_verifications', {
    where: { phone, purpose, verified: false, used: false },
    orderBy: [{ col: 'created_at', asc: false }],
  });

  if (!record) {
    return { ok: false, error: 'No active verification request found. Please request a new OTP.' };
  }

  if (parseDbTimestampMs(record.expires_at) < Date.now()) {
    return { ok: false, error: 'Verification code has expired. Please request a new OTP.' };
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    return { ok: false, error: 'Maximum verification attempts exceeded. Please request a new OTP.' };
  }

  const expectedHash = hashToken(`${phone}:${purpose}:${cleanCode}`);
  if (expectedHash !== record.code_hash) {
    await updateRows('otp_verifications', {
      where: { id: record.id },
      data: { attempts: (record.attempts || 0) + 1 },
    });
    return { ok: false, error: 'Incorrect verification code.' };
  }

  const verificationToken = generateToken(24);
  await updateRows('otp_verifications', {
    where: { id: record.id },
    data: {
      verified: true,
      verification_token_hash: hashToken(verificationToken),
    },
  });

  return {
    ok: true,
    phone,
    verificationToken,
  };
}

export async function consumeVerificationToken({ token, expectedPhone, purpose }) {
  if (!token) return false;
  const phone = normalizePhone(expectedPhone);
  const record = await findOne('otp_verifications', {
    where: {
      verification_token_hash: hashToken(token),
      purpose,
      verified: true,
      used: false,
    },
  });

  if (!record) return false;
  if (record.phone !== phone) return false;
  if (parseDbTimestampMs(record.expires_at) < Date.now()) return false;

  await updateRows('otp_verifications', {
    where: { id: record.id },
    data: { used: true },
  });
  return true;
}
