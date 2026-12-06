import { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Upload, CheckCircle2, AlertCircle, ShieldAlert, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { apiRequest } from '../lib/api';
import { PhoneOtpBox } from '../components/PhoneOtpBox';

export function RegisterPage() {
  const { lang, t, categories, districts, dsByDistrict } = useApp();
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState({
    profile_type: 'farmer',
    name: '',
    business_name: '',
    category_slug: searchParams.get('agriTourism') === '1' ? 'agri-tourism' : 'vegetables',
    is_agri_tourism: searchParams.get('agriTourism') === '1',
    agri_tourism_services: '',
    village: '',
    district: 'Badulla',
    divisional_secretariat: '',
    phone: '',
    email: '',
    password: '',
    products: '',
    services: '',
    description: '',
    external_link: '',
  });

  const [phoneVerificationToken, setPhoneVerificationToken] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError('');
    const selected = Array.from(e.target.files || []);
    if (selected.length + photos.length > 3) {
      setError('You can upload a maximum of 3 photos per profile.');
      return;
    }
    for (const file of selected) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setError('Only JPG, PNG, and WebP images are permitted.');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError(`"${file.name}" exceeds the 5 MB file size limit.`);
        return;
      }
    }
    setPhotos((prev) => [...prev, ...selected].slice(0, 3));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      if (phoneVerificationToken) {
        fd.append('phoneVerificationToken', phoneVerificationToken);
      }
      photos.forEach((p) => fd.append('photos', p));

      const res = await apiRequest<{ ok: boolean; message: string }>('/api/profiles/register', {
        method: 'POST',
        body: fd,
      });
      setSubmittedMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration submission failed.');
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedMsg) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl border border-[#dce6dc] p-8 sm:p-10 text-center space-y-5 shadow-sm">
          <div className="w-14 h-14 rounded-full bg-emerald-100 text-[#143d27] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-[#0f2e1d]">Registration Submitted</h1>
          <p className="text-sm sm:text-base text-[#394b40] leading-relaxed">{submittedMsg}</p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/directory"
              className="px-5 py-2.5 rounded-xl bg-[#143d27] text-white text-sm font-semibold"
            >
              Browse Approved Directory
            </Link>
            <Link
              to="/portal"
              className="px-5 py-2.5 rounded-xl border border-[#cfdcd0] text-[#143d27] text-sm font-semibold"
            >
              Producer Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const dsSuggestions = dsByDistrict[form.district] || [];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-bold text-[#0f2e1d]">{t.register.title}</h1>
        <p className="text-sm sm:text-base text-[#495b50]">{t.register.subtitle}</p>
      </div>

      <div className="rounded-2xl bg-[#eef4ef] border border-[#cde0cf] p-4 flex items-start gap-3 text-xs sm:text-sm text-[#1c3b29]">
        <ShieldAlert className="w-5 h-5 text-[#c6a34f] shrink-0 mt-0.5" />
        <span>{t.register.pendingNotice}</span>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-[#dce6dc] p-6 sm:p-8 shadow-xs space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
              Registration Type *
            </label>
            <select
              value={form.profile_type}
              onChange={(e) => setForm({ ...form, profile_type: e.target.value })}
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm bg-white"
            >
              <option value="farmer">{t.directory.farmer}</option>
              <option value="entrepreneur">{t.directory.entrepreneur}</option>
              <option value="organization">{t.directory.organization}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
              Primary Category *
            </label>
            <select
              value={form.category_slug}
              onChange={(e) =>
                setForm({
                  ...form,
                  category_slug: e.target.value,
                  is_agri_tourism: e.target.value === 'agri-tourism' ? true : form.is_agri_tourism,
                })
              }
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm bg-white"
            >
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {lang === 'si' ? c.name_si : lang === 'ta' ? c.name_ta || c.name_en : c.name_en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
              Full Name *
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. K. M. Wijeratne"
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
              Business / Farm / Organization Name
            </label>
            <input
              value={form.business_name}
              onChange={(e) => setForm({ ...form, business_name: e.target.value })}
              placeholder="e.g. Uva Highland Organic Farm"
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">District *</label>
            <select
              required
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value, divisional_secretariat: '' })}
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm bg-white"
            >
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
              Divisional Secretariat *
            </label>
            <input
              required
              list="reg-ds-list"
              value={form.divisional_secretariat}
              onChange={(e) => setForm({ ...form, divisional_secretariat: e.target.value })}
              placeholder="e.g. Bandarawela"
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
            />
            <datalist id="reg-ds-list">
              {dsSuggestions.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Village *</label>
            <input
              required
              value={form.village}
              onChange={(e) => setForm({ ...form, village: e.target.value })}
              placeholder="e.g. Kinigama"
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Email (optional)</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@example.lk"
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        {/* Phone Number + Live OTP Verification */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#2d3e34]">
            Telephone Number * (Verify via OTP for instant trusted status & portal access)
          </label>
          <PhoneOtpBox
            phone={form.phone}
            purpose="registration"
            onPhoneChange={(val) => setForm({ ...form, phone: val })}
            onVerified={({ phone, verificationToken }) => {
              setForm((prev) => ({ ...prev, phone }));
              setPhoneVerificationToken(verificationToken);
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
              Products Grown / Sold
            </label>
            <input
              value={form.products}
              onChange={(e) => setForm({ ...form, products: e.target.value })}
              placeholder="e.g. Organic Carrots, Ceylon Cinnamon, Tea"
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
              Services Provided
            </label>
            <input
              value={form.services}
              onChange={(e) => setForm({ ...form, services: e.target.value })}
              placeholder="e.g. Wholesale Supply, Drip Irrigation, Farm Tours"
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
            Business / Farm Description *
          </label>
          <textarea
            required
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe your farming practices, sustainability methods, capacity, and offerings..."
            className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
          />
        </div>

        {/* Agri Tourism Option */}
        <div className="rounded-xl border border-[#dce6dc] p-4 bg-[#f9fbf9] space-y-3">
          <label className="inline-flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_agri_tourism}
              onChange={(e) => setForm({ ...form, is_agri_tourism: e.target.checked })}
              className="rounded border-[#143d27] text-[#143d27]"
            />
            <span className="text-sm font-semibold text-[#0f2e1d]">
              We also offer Agri Tourism experiences (Farm visits, Eco-stays, Educational tours)
            </span>
          </label>
          {form.is_agri_tourism && (
            <input
              value={form.agri_tourism_services}
              onChange={(e) => setForm({ ...form, agri_tourism_services: e.target.value })}
              placeholder="Describe your farm visits, educational tours, or accommodation..."
              className="w-full rounded-xl border border-[#cfdcd0] bg-white px-3.5 py-2 text-sm"
            />
          )}
        </div>

        {/* Single External Link + Optional Portal Password */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
              ONE Optional External Link (WhatsApp / Facebook / Instagram / Website)
            </label>
            <input
              value={form.external_link}
              onChange={(e) => setForm({ ...form, external_link: e.target.value })}
              placeholder="https://wa.me/9477... or https://facebook.com/..."
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
              Producer Portal Password (optional, min 6 chars)
            </label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Or sign in later with Phone OTP"
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        {/* Up to 3 Photos */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#2d3e34]">
            Upload Photos (Up to 3 images • JPG, PNG, WebP • Max 5 MB each)
          </label>
          <div className="flex flex-wrap items-center gap-3">
            {photos.length < 3 && (
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-[#8ea894] bg-[#f7faf7] hover:bg-[#eef4ef] text-sm font-medium text-[#143d27] cursor-pointer">
                <Upload className="w-4 h-4 text-[#c6a34f]" />
                <span>Add Photo ({photos.length}/3)</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
            {photos.map((file, idx) => (
              <div
                key={`${file.name}-${idx}`}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#eef4ef] text-xs font-medium text-[#143d27]"
              >
                <span className="truncate max-w-[160px]">{file.name}</span>
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove photo"
                  className="text-red-600 hover:text-red-800"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-sm text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] disabled:opacity-50 text-white font-bold text-sm sm:text-base shadow-sm transition"
        >
          {submitting ? 'Submitting Registration...' : 'Submit Registration for Approval'}
        </button>
      </form>
    </div>
  );
}
