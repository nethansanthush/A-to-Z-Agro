-- ============================================================================
-- A to Z Agro — Production PostgreSQL / Supabase Relational Schema & RLS
-- Vision: Creating a Sustainable Agriculture World
-- Aligned 1:1 with all 18 tables in server/db.js (preserving existing text & UUID IDs)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. USERS
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'producer' CHECK (role IN ('admin', 'producer', 'customer')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. SESSIONS
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- 3. PHONE OTP VERIFICATIONS
CREATE TABLE IF NOT EXISTS otp_verifications (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  phone TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('registration', 'profile_edit', 'portal_login')),
  code_hash TEXT NOT NULL,
  verification_token_hash TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  used BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_phone_purpose ON otp_verifications(phone, purpose);

-- 4. CATEGORIES (Expandable, trilingual EN/SI/TA)
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  slug TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_si TEXT NOT NULL,
  name_ta TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  description_si TEXT NOT NULL DEFAULT '',
  description_ta TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'sprout',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. PROFILES (Farmers, Entrepreneurs, Organizations, Agri Tourism)
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  profile_type TEXT NOT NULL CHECK (profile_type IN ('farmer', 'entrepreneur', 'organization')),
  name TEXT NOT NULL,
  business_name TEXT NOT NULL DEFAULT '',
  category_slug TEXT REFERENCES categories(slug) ON UPDATE CASCADE,
  is_agri_tourism BOOLEAN NOT NULL DEFAULT FALSE,
  agri_tourism_services TEXT NOT NULL DEFAULT '',
  village TEXT NOT NULL,
  district TEXT NOT NULL,
  divisional_secretariat TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  products TEXT NOT NULL DEFAULT '',
  services TEXT NOT NULL DEFAULT '',
  external_link TEXT NOT NULL DEFAULT '',
  external_link_type TEXT NOT NULL DEFAULT '' CHECK (external_link_type IN ('', 'whatsapp', 'facebook', 'instagram', 'website')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'hidden')),
  rejection_reason TEXT NOT NULL DEFAULT '',
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_status ON profiles(status);
CREATE INDEX IF NOT EXISTS idx_profiles_district ON profiles(district);
CREATE INDEX IF NOT EXISTS idx_profiles_type ON profiles(profile_type);
CREATE INDEX IF NOT EXISTS idx_profiles_category ON profiles(category_slug);

-- 6. PROFILE IMAGES (Up to 3 per profile)
CREATE TABLE IF NOT EXISTS profile_images (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. PROFILE EDIT REQUESTS (Never overwrites live profile until approved)
CREATE TABLE IF NOT EXISTS profile_edit_requests (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  requested_changes JSONB NOT NULL,
  previous_snapshot JSONB NOT NULL,
  verified_phone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  review_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL
);

-- 8. PROFILE UPDATE HISTORY
CREATE TABLE IF NOT EXISTS profile_update_history (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  edit_request_id TEXT REFERENCES profile_edit_requests(id) ON DELETE SET NULL,
  changed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  previous_data JSONB NOT NULL,
  new_data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. ORDERS / SERVICE REQUESTS (Created before comments so comments.order_id FK resolves)
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  order_code TEXT UNIQUE NOT NULL,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL DEFAULT '',
  product_or_service TEXT NOT NULL,
  quantity TEXT NOT NULL,
  required_date TEXT NOT NULL,
  delivery_location TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'processing', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_profile ON orders(profile_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

-- 10. COMMENTS & REVIEWS (Moderated before public display)
CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  visitor_name TEXT NOT NULL,
  visitor_phone TEXT NOT NULL DEFAULT '',
  rating INTEGER CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
  comment TEXT NOT NULL,
  order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
  order_code TEXT NOT NULL DEFAULT '',
  is_verified_order BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'hidden')),
  moderation_note TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_profile_status ON comments(profile_id, status);

-- 11. CUSTOMER INQUIRIES & CONTACT MESSAGES
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  message_type TEXT NOT NULL DEFAULT 'profile_inquiry' CHECK (message_type IN ('profile_inquiry', 'contact_form')),
  profile_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  sender_name TEXT NOT NULL,
  sender_phone TEXT NOT NULL,
  sender_email TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. ANNOUNCEMENTS
CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'agriculture_notice',
  content TEXT NOT NULL,
  media_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'unpublished')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. VIDEO ADVERTISEMENTS
