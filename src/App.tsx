import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './contexts/AppContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { InstallPromptBanner } from './components/InstallPromptBanner';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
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

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-[#f7f9f7] text-[#111814]">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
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
            </Routes>
          </main>
          <Footer />
          <InstallPromptBanner />
        </div>
      </BrowserRouter>
    </AppProvider>
  );
}
