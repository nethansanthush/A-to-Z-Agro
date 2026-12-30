import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider } from './contexts/AppContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { InstallPromptBanner } from './components/InstallPromptBanner';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { OurCompanyPage } from './pages/OurCompanyPage';
import { TeamPage } from './pages/TeamPage';
import { MissionVisionPage } from './pages/MissionVisionPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { ServicesPage } from './pages/ServicesPage';
import { GalleryPage } from './pages/GalleryPage';
import { DirectoryPage } from './pages/DirectoryPage';
import { AgriTourismPage } from './pages/AgriTourismPage';
import { ProductsCategoriesPage } from './pages/ProductsCategoriesPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProfileDetailPage } from './pages/ProfileDetailPage';
import { RegisterPage } from './pages/RegisterPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { AdvertisementsPage } from './pages/AdvertisementsPage';
import { ContactPage } from './pages/ContactPage';
import { InquiriesOrdersPage } from './pages/InquiriesOrdersPage';
import { SearchPage } from './pages/SearchPage';
import { ProducerPortalPage } from './pages/ProducerPortalPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { InstallPage } from './pages/InstallPage';

function AppRoutesShell() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f9f7] text-[#111814]">
      <Navbar />
      <main className="flex-1">
        <div key={location.pathname} className="animate-page-enter">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/company" element={<OurCompanyPage />} />
            <Route path="/team" element={<TeamPage />} />
            <Route path="/mission-vision" element={<MissionVisionPage />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/directory" element={<DirectoryPage />} />
            <Route path="/agri-tourism" element={<AgriTourismPage />} />
            <Route path="/products" element={<ProductsCategoriesPage />} />
            <Route path="/products/:id" element={<ProductDetailPage />} />
            <Route path="/profiles/:id" element={<ProfileDetailPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/announcements" element={<AnnouncementsPage />} />
            <Route path="/advertisements" element={<AdvertisementsPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/inquiries" element={<InquiriesOrdersPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/portal" element={<ProducerPortalPage />} />
            <Route path="/install" element={<InstallPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />

            {/* Clean multi-page .html URL aliases */}
            <Route path="/index.html" element={<Navigate to="/" replace />} />
            <Route path="/about.html" element={<Navigate to="/about" replace />} />
            <Route path="/company.html" element={<Navigate to="/company" replace />} />
            <Route path="/team.html" element={<Navigate to="/team" replace />} />
            <Route path="/mission-vision.html" element={<Navigate to="/mission-vision" replace />} />
            <Route path="/categories.html" element={<Navigate to="/categories" replace />} />
            <Route path="/services.html" element={<Navigate to="/services" replace />} />
            <Route path="/gallery.html" element={<Navigate to="/gallery" replace />} />
            <Route path="/contact.html" element={<Navigate to="/contact" replace />} />
          </Routes>
        </div>
      </main>
      <Footer />
      <InstallPromptBanner />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutesShell />
      </BrowserRouter>
    </AppProvider>
  );
}
