import { useEffect, useState, useCallback } from 'react';
import { Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Bell,
  Users,
  FileEdit,
  MessageSquare,
  ShoppingBag,
  Mail,
  Megaphone,
  Video,
  Tags,
  History,
  LogOut,
  Check,
  X,
  Trash2,
  Star,
  EyeOff,
  Plus,
  Edit3,
  ShieldCheck,
  Package,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { apiRequest } from '../lib/api';
import { ConfirmModal } from '../components/ConfirmModal';
import type {
  AdminOverview,
  Advertisement,
  Announcement,
  AuditLogItem,
  Category,
  CommentItem,
  EditRequestItem,
  MessageItem,
  NotificationItem,
  OrderItem,
  OrderStatus,
  ProductEditRequestItem,
  ProductItem,
  Profile,
} from '../types';

type AdminTab =
  | 'overview'
  | 'notifications'
  | 'registrations'
  | 'profiles'
  | 'products'
  | 'edit_requests'
  | 'comments'
  | 'orders'
  | 'messages'
  | 'announcements'
  | 'advertisements'
  | 'categories'
  | 'users'
  | 'audit';

interface AdminUserRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string;
  is_active: number;
  phone_verified: number;
  profile_count: number;
  created_at: string;
}

export function AdminDashboardPage() {
  const { user, authLoading, logout, refreshCategories } = useApp();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profileFilter, setProfileFilter] = useState<{ status: string; type: string; q: string }>({
    status: '',
    type: '',
    q: '',
  });
  const [editRequests, setEditRequests] = useState<EditRequestItem[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [advertisements, setAdvertisements] = useState<Advertisement[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [productEditRequests, setProductEditRequests] = useState<ProductEditRequestItem[]>([]);
  const [productStatusFilter, setProductStatusFilter] = useState('');
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Forms for announcements, ads, categories, and direct profile edit
  const [annForm, setAnnForm] = useState({ id: '', title: '', category: 'agriculture_notice', content: '', status: 'published' });
  const [adForm, setAdForm] = useState({ id: '', title: '', category: 'promotional', video_url: '', description: '', status: 'published' });
  const [catForm, setCatForm] = useState({ name_en: '', name_si: '', description_en: '' });
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
  const [commentStatusFilter, setCommentStatusFilter] = useState('');
  const [rejectModal, setRejectModal] = useState<{
    targetType: 'profile' | 'product' | 'review';
    targetId: string;
    reason: string;
  } | null>(null);
  const [statusBanner, setStatusBanner] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [ov, notifs, profs, prods, prodEdits, edits, comms, ords, msgs, anns, ads, cats, usrs, logs] =
        await Promise.all([
          apiRequest<AdminOverview>('/api/admin/overview'),
          apiRequest<NotificationItem[]>('/api/admin/notifications'),
          apiRequest<Profile[]>('/api/admin/profiles'),
          apiRequest<ProductItem[]>('/api/admin/products'),
          apiRequest<ProductEditRequestItem[]>('/api/admin/product-edit-requests'),
          apiRequest<EditRequestItem[]>('/api/admin/edit-requests'),
          apiRequest<CommentItem[]>('/api/admin/comments'),
          apiRequest<OrderItem[]>('/api/admin/orders'),
          apiRequest<MessageItem[]>('/api/admin/messages'),
          apiRequest<Announcement[]>('/api/admin/announcements'),
          apiRequest<Advertisement[]>('/api/admin/advertisements'),
          apiRequest<Category[]>('/api/admin/categories'),
          apiRequest<AdminUserRow[]>('/api/admin/users'),
          apiRequest<AuditLogItem[]>('/api/admin/audit-logs'),
        ]);
      setOverview(ov);
      setNotifications(notifs);
      setProfiles(profs);
      setProducts(prods);
      setProductEditRequests(prodEdits);
      setEditRequests(edits);
      setComments(comms);
      setOrders(ords);
      setMessages(msgs);
      setAnnouncements(anns);
      setAdvertisements(ads);
      setCategories(cats);
      setUsers(usrs);
      setAuditLogs(logs);
    } catch {
      // handled by auth guard
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAll();
    }
  }, [user, loadAll]);

  if (authLoading) {
    return <div className="py-16 text-center text-[#55695c]">Verifying administrator session...</div>;
  }
  if (!user || user.role !== 'admin') {
    return <Navigate to="/admin/login" replace />;
  }

  function flash(msg: string) {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(''), 4000);
  }

  async function updateProfileStatus(id: string, status: string, reason = '') {
    await apiRequest(`/api/admin/profiles/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
    flash(`Profile marked as ${status}.`);
    await loadAll();
  }

  async function toggleFeatured(id: string) {
    await apiRequest(`/api/admin/profiles/${id}/featured`, { method: 'PATCH', body: JSON.stringify({}) });
    await loadAll();
  }

  function promptDeleteProfile(profile: Profile) {
    setConfirmState({
      open: true,
      title: 'Delete Profile Permanently',
      message: 'Are you sure you want to permanently delete this profile?',
      onConfirm: async () => {
        await apiRequest(`/api/admin/profiles/${profile.id}`, { method: 'DELETE' });
        setConfirmState(null);
        flash('Profile permanently deleted.');
        await loadAll();
      },
    });
  }

  async function handleSaveProfileEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProfile) return;
    await apiRequest(`/api/admin/profiles/${editingProfile.id}`, {
      method: 'PUT',
      body: JSON.stringify(editingProfile),
    });
    setEditingProfile(null);
    flash('Profile updated.');
    await loadAll();
  }

  async function reviewEditRequest(id: string, decision: 'approved' | 'rejected') {
    await apiRequest(`/api/admin/edit-requests/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision }),
    });
    flash(`Edit request ${decision}.`);
    await loadAll();
  }

  async function updateCommentStatus(id: string, status: string, moderationNote = '') {
    await apiRequest(`/api/admin/comments/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, moderationNote }),
    });
    flash(`Review ${status}.`);
    await loadAll();
  }

  function promptDeleteComment(id: string) {
    setConfirmState({
      open: true,
      title: 'Delete Comment',
      message: 'Are you sure you want to permanently delete this comment?',
      onConfirm: async () => {
        await apiRequest(`/api/admin/comments/${id}`, { method: 'DELETE' });
        setConfirmState(null);
        flash('Comment deleted.');
        await loadAll();
      },
    });
  }

  async function updateOrderStatus(id: string, status: OrderStatus) {
    await apiRequest(`/api/admin/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    flash(`Order status updated to ${status}.`);
    await loadAll();
  }

  async function updateMessageStatus(id: string, status: string) {
    await apiRequest(`/api/admin/messages/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadAll();
  }

  async function handleSaveAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (annForm.id) {
      await apiRequest(`/api/admin/announcements/${annForm.id}`, {
        method: 'PUT',
        body: JSON.stringify(annForm),
      });
      flash('Announcement updated.');
    } else {
      await apiRequest('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify(annForm),
      });
      flash('Announcement created.');
    }
    setAnnForm({ id: '', title: '', category: 'agriculture_notice', content: '', status: 'published' });
    await loadAll();
  }

  async function toggleAnnouncementStatus(a: Announcement) {
    const next = a.status === 'published' ? 'unpublished' : 'published';
    await apiRequest(`/api/admin/announcements/${a.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    await loadAll();
  }

  async function deleteAnnouncement(id: string) {
    await apiRequest(`/api/admin/announcements/${id}`, { method: 'DELETE' });
    flash('Announcement deleted.');
    await loadAll();
  }

  async function handleSaveAd(e: React.FormEvent) {
    e.preventDefault();
    if (adForm.id) {
      await apiRequest(`/api/admin/advertisements/${adForm.id}`, {
        method: 'PUT',
        body: JSON.stringify(adForm),
      });
      flash('Video advertisement updated.');
    } else {
      await apiRequest('/api/admin/advertisements', {
        method: 'POST',
        body: JSON.stringify(adForm),
      });
      flash('Video advertisement added.');
    }
    setAdForm({ id: '', title: '', category: 'promotional', video_url: '', description: '', status: 'published' });
    await loadAll();
  }

  async function toggleAdStatus(ad: Advertisement) {
    const next = ad.status === 'published' ? 'unpublished' : 'published';
    await apiRequest(`/api/admin/advertisements/${ad.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    await loadAll();
  }

  async function deleteAd(id: string) {
    await apiRequest(`/api/admin/advertisements/${id}`, { method: 'DELETE' });
    flash('Advertisement deleted.');
    await loadAll();
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/admin/categories', { method: 'POST', body: JSON.stringify(catForm) });
    setCatForm({ name_en: '', name_si: '', description_en: '' });
    flash('Category created.');
    await refreshCategories();
    await loadAll();
  }

  async function toggleCategory(id: string) {
    await apiRequest(`/api/admin/categories/${id}/toggle`, { method: 'PATCH' });
    await refreshCategories();
    await loadAll();
  }

  async function toggleUserActive(id: string) {
    await apiRequest(`/api/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({}) });
    await loadAll();
  }

  async function markNotificationRead(id: string) {
    await apiRequest(`/api/admin/notifications/${id}/read`, { method: 'PATCH' });
    await loadAll();
  }

  async function markAllNotificationsRead() {
    await apiRequest('/api/admin/notifications/read-all', { method: 'POST' });
    await loadAll();
  }

  async function updateProductStatus(id: string, status: string, reason = '') {
    await apiRequest(`/api/admin/products/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
    flash(`Product marked as ${status}.`);
    await loadAll();
  }

  function promptDeleteProduct(prod: ProductItem) {
    setConfirmState({
      open: true,
      title: 'Delete Product Permanently',
      message: `Are you sure you want to permanently delete "${prod.name}"?`,
      onConfirm: async () => {
        await apiRequest(`/api/admin/products/${prod.id}`, { method: 'DELETE' });
        setConfirmState(null);
        flash('Product permanently deleted.');
        await loadAll();
      },
    });
  }

  async function reviewProductEditRequest(id: string, decision: 'approved' | 'rejected') {
    await apiRequest(`/api/admin/product-edit-requests/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision }),
    });
    flash(`Product edit request ${decision}.`);
    await loadAll();
  }

  const navTabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: overview?.unreadNotifications },
    { id: 'registrations', label: 'Registrations', icon: ShieldCheck, badge: overview?.pendingRegistrations },
    { id: 'profiles', label: 'All Profiles', icon: Users },
    {
      id: 'products',
      label: 'Products',
      icon: Package,
      badge: (overview?.pendingProducts || 0) + (overview?.pendingProductEditRequests || 0),
    },
    { id: 'edit_requests', label: 'Edit Requests', icon: FileEdit, badge: overview?.pendingEditRequests },
    { id: 'comments', label: 'Review Moderation', icon: MessageSquare, badge: overview?.newComments },
    { id: 'orders', label: 'Orders', icon: ShoppingBag, badge: overview?.pendingOrders },
    { id: 'messages', label: 'Messages', icon: Mail, badge: overview?.newMessages },
    { id: 'announcements', label: 'Announcements', icon: Megaphone },
    { id: 'advertisements', label: 'Video Ads', icon: Video },
    { id: 'categories', label: 'Categories', icon: Tags },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'audit', label: 'Activity History', icon: History },
  ];

  const pendingProfiles = profiles.filter((p) => p.status === 'pending');
  const filteredProfiles = profiles.filter((p) => {
    if (profileFilter.status && p.status !== profileFilter.status) return false;
    if (profileFilter.type && p.profile_type !== profileFilter.type) return false;
    if (profileFilter.q) {
      const q = profileFilter.q.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.business_name.toLowerCase().includes(q) ||
        p.district.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="bg-[#0e2a1b] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-[#c6a34f]/40">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#d4b56a]">
            A to Z Agro Management Console
          </span>
          <h1 className="text-xl sm:text-2xl font-bold">Administrator Dashboard</h1>
          <p className="text-xs text-[#c7dacd]">Signed in as {user.name} ({user.email})</p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-semibold"
        >
          <LogOut className="w-4 h-4 text-[#c6a34f]" />
          <span>Sign Out</span>
        </button>
      </div>

      {statusBanner && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-900">
          {statusBanner}
        </div>
      )}

      {/* Navigation Tabs (Horizontal Scroll Safe on Mobile + Sidebar on Desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-3">
          <div className="bg-white rounded-2xl border border-[#dce6dc] p-2 flex lg:flex-col gap-1 overflow-x-auto">
            {navTabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition shrink-0 ${
                  tab === item.id
                    ? 'bg-[#143d27] text-white'
                    : 'text-[#2d3e34] hover:bg-[#eef4ef]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <item.icon className={`w-4 h-4 ${tab === item.id ? 'text-[#c6a34f]' : 'text-[#55695c]'}`} />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#c6a34f] text-[#0d130f]">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        </aside>

        <main className="lg:col-span-9 space-y-6">
          {/* OVERVIEW */}
          {tab === 'overview' && overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Total Farmers', val: overview.totalFarmers, target: 'profiles' as AdminTab },
                  { label: 'Total Entrepreneurs & Orgs', val: overview.totalEntrepreneurs, target: 'profiles' as AdminTab },
                  { label: 'Pending Registrations', val: overview.pendingRegistrations, target: 'registrations' as AdminTab, highlight: overview.pendingRegistrations > 0 },
                  { label: 'Pending Products', val: overview.pendingProducts, target: 'products' as AdminTab, highlight: overview.pendingProducts > 0 },
                  { label: 'Product Edit Requests', val: overview.pendingProductEditRequests || 0, target: 'products' as AdminTab, highlight: (overview.pendingProductEditRequests || 0) > 0 },
                  { label: 'Approved Products', val: overview.approvedProducts, target: 'products' as AdminTab },
                  { label: 'Pending Edit Requests', val: overview.pendingEditRequests, target: 'edit_requests' as AdminTab, highlight: overview.pendingEditRequests > 0 },
                  { label: 'New Comments', val: overview.newComments, target: 'comments' as AdminTab, highlight: overview.newComments > 0 },
                  { label: 'Pending Orders', val: overview.pendingOrders, target: 'orders' as AdminTab },
                  { label: 'New Messages', val: overview.newMessages, target: 'messages' as AdminTab },
                  { label: 'Published Announcements', val: overview.publishedAnnouncements, target: 'announcements' as AdminTab },
                  { label: 'Active Advertisements', val: overview.activeAdvertisements, target: 'advertisements' as AdminTab },
                ].map((stat) => (
                  <button
                    key={stat.label}
                    type="button"
                    onClick={() => setTab(stat.target)}
                    className={`text-left rounded-2xl p-4 sm:p-5 border transition ${
                      stat.highlight
                        ? 'bg-[#fcfaf3] border-[#c6a34f]'
                        : 'bg-white border-[#dce6dc] hover:border-[#143d27]/40'
                    }`}
                  >
                    <p className="text-xs font-medium text-[#55695c]">{stat.label}</p>
                    <p className="text-2xl sm:text-3xl font-bold text-[#0f2e1d] mt-1">{stat.val}</p>
                  </button>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-[#0f2e1d]">Recent Unread Notifications</h2>
                  <button
                    type="button"
                    onClick={() => setTab('notifications')}
                    className="text-xs font-semibold text-[#143d27] hover:underline"
                  >
                    Open Notification Center →
                  </button>
                </div>
                {notifications.filter((n) => !n.is_read).slice(0, 5).length === 0 ? (
                  <p className="text-sm text-[#55695c]">All caught up! No unread notifications.</p>
                ) : (
                  <div className="space-y-2">
                    {notifications
                      .filter((n) => !n.is_read)
                      .slice(0, 5)
                      .map((n) => (
                        <div key={n.id} className="rounded-xl bg-[#f5f9f6] border border-[#cde0cf] p-3 text-xs flex justify-between gap-2">
                          <div>
                            <p className="font-bold text-[#0f2e1d]">{n.title}</p>
                            <p className="text-[#43564b]">{n.message}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => markNotificationRead(n.id)}
                            className="text-[#143d27] font-semibold shrink-0 hover:underline"
                          >
                            Mark read
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* NOTIFICATIONS */}
          {tab === 'notifications' && (
            <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#0f2e1d]">Admin Notification Center</h2>
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="px-3.5 py-1.5 rounded-xl bg-[#143d27] text-white text-xs font-semibold"
                >
                  Mark All Read
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-sm text-[#55695c]">No notifications recorded.</p>
              ) : (
                <div className="space-y-2.5">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        n.is_read ? 'bg-white border-[#e3eae3]' : 'bg-[#f4f9f5] border-[#c6a34f]/60'
                      }`}
                    >
                      <div className="space-y-0.5 text-xs">
                        <div className="flex items-center gap-2">
                          {!n.is_read && <span className="w-2 h-2 rounded-full bg-[#c6a34f]" />}
                          <span className="font-bold text-sm text-[#0f2e1d]">{n.title}</span>
                          <span className="px-2 py-0.5 rounded bg-[#eef4ef] text-[#143d27] uppercase text-[10px]">
                            {n.type.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-[#394b40]">{n.message}</p>
                        <p className="text-[#6d8074]">{new Date(n.created_at).toLocaleString()}</p>
                      </div>
                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className="px-3 py-1.5 rounded-lg border border-[#cfdcd0] text-xs font-semibold text-[#143d27] shrink-0"
                        >
                          Mark Read
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PENDING REGISTRATIONS */}
          {tab === 'registrations' && (
            <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-4">
              <h2 className="text-lg font-bold text-[#0f2e1d]">
                Pending Registrations ({pendingProfiles.length})
              </h2>
              {pendingProfiles.length === 0 ? (
                <p className="text-sm text-[#55695c]">No pending registrations awaiting review.</p>
              ) : (
                <div className="space-y-4">
                  {pendingProfiles.map((p) => (
                    <div key={p.id} className="rounded-2xl border border-[#dce6dc] p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase bg-amber-100 text-amber-900">
                            Pending • {p.profile_type}
                          </span>
                          <h3 className="text-lg font-bold text-[#0f2e1d] mt-1">
                            {p.business_name || p.name}
                          </h3>
                          <p className="text-xs text-[#495b50]">
                            Owner: {p.name} • {p.village}, {p.divisional_secretariat}, {p.district} • Tel: {p.phone}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => updateProfileStatus(p.id, 'approved')}
                            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectModal({ targetType: 'profile', targetId: p.id, reason: '' })}
                            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => promptDeleteProfile(p)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[#394b40]">{p.description}</p>
                      <div className="text-xs text-[#495b50] flex flex-wrap gap-4">
                        {p.products && <span><strong>Products:</strong> {p.products}</span>}
                        {p.services && <span><strong>Services:</strong> {p.services}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ALL PROFILES */}
          {tab === 'profiles' && (
            <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[#0f2e1d]">Manage All Profiles ({filteredProfiles.length})</h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    placeholder="Search name/district..."
                    value={profileFilter.q}
                    onChange={(e) => setProfileFilter({ ...profileFilter, q: e.target.value })}
                    className="rounded-xl border border-[#cfdcd0] px-3 py-1.5 text-xs"
                  />
                  <select
                    value={profileFilter.type}
                    onChange={(e) => setProfileFilter({ ...profileFilter, type: e.target.value })}
                    className="rounded-xl border border-[#cfdcd0] px-3 py-1.5 text-xs bg-white"
                  >
                    <option value="">All Types</option>
                    <option value="farmer">Farmers</option>
                    <option value="entrepreneur">Entrepreneurs</option>
                    <option value="organization">Organizations</option>
                  </select>
                  <select
                    value={profileFilter.status}
                    onChange={(e) => setProfileFilter({ ...profileFilter, status: e.target.value })}
                    className="rounded-xl border border-[#cfdcd0] px-3 py-1.5 text-xs bg-white"
                  >
                    <option value="">All Statuses</option>
                    <option value="approved">Approved</option>
                    <option value="pending">Pending</option>
                    <option value="rejected">Rejected</option>
                    <option value="hidden">Hidden</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                {filteredProfiles.map((p) => (
                  <div key={p.id} className="rounded-xl border border-[#e3eae3] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#0f2e1d]">{p.business_name || p.name}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#eef4ef] text-[#143d27]">
                          {p.profile_type}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            p.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {p.status}
                        </span>
                        {p.featured && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#c6a34f] text-[#0d130f]">
                            Featured
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#495b50]">
                        {p.name} • {p.district} ({p.divisional_secretariat}) • {p.phone}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      {p.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => updateProfileStatus(p.id, 'approved')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Approve
                        </button>
                      )}
                      {p.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => updateProfileStatus(p.id, 'hidden')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#cfdcd0] text-xs font-semibold"
                        >
                          <EyeOff className="w-3 h-3" />
                          Hide
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleFeatured(p.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#cfdcd0] text-xs font-semibold"
                      >
                        <Star className={`w-3 h-3 ${p.featured ? 'fill-[#c6a34f] text-[#c6a34f]' : ''}`} />
                        {p.featured ? 'Unfeature' : 'Feature'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingProfile(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#cfdcd0] text-xs font-semibold"
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => promptDeleteProfile(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 text-red-700 text-xs font-semibold"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PRODUCTS MODERATION & REVIEW */}
          {tab === 'products' && (
            <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[#0f2e1d]">
                  Farmer Products Review ({products.filter((pr) => !productStatusFilter || pr.status === productStatusFilter).length})
                </h2>
                <select
                  value={productStatusFilter}
                  onChange={(e) => setProductStatusFilter(e.target.value)}
                  className="rounded-xl border border-[#cfdcd0] px-3 py-1.5 text-xs bg-white"
                >
                  <option value="">All Product Statuses</option>
                  <option value="pending">Pending Approval</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="hidden">Hidden</option>
                </select>
              </div>

              {products.filter((pr) => !productStatusFilter || pr.status === productStatusFilter).length === 0 ? (
                <p className="text-sm text-[#55695c]">No products match this filter.</p>
              ) : (
                <div className="space-y-3">
                  {products
                    .filter((pr) => !productStatusFilter || pr.status === productStatusFilter)
                    .map((pr) => {
                      const thumb = pr.images?.[0]?.image_url || '/assets/samples/highland-vegetables.svg';
                      return (
                        <div
                          key={pr.id}
                          className="rounded-2xl border border-[#e3eae3] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                        >
                          <div className="flex gap-3.5 min-w-0">
                            <img
                              src={thumb}
                              alt={pr.name}
                              className="w-20 h-20 rounded-xl object-cover border border-[#dce6dc] shrink-0 bg-[#10291b]"
                            />
                            <div className="space-y-1 text-xs min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-sm text-[#0f2e1d]">{pr.name}</span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                    pr.status === 'approved'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : pr.status === 'pending'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-red-100 text-red-700'
                                  }`}
                                >
                                  {pr.status}
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#eef4ef] text-[#143d27]">
                                  {pr.cultivation_type}
                                </span>
                              </div>
                              <p className="text-[#2d3e34] font-medium">
                                Producer: {pr.profile_business_name || pr.profile_name} ({pr.profile_district}) •{' '}
                                {pr.category_name_en}
                              </p>
                              <p className="text-[#143d27] font-semibold">
                                LKR {pr.price.toLocaleString()} / {pr.unit} • Available Qty: {pr.available_quantity}{' '}
                                {pr.quantity_unit || pr.unit}
                              </p>
                              <p className="text-[#495b50]">{pr.description}</p>
                              {pr.contact_order_info && (
                                <p className="text-[#55695c]">
                                  <strong>Order Info:</strong> {pr.contact_order_info}
                                </p>
                              )}
                              {pr.rejection_reason && (
                                <p className="text-red-700 bg-red-50 rounded-lg px-2 py-1">
                                  <strong>Rejection Reason:</strong> {pr.rejection_reason}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5 shrink-0">
                            {pr.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => updateProductStatus(pr.id, 'approved')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Approve
                              </button>
                            )}
                            {pr.status !== 'rejected' && (
                              <button
                                type="button"
                                onClick={() => setRejectModal({ targetType: 'product', targetId: pr.id, reason: '' })}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                              >
                                <X className="w-3.5 h-3.5" />
                                Reject
                              </button>
                            )}
                            {pr.status === 'approved' && (
                              <button
                                type="button"
                                onClick={() => updateProductStatus(pr.id, 'hidden')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#cfdcd0] text-xs font-semibold"
                              >
                                <EyeOff className="w-3.5 h-3.5" />
                                Hide
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => promptDeleteProduct(pr)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-red-200 text-red-700 text-xs font-semibold"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}

              {productEditRequests.length > 0 && (
                <div className="pt-6 border-t border-[#e3eae3] space-y-3">
                  <h3 className="text-base font-bold text-[#0f2e1d]">
                    Approved Product Edit Requests ({productEditRequests.filter((r) => r.status === 'pending').length}{' '}
                    pending)
                  </h3>
                  {productEditRequests.map((reqItem) => (
                    <div key={reqItem.id} className="rounded-2xl border border-[#dce6dc] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="font-bold text-sm text-[#0f2e1d]">{reqItem.current_product_name}</h4>
                          <p className="text-xs text-[#55695c]">
                            Producer: {reqItem.profile_business_name || reqItem.profile_name} • Submitted{' '}
                            {new Date(reqItem.created_at).toLocaleString()}
                          </p>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#eef4ef] text-[#143d27]">
                          {reqItem.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="rounded-xl bg-[#f7faf7] p-3 border border-[#e3eae3]">
                          <p className="font-bold text-[#495b50] mb-1">Current Live Version</p>
                          <p><strong>Name:</strong> {String(reqItem.previous_snapshot.name || '')}</p>
                          <p>
                            <strong>Price:</strong> LKR {String(reqItem.previous_snapshot.price || '')} /{' '}
                            {String(reqItem.previous_snapshot.unit || '')}
                          </p>
                          <p>
                            <strong>Qty:</strong> {String(reqItem.previous_snapshot.available_quantity || '')}{' '}
                            {String(reqItem.previous_snapshot.quantity_unit || '')}
                          </p>
                          <p><strong>Description:</strong> {String(reqItem.previous_snapshot.description || '')}</p>
                        </div>
                        <div className="rounded-xl bg-[#fcfaf3] p-3 border border-[#c6a34f]/50">
                          <p className="font-bold text-[#8a6d28] mb-1">Requested Changes</p>
                          <p><strong>Name:</strong> {String(reqItem.requested_changes.name || '')}</p>
                          <p>
                            <strong>Price:</strong> LKR {String(reqItem.requested_changes.price || '')} /{' '}
                            {String(reqItem.requested_changes.unit || '')}
                          </p>
                          <p>
                            <strong>Qty:</strong> {String(reqItem.requested_changes.available_quantity || '')}{' '}
                            {String(reqItem.requested_changes.quantity_unit || '')}
                          </p>
                          <p><strong>Description:</strong> {String(reqItem.requested_changes.description || '')}</p>
                        </div>
                      </div>

                      {reqItem.status === 'pending' && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => reviewProductEditRequest(reqItem.id, 'approved')}
                            className="px-4 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                          >
                            Approve & Apply Changes
                          </button>
                          <button
                            type="button"
                            onClick={() => reviewProductEditRequest(reqItem.id, 'rejected')}
                            className="px-4 py-1.5 rounded-xl bg-red-600 text-white text-xs font-semibold"
                          >
                            Reject (Keep Current Live)
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PROFILE EDIT REQUESTS */}
          {tab === 'edit_requests' && (
            <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-4">
              <h2 className="text-lg font-bold text-[#0f2e1d]">Profile Edit Requests ({editRequests.length})</h2>
              {editRequests.length === 0 ? (
                <p className="text-sm text-[#55695c]">No edit requests found.</p>
              ) : (
                <div className="space-y-4">
                  {editRequests.map((reqItem) => (
                    <div key={reqItem.id} className="rounded-2xl border border-[#dce6dc] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-[#0f2e1d]">
                            {reqItem.current_business_name || reqItem.current_name}
                          </h3>
                          <p className="text-xs text-[#55695c]">
                            Verified Phone: {reqItem.verified_phone} • Submitted {new Date(reqItem.created_at).toLocaleString()}
                          </p>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-[#eef4ef] text-[#143d27]">
                          {reqItem.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="rounded-xl bg-[#f7faf7] p-3 border border-[#e3eae3]">
                          <p className="font-bold text-[#495b50] mb-1">Current Live Profile</p>
                          <p><strong>Name:</strong> {String(reqItem.previous_snapshot.name || '')}</p>
                          <p><strong>Business:</strong> {String(reqItem.previous_snapshot.business_name || '')}</p>
                          <p><strong>Products:</strong> {String(reqItem.previous_snapshot.products || '')}</p>
                          <p><strong>Services:</strong> {String(reqItem.previous_snapshot.services || '')}</p>
                          <p><strong>Description:</strong> {String(reqItem.previous_snapshot.description || '')}</p>
                        </div>
                        <div className="rounded-xl bg-[#fcfaf3] p-3 border border-[#c6a34f]/50">
                          <p className="font-bold text-[#8a6d28] mb-1">Requested Changes</p>
                          <p><strong>Name:</strong> {String(reqItem.requested_changes.name || '')}</p>
                          <p><strong>Business:</strong> {String(reqItem.requested_changes.business_name || '')}</p>
                          <p><strong>Products:</strong> {String(reqItem.requested_changes.products || '')}</p>
                          <p><strong>Services:</strong> {String(reqItem.requested_changes.services || '')}</p>
                          <p><strong>Description:</strong> {String(reqItem.requested_changes.description || '')}</p>
                        </div>
                      </div>

                      {reqItem.status === 'pending' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => reviewEditRequest(reqItem.id, 'approved')}
                            className="px-4 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                          >
                            Approve & Apply Changes
                          </button>
                          <button
                            type="button"
                            onClick={() => reviewEditRequest(reqItem.id, 'rejected')}
                            className="px-4 py-1.5 rounded-xl bg-red-600 text-white text-xs font-semibold"
                          >
                            Reject (Keep Current Live)
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* REVIEWS & COMMENTS MODERATION */}
          {tab === 'comments' && (
            <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[#0f2e1d]">
                  Review Moderation (Pending: {comments.filter((c) => c.status === 'pending').length})
                </h2>
                <select
                  value={commentStatusFilter}
                  onChange={(e) => setCommentStatusFilter(e.target.value)}
                  className="rounded-xl border border-[#cfdcd0] px-3 py-1.5 text-xs bg-white"
                >
                  <option value="">All Review Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="hidden">Hidden</option>
                </select>
              </div>
              {comments.filter((c) => !commentStatusFilter || c.status === commentStatusFilter).length === 0 ? (
                <p className="text-sm text-[#55695c]">No reviews match this filter.</p>
              ) : (
                <div className="space-y-3">
                  {comments
                    .filter((c) => !commentStatusFilter || c.status === commentStatusFilter)
                    .map((c) => (
                      <div key={c.id} className="rounded-xl border border-[#e3eae3] p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-[#0f2e1d]">{c.visitor_name}</span>
                              <span className="text-[#55695c]">→ {c.profile_business_name || c.profile_name}</span>
                              {c.rating && (
                                <span className="font-semibold text-[#8a6d28]">
                                  {'★'.repeat(c.rating)}{'☆'.repeat(5 - c.rating)} ({c.rating}/5)
                                </span>
                              )}
                              {c.order_code && (
                                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[10px]">
                                  Order: {c.order_code}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#6d8074]">
                              {new Date(c.created_at).toLocaleString()}
                              {c.visitor_phone ? ` • Tel: ${c.visitor_phone}` : ''}
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              c.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : c.status === 'pending'
                                ? 'bg-amber-100 text-amber-800'
                                : c.status === 'rejected'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-gray-200 text-gray-700'
                            }`}
                          >
                            {c.status}
                          </span>
                        </div>
                        <p className="text-sm text-[#2d3e34]">{c.comment}</p>
                        {c.moderation_note && (
                          <p className="text-xs text-red-700 bg-red-50 rounded-lg px-2.5 py-1">
                            <strong>Moderation Note:</strong> {c.moderation_note}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2 pt-1">
                          {c.status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => updateCommentStatus(c.id, 'approved')}
                              className="px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                            >
                              Approve
                            </button>
                          )}
                          {c.status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => setRejectModal({ targetType: 'review', targetId: c.id, reason: '' })}
                              className="px-3 py-1 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                            >
                              Reject
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => promptDeleteComment(c.id)}
                            className="px-3 py-1 rounded-lg border border-red-200 text-red-700 text-xs font-semibold"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* ORDERS */}
          {tab === 'orders' && (
            <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-4">
              <h2 className="text-lg font-bold text-[#0f2e1d]">Customer Orders & Service Requests ({orders.length})</h2>
              {orders.length === 0 ? (
                <p className="text-sm text-[#55695c]">No orders placed yet.</p>
              ) : (
                <div className="space-y-3">
                  {orders.map((ord) => (
                    <div key={ord.id} className="rounded-xl border border-[#e3eae3] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sm text-[#143d27]">{ord.order_code}</span>
                          <span className="font-semibold text-[#0f2e1d]">
                            → {ord.profile_business_name || ord.profile_name}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#2d3e34]">
                          {ord.product_or_service} ({ord.quantity})
                        </p>
                        <p className="text-[#495b50]">
                          Customer: {ord.customer_name} • {ord.customer_phone} • Date: {ord.required_date} • {ord.delivery_location}
                        </p>
                      </div>
                      <select
                        value={ord.status}
                        onChange={(e) => updateOrderStatus(ord.id, e.target.value as OrderStatus)}
                        className="rounded-xl border border-[#cfdcd0] px-3 py-1.5 text-xs font-semibold bg-white shrink-0"
                      >
                        <option value="pending">Pending</option>
                        <option value="accepted">Accepted</option>
                        <option value="processing">Processing</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* MESSAGES */}
          {tab === 'messages' && (
            <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-4">
              <h2 className="text-lg font-bold text-[#0f2e1d]">Customer Inquiries & Contact Messages ({messages.length})</h2>
              {messages.length === 0 ? (
                <p className="text-sm text-[#55695c]">No messages received yet.</p>
              ) : (
                <div className="space-y-3">
                  {messages.map((m) => (
                    <div key={m.id} className="rounded-xl border border-[#e3eae3] p-4 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="px-2 py-0.5 rounded bg-[#eef4ef] text-[#143d27] font-semibold uppercase mr-2">
                            {m.message_type.replace(/_/g, ' ')}
                          </span>
                          <span className="font-bold text-sm text-[#0f2e1d]">{m.sender_name}</span>
                          <span className="text-[#55695c]"> ({m.sender_phone})</span>
                          {m.profile_name && (
                            <span className="text-[#143d27] font-medium">
                              {' '}→ {m.profile_business_name || m.profile_name}
                            </span>
                          )}
                        </div>
                        <select
                          value={m.status}
                          onChange={(e) => updateMessageStatus(m.id, e.target.value)}
                          className="rounded-lg border border-[#cfdcd0] px-2.5 py-1 text-xs font-semibold bg-white"
                        >
                          <option value="unread">Unread</option>
                          <option value="read">Read</option>
                          <option value="resolved">Resolved</option>
                        </select>
                      </div>
                      {m.subject && <p className="font-semibold text-[#2d3e34]">{m.subject}</p>}
                      <p className="text-sm text-[#394b40]">{m.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ANNOUNCEMENTS */}
          {tab === 'announcements' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveAnnouncement} className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-3">
                <h2 className="text-lg font-bold text-[#0f2e1d]">
                  {annForm.id ? 'Edit Announcement' : 'Create Public Announcement'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Announcement Title *"
                    value={annForm.title}
                    onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                    className="rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                  />
                  <select
                    value={annForm.category}
                    onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })}
                    className="rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm bg-white"
                  >
                    <option value="agriculture_notice">Agriculture Notice</option>
                    <option value="seasonal_notice">Seasonal Notice</option>
                    <option value="farmer_notice">Farmer Notice</option>
                    <option value="special_announcement">Special Announcement</option>
                    <option value="christmas_wishes">Christmas Wishes</option>
                    <option value="new_year_wishes">New Year Wishes</option>
                  </select>
                </div>
                <textarea
                  required
                  rows={3}
                  placeholder="Announcement content..."
                  value={annForm.content}
                  onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
                  className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                />
                <div className="flex gap-2">
                  <button type="submit" className="px-4 py-2 rounded-xl bg-[#143d27] text-white text-xs font-semibold">
                    {annForm.id ? 'Save Changes' : 'Publish Announcement'}
                  </button>
                  {annForm.id && (
                    <button
                      type="button"
                      onClick={() => setAnnForm({ id: '', title: '', category: 'agriculture_notice', content: '', status: 'published' })}
                      className="px-4 py-2 rounded-xl border border-[#cfdcd0] text-xs font-semibold"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>

              <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-3">
                <h3 className="font-bold text-[#0f2e1d]">Manage Announcements ({announcements.length})</h3>
                {announcements.map((a) => (
                  <div key={a.id} className="rounded-xl border border-[#e3eae3] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#eef4ef] text-[#143d27] mr-2">
                        {a.status}
                      </span>
                      <span className="font-bold text-sm text-[#0f2e1d]">{a.title}</span>
                      <p className="text-xs text-[#495b50] mt-1 line-clamp-2">{a.content}</p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleAnnouncementStatus(a)}
                        className="px-3 py-1 rounded-lg border border-[#cfdcd0] text-xs font-semibold"
                      >
                        {a.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAnnForm({ id: a.id, title: a.title, category: a.category, content: a.content, status: a.status })
                        }
                        className="px-3 py-1 rounded-lg border border-[#cfdcd0] text-xs font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAnnouncement(a.id)}
                        className="px-3 py-1 rounded-lg border border-red-200 text-red-700 text-xs font-semibold"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VIDEO ADVERTISEMENTS */}
          {tab === 'advertisements' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveAd} className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-3">
                <h2 className="text-lg font-bold text-[#0f2e1d]">
                  {adForm.id ? 'Edit Video Advertisement' : 'Add Video Advertisement'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Video Title *"
                    value={adForm.title}
                    onChange={(e) => setAdForm({ ...adForm, title: e.target.value })}
                    className="rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                  />
                  <select
                    value={adForm.category}
                    onChange={(e) => setAdForm({ ...adForm, category: e.target.value })}
                    className="rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm bg-white"
                  >
                    <option value="promotional">Promotional Video</option>
                    <option value="agriculture_ad">Agriculture Advertisement</option>
                    <option value="business_ad">Business Advertisement</option>
                    <option value="agri_tourism">Agri Tourism Spotlight</option>
                  </select>
                </div>
                <input
                  required
                  placeholder="YouTube, Vimeo, or direct MP4 URL *"
                  value={adForm.video_url}
                  onChange={(e) => setAdForm({ ...adForm, video_url: e.target.value })}
                  className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  placeholder="Short description..."
                  value={adForm.description}
                  onChange={(e) => setAdForm({ ...adForm, description: e.target.value })}
                  className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                />
                <div className="flex gap-2">
                  <button type="submit" className="px-4 py-2 rounded-xl bg-[#143d27] text-white text-xs font-semibold">
                    {adForm.id ? 'Save Changes' : 'Publish Video Ad'}
                  </button>
                  {adForm.id && (
                    <button
                      type="button"
                      onClick={() => setAdForm({ id: '', title: '', category: 'promotional', video_url: '', description: '', status: 'published' })}
                      className="px-4 py-2 rounded-xl border border-[#cfdcd0] text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-3">
                <h3 className="font-bold text-[#0f2e1d]">Manage Video Advertisements ({advertisements.length})</h3>
                {advertisements.map((ad) => (
                  <div key={ad.id} className="rounded-xl border border-[#e3eae3] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#eef4ef] text-[#143d27] mr-2">
                        {ad.status}
                      </span>
                      <span className="font-bold text-sm text-[#0f2e1d]">{ad.title}</span>
                      <p className="text-xs text-[#55695c] truncate max-w-md">{ad.video_url}</p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleAdStatus(ad)}
                        className="px-3 py-1 rounded-lg border border-[#cfdcd0] text-xs font-semibold"
                      >
                        {ad.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAdForm({
                            id: ad.id,
                            title: ad.title,
                            category: ad.category,
                            video_url: ad.video_url,
                            description: ad.description,
                            status: ad.status,
                          })
                        }
                        className="px-3 py-1 rounded-lg border border-[#cfdcd0] text-xs font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAd(ad.id)}
                        className="px-3 py-1 rounded-lg border border-red-200 text-red-700 text-xs font-semibold"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CATEGORIES */}
          {tab === 'categories' && (
            <div className="space-y-6">
              <form onSubmit={handleAddCategory} className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-3">
                <h2 className="text-lg font-bold text-[#0f2e1d] flex items-center gap-2">
                  <Plus className="w-5 h-5 text-[#c6a34f]" />
                  <span>Add New Category</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    required
                    placeholder="English Name *"
                    value={catForm.name_en}
                    onChange={(e) => setCatForm({ ...catForm, name_en: e.target.value })}
                    className="rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                  />
                  <input
                    placeholder="Sinhala Name"
                    value={catForm.name_si}
                    onChange={(e) => setCatForm({ ...catForm, name_si: e.target.value })}
                    className="rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                  />
                  <input
                    placeholder="Short Description"
                    value={catForm.description_en}
                    onChange={(e) => setCatForm({ ...catForm, description_en: e.target.value })}
                    className="rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                  />
                </div>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#143d27] text-white text-xs font-semibold">
                  Create Category
                </button>
              </form>

              <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-2.5">
                <h3 className="font-bold text-[#0f2e1d]">Categories ({categories.length})</h3>
                {categories.map((cat) => (
                  <div key={cat.id} className="rounded-xl border border-[#e3eae3] p-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-sm text-[#0f2e1d]">
                        {cat.name_en} / {cat.name_si}
                      </p>
                      <p className="text-xs text-[#55695c]">{cat.slug}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                        cat.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-700'
                      }`}
                    >
                      {cat.is_active ? 'Active' : 'Disabled'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* USERS */}
          {tab === 'users' && (
            <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-3">
              <h2 className="text-lg font-bold text-[#0f2e1d]">Registered Users ({users.length})</h2>
              {users.map((u) => (
                <div key={u.id} className="rounded-xl border border-[#e3eae3] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-bold text-sm text-[#0f2e1d]">{u.name}</span>
                    <span className="ml-2 px-2 py-0.5 rounded bg-[#eef4ef] text-[#143d27] font-semibold uppercase">
                      {u.role}
                    </span>
                    <p className="text-[#495b50] mt-0.5">
                      Email: {u.email || '—'} • Phone: {u.phone || '—'} • Profiles: {u.profile_count}
                    </p>
                  </div>
                  {u.id !== user.id && (
                    <button
                      type="button"
                      onClick={() => toggleUserActive(u.id)}
                      className={`px-3 py-1 rounded-lg font-semibold ${
                        u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {u.is_active ? 'Active' : 'Deactivated'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* AUDIT LOGS */}
          {tab === 'audit' && (
            <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-3">
              <h2 className="text-lg font-bold text-[#0f2e1d]">Administrator Activity History ({auditLogs.length})</h2>
              {auditLogs.length === 0 ? (
                <p className="text-sm text-[#55695c]">No audit records yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-[550px] overflow-y-auto">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="rounded-xl border border-[#e3eae3] p-3 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#143d27] uppercase">{log.action.replace(/_/g, ' ')}</span>
                        <span className="text-[#6d8074]">{new Date(log.created_at).toLocaleString()}</span>
                      </div>
                      <p className="text-[#495b50]">
                        By: {log.admin_name || 'Admin'} • Target: {log.target_type} ({log.target_id.slice(0, 12)})
                      </p>
                      {Object.keys(log.details || {}).length > 0 && (
                        <p className="text-[#55695c] font-mono text-[11px]">{JSON.stringify(log.details)}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Reject Reason Modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#0f2e1d]">
              {rejectModal.targetType === 'product'
                ? 'Reject Product Submission'
                : rejectModal.targetType === 'review'
                ? 'Reject Customer Review'
                : 'Reject Registration'}
            </h3>
            <p className="text-xs text-[#495b50]">
              The record will remain saved in the database with Rejected status and the producer will be notified.
            </p>
            <textarea
              rows={3}
              placeholder="Optional reason for rejection..."
              value={rejectModal.reason}
              onChange={(e) => setRejectModal({ ...rejectModal, reason: e.target.value })}
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="px-4 py-2 rounded-xl border border-[#cfdcd0] text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const { targetType, targetId, reason } = rejectModal;
                  setRejectModal(null);
                  if (targetType === 'product') {
                    await updateProductStatus(targetId, 'rejected', reason);
                  } else if (targetType === 'review') {
                    await updateCommentStatus(targetId, 'rejected', reason);
                  } else {
                    await updateProfileStatus(targetId, 'rejected', reason);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-amber-600 text-white text-sm font-semibold"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Direct Admin Profile Edit Modal */}
      {editingProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveProfileEdit}
            className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-3 my-8 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-lg font-bold text-[#0f2e1d]">Edit Profile (Admin)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={editingProfile.name}
                onChange={(e) => setEditingProfile({ ...editingProfile, name: e.target.value })}
                placeholder="Name"
                className="rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
              />
              <input
                value={editingProfile.business_name}
                onChange={(e) => setEditingProfile({ ...editingProfile, business_name: e.target.value })}
                placeholder="Business Name"
                className="rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
              />
              <input
                required
                value={editingProfile.district}
                onChange={(e) => setEditingProfile({ ...editingProfile, district: e.target.value })}
                placeholder="District"
                className="rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
              />
              <input
                required
                value={editingProfile.phone}
                onChange={(e) => setEditingProfile({ ...editingProfile, phone: e.target.value })}
                placeholder="Phone"
                className="rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
              />
            </div>
            <input
              value={editingProfile.products}
              onChange={(e) => setEditingProfile({ ...editingProfile, products: e.target.value })}
              placeholder="Products"
              className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
            />
            <input
              value={editingProfile.services}
              onChange={(e) => setEditingProfile({ ...editingProfile, services: e.target.value })}
              placeholder="Services"
              className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              value={editingProfile.description}
              onChange={(e) => setEditingProfile({ ...editingProfile, description: e.target.value })}
              className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProfile(null)}
                className="px-4 py-2 rounded-xl border border-[#cfdcd0] text-sm"
              >
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d27] text-white text-sm font-semibold">
                Save Profile
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmState && (
        <ConfirmModal
          open={confirmState.open}
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel="Delete Permanently"
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
}
