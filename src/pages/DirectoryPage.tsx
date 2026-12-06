import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { apiRequest } from '../lib/api';
import type { Profile } from '../types';
import { ProfileCard } from '../components/ProfileCard';

export function DirectoryPage() {
  const { lang, t, categories, districts, dsByDistrict } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [type, setType] = useState(searchParams.get('type') || '');
  const [district, setDistrict] = useState(searchParams.get('district') || '');
  const [ds, setDs] = useState(searchParams.get('ds') || '');
  const [product, setProduct] = useState(searchParams.get('product') || '');
  const [service, setService] = useState(searchParams.get('service') || '');
  const [agriTourism, setAgriTourism] = useState(searchParams.get('agriTourism') === 'true');

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category) params.set('category', category);
    if (type) params.set('type', type);
    if (district) params.set('district', district);
    if (ds.trim()) params.set('ds', ds.trim());
    if (product.trim()) params.set('product', product.trim());
    if (service.trim()) params.set('service', service.trim());
    if (agriTourism) params.set('agriTourism', 'true');

    setLoading(true);
    apiRequest<Profile[]>(`/api/profiles?${params.toString()}`)
      .then(setProfiles)
      .catch(() => setProfiles([]))
      .finally(() => setLoading(false));
  }, [q, category, type, district, ds, product, service, agriTourism]);

  function clearFilters() {
    setQ('');
    setCategory('');
    setType('');
    setDistrict('');
    setDs('');
    setProduct('');
    setService('');
    setAgriTourism(false);
    setSearchParams({});
  }

  const dsSuggestions = district ? dsByDistrict[district] || [] : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-bold text-[#0f2e1d]">{t.directory.title}</h1>
        <p className="text-sm sm:text-base text-[#495b50]">{t.directory.subtitle}</p>
      </div>

      {/* Filters Panel */}
      <div className="bg-white rounded-2xl border border-[#dce6dc] p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 font-semibold text-[#143d27] text-sm">
            <Filter className="w-4 h-4 text-[#c6a34f]" />
            <span>Directory Filters</span>
          </div>
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#143d27] hover:text-[#8a6d28] px-3 py-1.5 rounded-lg bg-[#eef4ef]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.directory.clearFilters}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#43564b] mb-1">{t.directory.searchLabel}</label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#6d8074] absolute left-3 top-2.5" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Name, village, keyword..."
                className="w-full rounded-xl border border-[#cfdcd0] pl-9 pr-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#43564b] mb-1">{t.directory.categoryLabel}</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm bg-white"
            >
              <option value="">{t.directory.allOption}</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {lang === 'si' ? c.name_si : lang === 'ta' ? c.name_ta || c.name_en : c.name_en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#43564b] mb-1">{t.directory.typeLabel}</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm bg-white"
            >
              <option value="">{t.directory.allOption}</option>
              <option value="farmer">{t.directory.farmer}</option>
              <option value="entrepreneur">{t.directory.entrepreneur}</option>
              <option value="organization">{t.directory.organization}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#43564b] mb-1">{t.directory.districtLabel}</label>
            <select
              value={district}
              onChange={(e) => {
                setDistrict(e.target.value);
                setDs('');
              }}
              className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm bg-white"
            >
              <option value="">{t.directory.allOption}</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#43564b] mb-1">{t.directory.dsLabel}</label>
            <input
              type="text"
              list="ds-list"
              value={ds}
              onChange={(e) => setDs(e.target.value)}
              placeholder="e.g. Bandarawela"
              className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
            />
            <datalist id="ds-list">
              {dsSuggestions.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#43564b] mb-1">{t.directory.productLabel}</label>
            <input
              type="text"
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              placeholder="e.g. Cinnamon, Tea, Carrots"
              className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#43564b] mb-1">{t.directory.serviceLabel}</label>
            <input
              type="text"
              value={service}
              onChange={(e) => setService(e.target.value)}
              placeholder="e.g. Drip irrigation, Farm tour"
              className="w-full rounded-xl border border-[#cfdcd0] px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none bg-[#f5f9f6] border border-[#d6e2d6] rounded-xl px-3.5 py-2 w-full">
              <input
                type="checkbox"
                checked={agriTourism}
                onChange={(e) => setAgriTourism(e.target.checked)}
                className="rounded border-[#143d27] text-[#143d27] focus:ring-[#143d27]"
              />
              <span className="text-sm font-medium text-[#143d27]">{t.directory.agriTourismOnly}</span>
            </label>
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="flex items-center justify-between text-sm text-[#495b50]">
        <span>
          {t.directory.showingCount} <strong className="text-[#0f2e1d]">{profiles.length}</strong>
        </span>
      </div>

      {loading ? (
        <div className="py-12 text-center text-[#55695c]">{t.common.loading}</div>
      ) : profiles.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#dce6dc] p-10 text-center space-y-3">
          <p className="text-[#43564b]">{t.directory.noResults}</p>
          <button
            type="button"
            onClick={clearFilters}
            className="px-4 py-2 rounded-xl bg-[#143d27] text-white text-sm font-semibold"
          >
            {t.directory.clearFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {profiles.map((p) => (
            <ProfileCard key={p.id} profile={p} />
          ))}
        </div>
      )}
    </div>
  );
}
