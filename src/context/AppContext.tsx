import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Language, PortalUserSession, SiteContent, StaffUserSession } from '../types/school';
import { getT, pickLang } from '../i18n/translations';
import { SCHOOL_LOGO } from '../config/branding';
import { cmsService } from '../services/cms';

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: ReturnType<typeof getT>;
  route: string;
  routeSearch: string;
  navigate: (to: string) => void;
  siteContent: SiteContent | null;
  loadingSiteContent: boolean;
  refreshSiteContent: () => Promise<void>;
  portalToken: string | null;
  portalUser: PortalUserSession | null;
  setPortalAuth: (token: string | null, user: PortalUserSession | null) => void;
  setActiveAdmissionNo: (admissionNo: string) => void;
  logoutPortal: () => Promise<void>;
  inactivityWarningSeconds: number | null;
  extendPortalSession: () => Promise<void>;
  adminToken: string | null;
  setAdminToken: (token: string | null) => void;
  staffUser: StaffUserSession | null;
  loadingStaffSession: boolean;
  setStaffAuth: (user: StaffUserSession | null, csrfToken?: string | null) => void;
  logoutStaff: () => Promise<void>;
  staffInactivityWarningSeconds: number | null;
  extendStaffSession: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const INACTIVITY_WARN_MS = 14 * 60 * 1000;
const INACTIVITY_LOGOUT_MS = 15 * 60 * 1000;

const LANG_STORAGE_KEY = 'lang';

