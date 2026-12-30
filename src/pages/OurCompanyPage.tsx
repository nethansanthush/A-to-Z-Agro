import { Link } from 'react-router-dom';
import {
  Building2,
  ArrowRight,
  Compass,
  ShieldCheck,
  MapPin,
  Phone,
  Mail,
  Users,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { PageSeo } from '../components/PageSeo';

export function OurCompanyPage() {
  const { lang, t } = useApp();

  const subtitle =
    lang === 'si'
      ? 'ශ්‍රී ලංකාවේ ගොවීන්, කෘෂි ව්‍යවසායකයින් සහ පාරිභෝගිකයින් එක් කරන විශ්වාසනීය ඩිජිටල් වේදිකාව.'
      : lang === 'ta'
      ? 'இலங்கை விவசாயிகள், வேளாண் தொழில்முனைவோர் மற்றும் வாடிக்கையாளர்களை இணைக்கும் நம்பகமான டிஜிட்டல் தளம்.'
      : 'Bridging Sri Lankan farms, agricultural enterprises, and global buyers through verified digital trade.';

  return (
    <div className="pb-16">
      <PageSeo
        title="Our Company | A to Z Agro"
        description="Learn about A to Z Agro — our purpose, core values, verified Sri Lankan agriculture network, and company foundations in Bandarawela, Sri Lanka."
        canonicalPath="/company"
      />

      {/* Split Editorial Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0a1f14] via-[#123522] to-[#0b1811] text-white border-b border-[#c6a34f]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-[#c6a34f]/50 text-[#e9d292] text-xs font-semibold">
              <Building2 className="w-3.5 h-3.5 text-[#c6a34f]" />
              <span>{t.nav.company}</span>
            </span>
            <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight">
              A to Z Agro — {t.hero.badge}
            </h1>
            <p className="text-base sm:text-lg text-[#d8e6dd] leading-relaxed max-w-2xl">
              {subtitle}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/mission-vision"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#c6a34f] hover:bg-[#b5913c] text-[#0d130f] font-bold text-sm transition"
              >
                <span>{t.nav.missionVision}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/team"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/20 transition"
              >
                <Users className="w-4 h-4 text-[#c6a34f]" />
                <span>{t.nav.team}</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white/5 backdrop-blur-xs border border-[#c6a34f]/35 rounded-3xl p-6 sm:p-7 space-y-5 shadow-xl">
              <div className="flex items-center gap-4">
                <img
                  src="/assets/logo.jpg"
                  alt="A to Z Agro Logo"
                  className="w-16 h-16 rounded-2xl bg-white object-contain p-1 border border-[#c6a34f]/50 shrink-0"
                />
                <div>
                  <h2 className="font-bold text-lg text-white">A to Z Agro</h2>
                  <p className="text-xs text-[#d4b56a]">{t.tagline}</p>
                </div>
              </div>
              <div className="space-y-2.5 text-sm text-[#dce8e0] border-t border-white/10 pt-4">
                <p className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#c6a34f] shrink-0 mt-0.5" />
                  <span>{t.contact.addressValue}</span>
                </p>
                <p className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#c6a34f] shrink-0" />
                  <a href="tel:0775554515" className="hover:text-[#c6a34f] transition">
                    {t.contact.phoneValue}
                  </a>
                </p>
                <p className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#c6a34f] shrink-0" />
                  <a
                    href={`mailto:${t.contact.emailValue}`}
                    className="hover:text-[#c6a34f] transition break-all"
                  >
                    {t.contact.emailValue}
                  </a>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 space-y-14">
        {/* Who We Are & What We Do */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
          <div className="bg-white rounded-3xl p-7 sm:p-9 border border-[#e1ebe2] shadow-xs space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#143d27] text-[#c6a34f] flex items-center justify-center">
              <Compass className="w-5 h-5" />
            </div>
            <h2 className="text-2xl font-bold text-[#0f2e1d]">{t.about.whoWeAreTitle}</h2>
            <p className="text-sm sm:text-base text-[#43564b] leading-relaxed">
              {t.about.whoWeAreText}
            </p>
          </div>

          <div className="bg-[#eef4ef] rounded-3xl p-7 sm:p-9 border border-[#d6e4d8] space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#0e2a1b] text-[#c6a34f] flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <h2 className="text-2xl font-bold text-[#0f2e1d]">
              {lang === 'si' ? 'අප කරන කාර්යය' : lang === 'ta' ? 'நாம் செய்வது' : 'What We Do'}
            </h2>
            <p className="text-sm sm:text-base text-[#3b4f43] leading-relaxed">
              {t.about.missionText}
            </p>
          </div>
        </section>

        {/* Core Values & Pillars */}
        <section className="space-y-6">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0f2e1d]">
              {t.about.pillarsTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#4a5e52]">{t.home.whySub}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {t.about.pillars.map((pillar) => (
              <article
                key={pillar.title}
                className="bg-white rounded-2xl p-6 border border-[#e2eae2] hover:border-[#c6a34f]/70 hover:-translate-y-0.5 hover:shadow-md transition space-y-2.5"
              >
                <div className="flex items-center gap-2 text-[#143d27] font-bold">
                  <ShieldCheck className="w-5 h-5 text-[#c6a34f] shrink-0" />
                  <h3>{pillar.title}</h3>
                </div>
                <p className="text-sm text-[#495b50] leading-relaxed">{pillar.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Why A to Z Agro */}
        <section className="space-y-6">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0f2e1d]">{t.home.whyTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {t.home.benefits.map((b) => (
              <div
                key={b.title}
                className="bg-white rounded-2xl p-6 border border-[#e3eae3] hover:border-[#143d27]/40 transition space-y-2"
              >
                <h3 className="font-bold text-base text-[#0f2e1d]">{b.title}</h3>
                <p className="text-sm text-[#495b50] leading-relaxed">{b.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
