import { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  MapPin,
  Phone,
  Mail,
  ExternalLink,
  ShoppingBag,
  MessageSquare,
  Edit3,
  Star,
  BadgeCheck,
  Compass,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  X,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useApp } from '../contexts/AppContext';
import type { ProductItem, Profile } from '../types';
import { PhoneOtpBox } from '../components/PhoneOtpBox';
import { ProductCard } from '../components/ProductCard';

export function ProfileDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { lang, t, categories, districts } = useApp();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeImage, setActiveImage] = useState<string>('');

  // Modals
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [showInquiryModal, setShowInquiryModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  // Order form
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

  // Inquiry form
  const [inquiryForm, setInquiryForm] = useState({ name: '', phone: '', email: '', message: '' });
  const [inquiryFeedback, setInquiryFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [inquirySubmitting, setInquirySubmitting] = useState(false);

  // Comment / Review form
  const [commentForm, setCommentForm] = useState({
    visitor_name: '',
    visitor_phone: '',
    rating: '5',
    order_code: '',
    comment: '',
  });
  const [commentFeedback, setCommentFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  // Edit Request (with Phone OTP verification)
  const [editOtpToken, setEditOtpToken] = useState('');
  const [editForm, setEditForm] = useState({
    name: '',
    business_name: '',
    profile_type: 'farmer',
    category_slug: '',
    is_agri_tourism: false,
    agri_tourism_services: '',
    village: '',
    district: '',
    divisional_secretariat: '',
    email: '',
    products: '',
    services: '',
    description: '',
    external_link: '',
  });
  const [editPhotos, setEditPhotos] = useState<File[]>([]);
  const [editFeedback, setEditFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    apiRequest<Profile>(`/api/profiles/${id}`)
      .then((p) => {
        setProfile(p);
        setActiveImage(p.images?.[0]?.image_url || '/assets/samples/highland-vegetables.svg');
        setEditForm({
          name: p.name,
          business_name: p.business_name,
          profile_type: p.profile_type,
          category_slug: p.category_slug,
          is_agri_tourism: p.is_agri_tourism,
          agri_tourism_services: p.agri_tourism_services,
          village: p.village,
          district: p.district,
          divisional_secretariat: p.divisional_secretariat,
          email: p.email,
          products: p.products,
          services: p.services,
          description: p.description,
          external_link: p.external_link,
        });
        const orderProd = searchParams.get('orderProduct');
        if (orderProd) {
          setOrderForm((prev) => ({ ...prev, product_or_service: orderProd }));
          setShowOrderModal(true);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load profile.'))
      .finally(() => setLoading(false));
  }, [id, searchParams]);

  async function handleOrderSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setOrderSubmitting(true);
    setOrderFeedback(null);
    try {
      const res = await apiRequest<{ ok: boolean; orderCode: string; message: string }>(
        `/api/profiles/${profile.id}/orders`,
        { method: 'POST', body: JSON.stringify(orderForm) }
      );
      setOrderFeedback({ ok: true, msg: res.message, code: res.orderCode });
      setOrderForm({
        customer_name: '',
        customer_phone: '',
        customer_email: '',
        product_or_service: '',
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

  async function handleInquirySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setInquirySubmitting(true);
    setInquiryFeedback(null);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>(
        `/api/profiles/${profile.id}/inquiries`,
        { method: 'POST', body: JSON.stringify(inquiryForm) }
      );
      setInquiryFeedback({ ok: true, msg: res.message });
      setInquiryForm({ name: '', phone: '', email: '', message: '' });
    } catch (err) {
      setInquiryFeedback({ ok: false, msg: err instanceof Error ? err.message : 'Inquiry failed.' });
    } finally {
      setInquirySubmitting(false);
    }
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setCommentSubmitting(true);
    setCommentFeedback(null);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>(
        `/api/profiles/${profile.id}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({
            visitor_name: commentForm.visitor_name,
            visitor_phone: commentForm.visitor_phone,
            rating: Number(commentForm.rating),
            order_code: commentForm.order_code.trim(),
            comment: commentForm.comment,
          }),
        }
      );
      setCommentFeedback({ ok: true, msg: t.reviews.submittedSuccess || res.message });
      setCommentForm({ visitor_name: '', visitor_phone: '', rating: '5', order_code: '', comment: '' });
    } catch (err) {
      setCommentFeedback({ ok: false, msg: err instanceof Error ? err.message : 'Comment failed.' });
    } finally {
      setCommentSubmitting(false);
    }
  }

  async function handleEditRequestSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !editOtpToken) return;
    setEditSubmitting(true);
    setEditFeedback(null);
    try {
      const fd = new FormData();
      fd.append('phoneVerificationToken', editOtpToken);
      Object.entries(editForm).forEach(([k, v]) => fd.append(k, String(v)));
      editPhotos.slice(0, 3).forEach((file) => fd.append('photos', file));

      const res = await apiRequest<{ ok: boolean; message: string }>(
        `/api/profiles/${profile.id}/edit-requests`,
        { method: 'POST', body: fd }
      );
      setEditFeedback({ ok: true, msg: res.message });
      setEditOtpToken('');
      setEditPhotos([]);
    } catch (err) {
      setEditFeedback({ ok: false, msg: err instanceof Error ? err.message : 'Submission failed.' });
    } finally {
      setEditSubmitting(false);
    }
  }

  if (loading) {
    return <div className="max-w-5xl mx-auto px-4 py-16 text-center text-[#55695c]">{t.common.loading}</div>;
  }

  if (error || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-red-700 font-medium">{error || 'Profile not found.'}</p>
        <Link to="/directory" className="inline-flex items-center gap-2 text-sm font-semibold text-[#143d27]">
          <ArrowLeft className="w-4 h-4" />
          Back to Directory
        </Link>
      </div>
    );
  }

  const gallery = profile.images?.length
    ? profile.images.map((i) => i.image_url)
    : ['/assets/samples/highland-vegetables.svg'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      <Link to="/directory" className="inline-flex items-center gap-2 text-sm font-semibold text-[#143d27] hover:text-[#8a6d28]">
        <ArrowLeft className="w-4 h-4" />
        <span>{t.nav.directory}</span>
      </Link>

      {/* Main Profile Header + Gallery */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-3">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#dce6dc] bg-[#10291b]">
            <img
              src={activeImage}
              alt={profile.business_name || profile.name}
              className="w-full h-full object-cover"
            />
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
                  <img src={url} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#dce6dc] p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#143d27] text-white uppercase tracking-wide">
                  {profile.profile_type}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#eef4ef] text-[#143d27]">
                  {lang === 'si'
                    ? profile.category_name_si
                    : lang === 'ta'
                    ? profile.category_name_ta || profile.category_name_en
                    : profile.category_name_en}
                </span>
                {profile.is_agri_tourism && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-[#c6a34f] text-[#0d130f]">
                    <Compass className="w-3.5 h-3.5" />
                    {t.profile.agriTourismBadge}
                  </span>
                )}
                {profile.phone_verified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    {t.profile.verifiedPhone}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-[#0f2e1d]">
                {profile.business_name || profile.name}
              </h1>
              {profile.business_name && (
                <p className="text-sm font-medium text-[#4e6154]">{profile.name}</p>
              )}
            </div>

            {profile.avg_rating !== null && profile.rating_count > 0 ? (
              <div className="inline-flex items-center gap-2 bg-[#f7faf8] border border-[#c6a34f]/50 px-3.5 py-2 rounded-xl">
                <div className="flex items-center gap-0.5" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-4 h-4 ${
                        n <= Math.round(profile.avg_rating || 0)
                          ? 'text-[#c6a34f] fill-[#c6a34f]'
                          : 'text-[#d4ddd6]'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-bold text-[#0f2e1d]">{profile.avg_rating}</span>
                <span className="text-xs text-[#55695c]">
                  ({profile.rating_count}{' '}
                  {profile.rating_count === 1 ? t.reviews.reviewSingular : t.reviews.reviewsLabel})
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 bg-[#f7faf8] border border-[#dce6dc] px-3 py-1.5 rounded-xl text-xs text-[#55695c]">
                <Star className="w-3.5 h-3.5 text-[#9eb0a4]" />
                <span>{t.reviews.noReviewsYet}</span>
              </div>
            )}
          </div>

          <p className="text-sm sm:text-base text-[#2f4036] leading-relaxed">{profile.description}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-[#f7faf7] rounded-xl p-4 border border-[#e3eae3]">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#c6a34f] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-[#64766b]">{t.profile.village} / {t.profile.ds} / {t.profile.district}</p>
                <p className="font-semibold text-[#0f2e1d]">
                  {profile.village}, {profile.divisional_secretariat}, {profile.district}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Phone className="w-4 h-4 text-[#c6a34f] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-[#64766b]">{t.profile.phone}</p>
                <a href={`tel:${profile.phone}`} className="font-semibold text-[#143d27] hover:underline">
                  {profile.phone}
                </a>
              </div>
            </div>
            {profile.email && (
              <div className="flex items-start gap-2">
                <Mail className="w-4 h-4 text-[#c6a34f] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-[#64766b]">{t.profile.email}</p>
                  <a href={`mailto:${profile.email}`} className="font-semibold text-[#143d27] hover:underline break-all">
                    {profile.email}
                  </a>
                </div>
              </div>
            )}
            {profile.external_link && (
              <div className="flex items-start gap-2">
                <ExternalLink className="w-4 h-4 text-[#c6a34f] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-[#64766b]">{t.profile.externalLink}</p>
                  <a
                    href={profile.external_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#143d27] hover:underline capitalize"
                  >
                    {profile.external_link_type || 'Website'} →
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            {profile.products && (
              <div className="p-4 rounded-xl border border-[#e3eae3]">
                <h3 className="font-bold text-[#0f2e1d] mb-1">{t.profile.products}</h3>
                <p className="text-[#43564b]">{profile.products}</p>
              </div>
            )}
            {profile.services && (
              <div className="p-4 rounded-xl border border-[#e3eae3]">
                <h3 className="font-bold text-[#0f2e1d] mb-1">{t.profile.services}</h3>
                <p className="text-[#43564b]">{profile.services}</p>
              </div>
            )}
            {profile.is_agri_tourism && profile.agri_tourism_services && (
              <div className="sm:col-span-2 p-4 rounded-xl border border-[#c6a34f]/40 bg-[#fcfaf3]">
                <h3 className="font-bold text-[#0f2e1d] mb-1">{t.profile.tourismServices}</h3>
                <p className="text-[#43564b]">{profile.agri_tourism_services}</p>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setOrderFeedback(null);
                setShowOrderModal(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] text-white font-semibold text-sm shadow-xs transition"
            >
              <ShoppingBag className="w-4 h-4 text-[#c6a34f]" />
              <span>{t.profile.placeOrder}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setInquiryFeedback(null);
                setShowInquiryModal(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#c6a34f] hover:bg-[#b5913c] text-[#0d130f] font-bold text-sm shadow-xs transition"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{t.profile.sendInquiry}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditFeedback(null);
                setEditOtpToken('');
                setShowEditModal(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-[#cfdcd0] hover:bg-[#eef4ef] text-[#143d27] font-semibold text-sm transition"
            >
              <Edit3 className="w-4 h-4" />
              <span>{t.profile.editProfile}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Approved Farmer Products */}
      {profile.productsList && profile.productsList.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-bold text-[#0f2e1d]">
            Approved Products from {profile.business_name || profile.name} ({profile.productsList.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {profile.productsList.map((prod: ProductItem) => (
              <ProductCard
                key={prod.id}
                product={prod}
                showProducerLink={false}
                onOrderProduct={(selected) => {
                  setOrderFeedback(null);
                  setOrderForm((prev) => ({
                    ...prev,
                    product_or_service: `${selected.name} (LKR ${selected.price}/${selected.unit})`,
                  }));
                  setShowOrderModal(true);
                }}
              />
            ))}
          </div>
        </section>
      )}

      {/* Customer Reviews & Ratings Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#dce6dc] p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#eef2ee]">
            <div>
              <h2 className="text-xl font-bold text-[#0f2e1d]">{t.reviews.title}</h2>
              <p className="text-xs text-[#5b6e62] mt-0.5">{t.reviews.pendingModerationNote}</p>
            </div>
            {profile.avg_rating !== null && profile.rating_count > 0 ? (
              <div className="text-left sm:text-right">
                <div className="flex items-center sm:justify-end gap-1.5">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= Math.round(profile.avg_rating || 0)
                            ? 'text-[#c6a34f] fill-[#c6a34f]'
                            : 'text-[#d4ddd6]'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xl font-bold text-[#0f2e1d]">{profile.avg_rating}</span>
                </div>
                <p className="text-xs text-[#55695c] mt-0.5">
                  {profile.rating_count}{' '}
                  {profile.rating_count === 1 ? t.reviews.reviewSingular : t.reviews.reviewsLabel}
                </p>
              </div>
            ) : (
              <span className="text-sm font-medium text-[#55695c]">{t.reviews.noReviewsYet}</span>
            )}
          </div>

          {/* Rating Distribution */}
          {profile.rating_count > 0 && profile.ratingDistribution && (
            <div className="rounded-xl bg-[#f7faf7] border border-[#e3eae3] p-4 space-y-2">
              <p className="text-xs font-semibold text-[#143d27] mb-1">{t.reviews.ratingBreakdown}</p>
              {[5, 4, 3, 2, 1].map((star) => {
                const count = profile.ratingDistribution?.[star] || 0;
                const pct = profile.rating_count > 0 ? Math.round((count / profile.rating_count) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-2.5 text-xs">
                    <span className="w-10 font-semibold text-[#2d3e34] shrink-0">{star} ★</span>
                    <div className="flex-1 h-2 rounded-full bg-[#e2eae2] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#c6a34f] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-[#55695c] shrink-0">{count}</span>
                  </div>
                );
              })}
            </div>
          )}

          {!profile.comments || profile.comments.length === 0 ? (
            <p className="text-sm text-[#55695c] py-4">{t.reviews.noReviewsYet}</p>
          ) : (
            <div className="space-y-4">
              {profile.comments.map((c) => (
                <div key={c.id} className="rounded-xl bg-[#f7faf7] border border-[#e3eae3] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {c.rating && (
                        <div className="flex items-center gap-0.5" aria-label={`${c.rating} out of 5 stars`}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className={`w-3.5 h-3.5 ${
                                n <= (c.rating || 0)
                                  ? 'text-[#c6a34f] fill-[#c6a34f]'
                                  : 'text-[#d4ddd6]'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                      {Boolean(c.is_verified_order) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <BadgeCheck className="w-3 h-3" />
                          {t.reviews.verifiedOrderBadge}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[#6d8074]">
                      {new Date(c.created_at).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'long',
                      })}
                    </span>
                  </div>
                  <p className="text-sm text-[#2d3e34] leading-relaxed">{c.comment}</p>
                  <p className="text-xs font-semibold text-[#143d27]">— {c.visitor_name}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={handleCommentSubmit}
          className="lg:col-span-5 bg-white rounded-2xl border border-[#dce6dc] p-6 space-y-4 h-fit"
        >
          <h3 className="text-lg font-bold text-[#0f2e1d]">{t.reviews.leaveReviewTitle}</h3>
          <div>
            <label className="block text-xs font-medium text-[#43564b] mb-1">
              {t.reviews.customerNameLabel}
            </label>
            <input
              type="text"
              required
              value={commentForm.visitor_name}
              onChange={(e) => setCommentForm({ ...commentForm, visitor_name: e.target.value })}
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#43564b] mb-1">
                {t.reviews.phoneOptionalLabel}
              </label>
              <input
                type="tel"
                value={commentForm.visitor_phone}
                onChange={(e) => setCommentForm({ ...commentForm, visitor_phone: e.target.value })}
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#43564b] mb-1">
                {t.reviews.orderIdOptionalLabel}
              </label>
              <input
                type="text"
                value={commentForm.order_code}
                onChange={(e) => setCommentForm({ ...commentForm, order_code: e.target.value })}
                placeholder={t.reviews.orderIdPlaceholder}
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm font-mono uppercase"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#43564b] mb-1.5">
              {t.reviews.ratingLabel}
            </label>
            <div className="flex items-center gap-1.5 mb-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setCommentForm({ ...commentForm, rating: String(star) })}
                  aria-label={t.reviews.ratingLabels[star as 1 | 2 | 3 | 4 | 5]}
                  className="p-1 rounded-lg hover:bg-[#eef4ef] transition"
                >
                  <Star
                    className={`w-6 h-6 ${
                      star <= Number(commentForm.rating)
                        ? 'text-[#c6a34f] fill-[#c6a34f]'
                        : 'text-[#cbd5ce]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <select
              value={commentForm.rating}
              onChange={(e) => setCommentForm({ ...commentForm, rating: e.target.value })}
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm bg-white"
            >
              <option value="5">{t.reviews.ratingLabels[5]}</option>
              <option value="4">{t.reviews.ratingLabels[4]}</option>
              <option value="3">{t.reviews.ratingLabels[3]}</option>
              <option value="2">{t.reviews.ratingLabels[2]}</option>
              <option value="1">{t.reviews.ratingLabels[1]}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#43564b] mb-1">
              {t.reviews.reviewTextLabel}
            </label>
            <textarea
              required
              rows={3}
              value={commentForm.comment}
              onChange={(e) => setCommentForm({ ...commentForm, comment: e.target.value })}
              placeholder={t.reviews.reviewPlaceholder}
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
            />
          </div>
          {commentFeedback && (
            <div
              className={`text-xs rounded-xl p-3 flex items-start gap-2 ${
                commentFeedback.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
              }`}
            >
              {commentFeedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{commentFeedback.msg}</span>
            </div>
          )}
          <button
            type="submit"
            disabled={commentSubmitting}
            className="w-full py-2.5 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] disabled:opacity-50 text-white font-semibold text-sm"
          >
            {commentSubmitting ? t.reviews.submittingBtn : t.reviews.submitReviewBtn}
          </button>
        </form>
      </section>

      {/* ORDER MODAL */}
      {showOrderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0f2e1d]">
                Order / Service Request → {profile.business_name || profile.name}
              </h3>
              <button type="button" onClick={() => setShowOrderModal(false)} className="p-1 rounded-lg hover:bg-[#eef2ee]">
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
                  placeholder="Quantity (e.g. 50 kg) *"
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

      {/* INQUIRY MODAL */}
      {showInquiryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0f2e1d]">
                Customer Inquiry → {profile.business_name || profile.name}
              </h3>
              <button type="button" onClick={() => setShowInquiryModal(false)} className="p-1 rounded-lg hover:bg-[#eef2ee]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleInquirySubmit} className="space-y-3">
              <input
                required
                placeholder="Your Name *"
                value={inquiryForm.name}
                onChange={(e) => setInquiryForm({ ...inquiryForm, name: e.target.value })}
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
              />
              <input
                required
                type="tel"
                placeholder="Phone Number *"
                value={inquiryForm.phone}
                onChange={(e) => setInquiryForm({ ...inquiryForm, phone: e.target.value })}
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
              />
              <input
                type="email"
                placeholder="Email (optional)"
                value={inquiryForm.email}
                onChange={(e) => setInquiryForm({ ...inquiryForm, email: e.target.value })}
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
              />
              <textarea
                required
                rows={4}
                placeholder="Example: I need 50 kg of this product. Is it available?"
                value={inquiryForm.message}
                onChange={(e) => setInquiryForm({ ...inquiryForm, message: e.target.value })}
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
              />
              {inquiryFeedback && (
                <div
                  className={`text-xs rounded-xl p-3 ${
                    inquiryFeedback.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-700'
                  }`}
                >
                  {inquiryFeedback.msg}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowInquiryModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#cfdcd0] text-sm font-medium"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={inquirySubmitting}
                  className="px-5 py-2 rounded-xl bg-[#143d27] text-white text-sm font-semibold disabled:opacity-50"
                >
                  {inquirySubmitting ? 'Sending...' : 'Send Inquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT PROFILE MODAL (REQUIRES PHONE OTP VERIFICATION) */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#0f2e1d]">Request Profile Update</h3>
                <p className="text-xs text-[#55695c]">
                  Changes require OTP verification on the registered telephone number ({profile.phone}) and administrator review. Your live profile stays unchanged until approved.
                </p>
              </div>
              <button type="button" onClick={() => setShowEditModal(false)} className="p-1 rounded-lg hover:bg-[#eef2ee]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <PhoneOtpBox
              phone={profile.phone}
              purpose="profile_edit"
              profileId={profile.id}
              disabledPhoneInput
              onVerified={({ verificationToken }) => setEditOtpToken(verificationToken)}
            />

            {editOtpToken && (
              <form onSubmit={handleEditRequestSubmit} className="space-y-3 pt-2 border-t border-[#e3eae3]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#43564b] mb-1">Full Name *</label>
                    <input
                      required
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#43564b] mb-1">Business Name</label>
                    <input
                      value={editForm.business_name}
                      onChange={(e) => setEditForm({ ...editForm, business_name: e.target.value })}
                      className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#43564b] mb-1">Category</label>
                    <select
                      value={editForm.category_slug}
                      onChange={(e) => setEditForm({ ...editForm, category_slug: e.target.value })}
                      className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm bg-white"
                    >
                      {categories.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.name_en}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#43564b] mb-1">District *</label>
                    <select
                      value={editForm.district}
                      onChange={(e) => setEditForm({ ...editForm, district: e.target.value })}
                      className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm bg-white"
                    >
                      {districts.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#43564b] mb-1">Village *</label>
                    <input
                      required
                      value={editForm.village}
                      onChange={(e) => setEditForm({ ...editForm, village: e.target.value })}
                      className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#43564b] mb-1">Divisional Secretariat *</label>
                    <input
                      required
                      value={editForm.divisional_secretariat}
                      onChange={(e) => setEditForm({ ...editForm, divisional_secretariat: e.target.value })}
                      className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#43564b] mb-1">Products</label>
                  <input
                    value={editForm.products}
                    onChange={(e) => setEditForm({ ...editForm, products: e.target.value })}
                    className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#43564b] mb-1">Services</label>
                  <input
                    value={editForm.services}
                    onChange={(e) => setEditForm({ ...editForm, services: e.target.value })}
                    className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#43564b] mb-1">Description *</label>
                  <textarea
                    required
                    rows={3}
                    value={editForm.description}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#43564b] mb-1">
                    One External Link (WhatsApp / Facebook / Instagram / Website)
                  </label>
                  <input
                    value={editForm.external_link}
                    onChange={(e) => setEditForm({ ...editForm, external_link: e.target.value })}
                    className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#43564b] mb-1">
                    Replace Photos (Optional, up to 3 JPG/PNG/WebP)
                  </label>
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-[#a6bea9] text-xs font-medium text-[#143d27] cursor-pointer hover:bg-[#f4f8f4]">
                    <Upload className="w-4 h-4" />
                    <span>{editPhotos.length ? `${editPhotos.length} file(s) selected` : 'Select up to 3 photos'}</span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => setEditPhotos(Array.from(e.target.files || []).slice(0, 3))}
                    />
                  </label>
                </div>

                {editFeedback && (
                  <div
                    className={`text-xs rounded-xl p-3 ${
                      editFeedback.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {editFeedback.msg}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="px-4 py-2 rounded-xl border border-[#cfdcd0] text-sm font-medium"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={editSubmitting}
                    className="px-5 py-2 rounded-xl bg-[#143d27] text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {editSubmitting ? 'Submitting...' : 'Submit Edit Request'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
