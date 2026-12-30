import { useState } from 'react';
import { Phone, Mail, MapPin, User, CheckCircle2, AlertCircle, Send } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { apiRequest } from '../lib/api';

export function ContactPage() {
  const { t } = useApp();
  const [form, setForm] = useState({ name: '', phone: '', email: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setFeedback({ ok: true, msg: res.message });
      setForm({ name: '', phone: '', email: '', subject: '', message: '' });
    } catch (err) {
      setFeedback({ ok: false, msg: err instanceof Error ? err.message : 'Unable to submit message.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-bold text-[#0f2e1d]">{t.contact.title}</h1>
        <p className="text-sm sm:text-base text-[#495b50]">{t.contact.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-[#0e2a1b] text-white rounded-3xl p-8 space-y-6 border border-[#c6a34f]/40">
          <div className="flex items-center gap-3">
            <img
              src="/assets/logo.jpg"
              alt="A to Z Agro"
              className="h-14 w-14 object-contain rounded-xl bg-white p-1"
            />
            <div>
              <h2 className="text-xl font-bold">A to Z Agro</h2>
              <p className="text-xs text-[#d4b56a]">{t.vision}</p>
            </div>
          </div>

          <div className="space-y-4 pt-2 text-sm">
            <div className="flex items-start gap-3">
              <User className="w-5 h-5 text-[#c6a34f] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-[#9cb4a6]">Founder / Primary Contact</p>
                <p className="font-semibold text-base">{t.contact.ownerName}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#c6a34f] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-[#9cb4a6]">{t.contact.phoneLabel}</p>
                <a href="tel:0775554515" className="font-semibold text-base hover:text-[#d4b56a]">
                  {t.contact.phoneValue}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#c6a34f] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-[#9cb4a6]">{t.contact.emailLabel}</p>
                <a
                  href={`mailto:${t.contact.emailValue}`}
                  className="font-semibold text-base hover:text-[#d4b56a] break-all"
                >
                  {t.contact.emailValue}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#c6a34f] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-[#9cb4a6]">{t.contact.addressLabel}</p>
                <p className="font-medium leading-relaxed">{t.contact.addressValue}</p>
              </div>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-3xl border border-[#dce6dc] p-6 sm:p-8 shadow-xs space-y-4"
        >
          <h2 className="text-xl font-bold text-[#0f2e1d]">{t.contact.formTitle}</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Your Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Telephone *</label>
              <input
                required
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="077XXXXXXX"
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Email (optional)</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Subject</label>
              <input
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="Partnership, Export, Support..."
                className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Message *</label>
            <textarea
              required
              rows={5}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
            />
          </div>

          {feedback && (
            <div
              className={`rounded-xl p-3.5 text-sm flex items-start gap-2 ${
                feedback.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-700'
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.msg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] disabled:opacity-50 text-white font-semibold text-sm"
          >
            <Send className="w-4 h-4 text-[#c6a34f]" />
            <span>{submitting ? 'Sending...' : t.contact.sendBtn}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
