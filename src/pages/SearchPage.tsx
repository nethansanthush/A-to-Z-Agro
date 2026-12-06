import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, Sprout, Megaphone } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Announcement, Category, ProductItem, Profile } from '../types';
import { ProfileCard } from '../components/ProfileCard';
import { ProductCard } from '../components/ProductCard';
import { useApp } from '../contexts/AppContext';

export function SearchPage() {
  const { lang } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const [input, setInput] = useState(initialQ);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{
    profiles: Profile[];
    products: ProductItem[];
    categories: Category[];
    announcements: Announcement[];
  }>({ profiles: [], products: [], categories: [], announcements: [] });

  useEffect(() => {
    const q = searchParams.get('q') || '';
    setInput(q);
    if (!q.trim()) {
      setResults({ profiles: [], products: [], categories: [], announcements: [] });
      return;
    }
    setLoading(true);
    apiRequest<typeof results>(`/api/search?q=${encodeURIComponent(q)}`)
      .then(setResults)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [searchParams]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearchParams(input.trim() ? { q: input.trim() } : {});
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold text-[#0f2e1d]">Global Search</h1>
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2 max-w-2xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64766b] absolute left-3.5 top-3" />
            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search farmers, businesses, spices, tea, districts, services..."
              className="w-full rounded-xl border border-[#cfdcd0] bg-white pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-[#143d27] text-white font-semibold text-sm"
          >
            Search
          </button>
        </form>
      </div>

      {loading ? (
        <div className="py-12 text-center text-[#55695c]">Searching...</div>
      ) : (
        <div className="space-y-10">
          {results.categories.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-[#0f2e1d] flex items-center gap-2">
                <Sprout className="w-5 h-5 text-[#c6a34f]" />
                <span>Matching Categories</span>
              </h2>
              <div className="flex flex-wrap gap-2">
                {results.categories.map((c) => (
                  <Link
                    key={c.id}
                    to={`/directory?category=${c.slug}`}
                    className="px-4 py-2 rounded-xl bg-white border border-[#dce6dc] hover:border-[#c6a34f] text-sm font-semibold text-[#143d27]"
                  >
                    {lang === 'si' ? c.name_si : lang === 'ta' ? c.name_ta || c.name_en : c.name_en}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.products && results.products.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-lg font-bold text-[#0f2e1d]">
                Approved Products ({results.products.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {results.products.map((prod) => (
                  <ProductCard key={prod.id} product={prod} />
                ))}
              </div>
            </section>
          )}

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-[#0f2e1d]">
              Approved Farmers & Businesses ({results.profiles.length})
            </h2>
            {results.profiles.length === 0 ? (
              <p className="text-sm text-[#55695c] bg-white rounded-2xl p-6 border border-[#dce6dc]">
                No matching approved profiles found.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {results.profiles.map((p) => (
                  <ProfileCard key={p.id} profile={p} />
                ))}
              </div>
            )}
          </section>

          {results.announcements.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-[#0f2e1d] flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-[#c6a34f]" />
                <span>Matching Announcements</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {results.announcements.map((a) => (
                  <div key={a.id} className="bg-white rounded-2xl p-5 border border-[#dce6dc]">
                    <h3 className="font-bold text-[#0f2e1d]">{a.title}</h3>
                    <p className="text-sm text-[#495b50] mt-1 line-clamp-2">{a.content}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
