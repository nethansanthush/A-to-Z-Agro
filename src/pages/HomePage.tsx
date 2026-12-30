import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Sprout,
  Compass,
  Store,
  ArrowRight,
  Megaphone,
  Video,
  CheckCircle2,
  Users,
  ShoppingBag,
  Globe2,
  Leaf,
  Handshake,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { apiRequest } from '../lib/api';
import type { Advertisement, Announcement, Profile } from '../types';
import { ProfileCard } from '../components/ProfileCard';
import { VideoEmbed } from '../components/VideoEmbed';
import { PageSeo } from '../components/PageSeo';

export function HomePage() {
  const { lang, t, categories } = useApp();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [featuredProfiles, setFeaturedProfiles] = useState<Profile[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [ads, setAds] = useState<Advertisement[]>([]);

  useEffect(() => {
    apiRequest<Profile[]>('/api/profiles?featured=true&limit=6')
      .then(setFeaturedProfiles)
      .catch(() => {});
    apiRequest<Announcement[]>('/api/announcements')
      .then((rows) => setAnnouncements(rows.slice(0, 3)))
      .catch(() => {});
    apiRequest<Advertisement[]>('/api/advertisements')
      .then((rows) => setAds(rows.slice(0, 2)))
      .catch(() => {});
  }, []);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      navigate('/directory');
      return;
    }
    navigate(`/search?q=${encodeURIComponent(q)}`);
  }

  const benefitIcons = [Users, Store, ShoppingBag, Leaf, Handshake, Compass];

  return (
    <div className="space-y-16 pb-16">
      <PageSeo
        title="A to Z Agro | Creating a Sustainable Agriculture World"
        description={t.hero.description}
        canonicalPath="/"
      />
      {/* HERO SECTION */}
      <section className="relative min-h-[540px] lg:min-h-[600px] flex items-center overflow-hidden bg-[#0b1f14]">
        <img
          src="/assets/background.jpg"
          alt="Sri Lankan sustainable agriculture hills and eco-tourism"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#091c11]/95 via-[#0f2c1b]/85 to-[#0b1811]/65" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 w-full">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-[#c6a34f]/50 text-[#e9d292] text-xs font-semibold tracking-wide backdrop-blur-xs">
              <Globe2 className="w-4 h-4 text-[#c6a34f]" />
              <span>{t.hero.badge}</span>
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight">
                {t.hero.title}
              </h1>
              <p className="text-xl sm:text-2xl font-semibold text-[#d4b56a]">{t.hero.subtitle}</p>
            </div>

            <p className="text-base sm:text-lg text-[#e1ece4] leading-relaxed max-w-2xl">
              {t.hero.description}
            </p>

            {/* Global Search Bar */}
            <form
              onSubmit={handleSearchSubmit}
              className="flex flex-col sm:flex-row gap-2 bg-white/95 p-2 rounded-2xl shadow-xl border border-[#c6a34f]/40 max-w-2xl"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="w-5 h-5 text-[#355341] ml-3 shrink-0" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.hero.searchPlaceholder}
                  aria-label={t.hero.searchPlaceholder}
                  className="w-full px-3 py-2.5 text-sm sm:text-base text-[#111814] bg-transparent focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#143d27] hover:bg-[#0c2718] text-white font-semibold text-sm transition shrink-0"
              >
                {t.hero.searchBtn}
              </button>
            </form>

            {/* 4 Hero CTAs */}
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/directory"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#143d27] hover:bg-[#1b5134] text-white font-semibold text-sm border border-[#c6a34f]/50 shadow-sm transition"
              >
                <Users className="w-4 h-4 text-[#c6a34f]" />
                <span>{t.hero.ctaFarmers}</span>
              </Link>
              <Link
                to="/products"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-[#eef4ef] text-[#143d27] font-semibold text-sm shadow-sm transition"
              >
                <Sprout className="w-4 h-4 text-[#143d27]" />
                <span>{t.hero.ctaProducts}</span>
              </Link>
              <Link
                to="/agri-tourism"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0b1811]/85 hover:bg-black text-white font-semibold text-sm border border-white/25 transition"
              >
                <Compass className="w-4 h-4 text-[#c6a34f]" />
                <span>{t.hero.ctaTourism}</span>
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#c6a34f] hover:bg-[#b89440] text-[#0d130f] font-bold text-sm shadow-sm transition"
              >
                <span>{t.hero.ctaRegister}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORIES GRID */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0f2e1d]">{t.home.categoriesTitle}</h2>
            <p className="text-sm sm:text-base text-[#4a5e52] mt-1">{t.home.categoriesSub}</p>
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143d27] hover:text-[#8a6d28]"
          >
            <span>{t.nav.products}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={cat.slug === 'agri-tourism' ? '/agri-tourism' : `/directory?category=${cat.slug}`}
              className="group bg-white rounded-2xl p-4 sm:p-5 border border-[#e3eae3] hover:border-[#c6a34f] hover:shadow-md transition flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between">
                <span className="p-2 rounded-xl bg-[#eef5f0] text-[#143d27] group-hover:bg-[#143d27] group-hover:text-[#c6a34f] transition">
                  <Sprout className="w-5 h-5" />
                </span>
                <ArrowRight className="w-4 h-4 text-[#8ea195] group-hover:text-[#143d27] group-hover:translate-x-0.5 transition" />
              </div>
              <div>
                <h3 className="font-bold text-[#0f2e1d] text-sm sm:text-base">
                  {lang === 'si' ? cat.name_si : lang === 'ta' ? cat.name_ta || cat.name_en : cat.name_en}
                </h3>
                <p className="text-xs text-[#55695c] mt-1 line-clamp-2">
                  {lang === 'si'
                    ? cat.description_si
                    : lang === 'ta'
                    ? cat.description_ta || cat.description_en
                    : cat.description_en}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* FEATURED PROFILES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0f2e1d]">{t.home.featuredTitle}</h2>
            <p className="text-sm sm:text-base text-[#4a5e52] mt-1">{t.home.featuredSub}</p>
          </div>
          <Link
            to="/directory"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#143d27] text-white text-sm font-semibold hover:bg-[#0d2a1a] transition self-start sm:self-auto"
          >
            <span>{t.home.viewAllDirectory}</span>
            <ArrowRight className="w-4 h-4 text-[#c6a34f]" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {featuredProfiles.map((p) => (
            <ProfileCard key={p.id} profile={p} />
          ))}
        </div>
      </section>

      {/* ANNOUNCEMENTS + VIDEO ADS */}
      <section className="bg-[#eef4ef] py-14 border-y border-[#dde7de]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          {/* Latest Announcements */}
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0f2e1d] flex items-center gap-2.5">
                  <Megaphone className="w-7 h-7 text-[#c6a34f]" />
                  <span>{t.home.announcementsTitle}</span>
                </h2>
                <p className="text-sm sm:text-base text-[#4a5e52] mt-1">{t.home.announcementsSub}</p>
              </div>
              <Link
                to="/announcements"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143d27] hover:text-[#8a6d28]"
              >
                <span>{t.home.viewAllAnnouncements}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {announcements.length === 0 ? (
              <p className="text-sm text-[#55695c] bg-white rounded-2xl p-6 border border-[#dce6dc]">
                No announcements published yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {announcements.map((a) => (
                  <article
                    key={a.id}
                    className="bg-white rounded-2xl p-6 border border-[#dce6dc] shadow-xs flex flex-col justify-between gap-3"
                  >
                    <div>
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-[#143d27]/10 text-[#143d27] mb-2">
                        {a.category.replace(/_/g, ' ')}
                      </span>
                      <h3 className="font-bold text-lg text-[#0f2e1d]">{a.title}</h3>
                      <p className="text-sm text-[#43564b] mt-2 line-clamp-3">{a.content}</p>
                    </div>
                    <p className="text-xs text-[#6e8175]">
                      {new Date(a.created_at).toLocaleDateString()}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Video Advertisements */}
          {ads.length > 0 && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#0f2e1d] flex items-center gap-2.5">
                    <Video className="w-7 h-7 text-[#c6a34f]" />
                    <span>{t.home.videosTitle}</span>
                  </h2>
                  <p className="text-sm sm:text-base text-[#4a5e52] mt-1">{t.home.videosSub}</p>
                </div>
                <Link
                  to="/advertisements"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143d27] hover:text-[#8a6d28]"
                >
                  <span>{t.home.viewAllVideos}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {ads.map((ad) => (
                  <div
                    key={ad.id}
                    className="bg-white rounded-2xl p-4 sm:p-5 border border-[#dce6dc] shadow-xs space-y-3"
                  >
                    <VideoEmbed url={ad.video_url} title={ad.title} />
                    <div>
                      <h3 className="font-bold text-[#0f2e1d] text-lg">{ad.title}</h3>
                      {ad.description && (
                        <p className="text-sm text-[#4a5e52] mt-1">{ad.description}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* WHY A TO Z AGRO */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0f2e1d]">{t.home.whyTitle}</h2>
          <p className="text-sm sm:text-base text-[#4a5e52]">{t.home.whySub}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {t.home.benefits.map((b, idx) => {
            const Icon = benefitIcons[idx % benefitIcons.length] || CheckCircle2;
            return (
              <div
                key={b.title}
                className="bg-white rounded-2xl p-6 border border-[#e3eae3] hover:border-[#c6a34f]/60 transition space-y-3"
              >
                <div className="w-11 h-11 rounded-xl bg-[#143d27] text-[#c6a34f] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-lg text-[#0f2e1d]">{b.title}</h3>
                <p className="text-sm text-[#495b50] leading-relaxed">{b.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
