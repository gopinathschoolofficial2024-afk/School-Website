import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  BadgeCheck,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  Facebook,
  Mail,
  MapPin,
  Menu,
  Phone,
  Smartphone,
  X,
  Youtube,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SCHOOL_LOGO, SCHOOL_LOGO_ALT } from '../config/branding';
import { DEFAULT_NAV_MENU, renderMenuIcon } from '../config/defaultNavMenu';
import type { NavMenuChildItem, NavMenuItem } from '../types/school';
import { SchoolCrest } from './SchoolCrest';
import { getSchoolInfo, type SchoolInfoRecord } from '../services/api';
import {
  getErpLoginUrl,
  isErpLoginPath,
  notifyErpLoginNotConfigured,
  subscribeErpLoginToast,
} from '../config/erpLinks';

export function LanguageSwitch({
  compact = false,
  variant = 'light',
}: {
  compact?: boolean;
  variant?: 'navy' | 'light';
}) {
  const { lang, setLang } = useApp();

  const containerClass =
    variant === 'navy'
      ? 'bg-white/10 border-white/20'
      : 'bg-slate-100 border-[#0B1F4A]/15';

  const inactiveClass =
    variant === 'navy'
      ? 'text-slate-200 hover:text-white'
      : 'text-slate-700 hover:text-[#0B1F4A]';

  const activeClass =
    variant === 'navy'
      ? 'bg-[#C9A227] text-[#071535]'
      : 'bg-[#0B1F4A] text-white';

  return (
    <div
      className={`inline-flex items-center gap-0.5 p-0.5 rounded-lg border shrink-0 ${containerClass}`}
      role="group"
      aria-label={lang === 'as' ? 'ভাষা নিৰ্বাচন' : 'Language selection'}
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          lang === 'en' ? activeClass : inactiveClass
        }`}
      >
        EN
      </button>
      <button
        type="button"
        lang="as"
        onClick={() => setLang('as')}
        aria-pressed={lang === 'as'}
        className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 font-assamese leading-none cursor-pointer ${
          lang === 'as' ? activeClass : inactiveClass
        }`}
      >
        {compact ? 'অসমীয়া' : 'অসমীয়া'}
      </button>
    </div>
  );
}

function isExternalUrl(path: string): boolean {
  return path.startsWith('http://') || path.startsWith('https://');
}

function splitPathParts(target: string): { pathname: string; search: string; hash: string } {
  if (!target || isExternalUrl(target)) {
    return { pathname: target, search: '', hash: '' };
  }
  try {
    const u = new URL(target.startsWith('/') || target.startsWith('#') ? target : `/${target}`, 'http://local');
    return { pathname: u.pathname || '/', search: u.search || '', hash: u.hash || '' };
  } catch {
    return { pathname: target, search: '', hash: '' };
  }
}

const DROPDOWN_ICON_PALETTE = [
  {
    chip: 'bg-blue-50 text-blue-700 border-blue-200/80',
    activeChip: 'bg-blue-600 text-white border-blue-600',
  },
  {
    chip: 'bg-amber-50 text-amber-700 border-amber-200/80',
    activeChip: 'bg-[#C9A227] text-[#071535] border-[#C9A227]',
  },
  {
    chip: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    activeChip: 'bg-emerald-600 text-white border-emerald-600',
  },
  {
    chip: 'bg-teal-50 text-teal-700 border-teal-200/80',
    activeChip: 'bg-teal-600 text-white border-teal-600',
  },
  {
    chip: 'bg-rose-50 text-rose-700 border-rose-200/80',
    activeChip: 'bg-rose-600 text-white border-rose-600',
  },
  {
    chip: 'bg-violet-50 text-violet-700 border-violet-200/80',
    activeChip: 'bg-violet-600 text-white border-violet-600',
  },
  {
    chip: 'bg-orange-50 text-orange-700 border-orange-200/80',
    activeChip: 'bg-orange-600 text-white border-orange-600',
  },
] as const;

