import { queryAll, queryOne } from '../db.js';

export function hydrateProfiles(rows) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(',');

  const images = queryAll(
    `SELECT id, profile_id, image_url, sort_order
     FROM profile_images
     WHERE profile_id IN (${placeholders})
     ORDER BY sort_order ASC, created_at ASC`,
    ids
  );

  const ratings = queryAll(
    `SELECT profile_id,
            ROUND(AVG(rating), 1) AS avg_rating,
            COUNT(CASE WHEN rating IS NOT NULL THEN 1 END) AS rating_count,
            COUNT(*) AS comment_count
     FROM comments
     WHERE profile_id IN (${placeholders}) AND status = 'approved'
     GROUP BY profile_id`,
    ids
  );

  const categories = queryAll(`SELECT slug, name_en, name_si, name_ta FROM categories`);
  const catMap = Object.fromEntries(categories.map((c) => [c.slug, c]));

  const imageMap = new Map();
  for (const img of images) {
    if (!imageMap.has(img.profile_id)) imageMap.set(img.profile_id, []);
    imageMap.get(img.profile_id).push(img);
  }

  const ratingMap = new Map(ratings.map((r) => [r.profile_id, r]));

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
      district: row.district,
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

export function hydrateSingleProfile(id) {
  const row = queryOne(`SELECT * FROM profiles WHERE id = ?`, [id]);
  if (!row) return null;
  return hydrateProfiles([row])[0];
}
