import { useEffect, useState } from 'react';
import { MessageSquare, PackageSearch, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Profile } from '../types';

export function InquiriesOrdersPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [inquiryForm, setInquiryForm] = useState({ name: '', phone: '', email: '', message: '' });
  const [inquiryFeedback, setInquiryFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [sendingInquiry, setSendingInquiry] = useState(false);

  const [trackCode, setTrackCode] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<{
    order_code: string;
    product_or_service: string;
    quantity: string;
    required_date: string;
    delivery_location: string;
    status: string;
    producer_name: string;
    producer_business_name: string;
    producer_district: string;
    created_at: string;
    updated_at: string;
  } | null>(null);
  const [trackError, setTrackError] = useState('');
  const [tracking, setTracking] = useState(false);

  useEffect(() => {
    apiRequest<Profile[]>('/api/profiles?limit=100')
      .then((rows) => {
        setProfiles(rows);
        if (rows[0]) setSelectedProfileId(rows[0].id);
      })
      .catch(() => {});
  }, []);

  async function handleInquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProfileId) return;
    setSendingInquiry(true);
    setInquiryFeedback(null);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>(
        `/api/profiles/${selectedProfileId}/inquiries`,
        { method: 'POST', body: JSON.stringify(inquiryForm) }
      );
      setInquiryFeedback({ ok: true, msg: res.message });
      setInquiryForm({ name: '', phone: '', email: '', message: '' });
    } catch (err) {
      setInquiryFeedback({ ok: false, msg: err instanceof Error ? err.message : 'Failed to send inquiry.' });
    } finally {
      setSendingInquiry(false);
    }
  }

  async function handleTrackOrder(e: React.FormEvent) {
    e.preventDefault();
    setTracking(true);
    setTrackError('');
    setTrackedOrder(null);
    try {
      const res = await apiRequest<typeof trackedOrder>(
        `/api/orders/track?orderCode=${encodeURIComponent(trackCode.trim())}&phone=${encodeURIComponent(
          trackPhone.trim()
        )}`
      );
      setTrackedOrder(res);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Order not found.');
    } finally {
      setTracking(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-bold text-[#0f2e1d]">Customer Inquiries & Order Tracking</h1>
        <p className="text-sm sm:text-base text-[#495b50]">
          Send a direct inquiry to any approved farmer or business, or check the live status of your submitted order.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Direct Producer Inquiry */}
        <form
          onSubmit={handleInquiry}
          className="bg-white rounded-2xl border border-[#dce6dc] p-6 sm:p-8 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-6 h-6 text-[#c6a34f]" />
            <h2 className="text-xl font-bold text-[#0f2e1d]">Message a Farmer / Entrepreneur</h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Select Approved Producer *</label>
            <select
              required
              value={selectedProfileId}
              onChange={(e) => setSelectedProfileId(e.target.value)}
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm bg-white"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.business_name || p.name} ({p.district})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Your Name *</label>
              <input
                required
                value={inquiryForm.name}
                onChange={(e) => setInquiryForm({ ...inquiryForm, name: e.target.value })}
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Phone *</label>
              <input
                required
                type="tel"
                value={inquiryForm.phone}
                onChange={(e) => setInquiryForm({ ...inquiryForm, phone: e.target.value })}
                placeholder="077XXXXXXX"
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Email (optional)</label>
            <input
              type="email"
              value={inquiryForm.email}
              onChange={(e) => setInquiryForm({ ...inquiryForm, email: e.target.value })}
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Inquiry Message *</label>
            <textarea
              required
              rows={4}
              value={inquiryForm.message}
              onChange={(e) => setInquiryForm({ ...inquiryForm, message: e.target.value })}
              placeholder="Example: I need 50 kg of this product. Is it available?"
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
            />
          </div>

          {inquiryFeedback && (
            <div
              className={`rounded-xl p-3 text-xs flex items-start gap-2 ${
                inquiryFeedback.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-700'
              }`}
            >
              {inquiryFeedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{inquiryFeedback.msg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={sendingInquiry || !selectedProfileId}
            className="w-full py-2.5 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] text-white font-semibold text-sm disabled:opacity-50"
          >
            {sendingInquiry ? 'Sending...' : 'Send Inquiry'}
          </button>
        </form>

        {/* Order Status Tracker */}
        <div className="bg-white rounded-2xl border border-[#dce6dc] p-6 sm:p-8 shadow-xs space-y-5 h-fit">
          <div className="flex items-center gap-2.5">
            <PackageSearch className="w-6 h-6 text-[#c6a34f]" />
            <h2 className="text-xl font-bold text-[#0f2e1d]">Track Your Order Status</h2>
          </div>
          <p className="text-xs text-[#495b50]">
            Enter the Order Tracking Code you received and the telephone number used when placing the order.
          </p>

          <form onSubmit={handleTrackOrder} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Order Code *</label>
              <input
                required
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                placeholder="e.g. ATOZ-20261206-A1B2"
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm uppercase font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Customer Telephone *</label>
              <input
                required
                type="tel"
                value={trackPhone}
                onChange={(e) => setTrackPhone(e.target.value)}
                placeholder="077XXXXXXX"
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={tracking}
              className="w-full py-2.5 rounded-xl bg-[#c6a34f] hover:bg-[#b5923f] text-[#0d130f] font-bold text-sm"
            >
              {tracking ? 'Checking...' : 'Check Order Status'}
            </button>
          </form>

          {trackError && (
            <div className="rounded-xl bg-red-50 text-red-700 p-3 text-xs">{trackError}</div>
          )}

          {trackedOrder && (
            <div className="rounded-xl bg-[#f5f9f6] border border-[#cde0cf] p-4 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-[#0f2e1d]">{trackedOrder.order_code}</span>
                <span className="px-3 py-0.5 rounded-full text-xs font-bold uppercase bg-[#143d27] text-[#e9d292]">
                  {trackedOrder.status}
                </span>
              </div>
              <p className="text-[#394b40]">
                <strong>Producer:</strong> {trackedOrder.producer_business_name || trackedOrder.producer_name} ({trackedOrder.producer_district})
              </p>
              <p className="text-[#394b40]">
                <strong>Item:</strong> {trackedOrder.product_or_service} — {trackedOrder.quantity}
              </p>
              <p className="text-[#394b40]">
                <strong>Required Date:</strong> {trackedOrder.required_date}
              </p>
              <p className="text-[#394b40]">
                <strong>Delivery Location:</strong> {trackedOrder.delivery_location}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
