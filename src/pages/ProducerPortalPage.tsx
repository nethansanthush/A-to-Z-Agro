import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  UserCheck,
  ShoppingBag,
  MessageSquare,
  Bell,
  LogOut,
  ExternalLink,
  CheckCircle2,
  Clock,
  Package,
  Plus,
  Edit3,
  Trash2,
  Upload,
  X,
  AlertCircle,
  Leaf,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { apiRequest } from '../lib/api';
import { PhoneOtpBox } from '../components/PhoneOtpBox';
import { ConfirmModal } from '../components/ConfirmModal';
import type {
  CultivationType,
  EditRequestItem,
  MessageItem,
  NotificationItem,
  OrderItem,
  OrderStatus,
  ProductEditRequestItem,
  ProductItem,
  Profile,
} from '../types';

export function ProducerPortalPage() {
  const { user, lang, t, categories, refreshAuth, logout } = useApp();
  const [loginMode, setLoginMode] = useState<'otp' | 'password'>('otp');
  const [phone, setPhone] = useState('');
  const [otpToken, setOtpToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordForm, setPasswordForm] = useState({ identifier: '', password: '' });
  const [authError, setAuthError] = useState('');

  const [dashboard, setDashboard] = useState<{
    profiles: Profile[];
    products: ProductItem[];
    productEditRequests?: ProductEditRequestItem[];
    orders: OrderItem[];
    messages: MessageItem[];
    editRequests: EditRequestItem[];
    notifications: NotificationItem[];
  } | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);

  // My Products Add/Edit modal state
  const [productStatusFilter, setProductStatusFilter] = useState('');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [productForm, setProductForm] = useState({
    profile_id: '',
    name: '',
    category_slug: 'vegetables',
    description: '',
    price: '',
    unit: 'kg',
    available_quantity: '',
    quantity_unit: 'kg',
    cultivation_type: 'organic' as CultivationType,
    contact_order_info: '',
  });
  const [retainedImages, setRetainedImages] = useState<string[]>([]);
  const [newProductPhotos, setNewProductPhotos] = useState<File[]>([]);
  const [productSaving, setProductSaving] = useState(false);
  const [productError, setProductError] = useState('');
  const [productBanner, setProductBanner] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ProductItem | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoadingDash(true);
    try {
      const data = await apiRequest<typeof dashboard>('/api/producer/dashboard');
      setDashboard(data);
    } catch {
      setDashboard(null);
    } finally {
      setLoadingDash(false);
    }
  }, []);

  useEffect(() => {
    if (user && (user.role === 'producer' || user.role === 'admin')) {
      loadDashboard();
    }
  }, [user, loadDashboard]);

  async function handleOtpLoginComplete(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    try {
      await apiRequest('/api/auth/producer-otp-login', {
        method: 'POST',
        body: JSON.stringify({ phone, verificationToken: otpToken, newPassword }),
      });
      await refreshAuth();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    try {
      await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(passwordForm),
      });
      await refreshAuth();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid login credentials.');
    }
  }

  async function handleOrderStatus(orderId: string, status: OrderStatus) {
    await apiRequest(`/api/producer/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    loadDashboard();
  }

  async function markNotificationsRead() {
    await apiRequest('/api/producer/notifications/read-all', { method: 'POST' });
    loadDashboard();
  }

  function openAddProductModal() {
    const approvedProf = dashboard?.profiles.find((p) => p.status === 'approved');
    setEditingProduct(null);
    setProductForm({
      profile_id: approvedProf?.id || '',
      name: '',
      category_slug: categories[0]?.slug || 'vegetables',
      description: '',
      price: '',
      unit: 'kg',
      available_quantity: '',
      quantity_unit: 'kg',
      cultivation_type: 'organic',
      contact_order_info: '',
    });
    setRetainedImages([]);
    setNewProductPhotos([]);
    setProductError('');
    setProductModalOpen(true);
  }

  function openEditProductModal(product: ProductItem) {
    setEditingProduct(product);
    setProductForm({
      profile_id: product.profile_id,
      name: product.name,
      category_slug: product.category_slug,
      description: product.description,
      price: String(product.price),
      unit: product.unit,
      available_quantity: product.available_quantity,
      quantity_unit: product.quantity_unit || product.unit,
      cultivation_type: product.cultivation_type,
      contact_order_info: product.contact_order_info,
    });
    setRetainedImages(product.images.map((i) => i.image_url));
    setNewProductPhotos([]);
    setProductError('');
    setProductModalOpen(true);
  }

  function handleProductFiles(e: React.ChangeEvent<HTMLInputElement>) {
    setProductError('');
    const picked = Array.from(e.target.files || []);
    const currentTotal = retainedImages.length + newProductPhotos.length;
    if (currentTotal + picked.length > 3) {
      setProductError('You can attach up to 3 images per product.');
      return;
    }
    for (const f of picked) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
        setProductError('Only JPG, PNG, and WebP images are permitted.');
        return;
      }
      if (f.size > 5 * 1024 * 1024) {
        setProductError(`"${f.name}" exceeds the 5 MB limit.`);
        return;
      }
    }
    setNewProductPhotos((prev) => [...prev, ...picked].slice(0, 3 - retainedImages.length));
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setProductError('');
    setProductSaving(true);
    try {
      const fd = new FormData();
      fd.append('profile_id', productForm.profile_id);
      fd.append('name', productForm.name);
      fd.append('category_slug', productForm.category_slug);
      fd.append('description', productForm.description);
      fd.append('price', productForm.price);
      fd.append('unit', productForm.unit);
      fd.append('available_quantity', productForm.available_quantity);
      fd.append('quantity_unit', productForm.quantity_unit || productForm.unit);
      fd.append('cultivation_type', productForm.cultivation_type);
      fd.append('contact_order_info', productForm.contact_order_info);
      if (editingProduct) {
        fd.append('keep_images', JSON.stringify(retainedImages));
      }
      newProductPhotos.forEach((f) => fd.append('photos', f));

      const res = editingProduct
        ? await apiRequest<{ ok: boolean; message: string }>(`/api/producer/products/${editingProduct.id}`, {
            method: 'PUT',
            body: fd,
          })
        : await apiRequest<{ ok: boolean; message: string }>('/api/producer/products', {
            method: 'POST',
            body: fd,
          });

      setProductModalOpen(false);
      setProductBanner(res.message);
      setTimeout(() => setProductBanner(''), 6000);
      await loadDashboard();
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setProductSaving(false);
    }
  }

  async function confirmDeleteProduct() {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/producer/products/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setProductBanner('Product deleted successfully.');
      setTimeout(() => setProductBanner(''), 4000);
      await loadDashboard();
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'Unable to delete product.');
      setDeleteTarget(null);
    }
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border border-[#dce6dc] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 rounded-2xl bg-[#143d27] text-[#c6a34f] flex items-center justify-center mx-auto">
              <UserCheck className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold text-[#0f2e1d]">Producer & Business Portal</h1>
            <p className="text-xs text-[#55695c]">
              Sign in with your verified telephone number (OTP) or password to manage your products, incoming orders, customer inquiries, and profile updates.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#eef4ef]">
            <button
              type="button"
              onClick={() => setLoginMode('otp')}
              className={`py-2 rounded-lg text-xs font-semibold ${
                loginMode === 'otp' ? 'bg-[#143d27] text-white' : 'text-[#394b40]'
              }`}
            >
              Sign In via Phone OTP
            </button>
            <button
              type="button"
              onClick={() => setLoginMode('password')}
              className={`py-2 rounded-lg text-xs font-semibold ${
                loginMode === 'password' ? 'bg-[#143d27] text-white' : 'text-[#394b40]'
              }`}
            >
              Sign In with Password
            </button>
          </div>

          {loginMode === 'otp' ? (
            <form onSubmit={handleOtpLoginComplete} className="space-y-4">
              <PhoneOtpBox
                phone={phone}
                purpose="portal_login"
                onPhoneChange={setPhone}
                onVerified={({ phone: verifiedPhone, verificationToken }) => {
                  setPhone(verifiedPhone);
                  setOtpToken(verificationToken);
                }}
              />
              {otpToken && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#43564b] mb-1">
                      Set/Update Portal Password (optional, min 6 chars)
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Optional password for future quick login"
                      className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-[#143d27] text-white font-semibold text-sm"
                  >
                    Open My Producer Portal
                  </button>
                </>
              )}
            </form>
          ) : (
            <form onSubmit={handlePasswordLogin} className="space-y-3">
              <input
                required
                placeholder="Registered Phone or Email"
                value={passwordForm.identifier}
                onChange={(e) => setPasswordForm({ ...passwordForm, identifier: e.target.value })}
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
              />
              <input
                required
                type="password"
                placeholder="Password"
                value={passwordForm.password}
                onChange={(e) => setPasswordForm({ ...passwordForm, password: e.target.value })}
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#143d27] text-white font-semibold text-sm"
              >
                Sign In
              </button>
            </form>
          )}

          {authError && <div className="rounded-xl bg-red-50 text-red-700 p-3 text-xs">{authError}</div>}
        </div>
      </div>
    );
  }

  const approvedProfiles = dashboard?.profiles.filter((p) => p.status === 'approved') || [];
  const hasApprovedProfile = approvedProfiles.length > 0;
  const unreadNotifCount = dashboard?.notifications.filter((n) => !n.is_read).length || 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white rounded-2xl border border-[#dce6dc] p-5">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2e1d]">Producer Portal — {user.name}</h1>
          <p className="text-xs text-[#55695c]">
            Phone: {user.phone || '—'} • Manage your products, orders, customer inquiries, and profile status
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#cfdcd0] text-sm font-semibold text-[#143d27] hover:bg-[#eef4ef]"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      {productBanner && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{productBanner}</span>
        </div>
      )}

      {loadingDash || !dashboard ? (
        <div className="py-12 text-center text-[#55695c]">Loading producer workspace...</div>
      ) : (
        <div className="space-y-8">
          {/* My Registered Profiles */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-[#0f2e1d]">My Registered Profiles ({dashboard.profiles.length})</h2>
            {dashboard.profiles.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 border border-[#dce6dc] text-sm text-[#495b50]">
                No profiles linked yet.{' '}
                <Link to="/register" className="text-[#143d27] font-semibold underline">
                  Register a business
                </Link>
                .
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dashboard.profiles.map((p) => (
                  <div key={p.id} className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-[#0f2e1d]">{p.business_name || p.name}</h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${
                          p.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : p.status === 'pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#55695c]">
                      {p.village}, {p.divisional_secretariat}, {p.district}
                    </p>
                    {p.rejection_reason && (
                      <p className="text-xs text-red-700 bg-red-50 rounded-lg p-2">
                        Admin Note: {p.rejection_reason}
                      </p>
                    )}
                    {p.status === 'approved' && (
                      <Link
                        to={`/profiles/${p.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#143d27] hover:underline pt-1"
                      >
                        <span>View Live Profile & Request Edits</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* MY PRODUCTS SECTION */}
          <section className="bg-white rounded-2xl border border-[#dce6dc] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#0f2e1d] flex items-center gap-2">
                  <Package className="w-5 h-5 text-[#c6a34f]" />
                  <span>
                    {t.myProducts.title} ({dashboard.products.length})
                  </span>
                </h2>
                <p className="text-xs text-[#55695c] mt-0.5">{t.myProducts.subtitle}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {dashboard.products.length > 0 && (
                  <select
                    value={productStatusFilter}
                    onChange={(e) => setProductStatusFilter(e.target.value)}
                    aria-label="Filter products by status"
                    className="rounded-xl border border-[#cfdcd0] px-3 py-2 text-xs font-medium bg-white"
                  >
                    <option value="">{t.directory.allOption}</option>
                    <option value="pending">{t.myProducts.statuses.pending}</option>
                    <option value="approved">{t.myProducts.statuses.approved}</option>
                    <option value="rejected">{t.myProducts.statuses.rejected}</option>
                  </select>
                )}
                <button
                  type="button"
                  disabled={!hasApprovedProfile}
                  onClick={openAddProductModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] disabled:opacity-45 text-white text-sm font-semibold shadow-xs transition"
                >
                  <Plus className="w-4 h-4 text-[#c6a34f]" />
                  <span>{t.myProducts.addBtn}</span>
                </button>
              </div>
            </div>

            {!hasApprovedProfile && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{t.myProducts.approvalRequiredNote}</span>
              </div>
            )}

            {dashboard.products.filter((p) => !productStatusFilter || p.status === productStatusFilter).length === 0 ? (
              <div className="rounded-xl bg-[#f7faf7] border border-[#e3eae3] p-8 text-center text-sm text-[#55695c]">
                {t.myProducts.emptyState}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dashboard.products
                  .filter((p) => !productStatusFilter || p.status === productStatusFilter)
                  .map((prod) => {
                    const statusStyle =
                      prod.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                        : prod.status === 'pending'
                        ? 'bg-amber-100 text-amber-900 border border-amber-200'
                        : prod.status === 'rejected'
                        ? 'bg-red-100 text-red-800 border border-red-200'
                        : 'bg-gray-200 text-gray-800 border border-gray-300';
                    const statusLabel =
                      t.myProducts.statuses[prod.status as keyof typeof t.myProducts.statuses] || prod.status;
                    const categoryLabel =
                      lang === 'si'
                        ? prod.category_name_si
                        : lang === 'ta'
                        ? prod.category_name_ta || prod.category_name_en
                        : prod.category_name_en;
                    const thumb = prod.images?.[0]?.image_url || '/assets/samples/highland-vegetables.svg';
                    return (
                      <div
                        key={prod.id}
                        className="rounded-2xl border border-[#dce6dc] p-4 flex flex-col sm:flex-row gap-4 justify-between"
                      >
                        <div className="flex gap-3.5 min-w-0">
                          <img
                            src={thumb}
                            alt={prod.name}
                            className="w-20 h-20 rounded-xl object-cover border border-[#e3eae3] shrink-0 bg-[#10291b]"
                          />
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${statusStyle}`}>
                                {statusLabel}
                              </span>
                              {prod.has_pending_edit && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#fcfaf3] text-[#8a6d28] border border-[#c6a34f]">
                                  {t.myProducts.editPendingBadge}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#eef4ef] text-[#143d27]">
                                <Leaf className="w-2.5 h-2.5 text-[#c6a34f]" />
                                {t.myProducts.cultivation[prod.cultivation_type]}
                              </span>
                            </div>
                            <h3 className="font-bold text-[#0f2e1d] text-base truncate">{prod.name}</h3>
                            <p className="text-xs text-[#55695c]">
                              {categoryLabel} •{' '}
                              <strong className="text-[#143d27]">
                                LKR {prod.price.toLocaleString()} / {prod.unit}
                              </strong>{' '}
                              • {t.myProducts.availableLabel}: {prod.available_quantity}{' '}
                              {prod.quantity_unit || prod.unit}
                            </p>
                            <p className="text-xs text-[#43564b] line-clamp-2">{prod.description}</p>
                            {prod.status === 'rejected' && prod.rejection_reason && (
                              <p className="text-xs text-red-700 bg-red-50 rounded-lg px-2.5 py-1.5 mt-1">
                                <strong>Admin Note:</strong> {prod.rejection_reason}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex sm:flex-col gap-2 shrink-0 justify-end sm:justify-start">
                          <button
                            type="button"
                            onClick={() => openEditProductModal(prod)}
                            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl border border-[#cfdcd0] hover:bg-[#eef4ef] text-xs font-semibold text-[#143d27]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{t.myProducts.editBtn}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(prod)}
                            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl border border-red-200 hover:bg-red-50 text-xs font-semibold text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t.myProducts.deleteBtn}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </section>

          {/* Notifications (including Product Approval / Rejection Notifications) */}
          <section className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#0f2e1d] flex items-center gap-2">
                <Bell className="w-5 h-5 text-[#c6a34f]" />
                <span>Notifications, Product & Review Updates</span>
                {unreadNotifCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#c6a34f] text-[#0d130f]">
                    {unreadNotifCount} new
                  </span>
                )}
              </h2>
              {unreadNotifCount > 0 && (
                <button
                  type="button"
                  onClick={markNotificationsRead}
                  className="text-xs font-semibold text-[#143d27] hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
            {dashboard.notifications.length === 0 ? (
              <p className="text-sm text-[#55695c]">No notifications yet.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {dashboard.notifications.map((n) => {
                  const isProductNotif = n.type.startsWith('product_');
                  const isReviewNotif = n.type.includes('review');
                  return (
                    <div
                      key={n.id}
                      className={`p-3.5 rounded-xl border text-xs ${
                        n.is_read
                          ? 'bg-white border-[#e3eae3]'
                          : isProductNotif || isReviewNotif
                          ? 'bg-[#fcfaf3] border-[#c6a34f]'
                          : 'bg-[#f4f9f5] border-[#b6d4be]'
                      }`}
                    >
                      <div className="flex flex-wrap justify-between gap-2 font-semibold text-[#0f2e1d]">
                        <span className="flex items-center gap-2">
                          {isProductNotif && (
                            <span className="px-2 py-0.5 rounded bg-[#143d27] text-[#e9d292] text-[10px] uppercase">
                              Product
                            </span>
                          )}
                          {isReviewNotif && (
                            <span className="px-2 py-0.5 rounded bg-[#8a6d28] text-white text-[10px] uppercase">
                              Review
                            </span>
                          )}
                          <span>{n.title}</span>
                        </span>
                        <span className="text-[#6d8074]">{new Date(n.created_at).toLocaleString()}</span>
                      </div>
                      <p className="text-[#43564b] mt-1">{n.message}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Orders Management */}
          <section className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-4">
            <h2 className="text-lg font-bold text-[#0f2e1d] flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#c6a34f]" />
              <span>Customer Orders & Service Requests ({dashboard.orders.length})</span>
            </h2>
            {dashboard.orders.length === 0 ? (
              <p className="text-sm text-[#55695c]">No orders received yet.</p>
            ) : (
              <div className="space-y-3">
                {dashboard.orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-xl border border-[#e3eae3] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#143d27]">{ord.order_code}</span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#eef4ef] font-semibold uppercase">
                          {ord.status}
                        </span>
                      </div>
                      <p className="font-semibold text-[#0f2e1d]">
                        {ord.product_or_service} — {ord.quantity}
                      </p>
                      <p className="text-xs text-[#495b50]">
                        Customer: {ord.customer_name} ({ord.customer_phone}) • Required: {ord.required_date} • Location:{' '}
                        {ord.delivery_location}
                      </p>
                      {ord.message && <p className="text-xs text-[#55695c] italic">&quot;{ord.message}&quot;</p>}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <label className="text-xs font-medium text-[#495b50]">Status:</label>
                      <select
                        value={ord.status}
                        onChange={(e) => handleOrderStatus(ord.id, e.target.value as OrderStatus)}
                        className="rounded-xl border border-[#cfdcd0] px-3 py-1.5 text-xs font-semibold bg-white"
                      >
                        <option value="pending">Pending</option>
                        <option value="accepted">Accepted</option>
                        <option value="processing">Processing</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Inquiries + Edit Request History */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-3">
              <h2 className="text-lg font-bold text-[#0f2e1d] flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#c6a34f]" />
                <span>Customer Inquiries ({dashboard.messages.length})</span>
              </h2>
              {dashboard.messages.length === 0 ? (
                <p className="text-sm text-[#55695c]">No inquiries yet.</p>
              ) : (
                <div className="space-y-3">
                  {dashboard.messages.map((m) => (
                    <div key={m.id} className="rounded-xl border border-[#e3eae3] p-3.5 space-y-1 text-xs">
                      <div className="flex justify-between font-semibold text-[#0f2e1d]">
                        <span>
                          {m.sender_name} ({m.sender_phone})
                        </span>
                        <span className="text-[#6d8074]">{new Date(m.created_at).toLocaleDateString()}</span>
                      </div>
                      <p className="text-[#394b40]">{m.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white rounded-2xl border border-[#dce6dc] p-5 space-y-3">
              <h2 className="text-lg font-bold text-[#0f2e1d] flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#c6a34f]" />
                <span>Profile Edit Requests ({dashboard.editRequests.length})</span>
              </h2>
              {dashboard.editRequests.length === 0 ? (
                <p className="text-sm text-[#55695c]">No profile edit requests submitted.</p>
              ) : (
                <div className="space-y-3">
                  {dashboard.editRequests.map((r) => (
                    <div key={r.id} className="rounded-xl border border-[#e3eae3] p-3.5 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0f2e1d]">
                          Submitted {new Date(r.created_at).toLocaleDateString()}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold uppercase bg-[#eef4ef] text-[#143d27]">
                          <CheckCircle2 className="w-3 h-3" />
                          {r.status}
                        </span>
                      </div>
                      {r.review_note && <p className="text-[#495b50]">Note: {r.review_note}</p>}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ADD / EDIT PRODUCT MODAL */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#0f2e1d]">
                  {editingProduct ? t.myProducts.formEditTitle : t.myProducts.formAddTitle}
                </h3>
                <p className="text-xs text-[#55695c]">
                  {editingProduct?.status === 'approved'
                    ? t.myProducts.formEditApprovedHint
                    : t.myProducts.formPendingHint}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#eef2ee]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              {approvedProfiles.length > 1 && !editingProduct && (
                <div>
                  <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
                    Farmer / Business Profile *
                  </label>
                  <select
                    value={productForm.profile_id}
                    onChange={(e) => setProductForm({ ...productForm, profile_id: e.target.value })}
                    className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm bg-white"
                  >
                    {approvedProfiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.business_name || p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
                    {t.myProducts.productName}
                  </label>
                  <input
                    required
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    placeholder="e.g. Organic Ceylon Cinnamon"
                    className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
                    {t.myProducts.category}
                  </label>
                  <select
                    required
                    value={productForm.category_slug}
                    onChange={(e) => setProductForm({ ...productForm, category_slug: e.target.value })}
                    className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {lang === 'si' ? c.name_si : lang === 'ta' ? c.name_ta || c.name_en : c.name_en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
                    {t.myProducts.price}
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    placeholder="e.g. 450"
                    className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
                    {t.myProducts.priceUnit}
                  </label>
                  <input
                    required
                    list="price-unit-suggestions"
                    value={productForm.unit}
                    onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                    placeholder="kg, 250g pack"
                    className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                  />
                  <datalist id="price-unit-suggestions">
                    <option value="kg" />
                    <option value="500g pack" />
                    <option value="250g pack" />
                    <option value="100g pack" />
                    <option value="liter" />
                    <option value="bunch" />
                    <option value="piece" />
                    <option value="25kg bag" />
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
                    {t.myProducts.availableQuantity}
                  </label>
                  <input
                    required
                    value={productForm.available_quantity}
                    onChange={(e) => setProductForm({ ...productForm, available_quantity: e.target.value })}
                    placeholder="e.g. 150"
                    className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
                    {t.myProducts.quantityUnit}
                  </label>
                  <input
                    required
                    list="qty-unit-suggestions"
                    value={productForm.quantity_unit}
                    onChange={(e) => setProductForm({ ...productForm, quantity_unit: e.target.value })}
                    placeholder="kg, packs, bags"
                    className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                  />
                  <datalist id="qty-unit-suggestions">
                    <option value="kg" />
                    <option value="packs" />
                    <option value="bags" />
                    <option value="liters" />
                    <option value="bunches" />
                    <option value="units" />
                    <option value="boxes" />
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
                  {t.myProducts.cultivationStatus}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['organic', 'natural', 'conventional'] as CultivationType[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setProductForm({ ...productForm, cultivation_type: opt })}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                        productForm.cultivation_type === opt
                          ? 'bg-[#143d27] text-white border-[#c6a34f]'
                          : 'bg-white text-[#2d3e34] border-[#cfdcd0] hover:bg-[#eef4ef]'
                      }`}
                    >
                      {t.myProducts.cultivation[opt]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
                  {t.myProducts.description}
                </label>
                <textarea
                  required
                  rows={3}
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  placeholder="Quality, harvest method, freshness, packaging details..."
                  className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
                  {t.myProducts.contactOrderInfo}
                </label>
                <input
                  value={productForm.contact_order_info}
                  onChange={(e) => setProductForm({ ...productForm, contact_order_info: e.target.value })}
                  placeholder="e.g. Min order 10 kg, WhatsApp before 5 PM, islandwide courier available"
                  className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                />
              </div>

              {/* Product Images (up to 3) */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#2d3e34]">
                  {t.myProducts.imagesLabel}
                </label>

                {retainedImages.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {retainedImages.map((url) => (
                      <div key={url} className="relative w-16 h-16 rounded-xl overflow-hidden border border-[#cfdcd0]">
                        <img src={url} alt="Existing product" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setRetainedImages((prev) => prev.filter((u) => u !== url))}
                          className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full p-0.5"
                          aria-label="Remove existing image"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {retainedImages.length + newProductPhotos.length < 3 && (
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-[#8ea894] bg-[#f7faf7] hover:bg-[#eef4ef] text-xs font-semibold text-[#143d27] cursor-pointer">
                      <Upload className="w-4 h-4 text-[#c6a34f]" />
                      <span>
                        {t.myProducts.uploadBtn} ({retainedImages.length + newProductPhotos.length}/3)
                      </span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleProductFiles}
                        className="hidden"
                      />
                    </label>
                  )}
                  {newProductPhotos.map((file, idx) => (
                    <span
                      key={`${file.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#eef4ef] text-xs font-medium text-[#143d27]"
                    >
                      <span className="truncate max-w-[140px]">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => setNewProductPhotos((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-red-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {productError && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{productError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#cfdcd0] text-sm font-medium"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={productSaving}
                  className="px-5 py-2 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] disabled:opacity-50 text-white text-sm font-semibold"
                >
                  {productSaving
                    ? t.myProducts.saving
                    : editingProduct
                    ? t.myProducts.submitUpdate
                    : t.myProducts.submitCreate}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal
          open
          title="Delete Product"
          message={`Are you sure you want to permanently delete "${deleteTarget.name}"?`}
          confirmLabel="Delete Product"
          onConfirm={confirmDeleteProduct}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
