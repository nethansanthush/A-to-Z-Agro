import { Link } from 'react-router-dom';
import { Leaf, Target, ArrowRight, ShieldCheck } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { PageSeo } from '../components/PageSeo';

export function MissionVisionPage() {
  const { lang, t } = useApp();

  const visionElaboration =
    lang === 'si'
      ? 'තිරසාර, පරිසර හිතකාමී සහ ලෝක වෙළඳපොළ හා සම්බන්ධ ශ්‍රී ලාංකික කෘෂිකර්මාන්තයක් ගොඩනැගීම අපගේ දැක්මයි.'
      : lang === 'ta'
      ? 'சுற்றுச்சூழலுக்கு உகந்த, நிலையான மற்றும் உலகச் சந்தைகளுடன் இணைந்த இலங்கை விவசாயத்தை உருவாக்குவதே எமது நோக்கு.'
      : 'Empowering Sri Lankan producers across every district to thrive sustainably in local and international markets.';

  return (
    <div className="pb-16">
      <PageSeo
        title="Mission & Vision | A to Z Agro"
        description="Explore the Vision and Mission of A to Z Agro: Creating a Sustainable Agriculture World across Sri Lanka."
        canonicalPath="/mission-vision"
      />

      {/* Clean Editorial Gradient Hero */}
      <section className="relative py-16 sm:py-22 px-4 overflow-hidden bg-gradient-to-br from-[#081c11] via-[#113321] to-[#0b1f14] text-white border-b border-[#c6a34f]/35">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(198,163,79,0.16),transparent_55%)]"
        />
        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-4">
          <span className="inline-block px-3.5 py-1 rounded-full bg-white/10 border border-[#c6a34f]/50 text-[#e9d292] text-xs font-semibold">
            A to Z Agro — {t.hero.badge}
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-white">
            {t.nav.missionVision}
          </h1>
          <p className="text-lg sm:text-2xl text-[#d4b56a] font-semibold">{t.vision}</p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 space-y-12">
        {/* Distinct Separated Vision & Mission Cards */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <article className="bg-[#143d27] text-white rounded-3xl p-8 sm:p-10 border border-[#c6a34f]/50 shadow-lg flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-white/10 border border-[#c6a34f]/40 text-[#c6a34f] flex items-center justify-center">
                <Leaf className="w-6 h-6" />
              </div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#d4b56a]">
                {t.about.visionTitle}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#f3e1ab]">
                “{t.vision}”
              </h2>
              <p className="text-sm sm:text-base text-[#dbe8df] leading-relaxed">
                {visionElaboration}
              </p>
            </div>
            <div className="pt-2 border-t border-white/10">
              <Link
                to="/directory"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#e9d292] hover:text-white transition"
              >
                <span>{t.hero.ctaFarmers}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </article>

          <article className="bg-white rounded-3xl p-8 sm:p-10 border border-[#dce6dc] shadow-sm flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#143d27] text-[#c6a34f] flex items-center justify-center">
                <Target className="w-6 h-6" />
              </div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#8a6d28]">
                {t.about.missionTitle}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0f2e1d]">
                {t.about.missionTitle}
              </h2>
              <p className="text-sm sm:text-base text-[#43564b] leading-relaxed">
                {t.about.missionText}
              </p>
            </div>
            <div className="pt-2 border-t border-[#e8efe8]">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#143d27] hover:text-[#8a6d28] transition"
              >
                <span>{t.hero.ctaRegister}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </article>
        </section>

        {/* Supporting Pillars */}
        <section className="space-y-6">
          <h2 className="text-2xl font-bold text-[#0f2e1d] text-center">{t.about.pillarsTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {t.about.pillars.map((pillar) => (
              <div
                key={pillar.title}
                className="bg-white rounded-2xl p-6 border border-[#e2eae2] hover:border-[#c6a34f]/60 transition space-y-2"
              >
                <div className="flex items-center gap-2.5 text-[#143d27] font-bold">
                  <ShieldCheck className="w-5 h-5 text-[#c6a34f] shrink-0" />
                  <h3>{pillar.title}</h3>
                </div>
                <p className="text-sm text-[#495b50] leading-relaxed">{pillar.text}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
