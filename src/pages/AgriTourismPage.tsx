import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, Trees, GraduationCap, Home, ArrowRight } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Profile } from '../types';
import { ProfileCard } from '../components/ProfileCard';
import { useApp } from '../contexts/AppContext';

export function AgriTourismPage() {
  const { t } = useApp();
  const [hosts, setHosts] = useState<Profile[]>([]);
  const [districtFilter, setDistrictFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams({ agriTourism: 'true' });
    if (districtFilter) params.set('district', districtFilter);
    setLoading(true);
    apiRequest<Profile[]>(`/api/profiles?${params.toString()}`)
      .then(setHosts)
      .catch(() => setHosts([]))
      .finally(() => setLoading(false));
  }, [districtFilter]);

  const experiences = [
    { icon: Trees, title: 'Farm Visits & Harvest Walks', desc: 'Walk terraced organic vegetable plots and spice groves with local growers.' },
    { icon: GraduationCap, title: 'Educational Farm Tours', desc: 'Learn cinnamon peeling, artisanal tea rolling, composting, and agroforestry.' },
    { icon: Compass, title: 'Rural Nature Experiences', desc: 'Guided village trails, beekeeping showcases, and highland herbal tastings.' },
    { icon: Home, title: 'Eco-Lodges & Farm Stays', desc: 'Authentic sustainable rural accommodation amidst misty hills and paddy fields.' },
  ];

  const uniqueDistricts = Array.from(new Set(hosts.map((h) => h.district))).sort();

  return (
    <div className="pb-16 space-y-12">
      <section className="relative bg-[#0d2618] text-white py-16 px-4 overflow-hidden">
        <img
          src="/assets/background.jpg"
          alt="Sri Lanka Agri Tourism"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="relative z-10 max-w-6xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#c6a34f] text-[#0d130f] text-xs font-bold">
              <Compass className="w-3.5 h-3.5" />
              {t.nav.agriTourism}
            </span>
            <h1 className="font-display text-3xl sm:text-5xl font-bold">
              Experience Authentic Sri Lankan Agri Tourism
            </h1>
            <p className="text-[#dce9e0] text-sm sm:text-base leading-relaxed">
              Visit approved farms, spice estates, tea cooperatives, and eco-lodges offering educational farm tours, rural living experiences, and nature hospitality.
            </p>
          </div>
          <Link
            to="/register?agriTourism=1"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#c6a34f] hover:bg-[#b5913c] text-[#0d130f] font-bold text-sm self-start shrink-0"
          >
            <span>Register Agri Tourism Host</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {experiences.map((exp) => (
          <div key={exp.title} className="bg-white rounded-2xl p-5 border border-[#e2eae2] space-y-2">
            <div className="w-10 h-10 rounded-xl bg-[#143d27] text-[#c6a34f] flex items-center justify-center">
              <exp.icon className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-[#0f2e1d]">{exp.title}</h3>
            <p className="text-xs text-[#4a5e52] leading-relaxed">{exp.desc}</p>
          </div>
        ))}
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-[#0f2e1d]">Approved Agri Tourism Hosts</h2>
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-[#4a5e52]">Filter by District:</label>
            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="rounded-xl border border-[#cfdcd0] bg-white px-3 py-1.5 text-sm"
            >
              <option value="">All Districts</option>
              {uniqueDistricts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-[#55695c]">{t.common.loading}</div>
        ) : hosts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#dce6dc] p-10 text-center text-[#495b50]">
            No approved Agri Tourism hosts match this filter yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {hosts.map((host) => (
              <ProfileCard key={host.id} profile={host} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
