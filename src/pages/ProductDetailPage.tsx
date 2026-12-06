import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Leaf,
  MapPin,
  Phone,
  ShoppingBag,
  Star,
  User,
  X,
  Package,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useApp } from '../contexts/AppContext';
import type { ProductItem } from '../types';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { lang, t } = useApp();

  const [product, setProduct] = useState<ProductItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeImage, setActiveImage] = useState('');

  const [showOrderModal, setShowOrderModal] = useState(false);
  const [orderForm, setOrderForm] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    product_or_service: '',
    quantity: '',
    required_date: '',
    delivery_location: '',
    message: '',
  });
  const [orderFeedback, setOrderFeedback] = useState<{ ok: boolean; msg: string; code?: string } | null>(null);
  const [orderSubmitting, setOrderSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    apiRequest<ProductItem>(`/api/products/${id}`)
      .then((prod) => {
        setProduct(prod);
        setActiveImage(prod.images?.[0]?.image_url || '/assets/samples/highland-vegetables.svg');
        setOrderForm((prev) => ({
          ...prev,
          product_or_service: `${prod.name} (LKR ${prod.price}/${prod.unit})`,
        }));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load product.'))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleOrderSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setOrderSubmitting(true);
    setOrderFeedback(null);
    try {
      const res = await apiRequest<{ ok: boolean; orderCode: string; message: string }>(
        `/api/profiles/${product.profile_id}/orders`,
        { method: 'POST', body: JSON.stringify(orderForm) }
      );
      setOrderFeedback({ ok: true, msg: res.message, code: res.orderCode });
      setOrderForm({
        customer_name: '',
        customer_phone: '',
        customer_email: '',
        product_or_service: `${product.name} (LKR ${product.price}/${product.unit})`,
        quantity: '',
        required_date: '',
        delivery_location: '',
        message: '',
      });
    } catch (err) {
      setOrderFeedback({ ok: false, msg: err instanceof Error ? err.message : 'Order failed.' });
    } finally {
      setOrderSubmitting(false);
    }
  }

  if (loading) {
    return <div className="max-w-5xl mx-auto px-4 py-16 text-center text-[#55695c]">{t.common.loading}</div>;
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-red-700 font-medium">{error || 'Product not found.'}</p>
        <Link to="/products" className="inline-flex items-center gap-2 text-sm font-semibold text-[#143d27]">
          <ArrowLeft className="w-4 h-4" />
          <span>{t.nav.products}</span>
        </Link>
      </div>
    );
  }

  const gallery = product.images?.length
    ? product.images.map((i) => i.image_url)
    : ['/assets/samples/highland-vegetables.svg'];
  const categoryLabel =
    lang === 'si'
      ? product.category_name_si
      : lang === 'ta'
      ? product.category_name_ta || product.category_name_en
      : product.category_name_en;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <Link to="/products" className="inline-flex items-center gap-2 text-sm font-semibold text-[#143d27] hover:text-[#8a6d28]">
        <ArrowLeft className="w-4 h-4" />
        <span>{t.nav.products}</span>
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Product Image Gallery */}
        <div className="lg:col-span-5 space-y-3">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#dce6dc] bg-[#10291b]">
            <img src={activeImage} alt={product.name} className="w-full h-full object-cover" />
          </div>
          {gallery.length > 1 && (
            <div className="grid grid-cols-3 gap-2.5">
              {gallery.slice(0, 3).map((url, idx) => (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(url)}
                  className={`aspect-[4/3] rounded-xl overflow-hidden border-2 transition ${
                    activeImage === url ? 'border-[#c6a34f]' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={url} alt={`${product.name} ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info + Linked Farmer Card */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#dce6dc] p-6 sm:p-8 shadow-xs space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#eef4ef] text-[#143d27]">
                {categoryLabel}
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-[#143d27] text-[#e9d292]">
                <Leaf className="w-3.5 h-3.5 text-[#c6a34f]" />
                {t.myProducts.cultivation[product.cultivation_type]}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#0f2e1d]">{product.name}</h1>

            <div className="flex flex-wrap items-baseline gap-4 pt-1">
              <p className="text-2xl font-bold text-[#143d27]">
                LKR {product.price.toLocaleString()}{' '}
                <span className="text-sm font-medium text-[#55695c]">/ {product.unit}</span>
              </p>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#f7faf7] border border-[#dce6dc] text-xs font-semibold text-[#143d27]">
                <Package className="w-3.5 h-3.5 text-[#c6a34f]" />
                {t.myProducts.availableLabel}: {product.available_quantity} {product.quantity_unit || product.unit}
              </span>
            </div>
          </div>

          <p className="text-sm sm:text-base text-[#2f4036] leading-relaxed whitespace-pre-line">
            {product.description}
          </p>

          {product.contact_order_info && (
            <div className="rounded-xl bg-[#fcfaf3] border border-[#c6a34f]/40 p-4 text-sm text-[#394b40]">
              <strong className="block text-xs uppercase tracking-wide text-[#8a6d28] mb-1">
                {t.myProducts.contactOrderInfo}
              </strong>
              {product.contact_order_info}
            </div>
          )}

          {/* Linked Producer Card */}
          <div className="rounded-xl bg-[#f7faf7] border border-[#e3eae3] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#c6a34f]" />
                <span className="font-bold text-[#0f2e1d]">
                  {product.profile_business_name || product.profile_name}
                </span>
              </div>
              {product.profile_avg_rating !== null &&
                product.profile_avg_rating !== undefined &&
                (product.profile_rating_count ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8a6d28]">
                    <Star className="w-3.5 h-3.5 text-[#c6a34f] fill-[#c6a34f]" />
                    {product.profile_avg_rating} ({product.profile_rating_count})
                  </span>
                )}
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-[#495b50]">
              {product.profile_district && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#c6a34f]" />
                  {product.profile_ds ? `${product.profile_ds}, ` : ''}
                  {product.profile_district}
                </span>
              )}
              {product.profile_phone && (
                <a href={`tel:${product.profile_phone}`} className="inline-flex items-center gap-1 text-[#143d27] font-semibold hover:underline">
                  <Phone className="w-3.5 h-3.5 text-[#c6a34f]" />
                  {product.profile_phone}
                </a>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setOrderFeedback(null);
                setShowOrderModal(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] text-white font-semibold text-sm shadow-xs transition"
            >
              <ShoppingBag className="w-4 h-4 text-[#c6a34f]" />
              <span>{t.myProducts.orderProduct}</span>
            </button>
            <Link
              to={`/profiles/${product.profile_id}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#cfdcd0] hover:bg-[#eef4ef] text-[#143d27] font-semibold text-sm transition"
            >
              <span>View Farmer / Business Profile</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ORDER MODAL */}
      {showOrderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0f2e1d]">
                Order Product → {product.profile_business_name || product.profile_name}
              </h3>
              <button
                type="button"
                onClick={() => setShowOrderModal(false)}
                className="p-1 rounded-lg hover:bg-[#eef2ee]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleOrderSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Your Name *"
                  value={orderForm.customer_name}
                  onChange={(e) => setOrderForm({ ...orderForm, customer_name: e.target.value })}
                  className="rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                />
                <input
                  required
                  type="tel"
                  placeholder="Phone (e.g. 0771234567) *"
                  value={orderForm.customer_phone}
                  onChange={(e) => setOrderForm({ ...orderForm, customer_phone: e.target.value })}
                  className="rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                />
              </div>
              <input
                type="email"
                placeholder="Email (optional)"
                value={orderForm.customer_email}
                onChange={(e) => setOrderForm({ ...orderForm, customer_email: e.target.value })}
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Product or Service *"
                  value={orderForm.product_or_service}
                  onChange={(e) => setOrderForm({ ...orderForm, product_or_service: e.target.value })}
                  className="rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                />
                <input
                  required
                  placeholder={`Quantity (e.g. 10 ${product.quantity_unit || product.unit}) *`}
                  value={orderForm.quantity}
                  onChange={(e) => setOrderForm({ ...orderForm, quantity: e.target.value })}
                  className="rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#55695c] mb-0.5">Required Date *</label>
                  <input
                    required
                    type="date"
                    value={orderForm.required_date}
                    onChange={(e) => setOrderForm({ ...orderForm, required_date: e.target.value })}
                    className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#55695c] mb-0.5">Delivery / Pickup Location *</label>
                  <input
                    required
                    placeholder="City / Address"
                    value={orderForm.delivery_location}
                    onChange={(e) => setOrderForm({ ...orderForm, delivery_location: e.target.value })}
                    className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
              <textarea
                rows={3}
                placeholder="Additional instructions or message..."
                value={orderForm.message}
                onChange={(e) => setOrderForm({ ...orderForm, message: e.target.value })}
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
              />
              {orderFeedback && (
                <div
                  className={`text-xs rounded-xl p-3 space-y-1 ${
                    orderFeedback.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-700'
                  }`}
                >
                  <p className="font-medium">{orderFeedback.msg}</p>
                  {orderFeedback.code && (
                    <p>
                      Save your tracking code: <strong className="font-mono">{orderFeedback.code}</strong>
                    </p>
                  )}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowOrderModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#cfdcd0] text-sm font-medium"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={orderSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#143d27] text-white text-sm font-semibold disabled:opacity-50"
                >
                  {orderSubmitting ? 'Submitting...' : 'Submit Order Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
