-- ============================================================================
-- A to Z Agro — Non-destructive PostgreSQL GRANT Permissions for service_role
-- Preserves all existing 18 tables, data, and RLS policies.
-- Run once in Supabase Dashboard -> SQL Editor -> New query.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.users,
  public.sessions,
  public.otp_verifications,
  public.categories,
  public.profiles,
  public.profile_images,
  public.profile_edit_requests,
  public.profile_update_history,
  public.orders,
  public.comments,
  public.messages,
  public.announcements,
  public.advertisements,
  public.notifications,
  public.audit_logs,
  public.products,
  public.product_images,
  public.product_edit_requests
TO service_role;

GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;

NOTIFY pgrst, 'reload schema';