CREATE TABLE IF NOT EXISTS advertisements (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'promotional',
  video_url TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'unpublished')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  recipient_role TEXT NOT NULL CHECK (recipient_role IN ('admin', 'producer')),
  recipient_profile_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  related_type TEXT NOT NULL DEFAULT '',
  related_id TEXT NOT NULL DEFAULT '',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_role ON notifications(recipient_role, is_read);

-- 15. AUDIT LOGS
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  admin_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. PRODUCTS & PRODUCT IMAGES (Farmer Product Management)
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  category_slug TEXT NOT NULL REFERENCES categories(slug) ON UPDATE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
  currency TEXT NOT NULL DEFAULT 'LKR',
  unit TEXT NOT NULL,
  available_quantity TEXT NOT NULL,
  quantity_unit TEXT NOT NULL DEFAULT '',
  cultivation_type TEXT NOT NULL DEFAULT 'natural' CHECK (cultivation_type IN ('organic', 'natural', 'conventional')),
  contact_order_info TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'hidden')),
  rejection_reason TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_profile_status ON products(profile_id, status);
CREATE INDEX IF NOT EXISTS idx_products_category_status ON products(category_slug, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_unique_name_per_profile ON products(profile_id, lower(btrim(name)));

-- 17. PRODUCT IMAGES
CREATE TABLE IF NOT EXISTS product_images (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. PRODUCT EDIT REQUESTS (Non-destructive moderation for approved products)
CREATE TABLE IF NOT EXISTS product_edit_requests (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  requested_changes JSONB NOT NULL,
  previous_snapshot JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  review_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_product_edit_requests_status ON product_edit_requests(status, product_id);

-- 19. EXPANDABLE RECOGNIZED TOWNS / LOCALITIES (Optional additive lookup)
CREATE TABLE IF NOT EXISTS location_towns (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  province TEXT NOT NULL,
  district TEXT NOT NULL,
  ds_division TEXT NOT NULL,
  town_name TEXT NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_location_towns_ds ON location_towns(district, ds_division);
CREATE UNIQUE INDEX IF NOT EXISTS idx_location_towns_unique ON location_towns(district, ds_division, lower(btrim(town_name)));

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES (Locks Supabase Data API anon access safely)
-- Express backend uses server-side DATABASE_URL over TLS.
-- ============================================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE otp_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_edit_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_update_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE advertisements ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_edit_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE location_towns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads verified towns" ON location_towns;
CREATE POLICY "Public reads verified towns" ON location_towns FOR SELECT USING (is_verified = TRUE);

DROP POLICY IF EXISTS "Public reads active categories" ON categories;
CREATE POLICY "Public reads active categories" ON categories FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public reads approved profiles" ON profiles;
CREATE POLICY "Public reads approved profiles" ON profiles FOR SELECT USING (status = 'approved');

DROP POLICY IF EXISTS "Public reads approved profile images" ON profile_images;
CREATE POLICY "Public reads approved profile images" ON profile_images
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = profile_images.profile_id AND p.status = 'approved')
  );

DROP POLICY IF EXISTS "Public reads approved products" ON products;
CREATE POLICY "Public reads approved products" ON products FOR SELECT USING (status = 'approved');

DROP POLICY IF EXISTS "Public reads approved product images" ON product_images;
CREATE POLICY "Public reads approved product images" ON product_images
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM products pr WHERE pr.id = product_images.product_id AND pr.status = 'approved')
  );

DROP POLICY IF EXISTS "Public reads approved comments" ON comments;
CREATE POLICY "Public reads approved comments" ON comments FOR SELECT USING (status = 'approved');

DROP POLICY IF EXISTS "Public reads published announcements" ON announcements;
CREATE POLICY "Public reads published announcements" ON announcements FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS "Public reads published ads" ON advertisements;
CREATE POLICY "Public reads published ads" ON advertisements FOR SELECT USING (status = 'published');

-- Refresh PostgREST schema cache so /rest/v1/ detects all tables immediately
NOTIFY pgrst, 'reload schema';