export function Header() {
  const { lang, t, route, routeSearch, navigate, siteContent } = useApp();
  const [schoolInfo, setSchoolInfo] = useState<SchoolInfoRecord | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedMobileId, setExpandedMobileId] = useState<string | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [alignRightIds, setAlignRightIds] = useState<Record<string, boolean>>({});
  const [locationHash, setLocationHash] = useState<string>(() => window.location.hash || '');
  const [isTabHidden, setIsTabHidden] = useState<boolean>(
    () => typeof document !== 'undefined' && document.visibilityState === 'hidden'
  );

  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const navContainerRef = useRef<HTMLElement | null>(null);
  const mobileDrawerRef = useRef<HTMLElement | null>(null);
  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const mobileCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const wasMobileOpenRef = useRef(false);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const menuItemRefs = useRef<Record<string, Array<HTMLButtonElement | HTMLAnchorElement | null>>>({});

  const clearTimers = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    setLocationHash(window.location.hash || '');
    clearTimers();
    setOpenDropdownId(null);
    setHoveredId(null);
  }, [route, routeSearch, clearTimers]);

  useEffect(() => {
    const syncHash = () => setLocationHash(window.location.hash || '');
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      setIsTabHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    let active = true;
    getSchoolInfo()
      .then((info) => {
        if (active) setSchoolInfo(info);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  useEffect(() => {
    if (!mobileOpen) {
      if (wasMobileOpenRef.current) {
        wasMobileOpenRef.current = false;
        mobileMenuBtnRef.current?.focus();
      }
      return;
    }

    wasMobileOpenRef.current = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const rafId = window.requestAnimationFrame(() => {
      mobileCloseBtnRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMobileOpen(false);
        return;
      }
      if (e.key === 'Tab' && mobileDrawerRef.current) {
        const focusables = Array.from(
          mobileDrawerRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!activeEl || activeEl === first || !mobileDrawerRef.current.contains(activeEl)) {
            e.preventDefault();
            last.focus();
          }
        } else if (activeEl === last || !mobileDrawerRef.current.contains(activeEl)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  // Close desktop dropdown on outside click
  useEffect(() => {
    if (!openDropdownId) return;
    const onDocClick = (e: MouseEvent) => {
      if (navContainerRef.current && !navContainerRef.current.contains(e.target as Node)) {
        clearTimers();
        setOpenDropdownId(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [openDropdownId, clearTimers]);

  const menuItems: NavMenuItem[] = useMemo(() => {
    const cmsMenu = siteContent?.navMenu;
    const raw = cmsMenu && cmsMenu.length > 0 ? cmsMenu : DEFAULT_NAV_MENU;
    return raw
      .filter((item) => item.visible !== false && item.status !== 'draft')
      .slice()
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((item) => ({
        ...item,
        children: (item.children || [])
          .filter((child) => child.visible !== false && child.status !== 'draft')
          .slice()
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
      }));
  }, [siteContent?.navMenu]);

  const schoolNameEn =
    schoolInfo?.schoolNameEn ||
    siteContent?.school.nameEn ||
    t.schoolName;
  const schoolNameAs =
    schoolInfo?.schoolNameAs ||
    siteContent?.school.nameAs ||
    'গোপীনাথ বৰদলৈ ছিনিয়ৰ ছেকেণ্ডাৰী স্কুল, পাগলাহাট';
  const locationText =
    lang === 'as'
      ? schoolInfo?.addressAs || siteContent?.school.locationAs || t.location
      : schoolInfo?.addressEn || siteContent?.school.locationEn || t.location;

  const affiliationText =
    schoolInfo?.boardAffiliation?.trim() ||
    siteContent?.school.boardAffiliation?.trim() ||
    (siteContent?.school.affiliationNoteEn &&
    siteContent.school.affiliationNoteEn !== '[To be updated by school]'
      ? siteContent.school.affiliationNoteEn
      : t.toBeUpdated);

  const codeText =
    schoolInfo?.udiseCode?.trim() ||
    siteContent?.school.udiseCode?.trim() ||
    siteContent?.school.schoolCode?.trim() ||
    t.toBeUpdated;

  const taglineText =
    lang === 'as'
      ? schoolInfo?.taglineAs?.trim() ||
        siteContent?.school.taglineAs?.trim() ||
        'চৰকাৰ অনুমোদিত বেচৰকাৰী উচ্চতৰ মাধ্যমিক বিদ্যালয়'
      : schoolInfo?.taglineEn?.trim() ||
        siteContent?.school.taglineEn?.trim() ||
        'Govt. Recognized Private Senior Secondary School';

  const udiseLogoUrl = siteContent?.school.udiseLogoUrl?.trim() || '/udise-logo.png';
  const assebLogoUrl = siteContent?.school.assebLogoUrl?.trim() || '/asseb-logo.png';

  const handleNav = useCallback(
    (path: string, openInNewTab?: boolean) => {
      clearTimers();
      setMobileOpen(false);
      setOpenDropdownId(null);
      setHoveredId(null);
      if (isErpLoginPath(path)) {
        const erpUrl = getErpLoginUrl();
        if (erpUrl === '#') {
          notifyErpLoginNotConfigured();
          return;
        }
        window.location.assign(erpUrl);
        return;
      }
      if (openInNewTab || isExternalUrl(path)) {
        window.open(path, '_blank', 'noopener,noreferrer');
        return;
      }
      navigate(path);
      const parts = splitPathParts(path);
      setLocationHash(parts.hash);
    },
    [clearTimers, navigate]
  );

  const computeEdgeFlip = useCallback((itemId: string) => {
    const btn = triggerRefs.current[itemId];
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const shouldFlip = rect.left + 420 > window.innerWidth - 16;
    setAlignRightIds((prev) =>
      prev[itemId] === shouldFlip ? prev : { ...prev, [itemId]: shouldFlip }
    );
  }, []);

  const scheduleOpen = useCallback(
    (itemId: string, hasChildren: boolean) => {
      clearTimers();
      setHoveredId(itemId);
      if (!hasChildren) {
        setOpenDropdownId(null);
        return;
      }
      if (openDropdownId === itemId) {
        computeEdgeFlip(itemId);
        return;
      }
      // 120ms hover-intent open delay
      openTimerRef.current = window.setTimeout(() => {
        computeEdgeFlip(itemId);
        setOpenDropdownId(itemId);
      }, 120);
    },
    [clearTimers, computeEdgeFlip, openDropdownId]
  );

  const scheduleClose = useCallback(
    (itemId: string) => {
      clearTimers();
      setHoveredId((curr) => (curr === itemId ? null : curr));
      // 250ms grace delay so pointer moving into panel never flickers
      closeTimerRef.current = window.setTimeout(() => {
        setOpenDropdownId((curr) => (curr === itemId ? null : curr));
      }, 250);
    },
    [clearTimers]
  );

  const isTopItemActive = useCallback(
    (item: NavMenuItem): boolean => {
      const hasChildren = Boolean(item.children && item.children.length > 0);
      if (!hasChildren) {
        if (!item.path) return false;
        const top = splitPathParts(item.path);
        if (top.pathname === '/') {
          return route === '/';
        }
        return route === top.pathname;
      }

      if (item.id === 'nav-admission' && route.startsWith('/admission/')) return true;
      if (item.id === 'nav-student' && (route.startsWith('/portal') || route === '/student-login')) {
        return true;
      }

      return (item.children || []).some((ch) => {
        if (isExternalUrl(ch.path)) return false;
        const cp = splitPathParts(ch.path);
        if (cp.pathname === '/') {
          return Boolean(cp.hash && route === '/' && locationHash === cp.hash);
        }
        if (cp.search) return route === cp.pathname && routeSearch === cp.search;
        return route === cp.pathname;
      });
    },
    [route, routeSearch, locationHash]
  );

  const isChildActive = useCallback(
    (child: NavMenuChildItem): boolean => {
      if (isExternalUrl(child.path)) return false;
      const cp = splitPathParts(child.path);
      if (cp.search) {
        return route === cp.pathname && routeSearch === cp.search;
      }
      if (cp.hash) {
        return route === cp.pathname && locationHash === cp.hash;
      }
      return route === cp.pathname && !routeSearch && !locationHash;
    },
    [route, routeSearch, locationHash]
  );

  const openDropdownImmediatelyAndFocus = useCallback(
    (itemId: string, focusIndex = 0) => {
      clearTimers();
      computeEdgeFlip(itemId);
      setOpenDropdownId(itemId);
      window.requestAnimationFrame(() => {
        const list = menuItemRefs.current[itemId] || [];
        const target = list[focusIndex];
        target?.focus();
      });
    },
    [clearTimers, computeEdgeFlip]
  );

  const handleTriggerKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    item: NavMenuItem,
    index: number
  ) => {
    const hasChildren = Boolean(item.children && item.children.length > 0);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = menuItems[(index + 1) % menuItems.length];
      if (next) {
        triggerRefs.current[next.id]?.focus();
        setOpenDropdownId(null);
      }
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = menuItems[(index - 1 + menuItems.length) % menuItems.length];
      if (prev) {
        triggerRefs.current[prev.id]?.focus();
        setOpenDropdownId(null);
      }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') && hasChildren) {
      e.preventDefault();
      openDropdownImmediatelyAndFocus(item.id, 0);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      clearTimers();
      setOpenDropdownId(null);
    }
  };

  const handleOptionKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement | HTMLAnchorElement>,
    parentItem: NavMenuItem,
    optIdx: number
  ) => {
    const count = parentItem.children?.length || 0;
    const refs = menuItemRefs.current[parentItem.id] || [];
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      refs[(optIdx + 1) % count]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      refs[(optIdx - 1 + count) % count]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      refs[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      refs[count - 1]?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      clearTimers();
      setOpenDropdownId(null);
      triggerRefs.current[parentItem.id]?.focus();
    } else if (e.key === 'Tab') {
      setOpenDropdownId(null);
    }
  };

  return (
    <div className="no-print">
      {/* 1. HEADER (ivory-gold-blue layered header with subtle animation) */}
      <div
        className="relative overflow-x-clip overflow-y-visible header-hero-bg header-entrance"
        data-anim-paused={isTabHidden ? 'true' : undefined}
      >
        {/* Subtle faded diamond lattice echoing the crest at ~6% opacity */}
        <div className="absolute inset-0 header-diamond-pattern pointer-events-none" aria-hidden="true" />
        {/* Very slow drifting soft highlight (14s, transform only) */}
        <span
          className="header-soft-highlight absolute -inset-y-8 -left-[12%] -right-[12%] pointer-events-none"
          aria-hidden="true"
        />
        {/* Soft ambient accent glows: pale blue left, light gold right */}
        <div
          className="absolute -left-24 -top-20 w-80 h-80 rounded-full bg-[#1D4ED8]/[0.08] blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -right-24 -bottom-20 w-80 h-80 rounded-full bg-[#C9A227]/[0.14] blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full px-[10px] sm:px-[12px] lg:px-[16px] py-[8px] md:py-0 md:pb-[2px] flex flex-col md:flex-row md:items-start justify-between gap-[10px] md:gap-4 overflow-visible h-auto md:h-[114.344px]">
          {/* Left: Glassy Logo Platform + 4-Line School Name Text Block */}
          <div className="flex items-center gap-[12px] sm:gap-[16px] min-w-0 overflow-visible h-auto">
            <div className="relative shrink-0 md:self-center mt-0 group/logo">
              <div
                className="header-logo-glow-ring absolute -inset-1.5 rounded-[20px] pointer-events-none"
                aria-hidden="true"
              />
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('/');
                }}
                className="relative block header-logo-float header-3d-shell rounded-[16px]"
                aria-label={schoolNameEn}
              >
                <span className="header-3d-inner header-logo-sweep relative flex items-center justify-center rounded-[14.5px] p-[3px] overflow-hidden">
                  <SchoolCrest
                    logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
                    schoolName={SCHOOL_LOGO_ALT}
                    size="header"
                  />
                </span>
              </a>
            </div>

            <div className="min-w-0 flex-1 md:pt-[4px] overflow-visible h-auto">
              <div className="flex flex-col items-start w-full md:w-fit max-w-full text-left overflow-visible h-auto">
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav('/');
                  }}
                  className="flex flex-col items-start max-w-full overflow-visible h-auto group"
                >
                  <p className="header-enter-1 header-name-en font-display text-[17.5px] sm:text-[18.5px] md:text-[19px] font-bold leading-[1.25] pt-[2px] mt-[2px] mb-[4px] overflow-visible h-auto md:whitespace-nowrap">
                    {schoolNameEn}
                  </p>
                  <p className="header-enter-2 header-name-as relative inline-block font-['Noto_Sans_Assamese','Noto_Sans_Bengali',sans-serif] text-[18px] font-semibold leading-[1.7] pl-0 pt-0 pb-0 ml-0 mr-0 -mt-[4px] mb-0 overflow-visible h-auto md:whitespace-nowrap">
                    {schoolNameAs}
                    <span
                      aria-hidden="true"
                      className="header-as-shimmer-overlay pointer-events-none absolute inset-0 overflow-hidden select-none"
                    />
                  </p>
                  <div className="header-enter-3 inline-flex items-center gap-1.5 max-w-full min-w-0 overflow-visible h-auto">
                    <span className="text-[10.5px] text-[#040b1e] font-bold not-italic no-underline text-center leading-[20px] pl-0 mt-[2px] md:whitespace-nowrap md:truncate xl:overflow-visible xl:text-clip">
                      {locationText}
                    </span>
                    <MapPin
                      className="w-3.5 h-3.5 text-[#C9A227] header-pin-pulse shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                </a>

                {taglineText && (
                  <div className="mt-[5px] w-fit max-w-full overflow-visible h-auto">
                    <span className="header-tagline-pill mt-0 -ml-[2px] inline-flex w-fit max-w-full items-center gap-1.5 px-[10px] py-[1px] text-[10.5px] sm:text-[11px] font-semibold tracking-[0.2px] leading-[1.15] text-[#0B1F4A]">
                      <BadgeCheck
                        className="w-3.5 h-3.5 text-[#B48712] shrink-0"
                        aria-hidden="true"
                      />
                      <span
                        className={`text-[13.6px] leading-[13.8px] text-left md:whitespace-nowrap ${
                          lang === 'as' ? "font-['Noto_Sans_Assamese','Noto_Sans_Bengali',sans-serif]" : ''
                        }`}
                      >
                        {taglineText}
                      </span>
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Two Stacked Official Affiliation Rows (UDISE+ & ASSEB) */}
          <div className="w-full md:w-fit md:pt-[6px] shrink-0 m-0 p-0 flex flex-col items-stretch justify-center gap-[3px]">
            {/* Row 1: SCHOOL / UDISE CODE + UDISE+ Logo */}
            <div className="header-affil-row flex items-center w-full">
              <div className="header-affil-chip-shell flex-1 min-w-0">
                <div className="header-affil-chip-inner -mt-[1px] pl-[14px] pr-[16px] py-[4px] flex flex-col items-center justify-center gap-[1px] text-center">
                  <p className="m-0 text-[9px] font-bold uppercase tracking-wider text-slate-600 leading-[1.15] whitespace-nowrap">
                    {t.homeLayout.schoolCodeLabel}
                  </p>
                  <p className="m-0 font-['Plus_Jakarta_Sans',sans-serif] tabular-nums text-[12px] md:text-[12.5px] font-bold text-[#0B1F4A] leading-[1.15] whitespace-nowrap">
                    {codeText}
                  </p>
                </div>
              </div>
              <div className="header-affil-badge-float relative z-10 -ml-[8px] shrink-0">
                <div className="header-affil-badge-shell w-[36px] h-[36px] md:w-[38px] md:h-[38px]">
                  <div className="header-affil-badge-inner p-[3px] flex items-center justify-center">
                    <img
                      src={udiseLogoUrl}
                      alt="UDISE+ logo"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain select-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Row 2: BOARD AFFILIATION + ASSEB Logo */}
            <div className="header-affil-row flex items-center w-full">
              <div className="header-affil-chip-shell h-[37.7188px] flex-1 min-w-0">
                <div className="header-affil-chip-inner pl-[14px] pr-[16px] py-[4px] flex flex-col items-center justify-center gap-[1px] text-center">
                  <p className="m-0 text-[9px] font-bold uppercase tracking-wider text-slate-600 leading-[1.15] whitespace-nowrap">
                    {t.homeLayout.affiliationLabel}
                  </p>
                  <p className="m-0 font-['Plus_Jakarta_Sans',sans-serif] text-[12px] md:text-[12.5px] font-bold text-[#0B1F4A] leading-[1.15] whitespace-nowrap">
                    {affiliationText}
                  </p>
                </div>
              </div>
              <div className="header-affil-badge-float-offset relative z-10 -ml-[8px] shrink-0">
                <div className="header-affil-badge-shell header-affil-badge-shell-offset w-[36px] h-[36px] md:w-[38px] md:h-[38px]">
                  <div className="header-affil-badge-inner header-affil-badge-inner-offset p-[3px] flex items-center justify-center">
                    <img
                      src={assebLogoUrl}
                      alt="Assam State School Education Board logo"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain select-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Animated Gradient Shift Line (2px, 8s) */}
        <div className="header-bottom-line" aria-hidden="true" />
      </div>

      {/* 2. MAIN NAVIGATION BAR (44px, deep-to-lighter navy gradient, gold bottom line) */}
      <header className="sticky top-0 z-[80] bg-gradient-to-r from-[#06122E] via-[#0B1F4A] to-[#132E6B] text-white border-b-[2px] border-[#C9A227] shadow-[0_4px_14px_-6px_rgba(7,21,53,0.45)]">
        <div className="relative w-full px-[10px] sm:px-[12px] lg:px-[16px] h-[44px] flex items-center justify-between gap-2">
          {/* Desktop Left Symmetry Spacer (only on ultra-wide so 1366px never squeezes) */}
          <div className="hidden 2xl:block w-[108px] shrink-0" aria-hidden="true" />

          <nav
            ref={navContainerRef}
            className="hidden lg:flex flex-1 min-w-0 items-center justify-center gap-0.5 xl:gap-1.5 2xl:gap-3"
            aria-label={lang === 'as' ? 'মুখ্য নেভিগেচন' : 'Primary navigation'}
          >
            {menuItems.map((item, idx) => {
              const children = item.children || [];
              const hasChildren = children.length > 0;
              const isOpen = openDropdownId === item.id;
              const isActive = isTopItemActive(item);
              const isHovered = hoveredId === item.id;
              const flipRight = Boolean(alignRightIds[item.id]);
              const label = lang === 'as' ? item.labelAs || item.labelEn : item.labelEn;
              const showUnderline = isActive || isOpen || isHovered;

              return (
                <div
                  key={item.id}
                  className="relative shrink-0"
                  onMouseEnter={() => scheduleOpen(item.id, hasChildren)}
                  onMouseLeave={() => scheduleClose(item.id)}
                >
                  <button
                    ref={(el) => {
                      triggerRefs.current[item.id] = el;
                    }}
                    type="button"
                    aria-haspopup={hasChildren ? 'menu' : undefined}
                    aria-expanded={hasChildren ? isOpen : undefined}
                    onClick={
                      hasChildren
                        ? (e) => {
                            e.preventDefault();
                            if (isOpen) {
                              clearTimers();
                              setOpenDropdownId(null);
                            } else {
                              openDropdownImmediatelyAndFocus(item.id, 0);
                            }
                          }
                        : () => {
                            if (item.path) {
                              handleNav(item.path, item.openInNewTab);
                            }
                          }
                    }
                    onKeyDown={(e) => handleTriggerKeyDown(e, item, idx)}
                    {...(lang === 'as' ? { lang: 'as' as const } : {})}
                    className={`relative h-[34px] px-2 xl:px-2.5 2xl:px-3 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-[13px] xl:text-[14px] 2xl:text-[14.5px] font-semibold tracking-[0.01em] transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] cursor-pointer ${
                      lang === 'as' ? 'font-assamese leading-[1.4]' : ''
                    } ${
                      isActive
                        ? 'bg-[#C9A227]/20 text-[#F6DC84]'
                        : isOpen || isHovered
                          ? 'text-[#F6DC84]'
                          : 'text-slate-100 hover:text-[#F6DC84]'
                    }`}
                  >
                    <span className="whitespace-nowrap">{label}</span>
                    {hasChildren && (
                      <ChevronDown
                        className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ease-out ${
                          isOpen ? 'rotate-180 text-[#F6DC84]' : ''
                        }`}
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className={`absolute left-1.5 right-1.5 bottom-0 h-[2px] rounded-full transition-transform duration-200 ease-out origin-center ${
                        isActive
                          ? 'bg-[#C9A227]'
                          : 'bg-gradient-to-r from-[#C9A227] via-[#E2BE4B] to-[#14B8A6]'
                      } ${showUnderline ? 'scale-x-100' : 'scale-x-0'}`}
                    />
                  </button>

                  {hasChildren && isOpen && (
                    <div
                      className={`absolute top-full pt-1.5 z-[90] ${
                        flipRight ? 'right-0' : 'left-0'
                      }`}
                      onMouseEnter={() => {
                        clearTimers();
                        setHoveredId(item.id);
                        setOpenDropdownId(item.id);
                      }}
                      onMouseLeave={() => scheduleClose(item.id)}
                    >
                      <div
                        role="menu"
                        aria-label={`${label} ${lang === 'as' ? 'উপ-মেনু' : 'submenu'}`}
                        className="relative nav-dropdown-panel w-max min-w-[340px] max-w-[420px] text-[#0B1F4A]"
                      >
                        {/* Small Arrow Notch under the Parent Nav Item */}
                        <span
                          aria-hidden="true"
                          className={`absolute -top-[5px] z-10 w-2.5 h-2.5 rotate-45 bg-[#C9A227] ${
                            flipRight ? 'right-7' : 'left-7'
                          }`}
                        />

                        <div className="relative rounded-[14px] overflow-hidden bg-white">
                          {/* 3px Gradient Top Border: Navy -> Gold -> Teal */}
                          <div
                            aria-hidden="true"
                            className="h-[3px] w-full bg-gradient-to-r from-[#0B1F4A] via-[#C9A227] to-[#14B8A6]"
                          />

                          <div className="p-2 space-y-0.5 max-h-[70vh] overflow-y-auto custom-gold-scroll">
                            {children.map((child, optIdx) => {
                              const optActive = isChildActive(child);
                              const optLabel =
                                lang === 'as' ? child.labelAs || child.labelEn : child.labelEn;
                              const optDesc =
                                lang === 'as'
                                  ? child.descriptionAs || child.descriptionEn
                                  : child.descriptionEn;
                              const isExt = Boolean(child.openInNewTab || isExternalUrl(child.path));
                              const palette =
                                DROPDOWN_ICON_PALETTE[optIdx % DROPDOWN_ICON_PALETTE.length];

                              const commonRowClass = `group/opt relative w-full text-left pl-3.5 pr-3 py-2 rounded-[10px] grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-x-3 cursor-pointer transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] ${
                                optActive
                                  ? 'bg-[#FEF9E7]/90 text-[#0B1F4A]'
                                  : 'text-slate-700 hover:bg-[#F4F7FF] hover:text-[#0B1F4A]'
                              }`;

                              const innerContent = (
                                <>
                                  {/* 3px Gold Left Bar grows smoothly on hover/active */}
                                  <span
                                    aria-hidden="true"
                                    className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[#C9A227] transition-transform duration-200 ease-out origin-center ${
                                      optActive
                                        ? 'scale-y-100'
                                        : 'scale-y-0 group-hover/opt:scale-y-100 group-focus-visible/opt:scale-y-100'
                                    }`}
                                  />

                                  {/* Col 1: 36px Coloured Pastel Icon Chip */}
                                  <span
                                    className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 border transition-transform duration-200 ease-out group-hover/opt:scale-[1.06] ${
                                      optActive ? palette.activeChip : palette.chip
                                    }`}
                                  >
                                    {renderMenuIcon(child.icon, 'w-4 h-4')}
                                  </span>

                                  {/* Col 2: Single-line 14px/600 Title + Single-line 12px Muted Description */}
                                  <span
                                    className="min-w-0"
                                    {...(lang === 'as' ? { lang: 'as' as const } : {})}
                                  >
                                    <span
                                      title={optLabel}
                                      className={`block text-[14px] font-semibold whitespace-nowrap overflow-hidden text-ellipsis transition-transform duration-200 ease-out group-hover/opt:translate-x-[2px] ${
                                        lang === 'as'
                                          ? 'font-assamese leading-[1.55] py-0.5'
                                          : 'leading-[1.3]'
                                      } ${
                                        optActive
                                          ? 'text-[#0B1F4A]'
                                          : 'text-[#0B1F4A]/95 group-hover/opt:text-[#0B1F4A]'
                                      }`}
                                    >
                                      {optLabel}
                                    </span>
                                    {optDesc && (
                                      <span
                                        title={optDesc}
                                        className={`block text-[12px] text-slate-500 font-normal whitespace-nowrap overflow-hidden text-ellipsis mt-0.5 ${
                                          lang === 'as'
                                            ? 'font-assamese leading-[1.55] py-0.5'
                                            : 'leading-[1.35]'
                                        }`}
                                      >
                                        {optDesc}
                                      </span>
                                    )}
                                  </span>

                                  {/* Col 3: Right-Aligned Badge / External Link Indicator on Title Line */}
                                  {child.isNew ? (
                                    <span className="self-start mt-[2px] px-2 py-[2px] text-[10px] font-bold uppercase tracking-wider bg-red-600 text-white rounded-full whitespace-nowrap shrink-0 badge-new-pulse">
                                      NEW
                                    </span>
                                  ) : isExt ? (
                                    <ExternalLink className="self-start mt-[3px] w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  ) : null}
                                </>
                              );

                              return (
                                <React.Fragment key={child.id}>
                                  {child.dividerBefore && (
                                    <div className="my-1.5 border-t border-slate-100" />
                                  )}
                                  {isExt ? (
                                    <a
                                      ref={(el) => {
                                        if (!menuItemRefs.current[item.id]) {
                                          menuItemRefs.current[item.id] = [];
                                        }
                                        menuItemRefs.current[item.id][optIdx] = el;
                                      }}
                                      role="menuitem"
                                      href={child.path}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => {
                                        clearTimers();
                                        setOpenDropdownId(null);
                                      }}
                                      onKeyDown={(e) => handleOptionKeyDown(e, item, optIdx)}
                                      className={commonRowClass}
                                    >
                                      {innerContent}
                                    </a>
                                  ) : isErpLoginPath(child.path) ? (
                                    <a
                                      ref={(el) => {
                                        if (!menuItemRefs.current[item.id]) {
                                          menuItemRefs.current[item.id] = [];
                                        }
                                        menuItemRefs.current[item.id][optIdx] = el;
                                      }}
                                      href={getErpLoginUrl()}
                                      rel="noopener"
                                      role="menuitem"
                                      onClick={(e) => {
                                        clearTimers();
                                        setMobileOpen(false);
                                        setOpenDropdownId(null);
                                        setHoveredId(null);
                                        if (getErpLoginUrl() === '#') {
                                          e.preventDefault();
                                          notifyErpLoginNotConfigured();
                                        }
                                      }}
                                      onKeyDown={(e) => handleOptionKeyDown(e, item, optIdx)}
                                      className={commonRowClass}
                                    >
                                      {innerContent}
                                    </a>
                                  ) : (
                                    <button
                                      ref={(el) => {
                                        if (!menuItemRefs.current[item.id]) {
                                          menuItemRefs.current[item.id] = [];
                                        }
                                        menuItemRefs.current[item.id][optIdx] = el;
                                      }}
                                      type="button"
                                      role="menuitem"
                                      onClick={() => handleNav(child.path, child.openInNewTab)}
                                      onKeyDown={(e) => handleOptionKeyDown(e, item, optIdx)}
                                      className={commonRowClass}
                                    >
                                      {innerContent}
                                    </button>
                                  )}
                                </React.Fragment>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Mobile / Tablet Hamburger Toggle + Brand */}
          <div className="flex lg:hidden items-center gap-2.5 min-w-0 pr-2">
            <button
              ref={mobileMenuBtnRef}
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={lang === 'as' ? 'নেভিগেচন মেনু খোলক' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="inline-flex items-center justify-center p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleNav('/')}
              className="flex items-center gap-2 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] rounded-lg"
            >
              <SchoolCrest
                logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
                schoolName={SCHOOL_LOGO_ALT}
                size="sm"
                lightOnDark
                className="h-7 w-auto shrink-0"
              />
              <span
                {...(lang === 'as' ? { lang: 'as' as const } : {})}
                className={`font-display text-xs font-semibold text-white truncate ${
                  lang === 'as' ? 'font-assamese leading-[1.55] py-0.5' : ''
                }`}
              >
                {lang === 'as'
                  ? siteContent?.school.shortNameAs || 'গোপীনাথ বৰদলৈ স্কুল'
                  : siteContent?.school.shortNameEn || 'Gopinath Bordoloi Sr. Sec. School'}
              </span>
            </button>
          </div>

          {/* Right End: Language Toggle EN / অসমীয়া */}
          <div className="flex items-center gap-3 shrink-0">
            <LanguageSwitch compact variant="navy" />
          </div>
        </div>

        {/* Full-Height Mobile / Tablet Slide-Over Drawer (Tap-only Accordions + Focus Trap) */}
        {mobileOpen && (
          <div
            className="fixed inset-0 z-[95] lg:hidden flex"
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'as' ? 'ম’বাইল নেভিগেচন মেনু' : 'Mobile navigation menu'}
          >
            <div
              className="fixed inset-0 bg-slate-950/65 backdrop-blur-[2px]"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside
              ref={mobileDrawerRef}
              className="relative z-10 w-[308px] max-w-[88vw] h-full bg-gradient-to-b from-[#071535] via-[#091B42] to-[#071535] text-white border-r border-[#C9A227]/40 flex flex-col shadow-2xl nav-drawer-slide"
            >
              <div className="px-4 py-3.5 border-b border-[#C9A227]/30 flex items-center justify-between gap-2 bg-[#0B1F4A]">
                <button
                  type="button"
                  onClick={() => handleNav('/')}
                  className="flex items-center gap-2.5 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] rounded-lg"
                >
                  <SchoolCrest
                    logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
                    schoolName={SCHOOL_LOGO_ALT}
                    size="sm"
                    lightOnDark
                    className="h-8 w-auto shrink-0"
                  />
                  <span
                    {...(lang === 'as' ? { lang: 'as' as const } : {})}
                    className={`font-display text-xs font-semibold text-white truncate ${
                      lang === 'as' ? 'font-assamese leading-[1.55] py-0.5' : ''
                    }`}
                  >
                    {lang === 'as'
                      ? siteContent?.school.shortNameAs || 'গোপীনাথ বৰদলৈ স্কুল'
                      : siteContent?.school.shortNameEn || 'Gopinath Bordoloi Sr. Sec. School'}
                  </span>
                </button>
                <button
                  ref={mobileCloseBtnRef}
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label={lang === 'as' ? 'নেভিগেচন মেনু বন্ধ কৰক' : 'Close navigation menu'}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1 custom-gold-scroll">
                {menuItems.map((item) => {
                  const children = item.children || [];
                  const hasChildren = children.length > 0;
                  const isExpanded = expandedMobileId === item.id;
                  const isActive = isTopItemActive(item);
                  const label = lang === 'as' ? item.labelAs || item.labelEn : item.labelEn;

                  if (!hasChildren) {
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (item.path) {
                            handleNav(item.path, item.openInNewTab);
                          }
                        }}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-between cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] ${
                          isActive
                            ? 'bg-[#C9A227]/25 text-[#F6DC84] border border-[#C9A227]/50'
                            : 'text-slate-100 hover:bg-white/10'
                        }`}
                      >
                        <span
                          {...(lang === 'as' ? { lang: 'as' as const } : {})}
                          className={`whitespace-nowrap truncate ${
                            lang === 'as' ? 'font-assamese leading-[1.55] py-0.5' : ''
                          }`}
                        >
                          {label}
                        </span>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border transition-colors ${
                        isExpanded
                          ? 'bg-white/[0.06] border-[#C9A227]/40'
                          : 'border-transparent'
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedMobileId((curr) => (curr === item.id ? null : item.id))
                        }
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-between gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] ${
                          isActive && !isExpanded
                            ? 'text-[#F6DC84] bg-[#C9A227]/15'
                            : isExpanded
                              ? 'text-[#F6DC84]'
                              : 'text-slate-100 hover:bg-white/10'
                        }`}
                      >
                        <span
                          {...(lang === 'as' ? { lang: 'as' as const } : {})}
                          className={`whitespace-nowrap truncate ${
                            lang === 'as' ? 'font-assamese leading-[1.55] py-0.5' : ''
                          }`}
                        >
                          {label}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#C9A227] shrink-0 transition-transform duration-200 ease-out ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      <div className="nav-accordion-body" data-open={isExpanded ? 'true' : 'false'}>
                        <div className="nav-accordion-inner">
                          <div className="px-2 pb-2 pt-1 space-y-1">
                            {children.map((child) => {
                              const optActive = isChildActive(child);
                              const optLabel =
                                lang === 'as' ? child.labelAs || child.labelEn : child.labelEn;
                              return (
                                <button
                                  key={child.id}
                                  type="button"
                                  title={optLabel}
                                  onClick={() => handleNav(child.path, child.openInNewTab)}
                                  className={`w-full text-left px-2.5 py-2 rounded-lg text-[13px] font-medium flex items-center gap-2.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] ${
                                    optActive
                                      ? 'bg-[#C9A227] text-[#071535] font-bold'
                                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                                  }`}
                                >
                                  <span
                                    className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                                      optActive
                                        ? 'bg-[#071535]/15 text-[#071535]'
                                        : 'bg-white/10 text-[#F6DC84]'
                                    }`}
                                  >
                                    {renderMenuIcon(child.icon, 'w-3.5 h-3.5')}
                                  </span>
                                  <span
                                    {...(lang === 'as' ? { lang: 'as' as const } : {})}
                                    className={`flex-1 min-w-0 whitespace-nowrap overflow-hidden text-ellipsis ${
                                      lang === 'as' ? 'font-assamese leading-[1.55] py-0.5' : ''
                                    }`}
                                  >
                                    {optLabel}
                                  </span>
                                  {child.isNew && (
                                    <span className="px-2 py-[2px] text-[9px] font-bold uppercase bg-red-600 text-white rounded-full whitespace-nowrap shrink-0 badge-new-pulse">
                                      NEW
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-3.5 border-t border-white/10 bg-[#0B1F4A]/80 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-300">
                  {lang === 'as' ? 'ভাষা বাছনি' : 'Language'}
                </span>
                <LanguageSwitch compact variant="navy" />
              </div>
            </aside>
          </div>
        )}
      </header>
    </div>
  );
}

export function Footer() {
  const { lang, t, navigate, siteContent } = useApp();
  const [showBackTop, setShowBackTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 360);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const schoolName =
    lang === 'as'
      ? siteContent?.school.nameAs || t.schoolName
      : siteContent?.school.nameEn || t.schoolName;

  const downloads = (siteContent?.downloads || []).filter((doc) =>
    Boolean(doc.fileUrl && doc.fileUrl.trim())
  );
  const fbUrl = (
    siteContent?.contact.facebookPageUrl ||
    siteContent?.contact.socialLinks?.facebook ||
    ''
  ).trim();
  const ytUrl = (siteContent?.contact.socialLinks?.youtube || '').trim();
  const appUrl = (siteContent?.contact.appDownloadUrl || '').trim();
  const email = (siteContent?.contact.helplineEmail || siteContent?.contact.email || '').trim();
  const designedByRaw = (siteContent?.school.designedBy || '').trim();
  const designedBy =
    designedByRaw && !/^\[.*to be updated.*\]$/i.test(designedByRaw) ? designedByRaw : '';
  const [schoolInfo, setSchoolInfo] = useState<SchoolInfoRecord | null>(null);
  useEffect(() => {
    let active = true;
    getSchoolInfo()
      .then((info) => {
        if (active) setSchoolInfo(info);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const footerAddress =
    lang === 'as'
      ? schoolInfo?.addressAs || siteContent?.contact.addressAs || siteContent?.school.locationAs || t.location
      : schoolInfo?.addressEn || siteContent?.contact.addressEn || siteContent?.school.locationEn || t.location;
  const footerPhones = (() => {
    const arr = siteContent?.contact.helplinePhones;
    if (Array.isArray(arr) && arr.length > 0) {
      return arr.map((p) => p.trim()).filter(Boolean);
    }
    return (siteContent?.contact.phone || '')
      .split(/[,|/]+/)
      .map((p) => p.trim())
      .filter(Boolean);
  })();

  const hasDownloads = downloads.length > 0;

  return (
    <footer className="no-print bg-gradient-to-b from-[#0B1F4A] to-[#06122E] text-slate-200 border-t border-[#C9A227]/40 relative overflow-x-clip">
      <div className="w-full px-[10px] sm:px-[12px] lg:px-[16px] py-10 lg:py-12">
        {/* Glass-Style Cards (2-col when no downloadable files, 3-col when downloads exist) */}
        <div
          className={`grid grid-cols-1 ${
            hasDownloads ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
          } gap-[14px]`}
        >
          {/* Card 1: School Contact / Helpline + optional Facebook feed slot when configured */}
          <div className="rounded-2xl bg-white/[0.06] backdrop-blur-md border-[1.5px] border-white/20 border-t-[#14B8A6]/80 hover:border-[#14B8A6]/65 hover:-translate-y-0.5 transition-all duration-200 p-6 space-y-4 shadow-lg min-w-0">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                {fbUrl
                  ? t.homeLayout.findUsTitle
                  : lang === 'as'
                    ? 'বিদ্যালয়ৰ তথ্য আৰু হেল্পলাইন'
                    : 'School Info & Helpline'}
              </h3>
              {fbUrl ? (
                <Facebook className="w-5 h-5 text-[#E6D399]" />
              ) : (
                <MapPin className="w-5 h-5 text-[#E6D399]" />
              )}
            </div>

            {fbUrl ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-300 leading-relaxed">
                  {schoolName} · {footerAddress}
                </p>
                <a
                  href={fbUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-pro btn-pro-gold px-4 py-2 text-xs"
                >
                  <span>
                    {lang === 'as'
                      ? 'আনুষ্ঠানিক ফেচবুক পৃষ্ঠা'
                      : 'Open Official Facebook Page'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : (
              <p className="text-xs text-slate-300 leading-relaxed">
                {schoolName}
                {footerAddress ? ` · ${footerAddress}` : ''}
              </p>
            )}

            {(footerPhones.length > 0 || email) && (
              <div className="pt-3 border-t border-white/10 space-y-2 text-[11px] text-slate-300">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#E6D399]">
                  {lang === 'as'
                    ? siteContent?.contact.helplineTitleAs || 'বিদ্যালয় হেল্পলাইন'
                    : siteContent?.contact.helplineTitleEn || 'SCHOOL HELPLINE'}
                </p>
                {email && (
                  <div className="flex items-center gap-2 min-w-0">
                    <Mail className="w-3.5 h-3.5 text-[#E6D399] shrink-0" />
                    <a
                      href={`mailto:${email}`}
                      className="hover:text-[#E6D399] hover:underline truncate"
                    >
                      {email}
                    </a>
                  </div>
                )}
                {footerPhones.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Phone className="w-3.5 h-3.5 text-[#E6D399] shrink-0" />
                    {footerPhones.map((num, idx) => (
                      <React.Fragment key={`fp-${num}-${idx}`}>
                        {idx > 0 && <span className="text-slate-500">|</span>}
                        <a
                          href={`tel:${num.replace(/[^\d+]/g, '')}`}
                          className="tabular-nums hover:text-[#E6D399] hover:underline"
                        >
                          {num}
                        </a>
                      </React.Fragment>
                    ))}
                  </div>
                )}
                {(siteContent?.contact.helplineNoteEn || siteContent?.contact.helplineNoteAs) && (
                  <div className="flex items-center gap-1.5 text-[10.5px] text-[#F6D77A]">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>
                      {lang === 'as'
                        ? siteContent.contact.helplineNoteAs || siteContent.contact.helplineNoteEn
                        : siteContent.contact.helplineNoteEn || siteContent.contact.helplineNoteAs}
                    </span>
                  </div>
                )}
              </div>
            )}
            {(() => {
              const footerUdise =
                schoolInfo?.udiseCode?.trim() || siteContent?.school.udiseCode?.trim() || '';
              const footerBoard =
                schoolInfo?.boardAffiliation?.trim() ||
                (lang === 'as'
                  ? siteContent?.school.affiliationNoteAs ||
                    siteContent?.school.boardAffiliation ||
                    siteContent?.school.affiliationNoteEn
                  : siteContent?.school.boardAffiliation ||
                    siteContent?.school.affiliationNoteEn) ||
                '';
              if (!footerUdise && !footerBoard) return null;
              return (
                <div className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  {footerUdise && (
                    <div className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#E6D399]">
                        {lang === 'as' ? 'UDISE ক’ড' : 'UDISE Code'}
                      </p>
                      <p className="tabular-nums font-semibold text-white mt-0.5">
                        {footerUdise}
                      </p>
                    </div>
                  )}
                  {footerBoard && (
                    <div className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#E6D399]">
                        {lang === 'as' ? 'ব’ৰ্ড সংযুক্তি' : 'Board Affiliation'}
                      </p>
                      <p className="font-semibold text-white mt-0.5">{footerBoard}</p>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Card 2: Policies & Important Links in 2 columns + Connect with us */}
          <div className="rounded-2xl bg-white/[0.06] backdrop-blur-md border-[1.5px] border-white/20 border-t-[#C9A227]/85 hover:border-[#C9A227]/65 hover:-translate-y-0.5 transition-all duration-200 p-6 space-y-5 shadow-lg">
            <div className="border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                {lang === 'as' ? 'নীতি আৰু তথ্য' : 'Policies & Links'}
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/privacy');
                }}
                className="text-slate-200 hover:text-[#E6D399] transition-colors"
              >
                {t.nav.privacy}
              </a>
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/terms');
                }}
                className="text-slate-200 hover:text-[#E6D399] transition-colors"
              >
                {t.nav.terms}
              </a>
              <a
                href="/refund-policy"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/refund-policy');
                }}
                className="text-slate-200 hover:text-[#E6D399] transition-colors"
              >
                {t.nav.refund}
              </a>
              <a
                href="/admissions"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/admissions');
                }}
                className="text-slate-200 hover:text-[#E6D399] transition-colors"
              >
                {t.nav.admissions}
              </a>
              <a
                href="/notices"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/notices');
                }}
                className="text-slate-200 hover:text-[#E6D399] transition-colors"
              >
                {t.nav.notices}
              </a>
              <a
                href="/academic-calendar"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/academic-calendar');
                }}
                className="text-slate-200 hover:text-[#E6D399] transition-colors"
              >
                {lang === 'as' ? 'শৈক্ষিক পঞ্জিকা' : 'Academic Calendar'}
              </a>
              <a
                href="/holiday-list"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/holiday-list');
                }}
                className="text-slate-200 hover:text-[#E6D399] transition-colors"
              >
                {lang === 'as' ? 'বন্ধৰ তালিকা' : 'Holiday List'}
              </a>
              <a
                href="/exam-routine"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/exam-routine');
                }}
                className="text-slate-200 hover:text-[#E6D399] transition-colors"
              >
                {lang === 'as' ? 'পৰীক্ষাৰ সূচী' : 'Exam Routine'}
              </a>
              <a
                href="/rules"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/rules');
                }}
                className="text-slate-200 hover:text-[#E6D399] transition-colors"
              >
                {lang === 'as' ? 'নিয়মাৱলী' : 'Rules & Conduct'}
              </a>
              <a
                href="/transport"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/transport');
                }}
                className="text-slate-200 hover:text-[#E6D399] transition-colors"
              >
                {lang === 'as' ? 'পৰিবহণ সেৱা' : 'Transport'}
              </a>
              <a
                href="/activities"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/activities');
                }}
                className="text-slate-200 hover:text-[#E6D399] transition-colors"
              >
                {lang === 'as' ? 'কাৰ্যসূচী আৰু অনুষ্ঠান' : 'Activities'}
              </a>
              <a
                href={getErpLoginUrl()}
                rel="noopener"
                onClick={(e) => {
                  if (getErpLoginUrl() === '#') {
                    e.preventDefault();
                    notifyErpLoginNotConfigured();
                  }
                }}
                className="text-slate-200 hover:text-[#E6D399] transition-colors"
              >
                {lang === 'as' ? 'কৰ্মচাৰী লগইন' : 'Staff Login'}
              </a>
            </div>

            <div className="pt-2 border-t border-white/10 space-y-2.5">
              <p className="text-xs font-semibold text-[#E6D399]">
                {t.homeLayout.connectWithUs}
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {email ? (
                  <a
                    href={`mailto:${email}`}
                    aria-label={lang === 'as' ? 'বিদ্যালয়লৈ ই-মেইল পঠিয়াওক' : 'Email School'}
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-[#C9A227] hover:text-[#071535] flex items-center justify-center transition-colors"
                  >
                    <Mail className="w-4 h-4" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('/contact')}
                    aria-label={lang === 'as' ? 'যোগাযোগ পৃষ্ঠা' : 'Contact Page'}
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-[#C9A227] hover:text-[#071535] flex items-center justify-center transition-colors"
                  >
                    <Mail className="w-4 h-4" />
                  </button>
                )}

                {ytUrl && (
                  <a
                    href={ytUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="YouTube"
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-[#C9A227] hover:text-[#071535] flex items-center justify-center transition-colors"
                  >
                    <Youtube className="w-4 h-4" />
                  </a>
                )}

                {appUrl && (
                  <a
                    href={appUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={lang === 'as' ? 'বিদ্যালয় এপ' : 'School App'}
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-[#C9A227] hover:text-[#071535] flex items-center justify-center transition-colors"
                  >
                    <Smartphone className="w-4 h-4" />
                  </a>
                )}

                {fbUrl && (
                  <a
                    href={fbUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Facebook"
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-[#C9A227] hover:text-[#071535] flex items-center justify-center transition-colors"
                  >
                    <Facebook className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Card 3: Downloads (shown only when at least one file URL exists) */}
          {hasDownloads && (
            <div className="rounded-2xl bg-white/[0.06] backdrop-blur-md border-[1.5px] border-white/20 border-t-[#3B82F6]/85 hover:border-[#3B82F6]/65 hover:-translate-y-0.5 transition-all duration-200 p-6 space-y-4 shadow-lg min-w-0">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="font-display text-lg font-semibold text-white">
                  {t.homeLayout.downloadsTitle}
                </h3>
                <Download className="w-4 h-4 text-[#E6D399]" />
              </div>

              <ul className="divide-y divide-white/10 text-xs">
                {downloads.map((doc) => (
                  <li key={doc.id} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-100 font-medium min-w-0 break-words">
                      {lang === 'as' ? doc.titleAs || doc.titleEn : doc.titleEn}
                    </span>
                    <a
                      href={doc.fileUrl || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#E6D399] hover:underline font-semibold shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{lang === 'as' ? 'ডাউনলোড' : 'Download'}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Bottom Copyright Bar (extra right padding so fixed back-to-top button never overlaps text) */}
        <div className="mt-8 pt-6 pb-2 pr-14 sm:pr-16 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-3 min-w-0">
            <SchoolCrest
              logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
              schoolName={SCHOOL_LOGO_ALT}
              size="sm"
              lightOnDark
              className="h-11 w-auto shrink-0"
            />
            <p className="break-words">
              © {new Date().getFullYear()} {schoolName}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <a
              href={getErpLoginUrl()}
              rel="noopener"
              onClick={(e) => {
                if (getErpLoginUrl() === '#') {
                  e.preventDefault();
                  notifyErpLoginNotConfigured();
                }
              }}
              className="text-slate-300 hover:text-[#E6D399] transition-colors"
            >
              {lang === 'as' ? 'কৰ্মচাৰী লগইন' : 'Staff Login'}
            </a>
            {designedBy && (
              <>
                <span aria-hidden="true">·</span>
                <p>
                  {t.homeLayout.designedByLabel}:{' '}
                  <span className="text-slate-300">{designedBy}</span>
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Floating Gold Back-to-Top Button */}
      {showBackTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={t.homeLayout.backToTop}
          className="btn-pro btn-pro-gold fixed bottom-6 right-6 z-40 w-11 h-11 !rounded-full shadow-lg"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      <ErpLoginUnconfiguredToast />
    </footer>
  );
}

function ErpLoginUnconfiguredToast() {
  const { lang } = useApp();
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeErpLoginToast(() => {
      setVisible(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setVisible(false);
        timerRef.current = null;
      }, 4000);
    });
    return () => {
      unsubscribe();
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[calc(100%-2rem)] rounded-xl bg-[#0B1F4A] text-white border border-[#C9A227] shadow-xl px-4 py-3 flex items-center justify-between gap-3 text-sm"
    >
      <span className="font-medium">
        {lang === 'as' ? 'লগইন URL সংযুক্ত কৰা হোৱা নাই' : 'Login URL not configured'}
      </span>
      <button
        type="button"
        onClick={() => setVisible(false)}
        aria-label={lang === 'as' ? 'বন্ধ কৰক' : 'Dismiss notice'}
        className="p-1 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