function readInitialLanguage(): Language {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(LANG_STORAGE_KEY) === 'as' ? 'as' : 'en';
    }
  } catch {
    // Ignore storage read restrictions
  }
  return 'en';
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(readInitialLanguage);
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [routeSearch, setRouteSearch] = useState<string>(() => window.location.search || '');

  const setLang = useCallback((nextLang: Language) => {
    const normalized: Language = nextLang === 'as' ? 'as' : 'en';
    setLangState(normalized);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage write restrictions
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = normalized;
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage write restrictions
    }
  }, [lang]);
  const [siteContent, setSiteContent] = useState<SiteContent | null>(null);
  const [loadingSiteContent, setLoadingSiteContent] = useState<boolean>(true);

  // Strictly in-memory session tokens (never localStorage/sessionStorage)
  const [portalToken, setPortalToken] = useState<string | null>(null);
  const [portalUser, setPortalUser] = useState<PortalUserSession | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [inactivityWarningSeconds, setInactivityWarningSeconds] = useState<number | null>(null);

  // Staff CMS session (backed by HttpOnly cookie + CSRF token in memory)
  const [staffUser, setStaffUser] = useState<StaffUserSession | null>(null);
  const [loadingStaffSession, setLoadingStaffSession] = useState<boolean>(true);
  const [staffInactivityWarningSeconds, setStaffInactivityWarningSeconds] = useState<number | null>(null);

  const lastActivityRef = useRef<number>(Date.now());
  const lastStaffActivityRef = useRef<number>(Date.now());

  const refreshSiteContent = useCallback(async () => {
    try {
      setLoadingSiteContent(true);
      const res = await fetch('/api/site-content');
      if (res.ok) {
        const data = (await res.json()) as SiteContent;
        setSiteContent(data);
      }
    } finally {
      setLoadingSiteContent(false);
    }
  }, []);

  useEffect(() => {
    refreshSiteContent();
  }, [refreshSiteContent]);

  useEffect(() => {
    let active = true;
    cmsService
      .getSession()
      .then((res) => {
        if (!active) return;
        cmsService.setCsrfToken(res.csrfToken);
        setStaffUser(res.user);
        lastStaffActivityRef.current = Date.now();
      })
      .catch(() => {
        if (!active) return;
        setStaffUser(null);
      })
      .finally(() => {
        if (active) setLoadingStaffSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const logoUrl = siteContent?.school.logoUrl || SCHOOL_LOGO;
    const iconEl = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (iconEl) {
      iconEl.href = logoUrl;
    }
    const appleEl = document.querySelector<HTMLLinkElement>("link[rel='apple-touch-icon']");
    if (appleEl) {
      appleEl.href = logoUrl;
    }
  }, [siteContent?.school.logoUrl]);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(window.location.pathname || '/');
      setRouteSearch(window.location.search || '');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const clean = to.startsWith('/') || to.startsWith('#') ? to : `/${to}`;
    if (clean.startsWith('#')) {
      document.querySelector(clean)?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const url = new URL(clean, window.location.origin);
    const nextPath = url.pathname || '/';
    const nextSearch = url.search || '';
    const nextFull = `${nextPath}${nextSearch}${url.hash || ''}`;
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== nextFull) {
      window.history.pushState({}, '', nextFull);
    }
    setRoute(nextPath);
    setRouteSearch(nextSearch);
    if (url.hash) {
      const targetHash = url.hash;
      const scrollToTarget = (attempt = 0) => {
        const el = document.querySelector(targetHash);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (attempt < 8) {
          window.setTimeout(() => scrollToTarget(attempt + 1), 80);
        }
      };
      window.setTimeout(() => scrollToTarget(0), 80);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const setPortalAuth = useCallback((token: string | null, user: PortalUserSession | null) => {
    setPortalToken(token);
    setPortalUser(user);
    lastActivityRef.current = Date.now();
    setInactivityWarningSeconds(null);
  }, []);

  const setActiveAdmissionNo = useCallback((admissionNo: string) => {
    setPortalUser((prev) => (prev ? { ...prev, activeAdmissionNo: admissionNo } : prev));
  }, []);

  const logoutPortal = useCallback(async () => {
    if (portalToken) {
      try {
        await fetch('/api/portal/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${portalToken}` },
        });
      } catch {
        // Ignore network errors during logout cleanup
      }
    }
    setPortalToken(null);
    setPortalUser(null);
    setInactivityWarningSeconds(null);
  }, [portalToken]);

  const extendPortalSession = useCallback(async () => {
    lastActivityRef.current = Date.now();
    setInactivityWarningSeconds(null);
    if (portalToken) {
      try {
        const res = await fetch('/api/portal/heartbeat', {
          method: 'POST',
          headers: { Authorization: `Bearer ${portalToken}` },
        });
        if (!res.ok) {
          await logoutPortal();
        }
      } catch {
        // Keep active until next check
      }
    }
  }, [portalToken, logoutPortal]);

  // Auto-logout on inactivity for student/guardian data protection
  useEffect(() => {
    if (!portalToken) {
      setInactivityWarningSeconds(null);
      return;
    }

    const markActive = () => {
      lastActivityRef.current = Date.now();
      setInactivityWarningSeconds(null);
    };

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));

    const timer = window.setInterval(() => {
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= INACTIVITY_LOGOUT_MS) {
        logoutPortal();
      } else if (idleMs >= INACTIVITY_WARN_MS) {
        setInactivityWarningSeconds(Math.ceil((INACTIVITY_LOGOUT_MS - idleMs) / 1000));
      } else {
        setInactivityWarningSeconds(null);
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      window.clearInterval(timer);
    };
  }, [portalToken, logoutPortal]);

  const setStaffAuth = useCallback((user: StaffUserSession | null, csrfToken?: string | null) => {
    if (csrfToken !== undefined) {
      cmsService.setCsrfToken(csrfToken);
    }
    setStaffUser(user);
    lastStaffActivityRef.current = Date.now();
    setStaffInactivityWarningSeconds(null);
  }, []);

  const logoutStaff = useCallback(async () => {
    await cmsService.logout();
    setStaffUser(null);
    setStaffInactivityWarningSeconds(null);
  }, []);

  const extendStaffSession = useCallback(async () => {
    lastStaffActivityRef.current = Date.now();
    setStaffInactivityWarningSeconds(null);
    if (staffUser) {
      try {
        await cmsService.heartbeat();
      } catch {
        await logoutStaff();
      }
    }
  }, [staffUser, logoutStaff]);

  // Auto-logout on inactivity for Staff Portal security
  useEffect(() => {
    if (!staffUser) {
      setStaffInactivityWarningSeconds(null);
      return;
    }

    const markActive = () => {
      lastStaffActivityRef.current = Date.now();
      setStaffInactivityWarningSeconds(null);
    };

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));

    const timer = window.setInterval(() => {
      const idleMs = Date.now() - lastStaffActivityRef.current;
      if (idleMs >= INACTIVITY_LOGOUT_MS) {
        logoutStaff();
      } else if (idleMs >= INACTIVITY_WARN_MS) {
        setStaffInactivityWarningSeconds(Math.ceil((INACTIVITY_LOGOUT_MS - idleMs) / 1000));
      } else {
        setStaffInactivityWarningSeconds(null);
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      window.clearInterval(timer);
    };
  }, [staffUser, logoutStaff]);

  const t = getT(lang);

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t,
        route,
        routeSearch,
        navigate,
        siteContent,
        loadingSiteContent,
        refreshSiteContent,
        portalToken,
        portalUser,
        setPortalAuth,
        setActiveAdmissionNo,
        logoutPortal,
        inactivityWarningSeconds,
        extendPortalSession,
        adminToken,
        setAdminToken,
        staffUser,
        loadingStaffSession,
        setStaffAuth,
        logoutStaff,
        staffInactivityWarningSeconds,
        extendStaffSession,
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

export function useLang() {
  const { lang, setLang } = useApp();
  return { lang, setLang, isAssamese: lang === 'as' };
}

export { pickLang as pickText };
