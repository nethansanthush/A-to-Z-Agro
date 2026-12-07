import { config } from './config.js';

/**
 * Return true when Supabase Storage credentials are configured in environment variables.
 */
export function isSupabaseStorageConfigured() {
  return Boolean(
    config.supabase.url &&
    config.supabase.serviceRoleKey &&
    config.supabase.storageBucket
  );
}

function authHeaders(extra = {}) {
  return {
    Authorization: `Bearer ${config.supabase.serviceRoleKey}`,
    apikey: config.supabase.serviceRoleKey,
    ...extra,
  };
}

/**
 * Build the public object URL for a file stored inside the configured Supabase Storage bucket.
 */
export function getPublicStorageUrl(objectPath) {
  const cleanPath = String(objectPath || '').replace(/^\/+/, '');
  return `${config.supabase.url}/storage/v1/object/public/${config.supabase.storageBucket}/${cleanPath}`;
}

/**
 * Extract the bucket-relative object path from a Supabase Storage public URL, or null if external/local.
 */
export function extractStorageObjectPath(imageUrl) {
  if (!imageUrl || !config.supabase.url) return null;
  const prefix = `${config.supabase.url}/storage/v1/object/public/${config.supabase.storageBucket}/`;
  if (!imageUrl.startsWith(prefix)) return null;
  return decodeURIComponent(imageUrl.slice(prefix.length));
}

/**
 * Ensure the configured Supabase Storage bucket exists and is readable as a public media bucket.
 */
export async function ensurePublicBucket() {
  if (!isSupabaseStorageConfigured()) {
    throw new Error('Supabase Storage credentials (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) are missing.');
  }

  const bucket = config.supabase.storageBucket;
  const checkRes = await fetch(`${config.supabase.url}/storage/v1/bucket/${encodeURIComponent(bucket)}`, {
    headers: authHeaders(),
  });
  if (checkRes.ok) {
    return await checkRes.json();
  }

  const createRes = await fetch(`${config.supabase.url}/storage/v1/bucket`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      id: bucket,
      name: bucket,
      public: true,
      file_size_limit: 5 * 1024 * 1024,
      allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp'],
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to create Supabase Storage bucket "${bucket}" (${createRes.status}): ${errText}`);
  }
  return await createRes.json();
}

/**
 * Upload an in-memory image buffer to Supabase Storage and return its public HTTPS URL.
 */
export async function uploadBufferToStorage({ buffer, mimeType, objectPath }) {
  if (!isSupabaseStorageConfigured()) {
    throw new Error('Supabase Storage credentials are not configured.');
  }

  const bucket = config.supabase.storageBucket;
  const cleanPath = String(objectPath || '').replace(/^\/+/, '');
  const encodedPath = cleanPath.split('/').map(encodeURIComponent).join('/');
  const res = await fetch(`${config.supabase.url}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`, {
    method: 'POST',
    headers: authHeaders({
      'Content-Type': mimeType || 'application/octet-stream',
      'x-upsert': 'true',
      'cache-control': '31536000',
    }),
    body: buffer,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase Storage upload failed (${res.status}): ${errText}`);
  }

  return {
    objectPath: cleanPath,
    publicUrl: getPublicStorageUrl(cleanPath),
  };
}

/**
 * Delete a Supabase Storage object by its public URL (best-effort; ignores non-bucket URLs).
 */
export async function deleteStorageObject(imageUrl) {
  if (!isSupabaseStorageConfigured()) return false;
  const objectPath = extractStorageObjectPath(imageUrl);
  if (!objectPath) return false;

  const bucket = config.supabase.storageBucket;
  const res = await fetch(`${config.supabase.url}/storage/v1/object/${encodeURIComponent(bucket)}`, {
    method: 'DELETE',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ prefixes: [objectPath] }),
  });

  return res.ok;
}
