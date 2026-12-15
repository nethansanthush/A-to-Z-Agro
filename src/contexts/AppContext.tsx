import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../lib/api';
import { getTranslation } from '../i18n/translations';
import type { AuthUser, Category, Language, ProvinceItem } from '../types';

interface AppContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  t: ReturnType<typeof getTranslation>;
  user: AuthUser | null;
  userProfiles: Array<{ id: string; name: string; business_name: string; status: string; profile_type: string }>;
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
  categories: Category[];
  refreshCategories: () => Promise<void>;
  provinces: ProvinceItem[];
  districts: string[];
  districtsByProvince: Record<string, string[]>;
  provinceByDistrict: Record<string, string>;
  dsByDistrict: Record<string, string[]>;
  townsByDs: Record<string, string[]>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('atoz_lang') : null;
    return saved === 'si' || saved === 'ta' ? saved : 'en';
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userProfiles, setUserProfiles] = useState<AppContextValue['userProfiles']>([]);
  const [authLoading, setAuthLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [provinces, setProvinces] = useState<ProvinceItem[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [districtsByProvince, setDistrictsByProvince] = useState<Record<string, string[]>>({});
  const [provinceByDistrict, setProvinceByDistrict] = useState<Record<string, string>>({});
  const [dsByDistrict, setDsByDistrict] = useState<Record<string, string[]>>({});
  const [townsByDs, setTownsByDs] = useState<Record<string, string[]>>({});

  const setLang = useCallback((l: Language) => {
    setLangState(l);
    try {
      window.localStorage.setItem('atoz_lang', l);
    } catch {
      // ignore
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiRequest<{
        authenticated: boolean;
        user: AuthUser | null;
        profiles: AppContextValue['userProfiles'];
      }>('/api/auth/me');
      setUser(data.authenticated ? data.user : null);
      setUserProfiles(data.profiles || []);
    } catch {
      setUser(null);
      setUserProfiles([]);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const refreshCategories = useCallback(async () => {
    try {
      const cats = await apiRequest<Category[]>('/api/categories');
      setCategories(cats);
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setUserProfiles([]);
  }, []);

  useEffect(() => {
    refreshAuth();
    refreshCategories();
    apiRequest<{
      provinces?: ProvinceItem[];
      districts: string[];
      districtsByProvince?: Record<string, string[]>;
      provinceByDistrict?: Record<string, string>;
      divisionalSecretariatsByDistrict: Record<string, string[]>;
      townsByDs?: Record<string, string[]>;
    }>('/api/locations')
      .then((loc) => {
        setProvinces(loc.provinces || []);
        setDistricts(loc.districts || []);
        setDistrictsByProvince(loc.districtsByProvince || {});
        setProvinceByDistrict(loc.provinceByDistrict || {});
        setDsByDistrict(loc.divisionalSecretariatsByDistrict || {});
        setTownsByDs(loc.townsByDs || {});
      })
      .catch(() => {});
  }, [refreshAuth, refreshCategories]);

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t: getTranslation(lang),
        user,
        userProfiles,
        authLoading,
        refreshAuth,
        logout,
        categories,
        refreshCategories,
        provinces,
        districts,
        districtsByProvince,
        provinceByDistrict,
        dsByDistrict,
        townsByDs,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
