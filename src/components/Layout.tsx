import React, { useEffect, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  Download,
  ExternalLink,
  Facebook,
  Mail,
  Menu,
  Smartphone,
  X,
  Youtube,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SCHOOL_LOGO, SCHOOL_LOGO_ALT } from '../config/branding';
import { SchoolCrest } from './SchoolCrest';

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
      aria-label="Language selection"
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
          lang === 'en' ? activeClass : inactiveClass
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('as')}
        className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
          lang === 'as' ? activeClass : inactiveClass
        }`}
      >
        {compact ? 'অসমীয়া' : 'অসমীয়া'}
      </button>
    </div>
  );
}

export function Header() {
  const { lang, t, route, navigate, siteContent } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<'about' | 'academics' | 'student' | null>(null);

  const schoolNameEn =
    siteContent?.school.nameEn || 'Gopinath Bordoloi Sr. Sec. School, Paglahat';
  const schoolNameAs =
    siteContent?.school.nameAs || 'গোপীনাথ বৰদলৈ ছিনিয়ৰ ছেকেণ্ডাৰী স্কুল, পাগলাহাট';
  const locationText =
    lang === 'as'
      ? siteContent?.school.locationAs || 'বহাকাটি, ধুবুৰী (অসম)'
      : siteContent?.school.locationEn || 'Bahakati, Dhubri (Assam)';

  const affiliationText =
    siteContent?.school.boardAffiliation?.trim() ||
    (siteContent?.school.affiliationNoteEn &&
    siteContent.school.affiliationNoteEn !== '[To be updated by school]'
      ? siteContent.school.affiliationNoteEn
      : 'ASSEB (SEBA & AHSEC)');

  const codeText =
    siteContent?.school.udiseCode?.trim() ||
    siteContent?.school.schoolCode?.trim() ||
    '18020200403';

  const handleNav = (path: string) => {
    setMobileOpen(false);
    setOpenDropdown(null);
    navigate(path);
  };

  return (
    <div className="no-print">
      {/* 1. HEADER (light gradient background) */}
      <div className="bg-gradient-to-r from-[#F4F7FB] via-white to-[#FBF6E8] border-b border-[#0B1F4A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Left: Logo + English & Assamese School Name + Bahakati, Dhubri (Assam) */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/');
            }}
            className="flex items-center gap-3.5 sm:gap-5 group min-w-0"
          >
            <SchoolCrest
              logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
              schoolName={SCHOOL_LOGO_ALT}
              size="header"
              className="shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display text-[23px] font-bold text-[#0B1F4A] leading-tight lg:whitespace-nowrap">
                {schoolNameEn}
              </p>
              <p className="font-['Noto_Sans_Assamese',sans-serif] text-[19px] font-semibold text-[#B08A17] mt-0.5 leading-snug">
                {schoolNameAs}
              </p>
              <div className="mt-1.5 flex items-center gap-2.5">
                <span className="h-[2px] w-12 bg-[#C9A227] inline-block shrink-0" />
                <span className="text-[14px] leading-[15.5px] font-medium text-slate-600">
                  {locationText}
                </span>
              </div>
            </div>
          </a>

          {/* Right: Divided Affiliation / Recognition Info Block */}
          <div className="flex items-center lg:justify-end shrink-0">
            <div className="grid grid-cols-2 divide-x divide-[#0B1F4A]/15 rounded-xl bg-white/90 border border-[#0B1F4A]/10 px-4 py-2 text-xs w-full sm:w-auto">
              <div className="pr-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 text-center bg-[#f8f8f1]">
                  {t.homeLayout.affiliationLabel}
                </p>
                <p className="font-['Plus_Jakarta_Sans',sans-serif] font-semibold text-[#0B1F4A] mt-0.5 whitespace-nowrap text-center">
                  {affiliationText}
                </p>
              </div>
              <div className="pl-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 text-center">
                  {t.homeLayout.schoolCodeLabel}
                </p>
                <p className="font-['Plus_Jakarta_Sans',sans-serif] font-semibold text-[#0B1F4A] mt-0.5 whitespace-nowrap text-center">
                  {codeText}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. NAVIGATION BAR (dark navy, sticky, gold underline on active/hover) */}
      <header className="sticky top-0 z-40 bg-[#0B1F4A] text-white border-b border-[#C9A227]/40 shadow-sm">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between lg:justify-center">
          <nav
            className="hidden lg:flex items-center justify-center gap-3.5 xl:gap-5 text-xs font-medium tracking-wide"
            aria-label="Primary navigation"
          >
            <button
              type="button"
              onClick={() => handleNav('/')}
              className={`relative py-3 whitespace-nowrap shrink-0 transition-colors ${
                route === '/' ? 'text-[#E6D399] font-semibold' : 'text-slate-100 hover:text-[#E6D399]'
              }`}
            >
              {t.nav.home}
              <span
                className={`absolute left-0 right-0 bottom-0 h-[2px] bg-[#C9A227] transition-transform duration-150 ${
                  route === '/' ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </button>

            {/* About Us Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenDropdown('about')}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <button
                type="button"
                onClick={() => handleNav('/about')}
                className={`relative py-3 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                  route === '/about' ? 'text-[#E6D399] font-semibold' : 'text-slate-100 hover:text-[#E6D399]'
                }`}
              >
                {t.nav.about}
                <ChevronDown className="w-3.5 h-3.5" />
                <span
                  className={`absolute left-0 right-0 bottom-0 h-[2px] bg-[#C9A227] transition-transform duration-150 ${
                    route === '/about' ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
              {openDropdown === 'about' && (
                <div className="absolute left-0 top-full w-52 rounded-b-xl bg-white text-[#0B1F4A] shadow-lg border border-slate-200 py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => handleNav('/about')}
                    className="w-full text-left px-4 py-2 text-xs font-medium hover:bg-[#F4F7FB]"
                  >
                    History & Overview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/about')}
                    className="w-full text-left px-4 py-2 text-xs font-medium hover:bg-[#F4F7FB]"
                  >
                    Vision & Mission
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/administration')}
                    className="w-full text-left px-4 py-2 text-xs font-medium hover:bg-[#F4F7FB]"
                  >
                    {t.nav.administration}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleNav('/administration')}
              className={`relative py-3 whitespace-nowrap shrink-0 transition-colors ${
                route === '/administration'
                  ? 'text-[#E6D399] font-semibold'
                  : 'text-slate-100 hover:text-[#E6D399]'
              }`}
            >
              {t.nav.administration}
              <span
                className={`absolute left-0 right-0 bottom-0 h-[2px] bg-[#C9A227] transition-transform duration-150 ${
                  route === '/administration' ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </button>

            {/* Academics Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenDropdown('academics')}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <button
                type="button"
                onClick={() => handleNav('/academics')}
                className={`relative py-3 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                  route === '/academics'
                    ? 'text-[#E6D399] font-semibold'
                    : 'text-slate-100 hover:text-[#E6D399]'
                }`}
              >
                {t.nav.academics}
                <ChevronDown className="w-3.5 h-3.5" />
                <span
                  className={`absolute left-0 right-0 bottom-0 h-[2px] bg-[#C9A227] transition-transform duration-150 ${
                    route === '/academics' ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
              {openDropdown === 'academics' && (
                <div className="absolute left-0 top-full w-52 rounded-b-xl bg-white text-[#0B1F4A] shadow-lg border border-slate-200 py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => handleNav('/academics')}
                    className="w-full text-left px-4 py-2 text-xs font-medium hover:bg-[#F4F7FB]"
                  >
                    Classes (Ankur – H.S 2nd Year)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/academics')}
                    className="w-full text-left px-4 py-2 text-xs font-medium hover:bg-[#F4F7FB]"
                  >
                    Academic Calendar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/faculty')}
                    className="w-full text-left px-4 py-2 text-xs font-medium hover:bg-[#F4F7FB]"
                  >
                    {t.nav.faculty}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleNav('/admissions')}
              className={`relative py-3 whitespace-nowrap shrink-0 transition-colors ${
                route === '/admissions'
                  ? 'text-[#E6D399] font-semibold'
                  : 'text-slate-100 hover:text-[#E6D399]'
              }`}
            >
              {t.nav.admissions}
              <span
                className={`absolute left-0 right-0 bottom-0 h-[2px] bg-[#C9A227] transition-transform duration-150 ${
                  route === '/admissions' ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </button>

            {/* Student Corner Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenDropdown('student')}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <button
                type="button"
                onClick={() => handleNav('/portal')}
                className={`relative py-3 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                  route.startsWith('/portal')
                    ? 'text-[#E6D399] font-semibold'
                    : 'text-slate-100 hover:text-[#E6D399]'
                }`}
              >
                {t.nav.studentCorner}
                <ChevronDown className="w-3.5 h-3.5" />
                <span
                  className={`absolute left-0 right-0 bottom-0 h-[2px] bg-[#C9A227] transition-transform duration-150 ${
                    route.startsWith('/portal') ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
              {openDropdown === 'student' && (
                <div className="absolute left-0 top-full w-48 rounded-b-xl bg-white text-[#0B1F4A] shadow-lg border border-slate-200 py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => handleNav('/portal')}
                    className="w-full text-left px-4 py-2 text-xs font-medium hover:bg-[#F4F7FB]"
                  >
                    Student Login
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/portal')}
                    className="w-full text-left px-4 py-2 text-xs font-medium hover:bg-[#F4F7FB]"
                  >
                    Guardian Login
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('/portal/register')}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-[#9A7A16] hover:bg-[#F4F7FB]"
                  >
                    Register
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => handleNav('/staff-login')}
                    className="w-full text-left px-4 py-2 text-xs font-medium text-slate-600 hover:text-[#0B1F4A] hover:bg-[#F4F7FB]"
                  >
                    Staff Login
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleNav('/gallery')}
              className={`relative py-3 whitespace-nowrap shrink-0 transition-colors ${
                route === '/gallery'
                  ? 'text-[#E6D399] font-semibold'
                  : 'text-slate-100 hover:text-[#E6D399]'
              }`}
            >
              {t.nav.gallery}
              <span
                className={`absolute left-0 right-0 bottom-0 h-[2px] bg-[#C9A227] transition-transform duration-150 ${
                  route === '/gallery' ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => handleNav('/notices')}
              className={`relative py-3 whitespace-nowrap shrink-0 transition-colors ${
                route === '/notices'
                  ? 'text-[#E6D399] font-semibold'
                  : 'text-slate-100 hover:text-[#E6D399]'
              }`}
            >
              {t.nav.notices}
              <span
                className={`absolute left-0 right-0 bottom-0 h-[2px] bg-[#C9A227] transition-transform duration-150 ${
                  route === '/notices' ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => handleNav('/contact')}
              className={`relative py-3 whitespace-nowrap shrink-0 transition-colors ${
                route === '/contact'
                  ? 'text-[#E6D399] font-semibold'
                  : 'text-slate-100 hover:text-[#E6D399]'
              }`}
            >
              {t.nav.contact}
              <span
                className={`absolute left-0 right-0 bottom-0 h-[2px] bg-[#C9A227] transition-transform duration-150 ${
                  route === '/contact' ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </button>
          </nav>

          {/* Mobile Menu Toggle + Brand */}
          <div className="flex lg:hidden items-center gap-2.5 min-w-0 pr-2">
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="inline-flex items-center justify-center p-1.5 rounded-lg bg-white/10 text-white shrink-0"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => handleNav('/')}
              className="flex items-center gap-2 min-w-0 text-left"
            >
              <SchoolCrest
                logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
                schoolName={SCHOOL_LOGO_ALT}
                size="sm"
                lightOnDark
                className="h-7 w-auto shrink-0"
              />
              <span className="font-display text-xs font-semibold text-white truncate">
                {lang === 'as'
                  ? siteContent?.school.shortNameAs || 'গোপীনাথ বৰদলৈ স্কুল'
                  : siteContent?.school.shortNameEn || 'Gopinath Bordoloi Sr. Sec. School'}
              </span>
            </button>
          </div>

          {/* Right End: Language Toggle EN / অসমীয়া (absolute on desktop so centered nav never shifts) */}
          <div className="lg:absolute lg:right-8 lg:top-1/2 lg:-translate-y-1/2 flex items-center gap-3 shrink-0">
            <LanguageSwitch compact variant="navy" />
          </div>
        </div>

        {/* Mobile Hamburger Drawer */}
        {mobileOpen && (
          <div className="lg:hidden bg-[#071535] border-t border-white/10 px-4 py-4 space-y-1">
            {[
              { path: '/', label: t.nav.home },
              { path: '/about', label: t.nav.about },
              { path: '/administration', label: t.nav.administration },
              { path: '/academics', label: t.nav.academics },
              { path: '/admissions', label: t.nav.admissions },
              { path: '/portal', label: `${t.nav.studentCorner} — Login` },
              { path: '/portal/register', label: `${t.nav.studentCorner} — Register` },
              { path: '/gallery', label: t.nav.gallery },
              { path: '/notices', label: t.nav.notices },
              { path: '/faculty', label: t.nav.faculty },
              { path: '/contact', label: t.nav.contact },
              { path: '/staff-login', label: 'Staff Login' },
            ].map((item) => (
              <button
                key={`${item.path}-${item.label}`}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium ${
                  route === item.path
                    ? 'bg-[#C9A227] text-[#071535] font-semibold'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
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

  const downloads = siteContent?.downloads || [];
  const fbUrl =
    siteContent?.contact.facebookPageUrl || siteContent?.contact.socialLinks?.facebook || '';
  const ytUrl = siteContent?.contact.socialLinks?.youtube || '';
  const appUrl = siteContent?.contact.appDownloadUrl || '';
  const email = siteContent?.contact.email || '';

  return (
    <footer className="no-print bg-gradient-to-b from-[#0B1F4A] to-[#06122E] text-slate-200 border-t border-[#C9A227]/40 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
        {/* 3 Glass-Style Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Card 1: Find us (Facebook page / social feed slot) */}
          <div className="rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/15 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                {t.homeLayout.findUsTitle}
              </h3>
              <Facebook className="w-5 h-5 text-[#E6D399]" />
            </div>

            {fbUrl ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-300 leading-relaxed">
                  {schoolName} · {t.location}
                </p>
                <a
                  href={fbUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-[#E6D399] transition-colors"
                >
                  <span>Open Official Facebook Page</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/20 bg-white/[0.03] p-5 text-center space-y-2">
                <p className="text-xs text-slate-300">{t.homeLayout.findUsEmpty}</p>
                <p className="text-[11px] text-slate-400">
                  {lang === 'as' ? siteContent?.contact.addressAs || t.location : siteContent?.contact.addressEn || t.location}
                </p>
              </div>
            )}
          </div>

          {/* Card 2: Policies & Important Links in 2 columns + Connect with us */}
          <div className="rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/15 p-6 space-y-5">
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
                href="/staff-login"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/staff-login');
                }}
                className="text-slate-200 hover:text-[#E6D399] transition-colors"
              >
                Staff Login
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
                    aria-label="Email School"
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-[#C9A227] hover:text-[#071535] flex items-center justify-center transition-colors"
                  >
                    <Mail className="w-4 h-4" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('/contact')}
                    aria-label="Contact Page"
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-[#C9A227] hover:text-[#071535] flex items-center justify-center transition-colors"
                  >
                    <Mail className="w-4 h-4" />
                  </button>
                )}

                {ytUrl ? (
                  <a
                    href={ytUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="YouTube"
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-[#C9A227] hover:text-[#071535] flex items-center justify-center transition-colors"
                  >
                    <Youtube className="w-4 h-4" />
                  </a>
                ) : (
                  <span
                    title={t.toBeUpdated}
                    className="w-9 h-9 rounded-xl bg-white/5 text-slate-500 flex items-center justify-center"
                  >
                    <Youtube className="w-4 h-4" />
                  </span>
                )}

                {appUrl ? (
                  <a
                    href={appUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="School App"
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-[#C9A227] hover:text-[#071535] flex items-center justify-center transition-colors"
                  >
                    <Smartphone className="w-4 h-4" />
                  </a>
                ) : (
                  <span
                    title={t.toBeUpdated}
                    className="w-9 h-9 rounded-xl bg-white/5 text-slate-500 flex items-center justify-center"
                  >
                    <Smartphone className="w-4 h-4" />
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Card 3: Downloads */}
          <div className="rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/15 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-semibold text-white">
                {t.homeLayout.downloadsTitle}
              </h3>
              <Download className="w-4 h-4 text-[#E6D399]" />
            </div>

            {downloads.length > 0 ? (
              <ul className="divide-y divide-white/10 text-xs">
                {downloads.map((doc) => (
                  <li key={doc.id} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-100 font-medium">
                      {lang === 'as' ? doc.titleAs || doc.titleEn : doc.titleEn}
                    </span>
                    {doc.fileUrl ? (
                      <a
                        href={doc.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#E6D399] hover:underline font-semibold shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        PDF
                      </a>
                    ) : (
                      <span className="text-[11px] text-slate-400 shrink-0">{t.toBeUpdated}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-400">{t.toBeUpdated}</p>
            )}
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-3">
            <SchoolCrest
              logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
              schoolName={SCHOOL_LOGO_ALT}
              size="sm"
              lightOnDark
              className="h-11 w-auto"
            />
            <p>
              © {new Date().getFullYear()} {schoolName}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <a
              href="/staff-login"
              onClick={(e) => {
                e.preventDefault();
                navigate('/staff-login');
              }}
              className="text-slate-300 hover:text-[#E6D399] transition-colors"
            >
              Staff Login
            </a>
            <span aria-hidden="true">·</span>
            <p>
              {t.homeLayout.designedByLabel}:{' '}
              <span className="text-slate-300">
                {siteContent?.school.designedBy?.trim() || t.toBeUpdated}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Floating Gold Back-to-Top Button */}
      {showBackTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={t.homeLayout.backToTop}
          className="fixed bottom-6 right-6 z-40 w-11 h-11 rounded-full bg-[#C9A227] hover:bg-[#b8921f] text-[#071535] shadow-lg flex items-center justify-center transition-transform hover:-translate-y-0.5"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}
    </footer>
  );
}
