export type Language = 'en' | 'si' | 'ta';

export type ProfileType = 'farmer' | 'entrepreneur' | 'organization';
export type ProfileStatus = 'pending' | 'approved' | 'rejected' | 'hidden';
export type OrderStatus = 'pending' | 'accepted' | 'processing' | 'completed' | 'cancelled';
export type ProductStatus = 'pending' | 'approved' | 'rejected' | 'hidden';
export type CultivationType = 'organic' | 'natural' | 'conventional';

export interface ProvinceItem {
  name_en: string;
  name_si: string;
  name_ta: string;
  districts: string[];
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  sort_order: number;
}

export interface ProductItem {
  id: string;
  profile_id: string;
  category_slug: string;
  category_name_en: string;
  category_name_si: string;
  category_name_ta?: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  unit: string;
  available_quantity: string;
  quantity_unit: string;
  cultivation_type: CultivationType;
  contact_order_info: string;
  status: ProductStatus;
  rejection_reason: string;
  reviewed_at: string | null;
  has_pending_edit?: boolean;
  created_at: string;
  updated_at: string;
  images: ProductImage[];
  profile_name?: string;
  profile_business_name?: string;
  profile_province?: string;
  profile_district?: string;
  profile_ds?: string;
  profile_town?: string;
  profile_type?: ProfileType;
  profile_phone?: string;
  profile_status?: ProfileStatus;
  profile_avg_rating?: number | null;
  profile_rating_count?: number;
}

export interface ProfileImage {
  id: string;
  profile_id: string;
  image_url: string;
  sort_order: number;
}

export interface CommentItem {
  id: string;
  profile_id?: string;
  visitor_name: string;
  visitor_phone?: string;
  rating: number | null;
  comment: string;
  order_id?: string | null;
  order_code?: string;
  is_verified_order?: number | boolean;
  status?: 'pending' | 'approved' | 'rejected' | 'hidden';
  moderation_note?: string;
  created_at: string;
  profile_name?: string;
  profile_business_name?: string;
}

export interface Profile {
  id: string;
  user_id?: string | null;
  profile_type: ProfileType;
  name: string;
  business_name: string;
  category_slug: string;
  category_name_en: string;
  category_name_si: string;
  category_name_ta?: string;
  is_agri_tourism: boolean;
  agri_tourism_services: string;
  village: string;
  province?: string;
  district: string;
  divisional_secretariat: string;
  town?: string;
  phone: string;
  email: string;
  description: string;
  products: string;
  services: string;
  external_link: string;
  external_link_type: '' | 'whatsapp' | 'facebook' | 'instagram' | 'website';
  status: ProfileStatus;
  rejection_reason: string;
  featured: boolean;
  phone_verified: boolean;
  created_at: string;
  updated_at: string;
  images: ProfileImage[];
  avg_rating: number | null;
  rating_count: number;
  comment_count: number;
  comments?: CommentItem[];
  ratingDistribution?: Record<number, number>;
  productsList?: ProductItem[];
}

export interface Category {
  id: string;
  slug: string;
  name_en: string;
  name_si: string;
  name_ta?: string;
  description_en: string;
  description_si: string;
  description_ta?: string;
  icon: string;
  sort_order: number;
  is_active: number | boolean;
}

export interface ProductEditRequestItem {
  id: string;
  product_id: string;
  profile_id: string;
  requested_changes: Record<string, unknown>;
  previous_snapshot: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected';
  review_note: string;
  created_at: string;
  reviewed_at: string | null;
  current_product_name?: string;
  profile_name?: string;
  profile_business_name?: string;
}

export interface Announcement {
  id: string;
  title: string;
  category: string;
  content: string;
  media_url: string;
  status: 'draft' | 'published' | 'unpublished';
  created_at: string;
  updated_at: string;
}

export interface Advertisement {
  id: string;
  title: string;
  category: string;
  video_url: string;
  description: string;
  status: 'draft' | 'published' | 'unpublished';
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_code: string;
  profile_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  product_or_service: string;
  quantity: string;
  required_date: string;
  delivery_location: string;
  message: string;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
  profile_name?: string;
  profile_business_name?: string;
  profile_phone?: string;
}

export interface MessageItem {
  id: string;
  message_type: 'profile_inquiry' | 'contact_form';
  profile_id: string | null;
  sender_name: string;
  sender_phone: string;
  sender_email: string;
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'resolved';
  created_at: string;
  profile_name?: string;
  profile_business_name?: string;
}

export interface NotificationItem {
  id: string;
  recipient_role: 'admin' | 'producer';
  recipient_profile_id: string | null;
  type: string;
  title: string;
  message: string;
  related_type: string;
  related_id: string;
  is_read: number | boolean;
  created_at: string;
}

export interface EditRequestItem {
  id: string;
  profile_id: string;
  requested_changes: Record<string, unknown>;
  previous_snapshot: Record<string, unknown>;
  verified_phone: string;
  status: 'pending' | 'approved' | 'rejected';
  review_note: string;
  created_at: string;
  reviewed_at: string | null;
  current_name?: string;
  current_business_name?: string;
  current_phone?: string;
}

export interface AuditLogItem {
  id: string;
  admin_id: string | null;
  admin_name?: string;
  admin_email?: string;
  action: string;
  target_type: string;
  target_id: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: 'admin' | 'producer' | 'customer';
  phoneVerified: boolean;
}

export interface AdminOverview {
  totalFarmers: number;
  totalEntrepreneurs: number;
  totalOrganizations: number;
  pendingRegistrations: number;
  pendingProducts: number;
  pendingProductEditRequests?: number;
  approvedProducts: number;
  pendingEditRequests: number;
  newComments: number;
  pendingOrders: number;
  newMessages: number;
  publishedAnnouncements: number;
  activeAdvertisements: number;
  unreadNotifications: number;
}
