import { useEffect, useState } from 'react';
import { Megaphone, Calendar } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Announcement } from '../types';
import { useApp } from '../contexts/AppContext';

export function AnnouncementsPage() {
  const { t } = useApp();
  const [items, setItems] = useState<Announcement[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<Announcement[]>('/api/announcements')
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = categoryFilter ? items.filter((i) => i.category === categoryFilter) : items;
  const categories = Array.from(new Set(items.map((i) => i.category)));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#0f2e1d] flex items-center gap-3">
            <Megaphone className="w-8 h-8 text-[#c6a34f]" />
            <span>{t.nav.announcements}</span>
          </h1>
          <p className="text-sm sm:text-base text-[#495b50] mt-1">
            Official agricultural notices, seasonal farming updates, community announcements, and greetings.
          </p>
        </div>

        {categories.length > 0 && (
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-[#cfdcd0] bg-white px-3.5 py-2 text-sm"
          >
            <option value="">All Notices</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div className="py-12 text-center text-[#55695c]">{t.common.loading}</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#dce6dc] p-10 text-center text-[#495b50]">
          No published announcements available at the moment.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="bg-white rounded-2xl border border-[#dce6dc] p-6 shadow-xs space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wide bg-[#143d27]/10 text-[#143d27]">
                    {item.category.replace(/_/g, ' ')}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-[#64766b]">
                    <Calendar className="w-3.5 h-3.5 text-[#c6a34f]" />
                    {new Date(item.created_at).toLocaleDateString()}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-[#0f2e1d]">{item.title}</h2>
                <p className="text-sm text-[#394b40] whitespace-pre-line leading-relaxed">{item.content}</p>
              </div>
              {item.media_url && (
                <img
                  src={item.media_url}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-48 object-cover rounded-xl border border-[#e3eae3]"
                />
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
