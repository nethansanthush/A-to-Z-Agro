import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Image as ImageIcon, Video, X, ArrowRight } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { apiRequest } from '../lib/api';
import type { Advertisement, ProductItem, Profile } from '../types';
import { VideoEmbed } from '../components/VideoEmbed';
import { PageSeo } from '../components/PageSeo';

interface MediaItem {
  id: string;
  title: string;
  caption: string;
  src: string;
  group: 'producers' | 'products' | 'brand';
  linkTo?: string;
}

const STATIC_BRAND_MEDIA: MediaItem[] = [
  {
    id: 'asset-hero',
    title: 'A to Z Agro Sri Lanka',
    caption: 'Sustainable Sri Lankan agriculture & eco-tourism landscape',
    src: '/assets/background.jpg',
    group: 'brand',
    linkTo: '/agri-tourism',
  },
  {
    id: 'asset-tea',
    title: 'Ceylon Tea Showcase',
    caption: 'Highland tea producers & cooperatives',
    src: '/assets/samples/ceylon-tea.svg',
    group: 'brand',
    linkTo: '/products?category=tea',
  },
  {
    id: 'asset-spices',
    title: 'Ceylon Spices Showcase',
    caption: 'Authentic Ceylon spices & aromatic harvests',
    src: '/assets/samples/ceylon-spices.svg',
    group: 'brand',
    linkTo: '/products?category=spices',
  },
  {
    id: 'asset-veg',
    title: 'Highland Vegetables & Organics',
    caption: 'Fresh produce & sustainable cultivation',
    src: '/assets/samples/highland-vegetables.svg',
    group: 'brand',
    linkTo: '/products?category=vegetables',
  },
  {
    id: 'asset-fruits',
    title: 'Fruits, Flowers & Ornamentals',
    caption: 'Nurseries, tropical orchards & floriculture',
    src: '/assets/samples/fruits-flowers.svg',
    group: 'brand',
    linkTo: '/products?category=flowers',
  },
];

