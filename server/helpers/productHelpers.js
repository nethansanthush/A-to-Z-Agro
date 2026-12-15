import { findMany, findOne } from '../db.js';
import { normalizePhone } from '../security.js';
import { computeProfileRatingStats } from './profileHelpers.js';
import { deleteStoredImage } from '../middleware/upload.js';
import { getProvinceForDistrict, getCanonicalDsDivision } from '../data/sriLankaLocations.js';

export async function hydrateProducts(rows) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const profileIds = Array.from(new Set(rows.map((r) => r.profile_id)));

  const [images, categories, profileRows, approvedComments, pendingEdits] = await Promise.all([
    findMany('product_images', {
      select: 'id,product_id,image_url,sort_order',
      inFilters: { product_id: ids },
      orderBy: [
        { col: 'sort_order', asc: true },
        { col: 'created_at', asc: true },
      ],
    }),
    findMany('categories', { select: 'slug,name_en,name_si,name_ta' }),
    findMany('profiles', {
      select: 'id,name,business_name,district,divisional_secretariat,village,profile_type,phone,status',
      inFilters: { id: profileIds },
    }),
    findMany('comments', {
      select: 'profile_id,rating',
      where: { status: 'approved' },
      inFilters: { profile_id: profileIds },
    }),
    findMany('product_edit_requests', {
      select: 'product_id',
      where: { status: 'pending' },
      inFilters: { product_id: ids },
    }),
  ]);

  const catMap = Object.fromEntries(categories.map((c) => [c.slug, c]));
  const profMap = Object.fromEntries(profileRows.map((p) => [p.id, p]));
  const ratingMap = computeProfileRatingStats(approvedComments);

  const pendingEditCounts = new Map();
  for (const r of pendingEdits) {
    pendingEditCounts.set(r.product_id, (pendingEditCounts.get(r.product_id) || 0) + 1);
  }

  const imageMap = new Map();
  for (const img of images) {
    if (!imageMap.has(img.product_id)) imageMap.set(img.product_id, []);
    imageMap.get(img.product_id).push(img);
  }

  return rows.map((row) => {
    const cat = catMap[row.category_slug] || null;
    const prof = profMap[row.profile_id] || null;
    const profRatings = ratingMap.get(row.profile_id);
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
      has_pending_edit: (pendingEditCounts.get(row.id) || 0) > 0,
      created_at: row.created_at,
      updated_at: row.updated_at,
      images: imageMap.get(row.id) || [],
      profile_name: prof?.name || '',
      profile_business_name: prof?.business_name || '',
      profile_province: getProvinceForDistrict(prof?.district),
      profile_district: prof?.district || '',
      profile_ds: getCanonicalDsDivision(prof?.district, prof?.divisional_secretariat) || prof?.divisional_secretariat || '',
      profile_town: prof?.village || '',
      profile_type: prof?.profile_type || 'farmer',
      profile_phone: prof?.phone || '',
      profile_status: prof?.status || 'pending',
      profile_avg_rating: profRatings?.avg_rating ?? null,
      profile_rating_count: profRatings?.rating_count ?? 0,
    };
  });
}

export async function hydrateSingleProduct(id) {
  const row = await findOne('products', { where: { id } });
  if (!row) return null;
  const [hydrated] = await hydrateProducts([row]);
  return hydrated || null;
}

export async function getOwnedProfilesForUser(user) {
  if (!user) return [];
  const phone = normalizePhone(user.phone || '');
  if (user.phoneVerified && phone) {
    return await findMany('profiles', {
      orFilters: [
        { col: 'user_id', op: 'eq', val: user.id },
        { col: 'phone', op: 'eq', val: phone },
      ],
      orderBy: [{ col: 'created_at', asc: false }],
    });
  }
  return await findMany('profiles', {
    where: { user_id: user.id },
    orderBy: [{ col: 'created_at', asc: false }],
  });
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

export async function deleteStoredUploadIfLocal(imageUrl) {
  await deleteStoredImage(imageUrl);
}
