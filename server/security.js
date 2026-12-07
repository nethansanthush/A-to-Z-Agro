import crypto from 'node:crypto';
import fs from 'node:fs';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!password || !storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const expectedBuffer = Buffer.from(keyHex, 'hex');
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  if (expectedBuffer.length !== derivedBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, derivedBuffer);
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function generateToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function normalizePhone(rawPhone) {
  if (!rawPhone) return '';
  let digits = String(rawPhone).replace(/[^\d+]/g, '');
  if (digits.startsWith('+94')) {
    digits = '0' + digits.slice(3);
  } else if (digits.startsWith('94') && digits.length >= 11) {
    digits = '0' + digits.slice(2);
  }
  return digits.replace(/\+/g, '');
}

export function isValidSriLankanOrIntlPhone(rawPhone) {
  const normalized = normalizePhone(rawPhone);
  return /^0\d{9}$/.test(normalized) || /^\d{9,15}$/.test(normalized);
}

export function isValidEmail(email) {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
}

export function sanitizeExternalLink(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { valid: true, url: '', type: '' };

  let normalized = trimmed;
  if (/^\+?[\d\s-]{9,15}$/.test(trimmed)) {
    const cleanNum = trimmed.replace(/[^\d]/g, '');
    normalized = `https://wa.me/${cleanNum.startsWith('0') ? '94' + cleanNum.slice(1) : cleanNum}`;
  } else if (!/^https?:\/\//i.test(trimmed)) {
    normalized = `https://${trimmed}`;
  }

  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    return { valid: false, error: 'Invalid external URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only http:// or https:// external links are permitted.' };
  }

  const host = parsed.hostname.toLowerCase();
  let linkType = 'website';
  if (host.includes('wa.me') || host.includes('whatsapp.com')) linkType = 'whatsapp';
  else if (host.includes('facebook.com') || host.includes('fb.com')) linkType = 'facebook';
  else if (host.includes('instagram.com')) linkType = 'instagram';

  return { valid: true, url: parsed.toString(), type: linkType };
}

export function validateImageMagicBytesBuffer(buffer) {
  if (!buffer || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function validateImageMagicBytes(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buffer, 0, 16, 0);
    fs.closeSync(fd);
    if (bytesRead < 12) return null;
    return validateImageMagicBytesBuffer(buffer);
  } catch {
    return null;
  }
}

export function cleanText(value, maxLen = 2000) {
  return String(value ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLen);
}
