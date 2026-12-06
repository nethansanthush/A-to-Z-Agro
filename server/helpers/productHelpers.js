import fs from 'node:fs';
import path from 'node:path';
import { queryAll, queryOne } from '../db.js';
import { ROOT_DIR } from '../config.js';
import { normalizePhone } from '../security.js';

export function hydrateProducts(rows) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(',');

  const images = queryAll(
    `SELECT id, product_id, image_url, sort_order
     FROM product_images
     WHERE product_id IN (${placeholders})
     ORDER BY sort_order ASC, created_at ASC`,
    ids
  );

  const categories = queryAll(`SELECT slug, name_en, name_si, name_ta FROM categories`);
  const catMap = Object.fromEntries(categories.map((c) => [c.slug, c]));

  const profileIds = Array.from(new Set(rows.map((r) => r.profile_id)));
  const profPlaceholders = profileIds.map(() => '?').join(',');
  const profileRows = queryAll(
    `SELECT id, name, business_name, district, divisional_secretariat, profile_type, phone, status
     FROM profiles WHERE id IN (${profPlaceholders})`,
    profileIds
  );
  const profMap = Object.fromEntries(profileRows.map((p) => [p.id, p]));

  const ratingRows = queryAll(
    `SELECT profile_id,
            ROUND(AVG(rating), 1) AS avg_rating,
            COUNT(CASE WHEN rating IS NOT NULL THEN 1 END) AS rating_count
     FROM comments
     WHERE profile_id IN (${profPlaceholders}) AND status = 'approved'
     GROUP BY profile_id`,
    profileIds
  );
  const ratingMap = Object.fromEntries(ratingRows.map((r) => [r.profile_id, r]));

  const pendingEdits = queryAll(
    `SELECT product_id, COUNT(*) AS cnt
     FROM product_edit_requests
     WHERE product_id IN (${placeholders}) AND status = 'pending'
     GROUP BY product_id`,
    ids
  );
  const pendingEditMap = Object.fromEntries(pendingEdits.map((r) => [r.product_id, r.cnt]));

  const imageMap = new Map();
  for (const img of images) {
    if (!imageMap.has(img.product_id)) imageMap.set(img.product_id, []);
    imageMap.get(img.product_id).push(img);
  }

  return rows.map((row) => {
    const cat = catMap[row.category_slug] || null;
    const prof = profMap[row.profile_id] || null;
    return {
      id: row.id,
      profile_id: row.profile_id,
      category_slug: row.category_slug,
      category_name_en: cat?.name_en || row.category_slug,
      category_name_si: cat?.name_si || row.category_slug,
      category_name_ta: cat?.name_ta || cat?.name_en || row.category_slug,
      name: row.name,
      description: row.description,
      price: Number(row.price),
      currency: row.currency || 'LKR',
      unit: row.unit,
      available_quantity: row.available_quantity,
      quantity_unit: row.quantity_unit || row.unit,
      cultivation_type: row.cultivation_type,
      contact_order_info: row.contact_order_info,
      status: row.status,
      rejection_reason: row.rejection_reason,
      reviewed_at: row.reviewed_at,
      has_pending_edit: (pendingEditMap[row.id] || 0) > 0,
      created_at: row.created_at,
      updated_at: row.updated_at,
      images: imageMap.get(row.id) || [],
      profile_name: prof?.name || '',
      profile_business_name: prof?.business_name || '',
      profile_district: prof?.district || '',
      profile_ds: prof?.divisional_secretariat || '',
      profile_type: prof?.profile_type || 'farmer',
      profile_phone: prof?.phone || '',
      profile_status: prof?.status || 'pending',
      profile_avg_rating: ratingMap[row.profile_id]?.avg_rating ?? null,
      profile_rating_count: ratingMap[row.profile_id]?.rating_count ?? 0,
    };
  });
}

export function hydrateSingleProduct(id) {
  const row = queryOne(`SELECT * FROM products WHERE id = ?`, [id]);
  if (!row) return null;
  return hydrateProducts([row])[0];
}

export function getOwnedProfilesForUser(user) {
  if (!user) return [];
  const phone = normalizePhone(user.phone || '');
  return queryAll(
    `SELECT * FROM profiles
     WHERE user_id = ? OR (? = 1 AND ? != '' AND phone = ?)
     ORDER BY created_at DESC`,
    [user.id, user.phoneVerified ? 1 : 0, phone, phone]
  );
}

export function userOwnsProfile(user, profile) {
  if (!user || !profile) return false;
  if (user.role === 'admin') return true;
  if (profile.user_id && profile.user_id === user.id) return true;
  if (user.phoneVerified && user.phone && normalizePhone(profile.phone) === normalizePhone(user.phone)) {
    return true;
  }
  return false;
}

export function deleteStoredUploadIfLocal(imageUrl) {
  if (imageUrl && imageUrl.startsWith('/uploads/')) {
    const diskPath = path.join(ROOT_DIR, 'server', imageUrl);
    if (fs.existsSync(diskPath)) {
      try {
        fs.unlinkSync(diskPath);
      } catch {
        // ignore
      }
    }
  }
}
