import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  Globe,
  ShieldCheck,
  UserCheck,
  PlusCircle,
  ChevronDown,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { InstallAppButton } from './InstallAppButton';

export function Navbar() {
  const { lang, setLang, t, user } = useApp();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [aboutMenuOpen, setAboutMenuOpen] = useState(false);
  const [mobileAboutOpen, setMobileAboutOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const isAboutActive =
    pathname === '/about' ||
    pathname === '/company' ||
    pathname === '/team' ||
    pathname === '/mission-vision';

  useEffect(() => {
    setAboutMenuOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setAboutMenuOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setAboutMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const aboutSubItems = [
    { to: '/company', label: t.nav.company },
    { to: '/team', label: t.nav.team },
    { to: '/mission-vision', label: t.nav.missionVision },
    { to: '/about', label: t.nav.aboutOverview },
  ];

  const primaryNavAfterAbout = [
    { to: '/categories', label: t.nav.categories },
    { to: '/services', label: t.nav.services },
    { to: '/gallery', label: t.nav.gallery },
    { to: '/directory', label: lang === 'si' ? 'නාමාවලිය' : lang === 'ta' ? 'பட்டியல்' : 'Directory' },
    { to: '/products', label: lang === 'si' ? 'නිෂ්පාදන' : lang === 'ta' ? 'பொருட்கள்' : 'Products' },
    { to: '/agri-tourism', label: t.nav.agriTourism },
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
          <NavLink to="/" end className={linkClass}>
            {t.nav.home}
          </NavLink>

          {/* About Us Dropdown */}
          <div
            ref={dropdownRef}
            className="relative"
            onMouseEnter={() => setAboutMenuOpen(true)}
            onMouseLeave={() => setAboutMenuOpen(false)}
          >
            <button
              type="button"
              onClick={() => setAboutMenuOpen((prev) => !prev)}
              aria-expanded={aboutMenuOpen}
              aria-haspopup="menu"
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                isAboutActive
                  ? 'bg-[#143d27] text-white border border-[#c6a34f]/50'
                  : 'text-[#1c2b22] hover:bg-[#eef2ee] hover:text-[#143d27]'
              }`}
            >
              <span>{t.nav.about}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${aboutMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {aboutMenuOpen && (
              <div
                role="menu"
                aria-label={t.nav.about}
                className="animate-dropdown-reveal absolute left-0 top-full pt-1 w-52 z-50"
              >
                <div className="bg-white rounded-xl border border-[#dce6dc] shadow-lg py-1.5">
                  {aboutSubItems.map((sub) => (
                    <NavLink
                      key={sub.to}
                      to={sub.to}
                      role="menuitem"
                      onClick={() => setAboutMenuOpen(false)}
                      className={({ isActive }) =>
                        `block px-3.5 py-2 text-xs font-medium transition ${
                          isActive
                            ? 'bg-[#143d27] text-white'
                            : 'text-[#1c2b22] hover:bg-[#eef4ef] hover:text-[#143d27]'
                        }`
                      }
                    >
                      {sub.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            )}
          </div>

          {primaryNavAfterAbout.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkClass}>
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
          <NavLink
            to="/"
            end
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `block px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                isActive ? 'bg-[#143d27] text-white' : 'text-[#1c2b22] hover:bg-[#eef2ee]'
              }`
            }
          >
            {t.nav.home}
          </NavLink>

          {/* Mobile Expandable About Us Submenu */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setMobileAboutOpen((prev) => !prev)}
              aria-expanded={mobileAboutOpen}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                isAboutActive ? 'bg-[#143d27] text-white' : 'text-[#1c2b22] hover:bg-[#eef2ee]'
              }`}
            >
              <span>{t.nav.about}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${mobileAboutOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {mobileAboutOpen && (
              <div className="pl-4 space-y-1">
                {aboutSubItems.map((sub) => (
                  <NavLink
                    key={sub.to}
                    to={sub.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `block px-3.5 py-2 rounded-xl text-sm font-medium ${
                        isActive ? 'bg-[#143d27]/15 text-[#143d27] font-semibold' : 'text-[#314a3b] hover:bg-[#eef2ee]'
                      }`
                    }
                  >
                    {sub.label}
                  </NavLink>
                ))}
              </div>
            )}
          </div>

          {primaryNavAfterAbout.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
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

          <NavLink
            to="/announcements"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `block px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                isActive ? 'bg-[#143d27] text-white' : 'text-[#1c2b22] hover:bg-[#eef2ee]'
              }`
            }
          >
            {t.nav.announcements}
          </NavLink>
          <NavLink
            to="/advertisements"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `block px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                isActive ? 'bg-[#143d27] text-white' : 'text-[#1c2b22] hover:bg-[#eef2ee]'
              }`
            }
          >
            {t.nav.videos}
          </NavLink>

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
