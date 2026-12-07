import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { config, ROOT_DIR, getActiveStorageEngine } from '../config.js';
import { validateImageMagicBytesBuffer } from '../security.js';
import { ensurePublicBucket, uploadBufferToStorage, deleteStorageObject } from '../supabaseStorage.js';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const EXT_MAP = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

let bucketEnsured = false;

export const uploadProfilePhotos = multer({
  storage: multer.memoryStorage(),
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

/**
 * Validate uploaded image buffers synchronously before persisting to Supabase Storage or disk.
 */
export function validateUploadedImages(files = []) {
  const validated = [];
  for (const f of files) {
    const buffer = f.buffer || (f.path && fs.existsSync(f.path) ? fs.readFileSync(f.path) : null);
    const detectedMime = validateImageMagicBytesBuffer(buffer);
    if (!detectedMime) {
      cleanupFiles(files);
      return {
        ok: false,
        error: 'Uploaded file failed image signature validation. Only valid JPG, PNG, or WebP images are allowed.',
      };
    }
    validated.push({
      buffer,
      mimeType: detectedMime,
      ext: EXT_MAP[detectedMime] || '.jpg',
    });
  }
  return { ok: true, items: validated };
}

/**
 * Persist already-validated image buffers to Supabase Storage (atoz-agro-media) or local disk fallback.
 */
export async function persistUploadedImages(validatedItems = [], folder = 'profiles') {
  if (!validatedItems.length) return [];

  const engine = getActiveStorageEngine();
  if (engine === 'supabase') {
    if (!bucketEnsured) {
      await ensurePublicBucket();
      bucketEnsured = true;
    }
    const urls = [];
    try {
      for (const item of validatedItems) {
        const objectPath = `${folder}/${crypto.randomUUID()}${item.ext}`;
        const { publicUrl } = await uploadBufferToStorage({
          buffer: item.buffer,
          mimeType: item.mimeType,
          objectPath,
        });
        urls.push(publicUrl);
      }
      return urls;
    } catch (err) {
      await cleanupStoredUrls(urls);
      throw err;
    }
  }

  fs.mkdirSync(config.uploadsDir, { recursive: true });
  const urls = [];
  for (const item of validatedItems) {
    const filename = `${crypto.randomUUID()}${item.ext}`;
    const dest = path.join(config.uploadsDir, filename);
    fs.writeFileSync(dest, item.buffer);
    urls.push(`/uploads/${filename}`);
  }
  return urls;
}

/**
 * Delete a stored uploaded image from Supabase Storage or local /uploads directory.
 */
export async function deleteStoredImage(imageUrl) {
  if (!imageUrl) return;
  if (imageUrl.startsWith('/uploads/')) {
    const diskPath = path.join(ROOT_DIR, 'server', imageUrl);
    if (fs.existsSync(diskPath)) {
      try {
        fs.unlinkSync(diskPath);
      } catch {
        // ignore
      }
    }
    return;
  }
  try {
    await deleteStorageObject(imageUrl);
  } catch {
    // ignore cleanup errors
  }
}

export async function cleanupStoredUrls(urls = []) {
  for (const url of urls) {
    await deleteStoredImage(url);
  }
}
