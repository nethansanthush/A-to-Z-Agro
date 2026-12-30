import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  ArrowRight,
  Compass,
  ShoppingBag,
  Handshake,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { apiRequest } from '../lib/api';
import type { Profile } from '../types';
import { ProfileCard } from '../components/ProfileCard';
import { PageSeo } from '../components/PageSeo';

export function ServicesPage() {
  const { lang, t } = useApp();
  const [serviceProfiles, setServiceProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<Profile[]>('/api/profiles?category=agricultural-services'),
      apiRequest<Profile[]>('/api/profiles?agriTourism=true'),
    ])
      .then(([servicesList, tourismList]) => {
        const merged = new Map<string, Profile>();
        [...servicesList, ...tourismList].forEach((p) => merged.set(p.id, p));
        setServiceProfiles(Array.from(merged.values()));
      })
      .catch(() => setServiceProfiles([]))
      .finally(() => setLoading(false));
  }, []);

  const coreServices = [
    {
      icon: Sprout,
      title: t.home.benefits[2]?.title || 'Agricultural Services & Products',
      desc: t.home.benefits[2]?.desc || '',
      to: '/directory?category=agricultural-services',
      cta: t.hero.ctaFarmers,
    },
    {
      icon: ShoppingBag,
      title: t.home.benefits[4]?.title || 'Direct Orders & Customer Inquiries',
      desc: t.home.benefits[4]?.desc || '',
      to: '/inquiries',
      cta: t.nav.inquiries,
    },
    {
      icon: Compass,
      title: t.home.benefits[5]?.title || 'Agri Tourism Experiences',
      desc: t.home.benefits[5]?.desc || '',
      to: '/agri-tourism',
      cta: t.nav.agriTourism,
    },
    {
      icon: Handshake,
      title: t.about.pillars[3]?.title || 'Supporting Farmers & Verification',
      desc: t.about.pillars[3]?.text || '',
      to: '/register',
      cta: t.hero.ctaRegister,
    },
  ];

  return (
    <div className="pb-16">
      <PageSeo
        title="Agricultural Services | A to Z Agro"
        description="Explore verified Sri Lankan agricultural services, direct producer ordering, agri-tourism experiences, and verified farm onboarding on A to Z Agro."
        canonicalPath="/services"
      />

      {/* Services Hero */}
      <section className="bg-[#0e2a1b] text-white py-14 sm:py-18 px-4 border-b border-[#c6a34f]/30">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-[#c6a34f]/40 text-[#e7cf8f] text-xs font-semibold">
              <Briefcase className="w-3.5 h-3.5 text-[#c6a34f]" />
              <span>{t.nav.services}</span>
            </span>
            <h1 className="font-display text-3xl sm:text-5xl font-bold">
              {lang === 'si'
                ? 'කෘෂිකාර්මික සේවාවන්'
                : lang === 'ta'
                ? 'வேளாண் சேவைகள்'
                : 'Agricultural Services'}
            </h1>
            <p className="text-sm sm:text-base text-[#d8e5dc] leading-relaxed">
              {t.about.missionText}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/inquiries"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#c6a34f] hover:bg-[#b5913c] text-[#0d130f] font-bold text-sm transition"
            >
              <span>{t.nav.inquiries}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/20 transition"
            >
              <ShieldCheck className="w-4 h-4 text-[#c6a34f]" />
              <span>{t.nav.register}</span>
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 space-y-14">
        {/* Core Platform Services */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {coreServices.map((srv) => {
            const Icon = srv.icon;
            return (
              <div
                key={srv.title}
                className="bg-white rounded-2xl p-6 border border-[#dce6dc] hover:border-[#c6a34f] hover:-translate-y-0.5 hover:shadow-md transition flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-[#143d27] text-[#c6a34f] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-lg text-[#0f2e1d]">{srv.title}</h2>
                  <p className="text-sm text-[#495b50] leading-relaxed">{srv.desc}</p>
                </div>
                <Link
                  to={srv.to}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143d27] hover:text-[#8a6d28]"
                >
                  <span>{srv.cta}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            );
          })}
        </section>

        {/* Approved Service & Agri-Tourism Providers */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0f2e1d]">
                {lang === 'si'
                  ? 'අනුමත කෘෂි සේවා සපයන්නන්'
                  : lang === 'ta'
                  ? 'அங்கீகரிக்கப்பட்ட வேளாண் சேவை வழங்குநர்கள்'
                  : 'Verified Service & Experience Providers'}
              </h2>
              <p className="text-sm text-[#4a5e52] mt-1">{t.directory.subtitle}</p>
            </div>
            <Link
              to="/directory"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143d27] hover:text-[#8a6d28]"
            >
              <span>{t.home.viewAllDirectory}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center text-[#55695c]">{t.common.loading}</div>
          ) : serviceProfiles.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#dce6dc] p-8 text-center space-y-3">
              <p className="text-sm text-[#495b50]">
                {lang === 'si'
                  ? 'සියලුම තහවුරු කළ ව්‍යාපාර සහ සේවාවන් නාමාවලිය තුළින් පිරික්සන්න.'
                  : lang === 'ta'
                  ? 'அனைத்து சரிபார்க்கப்பட்ட வணிகங்கள் மற்றும் சேவைகளைப் பட்டியலில் காண்க.'
                  : 'Browse our complete verified producer directory or register your agricultural service today.'}
              </p>
              <Link
                to="/directory"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143d27] text-white text-sm font-semibold"
              >
                <span>{t.home.viewAllDirectory}</span>
                <ArrowRight className="w-4 h-4 text-[#c6a34f]" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {serviceProfiles.map((p) => (
                <ProfileCard key={p.id} profile={p} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
