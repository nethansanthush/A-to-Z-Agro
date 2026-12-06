import { Link } from 'react-router-dom';
import { Leaf, Target, Compass, ShieldCheck, ArrowRight } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export function AboutPage() {
  const { t } = useApp();

  return (
    <div className="pb-16">
      <section className="bg-[#0e2a1b] text-white py-14 sm:py-18 px-4 border-b border-[#c6a34f]/30">
        <div className="max-w-5xl mx-auto text-center space-y-4">
          <span className="inline-block px-3 py-1 rounded-full bg-white/10 border border-[#c6a34f]/40 text-[#e7cf8f] text-xs font-semibold">
            A to Z Agro — Sri Lanka
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-bold">{t.about.title}</h1>
          <p className="text-lg sm:text-xl text-[#d4b56a] font-medium">{t.vision}</p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl p-7 border border-[#e2eae2] shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#143d27] text-[#c6a34f] flex items-center justify-center">
              <Compass className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-[#0f2e1d]">{t.about.whoWeAreTitle}</h2>
            <p className="text-sm text-[#43564b] leading-relaxed">{t.about.whoWeAreText}</p>
          </div>

          <div className="bg-[#143d27] text-white rounded-2xl p-7 border border-[#c6a34f]/40 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 text-[#c6a34f] flex items-center justify-center">
              <Leaf className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold">{t.about.visionTitle}</h2>
            <p className="text-lg font-display text-[#e9d292]">{t.vision}</p>
            <p className="text-sm text-[#d6e5dc] leading-relaxed">
              Empowering Sri Lankan producers across every district to thrive sustainably in local and global markets.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-7 border border-[#e2eae2] shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#143d27] text-[#c6a34f] flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-[#0f2e1d]">{t.about.missionTitle}</h2>
            <p className="text-sm text-[#43564b] leading-relaxed">{t.about.missionText}</p>
          </div>
        </div>

        <div className="space-y-6">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0f2e1d] text-center">
            {t.about.pillarsTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {t.about.pillars.map((pillar) => (
              <div
                key={pillar.title}
                className="bg-white rounded-2xl p-6 border border-[#e2eae2] space-y-2.5"
              >
                <div className="flex items-center gap-2 text-[#143d27] font-bold">
                  <ShieldCheck className="w-5 h-5 text-[#c6a34f] shrink-0" />
                  <h3>{pillar.title}</h3>
                </div>
                <p className="text-sm text-[#495b50] leading-relaxed">{pillar.text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#0e2a1b] text-white rounded-3xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h3 className="text-2xl font-bold">Join A to Z Agro Today</h3>
            <p className="text-sm text-[#d2e2d7]">
              Register your farm, agricultural enterprise, cooperative, or agri-tourism destination to reach local and international buyers.
            </p>
          </div>
          <Link
            to="/register"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#c6a34f] hover:bg-[#b5913c] text-[#0d130f] font-bold text-sm shrink-0"
          >
            <span>{t.hero.ctaRegister}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
