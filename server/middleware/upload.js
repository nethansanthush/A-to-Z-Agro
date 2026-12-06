import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { config } from '../config.js';
import { validateImageMagicBytes } from '../security.js';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const EXT_MAP = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(config.uploadsDir, { recursive: true });
    cb(null, config.uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = EXT_MAP[file.mimetype] || '.img';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

export const uploadProfilePhotos = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per photo
    files: 3,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, and WebP images are permitted.'));
    }
    cb(null, true);
  },
}).array('photos', 3);

export function cleanupFiles(files = []) {
  for (const f of files) {
    if (f?.path && fs.existsSync(f.path)) {
      try {
        fs.unlinkSync(f.path);
      } catch {
        // ignore
      }
    }
  }
}

export function validateUploadedImages(files = []) {
  const validUrls = [];
  for (const f of files) {
    const detectedMime = validateImageMagicBytes(f.path);
    if (!detectedMime) {
      cleanupFiles(files);
      return { ok: false, error: 'Uploaded file failed image signature validation. Only valid JPG, PNG, or WebP images are allowed.' };
    }
    validUrls.push(`/uploads/${f.filename}`);
  }
  return { ok: true, urls: validUrls };
}
