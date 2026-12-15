import { findMany, findOne } from '../db.js';
import { getProvinceForDistrict } from '../data/sriLankaLocations.js';

export function computeProfileRatingStats(approvedComments = []) {
  const statsMap = new Map();
  for (const c of approvedComments) {
    let entry = statsMap.get(c.profile_id);
    if (!entry) {
      entry = { sum: 0, ratingCount: 0, commentCount: 0 };
      statsMap.set(c.profile_id, entry);
    }
    entry.commentCount += 1;
    if (c.rating !== null && c.rating !== undefined) {
      entry.sum += Number(c.rating);
      entry.ratingCount += 1;
    }
  }

  const result = new Map();
  for (const [profileId, entry] of statsMap.entries()) {
    result.set(profileId, {
      avg_rating: entry.ratingCount > 0 ? Math.round((entry.sum / entry.ratingCount) * 10) / 10 : null,
      rating_count: entry.ratingCount,
      comment_count: entry.commentCount,
    });
  }
  return result;
}

export async function hydrateProfiles(rows) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);

  const [images, approvedComments, categories] = await Promise.all([
    findMany('profile_images', {
      select: 'id,profile_id,image_url,sort_order',
      inFilters: { profile_id: ids },
      orderBy: [
        { col: 'sort_order', asc: true },
        { col: 'created_at', asc: true },
      ],
    }),
    findMany('comments', {
      select: 'profile_id,rating',
      where: { status: 'approved' },
      inFilters: { profile_id: ids },
    }),
    findMany('categories', { select: 'slug,name_en,name_si,name_ta' }),
  ]);

  const catMap = Object.fromEntries(categories.map((c) => [c.slug, c]));
  const imageMap = new Map();
  for (const img of images) {
    if (!imageMap.has(img.profile_id)) imageMap.set(img.profile_id, []);
    imageMap.get(img.profile_id).push(img);
  }
  const ratingMap = computeProfileRatingStats(approvedComments);

  return rows.map((row) => {
    const rStats = ratingMap.get(row.id);
    const cat = catMap[row.category_slug] || null;
    return {
      id: row.id,
      user_id: row.user_id,
      profile_type: row.profile_type,
      name: row.name,
      business_name: row.business_name,
      category_slug: row.category_slug,
      category_name_en: cat?.name_en || row.category_slug || '',
      category_name_si: cat?.name_si || row.category_slug || '',
      category_name_ta: cat?.name_ta || cat?.name_en || row.category_slug || '',
      is_agri_tourism: Boolean(row.is_agri_tourism),
      agri_tourism_services: row.agri_tourism_services,
      village: row.village,
      town: row.village,
      district: row.district,
      province: getProvinceForDistrict(row.district),
      divisional_secretariat: row.divisional_secretariat,
      phone: row.phone,
      email: row.email,
      description: row.description,
      products: row.products,
      services: row.services,
      external_link: row.external_link,
      external_link_type: row.external_link_type,
      status: row.status,
      rejection_reason: row.rejection_reason,
      featured: Boolean(row.featured),
      phone_verified: Boolean(row.phone_verified),
      created_at: row.created_at,
      updated_at: row.updated_at,
      images: imageMap.get(row.id) || [],
      avg_rating: rStats?.avg_rating ?? null,
      rating_count: rStats?.rating_count ?? 0,
      comment_count: rStats?.comment_count ?? 0,
    };
  });
}

export async function hydrateSingleProfile(id) {
  const row = await findOne('profiles', { where: { id } });
  if (!row) return null;
  const [hydrated] = await hydrateProfiles([row]);
  return hydrated || null;
}
