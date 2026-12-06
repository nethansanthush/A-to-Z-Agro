import { useEffect, useState } from 'react';
import { Video } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Advertisement } from '../types';
import { useApp } from '../contexts/AppContext';
import { VideoEmbed } from '../components/VideoEmbed';

export function AdvertisementsPage() {
  const { t } = useApp();
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<Advertisement[]>('/api/advertisements')
      .then(setAds)
      .catch(() => setAds([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#0f2e1d] flex items-center gap-3">
          <Video className="w-8 h-8 text-[#c6a34f]" />
          <span>{t.nav.videos}</span>
        </h1>
        <p className="text-sm sm:text-base text-[#495b50] mt-1">
          Curated promotional showcases, agricultural innovations, and business spotlights from Sri Lanka.
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-[#55695c]">{t.common.loading}</div>
      ) : ads.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#dce6dc] p-10 text-center text-[#495b50]">
          No video advertisements are currently published.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {ads.map((ad) => (
            <article
              key={ad.id}
              className="bg-white rounded-2xl border border-[#dce6dc] p-5 shadow-xs space-y-4"
            >
              <VideoEmbed url={ad.video_url} title={ad.title} />
              <div className="space-y-1.5">
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-[#eef4ef] text-[#143d27]">
                  {ad.category.replace(/_/g, ' ')}
                </span>
                <h2 className="text-xl font-bold text-[#0f2e1d]">{ad.title}</h2>
                {ad.description && (
                  <p className="text-sm text-[#43564b] leading-relaxed">{ad.description}</p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
