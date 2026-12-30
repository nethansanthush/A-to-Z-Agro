import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Globe, ShieldCheck } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export function Footer() {
  const { lang, setLang, t } = useApp();

  return (
    <footer className="bg-[#0b1811] text-[#d6e2da] border-t border-[#1c3a29]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/logo.jpg"
              alt="A to Z Agro"
              className="h-12 w-12 object-contain rounded-lg bg-white p-0.5"
            />
            <div>
              <h3 className="text-white font-bold text-lg">A to Z Agro</h3>
              <p className="text-xs text-[#c6a34f]">{t.vision}</p>
            </div>
          </div>
          <p className="text-sm text-[#a8beb0] leading-relaxed">
            Connecting Sri Lankan farmers, agricultural entrepreneurs, organizations, and agri-tourism providers with
            local and international markets.
          </p>
        </div>

        <div>
          <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider text-[#c6a34f]">
            {lang === 'si' ? 'ඉක්මන් සබැඳි' : lang === 'ta' ? 'விரைவு இணைப்புகள்' : 'Quick Links'}
          </h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/" className="hover:text-white transition">
                {t.nav.home}
              </Link>
            </li>
            <li>
              <Link to="/company" className="hover:text-white transition">
                {t.nav.company}
              </Link>
            </li>
            <li>
              <Link to="/team" className="hover:text-white transition">
                {t.nav.team}
              </Link>
            </li>
            <li>
              <Link to="/mission-vision" className="hover:text-white transition">
                {t.nav.missionVision}
              </Link>
            </li>
            <li>
              <Link to="/categories" className="hover:text-white transition">
                {t.nav.categories}
              </Link>
            </li>
            <li>
              <Link to="/services" className="hover:text-white transition">
                {t.nav.services}
              </Link>
            </li>
            <li>
              <Link to="/gallery" className="hover:text-white transition">
                {t.nav.gallery}
              </Link>
            </li>
            <li>
              <Link to="/directory" className="hover:text-white transition">
                {t.nav.directory}
              </Link>
            </li>
            <li>
              <Link to="/agri-tourism" className="hover:text-white transition">
                {t.nav.agriTourism}
              </Link>
            </li>
            <li>
              <Link to="/products" className="hover:text-white transition">
                {t.nav.products}
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-white transition">
                {t.nav.contact}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider text-[#c6a34f]">
            {lang === 'si' ? 'වේදිකා පිවිසුම' : lang === 'ta' ? 'தள அணுகல்' : 'Platform Access'}
          </h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/register" className="hover:text-white transition">
                {t.nav.register}
              </Link>
            </li>
            <li>
              <Link to="/inquiries" className="hover:text-white transition">
                {t.nav.inquiries}
              </Link>
            </li>
            <li>
              <Link to="/portal" className="hover:text-white transition">
                {t.nav.portal}
              </Link>
            </li>
            <li>
              <Link to="/announcements" className="hover:text-white transition">
                {t.nav.announcements}
              </Link>
            </li>
            <li>
              <Link to="/advertisements" className="hover:text-white transition">
                {t.nav.videos}
              </Link>
            </li>
            <li>
              <Link to="/admin/login" className="inline-flex items-center gap-1.5 hover:text-white transition">
                <ShieldCheck className="w-3.5 h-3.5 text-[#c6a34f]" />
                <span>{t.nav.admin}</span>
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <h4 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider text-[#c6a34f]">
            {t.nav.contact}
          </h4>
          <p className="text-sm font-medium text-white">D. M. J. Nilan Priya</p>
          <p className="text-sm flex items-center gap-2 text-[#a8beb0]">
            <Phone className="w-4 h-4 text-[#c6a34f] shrink-0" />
            <a href="tel:0775554515" className="hover:text-white">
              0775554515
            </a>
          </p>
          <p className="text-sm flex items-center gap-2 text-[#a8beb0]">
            <Mail className="w-4 h-4 text-[#c6a34f] shrink-0" />
            <a href={`mailto:${t.contact.emailValue}`} className="hover:text-white break-all">
              {t.contact.emailValue}
            </a>
          </p>
          <p className="text-sm flex items-start gap-2 text-[#a8beb0]">
            <MapPin className="w-4 h-4 text-[#c6a34f] shrink-0 mt-0.5" />
            <span>No. 70, Rathmalgas Ella, Kinigama, Bandarawela, Sri Lanka</span>
          </p>
          <div className="pt-2">
            <div className="inline-flex items-center gap-1.5 bg-[#12261b] border border-[#244734] rounded-lg p-1">
              <Globe className="w-3.5 h-3.5 text-[#c6a34f] ml-1.5" />
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  lang === 'en' ? 'bg-[#c6a34f] text-[#0b1811]' : 'text-[#c2d4c8] hover:text-white'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('si')}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  lang === 'si' ? 'bg-[#c6a34f] text-[#0b1811]' : 'text-[#c2d4c8] hover:text-white'
                }`}
              >
                සිංහල
              </button>
              <button
                type="button"
                onClick={() => setLang('ta')}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  lang === 'ta' ? 'bg-[#c6a34f] text-[#0b1811]' : 'text-[#c2d4c8] hover:text-white'
                }`}
              >
                தமிழ்
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-[#183123] py-4 px-4 text-center text-xs text-[#8ea597]">
        © {new Date().getFullYear()} A to Z Agro — Sri Lanka. {t.common.allRights}
      </div>
    </footer>
  );
}
