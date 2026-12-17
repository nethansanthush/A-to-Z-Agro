import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X, Globe, ShieldCheck, UserCheck, PlusCircle } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { InstallAppButton } from './InstallAppButton';

export function Navbar() {
  const { lang, setLang, t, user } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/', label: t.nav.home, end: true },
    { to: '/about', label: t.nav.about },
    { to: '/directory', label: lang === 'si' ? 'නාමාවලිය' : lang === 'ta' ? 'பட்டியல்' : 'Directory' },
    { to: '/agri-tourism', label: t.nav.agriTourism },
    { to: '/products', label: lang === 'si' ? 'නිෂ්පාදන' : lang === 'ta' ? 'பொருட்கள்' : 'Products' },
    { to: '/announcements', label: t.nav.announcements },
    { to: '/advertisements', label: lang === 'ta' ? 'வீடியோ' : t.nav.videos },
    { to: '/contact', label: t.nav.contact },
  ];

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `px-2 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-[#143d27] text-white border border-[#c6a34f]/50'
        : 'text-[#1c2b22] hover:bg-[#eef2ee] hover:text-[#143d27]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#e3eae3] shadow-xs">
      {/* Subtle Top Utility Strip */}
      <div className="bg-[#0d2618] text-white text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <p className="text-[#d8e5dc] tracking-wide">
            <span className="text-[#c6a34f] font-semibold">A to Z Agro</span> — {t.vision}
          </p>
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-1" role="group" aria-label="Language switcher">
              <Globe className="w-3.5 h-3.5 text-[#c6a34f] shrink-0" />
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-0.5 rounded text-xs font-medium transition whitespace-nowrap ${
                  lang === 'en' ? 'bg-[#c6a34f] text-[#0d130f]' : 'text-white/80 hover:text-white'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('si')}
                className={`px-2 py-0.5 rounded text-xs font-medium transition whitespace-nowrap ${
                  lang === 'si' ? 'bg-[#c6a34f] text-[#0d130f]' : 'text-white/80 hover:text-white'
                }`}
              >
                සිංහල
              </button>
              <button
                type="button"
                onClick={() => setLang('ta')}
                className={`px-2 py-0.5 rounded text-xs font-medium transition whitespace-nowrap ${
                  lang === 'ta' ? 'bg-[#c6a34f] text-[#0d130f]' : 'text-white/80 hover:text-white'
                }`}
              >
                தமிழ்
              </button>
            </div>
            <span className="text-white/30 hidden sm:inline">|</span>
            <Link to="/inquiries" className="text-[#d8e5dc] hover:text-[#c6a34f] whitespace-nowrap">
              {t.nav.inquiries}
            </Link>
            <Link to="/portal" className="inline-flex items-center gap-1 text-[#d8e5dc] hover:text-[#c6a34f] whitespace-nowrap">
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{t.nav.portal}</span>
            </Link>
            <Link
              to={user?.role === 'admin' ? '/admin' : '/admin/login'}
              className="inline-flex items-center gap-1 text-[#d8e5dc] hover:text-[#c6a34f] whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{user?.role === 'admin' ? t.nav.dashboard : t.nav.admin}</span>
            </Link>
            <InstallAppButton variant="utility" />
          </div>
        </div>
      </div>

      {/* Main Nav */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
        <Link to="/" className="flex items-center gap-2 shrink-0" onClick={() => setMobileOpen(false)}>
          <img
            src="/assets/logo.jpg"
            alt="A to Z Agro Logo"
            className="h-10 w-10 object-contain rounded-lg border border-[#e3eae3] bg-white p-0.5"
          />
          <div className="leading-tight">
            <span className="block font-bold text-sm sm:text-base text-[#0f2e1d] tracking-tight whitespace-nowrap">
              A to Z Agro
            </span>
            <span className="block text-[10px] text-[#8a6d28] font-medium whitespace-nowrap">{t.tagline}</span>
          </div>
        </Link>

        <nav className="hidden xl:flex items-center gap-0.5 min-w-0" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/register"
            className="hidden sm:inline-flex items-center gap-1.5 bg-[#143d27] hover:bg-[#0d2a1a] text-white text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl border border-[#c6a34f]/40 shadow-xs transition whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4 text-[#c6a34f] shrink-0" />
            <span>{t.nav.register}</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="xl:hidden inline-flex items-center justify-center p-2 rounded-lg text-[#143d27] hover:bg-[#eef2ee]"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="xl:hidden border-t border-[#e3eae3] bg-white px-4 py-4 space-y-1.5 shadow-lg">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                  isActive ? 'bg-[#143d27] text-white' : 'text-[#1c2b22] hover:bg-[#eef2ee]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <div className="pt-2 border-t border-[#e3eae3] flex flex-col gap-2">
            <Link
              to="/inquiries"
              onClick={() => setMobileOpen(false)}
              className="w-full text-center border border-[#d6e0d6] text-[#143d27] font-medium py-2 rounded-xl text-sm"
            >
              {t.nav.inquiries}
            </Link>
            <Link
              to="/register"
              onClick={() => setMobileOpen(false)}
              className="w-full text-center bg-[#143d27] text-white font-semibold py-2.5 rounded-xl border border-[#c6a34f]/40"
            >
              {t.nav.register}
            </Link>
            <InstallAppButton variant="drawer" onInstalled={() => setMobileOpen(false)} />
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/portal"
                onClick={() => setMobileOpen(false)}
                className="text-center border border-[#d6e0d6] text-[#143d27] font-medium py-2 rounded-xl text-sm"
              >
                {t.nav.portal}
              </Link>
              <Link
                to={user?.role === 'admin' ? '/admin' : '/admin/login'}
                onClick={() => setMobileOpen(false)}
                className="text-center border border-[#d6e0d6] text-[#143d27] font-medium py-2 rounded-xl text-sm"
              >
                {user?.role === 'admin' ? t.nav.dashboard : t.nav.admin}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
