import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sprout, Search, ArrowRight, Store } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { PageSeo } from '../components/PageSeo';

const CATEGORY_SAMPLE_ART: Record<string, string> = {
  vegetables: '/assets/samples/highland-vegetables.svg',
  'organic-products': '/assets/samples/highland-vegetables.svg',
  fruits: '/assets/samples/fruits-flowers.svg',
  flowers: '/assets/samples/fruits-flowers.svg',
  'ornamental-plants': '/assets/samples/fruits-flowers.svg',
  spices: '/assets/samples/ceylon-spices.svg',
  tea: '/assets/samples/ceylon-tea.svg',
  coffee: '/assets/samples/ceylon-tea.svg',
};

export function CategoriesPage() {
  const { lang, t, categories } = useApp();
  const [filterText, setFilterText] = useState('');

  const cleanFilter = filterText.trim().toLowerCase();
  const visibleCategories = cleanFilter
    ? categories.filter((c) => {
        const name = `${c.name_en} ${c.name_si} ${c.name_ta || ''}`.toLowerCase();
        const desc = `${c.description_en} ${c.description_si} ${c.description_ta || ''}`.toLowerCase();
        return name.includes(cleanFilter) || desc.includes(cleanFilter);
      })
    : categories;

  return (
    <div className="pb-16">
      <PageSeo
        title="Agricultural Categories | A to Z Agro"
        description="Explore verified Sri Lankan agricultural categories on A to Z Agro: Vegetables, Fruits, Spices, Tea, Coffee, Organic Products, Services, and Agri Tourism."
        canonicalPath="/categories"
      />

      {/* Dedicated Categories Hero */}
      <section className="bg-gradient-to-r from-[#0e2a1b] to-[#17462d] text-white py-14 px-4 border-b border-[#c6a34f]/30">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-[#c6a34f]/40 text-[#e9d292] text-xs font-semibold">
              <Sprout className="w-3.5 h-3.5 text-[#c6a34f]" />
              <span>{t.nav.categories}</span>
            </span>
            <h1 className="font-display text-3xl sm:text-5xl font-bold">{t.home.categoriesTitle}</h1>
            <p className="text-sm sm:text-base text-[#d8e6dd] leading-relaxed">
              {t.home.categoriesSub}
            </p>
          </div>

          <div className="w-full lg:w-80 relative">
            <Search className="w-4 h-4 text-[#8ea597] absolute left-3.5 top-3.5" />
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={t.directory.searchLabel}
              aria-label={t.directory.searchLabel}
              className="w-full rounded-xl bg-white text-[#111814] pl-10 pr-4 py-2.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-[#c6a34f]"
            />
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 space-y-10">
        {visibleCategories.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#dce6dc] p-10 text-center text-sm text-[#495b50]">
            {lang === 'si'
              ? 'ගැළපෙන ප්‍රභේද හමු නොවීය.'
              : lang === 'ta'
              ? 'பொருந்தும் வகைகள் எதுவும் இல்லை.'
              : 'No matching categories found.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleCategories.map((cat) => {
              const title =
                lang === 'si' ? cat.name_si : lang === 'ta' ? cat.name_ta || cat.name_en : cat.name_en;
              const desc =
                lang === 'si'
                  ? cat.description_si
                  : lang === 'ta'
                  ? cat.description_ta || cat.description_en
                  : cat.description_en;
              const art = CATEGORY_SAMPLE_ART[cat.slug];
              const primaryTarget =
                cat.slug === 'agri-tourism'
                  ? '/agri-tourism'
                  : cat.slug === 'agricultural-services'
                  ? '/services'
                  : `/products?category=${cat.slug}`;

              return (
                <article
                  key={cat.id}
                  className="bg-white rounded-3xl border border-[#e0eae0] hover:border-[#c6a34f] hover:-translate-y-0.5 hover:shadow-md transition overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {art ? (
                      <div className="h-36 bg-[#f2f7f2] border-b border-[#e8efe8] overflow-hidden flex items-center justify-center">
                        <img
                          src={art}
                          alt={title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="h-36 bg-gradient-to-br from-[#143d27] to-[#0e2a1b] flex items-center justify-center">
                        <Sprout className="w-12 h-12 text-[#c6a34f]" />
                      </div>
                    )}

                    <div className="p-6 space-y-2">
                      <h2 className="text-xl font-bold text-[#0f2e1d]">{title}</h2>
                      <p className="text-sm text-[#495b50] leading-relaxed">{desc}</p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 grid grid-cols-2 gap-2.5">
                    <Link
                      to={primaryTarget}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] text-white text-xs font-semibold whitespace-nowrap transition"
                    >
                      <span>{lang === 'si' ? 'නිෂ්පාදන' : lang === 'ta' ? 'பொருட்கள்' : 'Products'}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#c6a34f] shrink-0" />
                    </Link>
                    <Link
                      to={`/directory?category=${cat.slug}`}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#cfdcd0] hover:bg-[#eef4ef] text-[#143d27] text-xs font-semibold whitespace-nowrap transition"
                    >
                      <Store className="w-3.5 h-3.5 shrink-0" />
                      <span>{lang === 'si' ? 'නාමාවලිය' : lang === 'ta' ? 'பட்டியல்' : 'Directory'}</span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