export function GalleryPage() {
  const { lang, t } = useApp();
  const [tab, setTab] = useState<'all' | 'producers' | 'products' | 'brand' | 'videos'>('all');
  const [photoItems, setPhotoItems] = useState<MediaItem[]>(STATIC_BRAND_MEDIA);
  const [videos, setVideos] = useState<Advertisement[]>([]);
  const [lightboxItem, setLightboxItem] = useState<MediaItem | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<Profile[]>('/api/profiles'),
      apiRequest<ProductItem[]>('/api/products'),
      apiRequest<Advertisement[]>('/api/advertisements'),
    ])
      .then(([profiles, products, ads]) => {
        const dynamicMedia: MediaItem[] = [];
        profiles.forEach((prof) => {
          (prof.images || []).forEach((img) => {
            dynamicMedia.push({
              id: `prof-${img.id}`,
              title: prof.business_name || prof.name,
              caption: `${prof.district}${prof.category_name_en ? ` • ${prof.category_name_en}` : ''}`,
              src: img.image_url,
              group: 'producers',
              linkTo: `/profiles/${prof.id}`,
            });
          });
        });

        products.forEach((prod) => {
          (prod.images || []).forEach((img) => {
            dynamicMedia.push({
              id: `prod-${img.id}`,
              title: prod.name,
              caption: `${prod.profile_business_name || prod.profile_name || ''} • ${prod.category_name_en}`,
              src: img.image_url,
              group: 'products',
              linkTo: `/products/${prod.id}`,
            });
          });
        });

        setPhotoItems([...dynamicMedia, ...STATIC_BRAND_MEDIA]);
        setVideos(ads);
      })
      .catch(() => {
        setPhotoItems(STATIC_BRAND_MEDIA);
      });
  }, []);

  const filteredPhotos =
    tab === 'all'
      ? photoItems
      : tab === 'videos'
      ? []
      : photoItems.filter((item) => item.group === tab);

  const tabs: Array<{ id: typeof tab; label: string }> = [
    { id: 'all', label: lang === 'si' ? 'සියල්ල' : lang === 'ta' ? 'அனைத்தும்' : 'All Media' },
    { id: 'producers', label: lang === 'si' ? 'ගොවිපළ සහ ව්‍යාපාර' : lang === 'ta' ? 'பண்ணைகள்' : 'Farms & Businesses' },
    { id: 'products', label: lang === 'si' ? 'නිෂ්පාදන' : lang === 'ta' ? 'பொருட்கள்' : 'Products' },
    { id: 'videos', label: lang === 'si' ? 'වීඩියෝ' : lang === 'ta' ? 'வீடியோக்கள்' : 'Video Showcases' },
    { id: 'brand', label: lang === 'si' ? 'කලා නිර්මාණ' : lang === 'ta' ? 'அடையாளம்' : 'Brand & Artwork' },
  ];

  return (
    <div className="pb-16">
      <PageSeo
        title="Media Gallery | A to Z Agro"
        description="Browse verified Sri Lankan farms, agricultural product photography, brand artwork, and video showcases across A to Z Agro."
        canonicalPath="/gallery"
      />

      {/* Gallery Hero */}
      <section className="bg-[#0e2a1b] text-white py-14 px-4 border-b border-[#c6a34f]/30">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-[#c6a34f]/40 text-[#e9d292] text-xs font-semibold">
              <ImageIcon className="w-3.5 h-3.5 text-[#c6a34f]" />
              <span>{t.nav.gallery}</span>
            </span>
            <h1 className="font-display text-3xl sm:text-5xl font-bold">{t.nav.gallery}</h1>
            <p className="text-sm sm:text-base text-[#d8e6dd] leading-relaxed">
              {t.home.videosSub}
            </p>
          </div>

          <Link
            to="/advertisements"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#c6a34f] hover:bg-[#b5913c] text-[#0d130f] font-bold text-sm transition self-start md:self-auto"
          >
            <Video className="w-4 h-4" />
            <span>{t.home.viewAllVideos}</span>
          </Link>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 space-y-10">
        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border transition ${
                tab === item.id
                  ? 'bg-[#143d27] text-white border-[#c6a34f]'
                  : 'bg-white text-[#1c2b22] border-[#d6e0d6] hover:bg-[#eef4ef]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Photos Grid */}
        {tab !== 'videos' && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPhotos.map((item) => (
              <article
                key={item.id}
                className="bg-white rounded-2xl border border-[#dce6dc] overflow-hidden shadow-xs hover:shadow-md hover:border-[#c6a34f]/70 transition flex flex-col justify-between"
              >
                <button
                  type="button"
                  onClick={() => setLightboxItem(item)}
                  className="block w-full h-56 bg-[#f2f6f2] overflow-hidden text-left cursor-pointer"
                >
                  <img
                    src={item.src}
                    alt={item.title}
                    loading="lazy"
                    className="w-full h-full object-cover hover:scale-105 transition duration-300"
                  />
                </button>
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-bold text-sm sm:text-base text-[#0f2e1d] truncate">
                      {item.title}
                    </h2>
                    <p className="text-xs text-[#55695c] truncate">{item.caption}</p>
                  </div>
                  {item.linkTo && (
                    <Link
                      to={item.linkTo}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#143d27] hover:text-[#8a6d28] shrink-0"
                    >
                      <span>View</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </section>
        )}

        {/* Video Advertisements Grid */}
        {(tab === 'all' || tab === 'videos') && videos.length > 0 && (
          <section className="space-y-5">
            <h2 className="text-2xl font-bold text-[#0f2e1d] flex items-center gap-2">
              <Video className="w-6 h-6 text-[#c6a34f]" />
              <span>{t.home.videosTitle}</span>
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {videos.map((ad) => (
                <div
                  key={ad.id}
                  className="bg-white rounded-2xl p-4 sm:p-5 border border-[#dce6dc] shadow-xs space-y-3"
                >
                  <VideoEmbed url={ad.video_url} title={ad.title} />
                  <div>
                    <h3 className="font-bold text-[#0f2e1d] text-base sm:text-lg">{ad.title}</h3>
                    {ad.description && (
                      <p className="text-sm text-[#4a5e52] mt-1">{ad.description}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Image Lightbox Modal */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#e3eae3]">
              <div>
                <h3 className="font-bold text-sm text-[#0f2e1d]">{lightboxItem.title}</h3>
                <p className="text-xs text-[#55695c]">{lightboxItem.caption}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label={lang === 'si' ? 'වසන්න' : lang === 'ta' ? 'மூடு' : 'Close'}
                className="p-1.5 rounded-lg text-[#495b50] hover:bg-[#eef4ef]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-[#f5f8f5] flex items-center justify-center max-h-[75vh]">
              <img
                src={lightboxItem.src}
                alt={lightboxItem.title}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
