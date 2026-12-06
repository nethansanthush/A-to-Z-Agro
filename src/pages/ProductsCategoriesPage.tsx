import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Sprout, Search, RotateCcw, Package } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { apiRequest } from '../lib/api';
import type { ProductItem, Profile } from '../types';
import { ProductCard } from '../components/ProductCard';
import { ProfileCard } from '../components/ProfileCard';

export function ProductsCategoriesPage() {
  const { lang, t, categories, districts } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedSlug, setSelectedSlug] = useState(searchParams.get('category') || '');
  const [q, setQ] = useState('');
  const [cultivation, setCultivation] = useState('');
  const [district, setDistrict] = useState('');

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const prodParams = new URLSearchParams();
    if (selectedSlug) prodParams.set('category', selectedSlug);
    if (q.trim()) prodParams.set('q', q.trim());
    if (cultivation) prodParams.set('cultivation', cultivation);
    if (district) prodParams.set('district', district);

    const profParams = new URLSearchParams();
    if (selectedSlug) profParams.set('category', selectedSlug);
    if (q.trim()) profParams.set('q', q.trim());
    if (district) profParams.set('district', district);

    setLoading(true);
    Promise.all([
      apiRequest<ProductItem[]>(`/api/products?${prodParams.toString()}`),
      apiRequest<Profile[]>(`/api/profiles?${profParams.toString()}`),
    ])
      .then(([prodList, profList]) => {
        setProducts(prodList);
        setProfiles(profList);
      })
      .catch(() => {
        setProducts([]);
        setProfiles([]);
      })
      .finally(() => setLoading(false));
  }, [selectedSlug, q, cultivation, district]);

  function selectCategory(slug: string) {
    setSelectedSlug(slug);
    if (slug) setSearchParams({ category: slug });
    else setSearchParams({});
  }

  function clearFilters() {
    setQ('');
    setCultivation('');
    setDistrict('');
    selectCategory('');
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-bold text-[#0f2e1d]">{t.nav.products}</h1>
        <p className="text-sm sm:text-base text-[#495b50]">
          Browse verified, administrator-approved agricultural products directly linked to Sri Lankan farmers and businesses.
        </p>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => selectCategory('')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold border transition ${
            selectedSlug === ''
              ? 'bg-[#143d27] text-white border-[#c6a34f]'
              : 'bg-white text-[#1c2b22] border-[#d6e0d6] hover:bg-[#eef4ef]'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.slug}
            type="button"
            onClick={() => selectCategory(cat.slug)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border transition ${
              selectedSlug === cat.slug
                ? 'bg-[#143d27] text-white border-[#c6a34f]'
                : 'bg-white text-[#1c2b22] border-[#d6e0d6] hover:bg-[#eef4ef]'
            }`}
          >
            <Sprout className="w-3.5 h-3.5 text-[#c6a34f]" />
            <span>
              {lang === 'si' ? cat.name_si : lang === 'ta' ? cat.name_ta || cat.name_en : cat.name_en}
            </span>
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-[#dce6dc] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
        <div className="relative">
          <Search className="w-4 h-4 text-[#6d8074] absolute left-3 top-2.5" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search products or farmers..."
            className="w-full rounded-xl border border-[#cfdcd0] pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={cultivation}
          onChange={(e) => setCultivation(e.target.value)}
          className="rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm bg-white"
        >
          <option value="">All Cultivation Types</option>
          <option value="organic">Organic Only</option>
          <option value="natural">Natural Only</option>
          <option value="conventional">Standard</option>
        </select>
        <select
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
          className="rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm bg-white"
        >
          <option value="">All Districts</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={clearFilters}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#eef4ef] text-[#143d27] text-sm font-semibold hover:bg-[#e1ebe2]"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{t.directory.clearFilters}</span>
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-[#55695c]">{t.common.loading}</div>
      ) : (
        <div className="space-y-12">
          {/* Approved Products Grid */}
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#0f2e1d] flex items-center gap-2">
              <Package className="w-5 h-5 text-[#c6a34f]" />
              <span>Approved Products ({products.length})</span>
            </h2>
            {products.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#dce6dc] p-8 text-center text-sm text-[#495b50]">
                No approved products match your current selection yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((prod) => (
                  <ProductCard key={prod.id} product={prod} />
                ))}
              </div>
            )}
          </section>

          {/* Matching Approved Producers */}
          {profiles.length > 0 && (
            <section className="space-y-4 pt-4 border-t border-[#e3eae3]">
              <h2 className="text-xl font-bold text-[#0f2e1d]">
                Approved Producers in This Selection ({profiles.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {profiles.map((p) => (
                  <ProfileCard key={p.id} profile={p} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
