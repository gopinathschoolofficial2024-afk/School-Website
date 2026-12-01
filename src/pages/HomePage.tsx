import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Bell,
  BookOpen,
  Bus,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  GraduationCap,
  Link2,
  Lock,
  MessageSquare,
  Play,
  Shield,
  Sparkles,
  UserCheck,
  Users,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { erpService } from '../services/erp';
import type {
  AchievementRecord,
  NewsEventItem,
  NoticeItem,
  QuickLinkIconName,
  VideoCardItem,
} from '../types/school';
import { EmptyState, SchoolCrest } from '../components/SchoolCrest';
import {
  SCHOOL_LOGO,
  SCHOOL_LOGO_ALT,
  SCHOOL_LOGO_HEIGHT,
  SCHOOL_LOGO_WIDTH,
} from '../config/branding';

function resolveQuickLinkIcon(iconName: QuickLinkIconName | undefined, fallbackIdx: number) {
  switch (iconName) {
    case 'Lock':
      return <Lock className="w-4 h-4" />;
    case 'UserCheck':
      return <UserCheck className="w-4 h-4" />;
    case 'FileCheck2':
      return <FileCheck2 className="w-4 h-4" />;
    case 'Award':
      return <Award className="w-4 h-4" />;
    case 'Clock':
      return <Clock className="w-4 h-4" />;
    case 'Calendar':
      return <Calendar className="w-4 h-4" />;
    case 'GraduationCap':
      return <GraduationCap className="w-4 h-4" />;
    case 'Download':
      return <Download className="w-4 h-4" />;
    case 'Bell':
      return <Bell className="w-4 h-4" />;
    case 'Shield':
      return <Shield className="w-4 h-4" />;
    case 'Bus':
      return <Bus className="w-4 h-4" />;
    case 'Users':
      return <Users className="w-4 h-4" />;
    case 'BookOpen':
      return <BookOpen className="w-4 h-4" />;
    case 'Sparkles':
      return <Sparkles className="w-4 h-4" />;
    case 'MessageSquare':
      return <MessageSquare className="w-4 h-4" />;
    case 'Link2':
      return <Link2 className="w-4 h-4" />;
    case 'FileText':
      return <FileText className="w-4 h-4" />;
    default: {
      const defaults = [
        <Bell className="w-4 h-4" />,
        <Shield className="w-4 h-4" />,
        <Calendar className="w-4 h-4" />,
        <Bus className="w-4 h-4" />,
        <Users className="w-4 h-4" />,
        <BookOpen className="w-4 h-4" />,
        <Sparkles className="w-4 h-4" />,
        <MessageSquare className="w-4 h-4" />,
      ];
      return defaults[fallbackIdx % defaults.length];
    }
  }
}

function extractYoutubeId(url: string): string | null {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const match = url.match(re);
    if (match?.[1]) return match[1];
  }
  return null;
}

function SectionHeading({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-1 h-6 bg-[#C9A227] rounded-full shrink-0" aria-hidden="true" />
      <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wide text-[#0B1F4A]">
        {title}
      </h2>
    </div>
  );
}

function parseDayMonth(dateStr: string): { day: string; month: string } {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    return { day: '--', month: '---' };
  }
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = parsed.toLocaleString('en-US', { month: 'short' }).toUpperCase();
  return { day, month };
}

export function HomePage() {
  const { lang, t, navigate, siteContent } = useApp();

  // Notices from ERP + siteContent
  const [erpNotices, setErpNotices] = useState<NoticeItem[]>([]);
  // Achievements strictly from ERP
  const [achievementsConnected, setAchievementsConnected] = useState(false);
  const [achievementSessions, setAchievementSessions] = useState<string[]>(['2026-27']);
  const [activeSession, setActiveSession] = useState('2026-27');
  const [achievements, setAchievements] = useState<AchievementRecord[]>([]);
  const [achOffset, setAchOffset] = useState(0);

  // Hero Slider
  const [slideIdx, setSlideIdx] = useState(0);
  const [isHoverPaused, setIsHoverPaused] = useState(false);
  const [isTouchPaused, setIsTouchPaused] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const touchResumeTimerRef = useRef<number | null>(null);

  // News & Events carousel + modal
  const [eventOffset, setEventOffset] = useState(0);
  const [selectedEvent, setSelectedEvent] = useState<NewsEventItem | null>(null);

  // Video Lightbox
  const [activeVideo, setActiveVideo] = useState<VideoCardItem | null>(null);

  useEffect(() => {
    erpService
      .getNotices()
      .then((res) => setErpNotices(res.notices || []))
      .catch(() => setErpNotices([]));
  }, []);

  useEffect(() => {
    erpService
      .getAchievements(activeSession)
      .then((res) => {
        setAchievementsConnected(res.connected);
        if (res.sessions && res.sessions.length > 0) {
          setAchievementSessions(res.sessions);
        }
        setAchievements(res.items || []);
        setAchOffset(0);
      })
      .catch(() => {
        setAchievementsConnected(false);
        setAchievements([]);
      });
  }, [activeSession]);

  const slides = useMemo(() => {
    const rawSlides = siteContent?.heroSlides || [];
    const activeOrdered = rawSlides
      .map((s, idx) => ({ slide: s, idx }))
      .filter(({ slide }) => slide.active !== false && Boolean(slide.image || slide.imageUrl))
      .sort((a, b) => (a.slide.order ?? a.idx) - (b.slide.order ?? b.idx))
      .map(({ slide }) => ({
        id: slide.id,
        src: slide.image || slide.imageUrl || '',
        title:
          lang === 'as'
            ? slide.titleAs || slide.title || ''
            : slide.title || '',
        caption:
          lang === 'as'
            ? slide.captionAs || slide.captionEn || slide.caption || ''
            : slide.caption || slide.captionEn || '',
      }));

    if (activeOrdered.length > 0) {
      return activeOrdered;
    }

    if (siteContent?.hero.bannerImageUrl) {
      return [
        {
          id: 'hero-banner',
          src: siteContent.hero.bannerImageUrl,
          title:
            lang === 'as'
              ? siteContent.hero.headlineAs
              : siteContent.hero.headlineEn,
          caption:
            lang === 'as'
              ? siteContent.hero.subheadlineAs
              : siteContent.hero.subheadlineEn,
        },
      ];
    }

    return [];
  }, [siteContent, lang]);

  const safeSlideIdx = slides.length > 0 ? slideIdx % slides.length : 0;

  useEffect(() => {
    if (slideIdx >= slides.length && slides.length > 0) {
      setSlideIdx(0);
    }
  }, [slideIdx, slides.length]);

  useEffect(() => {
    if (slides.length <= 1 || isHoverPaused || isTouchPaused) return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => window.clearInterval(id);
  }, [slides.length, isHoverPaused, isTouchPaused]);

  // Preload next image so cross-fade stays instantaneous; keep remaining images lazy
  useEffect(() => {
    if (slides.length <= 1) return;
    const nextIdx = (safeSlideIdx + 1) % slides.length;
    const nextSrc = slides[nextIdx]?.src;
    if (!nextSrc) return;
    const preload = new window.Image();
    preload.src = nextSrc;
  }, [slides, safeSlideIdx]);

  useEffect(() => {
    return () => {
      if (touchResumeTimerRef.current) {
        window.clearTimeout(touchResumeTimerRef.current);
      }
    };
  }, []);

  const goPrevSlide = () => {
    if (slides.length <= 1) return;
    setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNextSlide = () => {
    if (slides.length <= 1) return;
    setSlideIdx((prev) => (prev + 1) % slides.length);
  };

  const allNotices = useMemo(() => {
    return [...erpNotices, ...(siteContent?.notices || [])];
  }, [erpNotices, siteContent?.notices]);

  const tickerItems = useMemo(() => {
    const anns = (siteContent?.announcements || []).map((a) => ({
      id: a.id,
      text: lang === 'as' ? a.textAs || a.textEn : a.textEn,
      date: a.date,
      linkUrl: a.linkUrl || '/notices',
      openInNewTab: Boolean(a.openInNewTab),
    }));
    const nts = allNotices.slice(0, 6).map((n) => ({
      id: n.id,
      text: lang === 'as' ? n.titleAs || n.titleEn : n.titleEn,
      date: n.date,
      linkUrl: '/notices',
      openInNewTab: false,
    }));
    return [...anns, ...nts];
  }, [siteContent?.announcements, allNotices, lang]);

  const leftQuickLinks = (
    siteContent?.quickLinksLeft && siteContent.quickLinksLeft.length > 0
      ? siteContent.quickLinksLeft
      : [
          { id: 'ql-stu', labelEn: 'Student Login', labelAs: 'ছাত্ৰ লগইন', path: '/portal', icon: 'Lock' as QuickLinkIconName, openInNewTab: false, isNew: false },
          { id: 'ql-gua', labelEn: 'Guardian Login', labelAs: 'অভিভাৱক লগইন', path: '/portal', icon: 'UserCheck' as QuickLinkIconName, openInNewTab: false, isNew: false },
          { id: 'ql-fee', labelEn: 'Fee Receipt', labelAs: 'মাচুল ৰচিদ', path: '/portal', icon: 'FileCheck2' as QuickLinkIconName, openInNewTab: false, isNew: false },
          { id: 'ql-res', labelEn: 'Results', labelAs: 'পৰীক্ষাৰ ফলাফল', path: '/portal', icon: 'Award' as QuickLinkIconName, openInNewTab: false, isNew: false },
          { id: 'ql-exm', labelEn: 'Exam Routine', labelAs: 'পৰীক্ষাৰ সূচী', path: '/portal', icon: 'Clock' as QuickLinkIconName, openInNewTab: false, isNew: false },
          { id: 'ql-cal', labelEn: 'Academic Calendar', labelAs: 'শৈক্ষিক পঞ্জিকা', path: '/academics', icon: 'Calendar' as QuickLinkIconName, openInNewTab: false, isNew: false },
          { id: 'ql-adm', labelEn: 'Admission Enquiry', labelAs: 'নামভৰ্তি অনুসন্ধান', path: '/admissions', icon: 'GraduationCap' as QuickLinkIconName, openInNewTab: false, isNew: false },
          { id: 'ql-dls', labelEn: 'Downloads', labelAs: 'ডাউনলোডসমূহ', path: '#footer-downloads', icon: 'Download' as QuickLinkIconName, openInNewTab: false, isNew: false },
        ]
  ).map((item, idx) => ({
    ...item,
    label: lang === 'as' ? item.labelAs || item.labelEn : item.labelEn,
    iconNode: resolveQuickLinkIcon(item.icon, idx),
  }));

  const rightQuickLinks = (
    siteContent?.quickLinksRight && siteContent.quickLinksRight.length > 0
      ? siteContent.quickLinksRight
      : [
          { id: 'qr-1', labelEn: 'Notices', labelAs: 'জাননী', path: '/notices', icon: 'Bell' as QuickLinkIconName, isNew: false },
          { id: 'qr-2', labelEn: 'Rules & Regulations', labelAs: 'নিয়মাৱলী', path: '/academics', icon: 'Shield' as QuickLinkIconName, isNew: false },
          { id: 'qr-3', labelEn: 'Holiday List', labelAs: 'বন্ধৰ তালিকা', path: '/academics', icon: 'Calendar' as QuickLinkIconName, isNew: false },
          { id: 'qr-4', labelEn: 'Transport', labelAs: 'পৰিবহণ', path: '/portal', icon: 'Bus' as QuickLinkIconName, isNew: false },
          { id: 'qr-5', labelEn: 'Contact Teachers', labelAs: 'শিক্ষকৰ সৈতে যোগাযোগ', path: '/faculty', icon: 'Users' as QuickLinkIconName, isNew: false },
          { id: 'qr-6', labelEn: 'Student Corner', labelAs: 'ছাত্ৰ কোণ', path: '/portal', icon: 'BookOpen' as QuickLinkIconName, isNew: false },
          { id: 'qr-7', labelEn: 'Activities', labelAs: 'কাৰ্যসূচী', path: '/gallery', icon: 'Sparkles' as QuickLinkIconName, isNew: false },
          { id: 'qr-8', labelEn: 'Feedback', labelAs: 'মতামত', path: '/contact', icon: 'MessageSquare' as QuickLinkIconName, isNew: false },
        ]
  ).map((item, idx) => ({
    ...item,
    label: lang === 'as' ? item.labelAs || item.labelEn : item.labelEn,
    iconNode: resolveQuickLinkIcon(item.icon, idx),
  }));

  const handleQuickLinkClick = (path: string) => {
    if (path.startsWith('#')) {
      const el = document.querySelector('footer');
      el?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    navigate(path);
  };

  const glimpses = siteContent?.glimpses || [];
  const newsEvents = siteContent?.newsEvents || [];
  const videoGallery = siteContent?.videoGallery || [];
  const importantLinks = siteContent?.importantLinks || [];

  const principalMsg =
    lang === 'as'
      ? siteContent?.principal.messageAs || siteContent?.principal.messageEn
      : siteContent?.principal.messageEn;

  const schoolName =
    lang === 'as'
      ? siteContent?.school.nameAs || t.schoolName
      : siteContent?.school.nameEn || t.schoolName;

  const visibleAchievements = achievements.slice(achOffset, achOffset + 3);
  const visibleEvents = newsEvents.slice(eventOffset, eventOffset + 2);

  return (
    <div className="bg-[#F4F7FB]">
      {/* 3. HERO ROW (3 Columns on Desktop) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Card: QUICK LINKS */}
          <div className="lg:col-span-3 order-2 lg:order-1 rounded-2xl bg-white border border-[#0B1F4A]/10 shadow-xs overflow-hidden flex flex-col">
            <div className="bg-gradient-to-r from-[#0B1F4A] to-[#15316E] text-white px-4 py-3 flex items-center gap-2.5 shrink-0">
              <Zap className="w-4 h-4 text-[#C9A227]" />
              <h2 className="text-xs font-bold uppercase tracking-wider">
                {t.homeLayout.quickLinksTitle}
              </h2>
            </div>

            {/* Mobile/Tablet horizontal chips; Desktop scrollable vertical list */}
            <div className="flex lg:flex-col overflow-x-auto lg:overflow-y-auto lg:max-h-[340px] divide-x lg:divide-x-0 lg:divide-y divide-slate-100 p-2 lg:p-0 gap-2 lg:gap-0">
              {leftQuickLinks.map((item) => {
                const isExternal = item.path.startsWith('http://') || item.path.startsWith('https://');
                if (isExternal || item.openInNewTab) {
                  return (
                    <a
                      key={item.id}
                      href={item.path}
                      target={item.openInNewTab || isExternal ? '_blank' : undefined}
                      rel={item.openInNewTab || isExternal ? 'noopener noreferrer' : undefined}
                      className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-[#F4F7FB] hover:text-[#0B1F4A] rounded-xl lg:rounded-none border lg:border-0 border-slate-200 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <span className="text-[#C9A227] shrink-0">{item.iconNode}</span>
                        <span>{item.label}</span>
                      </span>
                      {item.isNew && (
                        <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-red-600 text-white rounded">
                          NEW
                        </span>
                      )}
                    </a>
                  );
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleQuickLinkClick(item.path)}
                    className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-[#F4F7FB] hover:text-[#0B1F4A] rounded-xl lg:rounded-none border lg:border-0 border-slate-200 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <span className="text-[#C9A227] shrink-0">{item.iconNode}</span>
                      <span>{item.label}</span>
                    </span>
                    {item.isNew && (
                      <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-red-600 text-white rounded">
                        NEW
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Centre: Rounded Image Slider */}
          <div className="lg:col-span-6 order-1 lg:order-2">
            <div
              className="relative h-[300px] sm:h-[360px] lg:h-full lg:min-h-[388px] rounded-2xl overflow-hidden border border-[#0B1F4A]/15 bg-[#0B1F4A] shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227]"
              tabIndex={slides.length > 1 ? 0 : undefined}
              role={slides.length > 0 ? 'region' : undefined}
              aria-roledescription={slides.length > 0 ? 'carousel' : undefined}
              aria-label="Campus photo slider"
              onMouseEnter={() => setIsHoverPaused(true)}
              onMouseLeave={() => setIsHoverPaused(false)}
              onTouchStart={(e) => {
                setIsTouchPaused(true);
                if (touchResumeTimerRef.current) {
                  window.clearTimeout(touchResumeTimerRef.current);
                }
                const touch = e.touches[0];
                if (touch) {
                  touchStartRef.current = { x: touch.clientX, y: touch.clientY };
                }
              }}
              onTouchEnd={(e) => {
                const start = touchStartRef.current;
                const touch = e.changedTouches[0];
                if (start && touch && slides.length > 1) {
                  const dx = touch.clientX - start.x;
                  const dy = touch.clientY - start.y;
                  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
                    if (dx < 0) {
                      goNextSlide();
                    } else {
                      goPrevSlide();
                    }
                  }
                }
                touchStartRef.current = null;
                touchResumeTimerRef.current = window.setTimeout(() => {
                  setIsTouchPaused(false);
                }, 2500);
              }}
              onKeyDown={(e) => {
                if (slides.length <= 1) return;
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  goPrevSlide();
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  goNextSlide();
                }
              }}
            >
              {slides.length > 0 ? (
                <>
                  <AnimatePresence initial={false} mode="sync">
                    <motion.div
                      key={slides[safeSlideIdx].id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.75, ease: 'easeInOut' }}
                      className="absolute inset-0"
                    >
                      <motion.img
                        src={slides[safeSlideIdx].src}
                        alt={
                          slides[safeSlideIdx].title ||
                          slides[safeSlideIdx].caption ||
                          schoolName
                        }
                        referrerPolicy="no-referrer"
                        loading="eager"
                        decoding="async"
                        initial={{ scale: 1 }}
                        animate={{ scale: 1.04 }}
                        transition={{ duration: 5.5, ease: 'easeOut' }}
                        className="w-full h-full object-cover select-none"
                      />
                    </motion.div>
                  </AnimatePresence>

                  {/* Hidden lazy-loaded placeholders for remaining slides */}
                  {slides.length > 2 &&
                    slides.map((s, idx) => {
                      const nextIdx = (safeSlideIdx + 1) % slides.length;
                      if (idx === safeSlideIdx || idx === nextIdx) return null;
                      return (
                        <img
                          key={`lazy-${s.id}`}
                          src={s.src}
                          alt=""
                          aria-hidden="true"
                          loading="lazy"
                          className="hidden"
                        />
                      );
                    })}

                  <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#071535]/95 via-[#071535]/30 to-black/15" />

                  {/* Top-left: small school logo watermark in glass pill */}
                  <div className="pointer-events-none select-none absolute top-3.5 left-3.5 z-20 inline-flex items-center px-2.5 py-1 rounded-full bg-black/25 backdrop-blur-md border border-white/15">
                    <img
                      src={siteContent?.school.logoUrl || SCHOOL_LOGO}
                      alt=""
                      aria-hidden="true"
                      width={SCHOOL_LOGO_WIDTH}
                      height={SCHOOL_LOGO_HEIGHT}
                      className="h-7 sm:h-8 w-auto object-contain opacity-80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.4)]"
                    />
                  </div>

                  {/* Top-right: Location tag in glass pill */}
                  <div className="pointer-events-none select-none absolute top-3.5 right-3.5 z-20 inline-flex items-center px-3 py-1 rounded-full bg-black/30 backdrop-blur-md border border-white/15 text-[11px] font-medium text-white/95 shadow-xs">
                    {lang === 'as'
                      ? siteContent?.school.locationAs || 'বহাকাটি, ধুবুৰী (অসম)'
                      : siteContent?.school.locationEn || 'Bahakati, Dhubri (Assam)'}
                  </div>

                  {/* Bottom-left: optional caption + 3 glass CTA buttons above dots */}
                  <div
                    className={`absolute bottom-0 left-0 right-0 z-20 px-4 sm:px-6 ${
                      slides.length > 1 ? 'pb-10' : 'pb-5'
                    } pt-8 flex flex-col items-start gap-2.5`}
                  >
                    {(slides[safeSlideIdx].title || slides[safeSlideIdx].caption) && (
                      <div className="max-w-lg text-white">
                        {slides[safeSlideIdx].title && (
                          <h2 className="font-display text-base sm:text-xl font-bold leading-snug drop-shadow-sm">
                            {slides[safeSlideIdx].title}
                          </h2>
                        )}
                        {slides[safeSlideIdx].caption && (
                          <p className="text-xs sm:text-[13px] text-slate-100/90 mt-0.5 line-clamp-2 drop-shadow-sm">
                            {slides[safeSlideIdx].caption}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => navigate('/portal')}
                        className="px-3 py-1.5 rounded-lg bg-[#C9A227]/90 hover:bg-[#C9A227] backdrop-blur-md text-[#071535] border border-[#E6D399]/60 text-[11px] font-semibold shadow-sm transition-all"
                      >
                        {t.hero.ctaLogin}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/portal/register')}
                        className="px-3 py-1.5 rounded-lg bg-black/35 hover:bg-black/55 backdrop-blur-md text-white border border-white/25 text-[11px] font-medium shadow-sm transition-all"
                      >
                        {t.hero.ctaRegister}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/admissions')}
                        className="px-3 py-1.5 rounded-lg bg-black/35 hover:bg-black/55 backdrop-blur-md text-white border border-white/25 text-[11px] font-medium shadow-sm transition-all"
                      >
                        {t.hero.ctaEnquiry}
                      </button>
                    </div>
                  </div>

                  {slides.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={goPrevSlide}
                        aria-label="Previous slide"
                        className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-sm text-white flex items-center justify-center transition-colors"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={goNextSlide}
                        aria-label="Next slide"
                        className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-sm text-white flex items-center justify-center transition-colors"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5">
                        {slides.map((s, idx) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setSlideIdx(idx)}
                            aria-label={`Slide ${idx + 1}`}
                            className={`h-2 rounded-full transition-all ${
                              idx === safeSlideIdx
                                ? 'w-5 bg-[#C9A227]'
                                : 'w-2 bg-white/55 hover:bg-white/85'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </>
              ) : (
                /* Empty State: Elegant Navy-Gold Lattice Pattern with School Name */
                <div className="w-full h-full relative flex flex-col justify-between p-6 sm:p-8 text-white bg-gradient-to-br from-[#071535] via-[#0B1F4A] to-[#132E6B]">
                  <div className="absolute inset-0 bg-school-lattice pointer-events-none" />
                  <img
                    src={siteContent?.school.logoUrl || SCHOOL_LOGO}
                    alt=""
                    aria-hidden="true"
                    width={SCHOOL_LOGO_WIDTH}
                    height={SCHOOL_LOGO_HEIGHT}
                    className="pointer-events-none select-none absolute inset-0 m-auto h-64 sm:h-72 w-auto object-contain opacity-[0.10]"
                  />
                  <div className="relative flex items-center justify-between text-xs text-[#E6D399]">
                    <span className="font-semibold">{t.sessionBadge}</span>
                    <span>{t.location}</span>
                  </div>

                  <div className="relative my-auto flex flex-col items-center text-center space-y-3.5">
                    <SchoolCrest
                      logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
                      schoolName={SCHOOL_LOGO_ALT}
                      size="lg"
                      lightOnDark
                    />
                    <h1
                      className="font-display text-xl sm:text-2xl font-bold text-white max-w-md"
                      style={{ textWrap: 'balance' }}
                    >
                      {schoolName}
                    </h1>
                    <p className="text-xs text-slate-200">{t.hero.classesRange}</p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => navigate('/portal')}
                        className="px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b8921f] text-[#071535] text-xs font-semibold"
                      >
                        {t.hero.ctaLogin}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/portal/register')}
                        className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/25 text-xs font-medium"
                      >
                        {t.hero.ctaRegister}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/admissions')}
                        className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/25 text-xs font-medium"
                      >
                        {t.hero.ctaEnquiry}
                      </button>
                    </div>
                  </div>

                  <div className="relative text-center text-[11px] text-slate-300">
                    {lang === 'as'
                      ? 'বিদ্যালয়ৰ ফটো প্ৰশাসক পেনেলৰ পৰা আপলোড কৰিব পাৰিব'
                      : 'Campus slider photos can be uploaded from Admin'}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Card: QUICK LINKS */}
          <div className="lg:col-span-3 order-3 rounded-2xl bg-white border border-[#0B1F4A]/10 shadow-xs overflow-hidden flex flex-col">
            <div className="bg-gradient-to-r from-[#0B1F4A] to-[#15316E] text-white px-4 py-3 flex items-center gap-2.5 shrink-0">
              <Zap className="w-4 h-4 text-[#C9A227]" />
              <h2 className="text-xs font-bold uppercase tracking-wider">
                {t.homeLayout.quickLinksTitle}
              </h2>
            </div>

            <div className="flex lg:flex-col overflow-x-auto lg:overflow-y-auto lg:max-h-[340px] divide-x lg:divide-x-0 lg:divide-y divide-slate-100 p-2 lg:p-0 gap-2 lg:gap-0">
              {rightQuickLinks.map((item) => {
                const isExternal = item.path.startsWith('http://') || item.path.startsWith('https://');
                if (isExternal || item.openInNewTab) {
                  return (
                    <a
                      key={item.id}
                      href={item.path}
                      target={item.openInNewTab || isExternal ? '_blank' : undefined}
                      rel={item.openInNewTab || isExternal ? 'noopener noreferrer' : undefined}
                      className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-[#F4F7FB] hover:text-[#0B1F4A] rounded-xl lg:rounded-none border lg:border-0 border-slate-200 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <span className="text-[#C9A227] shrink-0">{item.iconNode}</span>
                        <span>{item.label}</span>
                      </span>
                      {item.isNew && (
                        <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-red-600 text-white rounded">
                          NEW
                        </span>
                      )}
                    </a>
                  );
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleQuickLinkClick(item.path)}
                    className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-[#F4F7FB] hover:text-[#0B1F4A] rounded-xl lg:rounded-none border lg:border-0 border-slate-200 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <span className="text-[#C9A227] shrink-0">{item.iconNode}</span>
                      <span>{item.label}</span>
                    </span>
                    {item.isNew && (
                      <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-red-600 text-white rounded">
                        NEW
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 4. LATEST UPDATES TICKER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        <div className="rounded-xl bg-white border border-[#0B1F4A]/10 shadow-xs overflow-hidden flex items-stretch">
          <div className="bg-[#0B1F4A] text-white px-4 py-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0">
            <Bell className="w-3.5 h-3.5 text-[#C9A227]" />
            <span>{t.homeLayout.latestUpdatesLabel}</span>
          </div>
          <div className="flex-1 px-4 py-2.5 overflow-hidden flex items-center">
            {tickerItems.length > 0 ? (
              <div className="animate-ticker gap-10 text-xs sm:text-sm text-slate-700">
                {[...tickerItems, ...tickerItems].map((item, idx) => {
                  const isExt = item.linkUrl.startsWith('http://') || item.linkUrl.startsWith('https://');
                  if (isExt || item.openInNewTab) {
                    return (
                      <a
                        key={`${item.id}-${idx}`}
                        href={item.linkUrl}
                        target={item.openInNewTab || isExt ? '_blank' : undefined}
                        rel={item.openInNewTab || isExt ? 'noopener noreferrer' : undefined}
                        className="inline-flex items-center gap-2 whitespace-nowrap hover:text-[#0B1F4A]"
                      >
                        <span className="text-[#C9A227] font-bold">•</span>
                        <span>{item.text}</span>
                        {item.date && <span className="text-slate-400 text-xs">({item.date})</span>}
                      </a>
                    );
                  }
                  return (
                    <button
                      key={`${item.id}-${idx}`}
                      type="button"
                      onClick={() => navigate(item.linkUrl || '/notices')}
                      className="inline-flex items-center gap-2 whitespace-nowrap hover:text-[#0B1F4A]"
                    >
                      <span className="text-[#C9A227] font-bold">•</span>
                      <span>{item.text}</span>
                      {item.date && <span className="text-slate-400 text-xs">({item.date})</span>}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs sm:text-sm text-slate-500">{t.homeLayout.noUpdatesYet}</p>
            )}
          </div>
        </div>
      </section>

      {/* 5. MAIN CONTENT AREA (70% Left / 30% Right Sticky Sidebar) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT (~70%) */}
          <div className="lg:col-span-8 space-y-8">
            {/* 5a. GLIMPSES (Two YouTube Video Cards side-by-side) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 shadow-xs space-y-5"
            >
              <SectionHeading title={t.homeLayout.glimpsesTitle} />

              {glimpses.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {glimpses.slice(0, 2).map((vid) => {
                    const ytId = extractYoutubeId(vid.youtubeUrl);
                    return (
                      <div
                        key={vid.id}
                        className="rounded-2xl border border-slate-200 overflow-hidden bg-[#F4F7FB]"
                      >
                        {ytId ? (
                          <div className="aspect-video bg-slate-950">
                            <iframe
                              src={`https://www.youtube-nocookie.com/embed/${ytId}`}
                              title={lang === 'as' ? vid.titleAs || vid.titleEn : vid.titleEn}
                              loading="lazy"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                              className="w-full h-full border-0"
                            />
                          </div>
                        ) : (
                          <div className="aspect-video bg-[#0B1F4A] text-white flex items-center justify-center">
                            <Video className="w-8 h-8 text-[#C9A227]" />
                          </div>
                        )}
                        <div className="p-3.5 bg-white">
                          <p className="text-sm font-semibold text-[#0B1F4A] truncate">
                            {lang === 'as' ? vid.titleAs || vid.titleEn : vid.titleEn}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  compact
                  title={t.noDataYet}
                  description={t.homeLayout.glimpsesEmpty}
                  icon={<Video className="w-5 h-5" />}
                />
              )}
            </motion.div>

            {/* 5b. ACHIEVEMENT (ERP / Marks Registry Top Rankers by Session) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 shadow-xs space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <SectionHeading title={t.homeLayout.achievementTitle} />

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F7FB] border border-slate-200">
                    {achievementSessions.map((ses) => (
                      <button
                        key={ses}
                        type="button"
                        onClick={() => setActiveSession(ses)}
                        className={`px-3 py-1 text-xs font-semibold rounded-lg font-mono-tabular transition-colors ${
                          activeSession === ses
                            ? 'bg-[#0B1F4A] text-white'
                            : 'text-slate-600 hover:text-[#0B1F4A]'
                        }`}
                      >
                        {ses}
                      </button>
                    ))}
                  </div>

                  {achievements.length > 3 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAchOffset((o) => Math.max(0, o - 1))}
                        aria-label="Previous achievements"
                        className="w-8 h-8 rounded-full border border-[#C9A227] text-[#9A7A16] hover:bg-[#C9A227] hover:text-[#071535] flex items-center justify-center transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAchOffset((o) =>
                            o + 3 < achievements.length ? o + 1 : 0
                          )
                        }
                        aria-label="Next achievements"
                        className="w-8 h-8 rounded-full border border-[#C9A227] text-[#9A7A16] hover:bg-[#C9A227] hover:text-[#071535] flex items-center justify-center transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {achievementsConnected && visibleAchievements.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {visibleAchievements.map((ach) => (
                    <div
                      key={ach.id}
                      className="rounded-2xl bg-[#F4F7FB] border border-[#0B1F4A]/10 p-5 text-center space-y-3"
                    >
                      {ach.photoUrl ? (
                        <img
                          src={ach.photoUrl}
                          alt={ach.studentName}
                          referrerPolicy="no-referrer"
                          className="w-20 h-20 rounded-full mx-auto object-cover ring-2 ring-[#0B1F4A]"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-full mx-auto bg-[#0B1F4A] text-[#E6D399] ring-2 ring-[#C9A227] flex items-center justify-center font-display text-2xl font-bold">
                          {ach.studentName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <p className="font-display text-base font-semibold text-[#0B1F4A]">
                          {ach.studentName}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">{ach.streamOrSubject}</p>
                        <p className="text-xs font-semibold text-[#9A7A16] mt-1.5">
                          {ach.rankBadge}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  compact
                  title={t.homeLayout.achievementEmpty}
                  description={t.erpPendingNote}
                  icon={<Award className="w-5 h-5" />}
                />
              )}
            </motion.div>
          </div>

          {/* RIGHT (~30% Sticky Sidebar): NOTIFICATIONS */}
          <aside className="lg:col-span-4 lg:sticky lg:top-16">
            <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 border-t-[3px] border-t-[#0B1F4A] p-5 shadow-xs space-y-4">
              <SectionHeading title={t.homeLayout.notificationsTitle} />

              {allNotices.length > 0 ? (
                <div className="divide-y divide-slate-100 max-h-[430px] overflow-y-auto pr-1">
                  {allNotices.slice(0, 8).map((n) => {
                    const { day, month } = parseDayMonth(n.date);
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => navigate('/notices')}
                        className="w-full py-3 flex items-start gap-3 text-left hover:bg-[#F4F7FB] rounded-xl px-1.5 transition-colors"
                      >
                        <div className="w-11 rounded-xl bg-[#0B1F4A] text-white text-center py-1.5 shrink-0">
                          <p className="font-mono-tabular text-sm font-bold leading-none">{day}</p>
                          <p className="text-[9px] font-semibold text-[#E6D399] mt-0.5">{month}</p>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start gap-1.5">
                            <p className="text-xs font-semibold text-[#0B1F4A] line-clamp-2 leading-snug flex-1">
                              {lang === 'as' ? n.titleAs || n.titleEn : n.titleEn}
                            </p>
                            {n.isNew && (
                              <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-red-600 text-white rounded shrink-0">
                                NEW
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {n.category}
                            {n.pinned ? ' · Pinned' : ''}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  compact
                  title={t.homeLayout.notificationsEmpty}
                  icon={<Bell className="w-5 h-5" />}
                />
              )}

              <button
                type="button"
                onClick={() => navigate('/notices')}
                className="w-full py-2.5 rounded-xl bg-[#0B1F4A] hover:bg-[#071535] text-white text-xs font-bold uppercase tracking-wider transition-colors"
              >
                {t.homeLayout.viewAllNotifications}
              </button>
            </div>
          </aside>
        </div>
      </section>

      {/* 6. TWO CARDS ROW (Principal's Desk + News & Events) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* PRINCIPAL'S DESK (Navy top border) */}
          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 border-t-[3px] border-t-[#0B1F4A] p-6 shadow-xs flex flex-col justify-between gap-5">
            <div className="space-y-5">
              <SectionHeading title={t.homeLayout.principalsDeskTitle} />

              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                {siteContent?.principal.photoUrl ? (
                  <img
                    src={siteContent.principal.photoUrl}
                    alt={siteContent.principal.name || t.homeLayout.principalsDeskTitle}
                    referrerPolicy="no-referrer"
                    className="w-24 h-24 rounded-full object-cover ring-2 ring-[#C9A227] shrink-0"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-full bg-[#F4F7FB] border border-dashed border-[#C9A227] ring-2 ring-[#C9A227]/30 flex items-center justify-center text-center p-2 shrink-0">
                    <span className="text-[10px] text-slate-500 leading-tight">
                      {lang === 'as' ? 'অধ্যক্ষৰ ফটো' : 'Photo slot'}
                    </span>
                  </div>
                )}

                <div className="space-y-2 text-center sm:text-left">
                  {siteContent?.principal.name && (
                    <p className="font-display text-base font-semibold text-[#0B1F4A]">
                      {siteContent.principal.name}
                    </p>
                  )}
                  <p
                    className={`text-sm leading-relaxed ${
                      principalMsg ? 'text-slate-700' : 'text-slate-500 italic'
                    }`}
                  >
                    {principalMsg || t.principal.emptyMessage}
                  </p>
                </div>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="px-5 py-2 rounded-full border border-[#0B1F4A] text-[#0B1F4A] hover:bg-[#0B1F4A] hover:text-white text-xs font-bold uppercase tracking-wider transition-colors"
              >
                {t.homeLayout.knowMore}
              </button>
            </div>
          </div>

          {/* NEWS & EVENTS (Gold top border) */}
          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 border-t-[3px] border-t-[#C9A227] p-6 shadow-xs flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between gap-4">
              <SectionHeading title={t.homeLayout.newsEventsTitle} />
              {newsEvents.length > 2 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEventOffset((o) => Math.max(0, o - 1))}
                    aria-label="Previous news"
                    className="w-8 h-8 rounded-full border border-[#C9A227] text-[#9A7A16] flex items-center justify-center"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEventOffset((o) => (o + 2 < newsEvents.length ? o + 1 : 0))
                    }
                    aria-label="Next news"
                    className="w-8 h-8 rounded-full border border-[#C9A227] text-[#9A7A16] flex items-center justify-center"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {visibleEvents.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {visibleEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-slate-200 overflow-hidden bg-[#F4F7FB] flex flex-col justify-between"
                  >
                    {ev.imageUrl ? (
                      <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                        <img
                          src={ev.imageUrl}
                          alt={lang === 'as' ? ev.titleAs || ev.titleEn : ev.titleEn}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : null}
                    <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="font-mono-tabular text-[11px] text-slate-500">{ev.date}</p>
                        <p className="font-display text-sm font-semibold text-[#0B1F4A] mt-0.5 line-clamp-2">
                          {lang === 'as' ? ev.titleAs || ev.titleEn : ev.titleEn}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedEvent(ev)}
                        className="text-left text-[11px] font-bold uppercase tracking-wider text-[#9A7A16] hover:text-[#0B1F4A]"
                      >
                        {t.homeLayout.viewDetails}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                compact
                title={t.noDataYet}
                description={t.homeLayout.newsEventsEmpty}
                icon={<FileText className="w-5 h-5" />}
              />
            )}
          </div>
        </div>
      </section>

      {/* 7. VIDEO GALLERY (4 Cards in a Row + Lightbox Player) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
        <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 shadow-xs space-y-5">
          <SectionHeading title={t.homeLayout.videoGalleryTitle} />

          {videoGallery.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {videoGallery.slice(0, 4).map((vid) => {
                const ytId = extractYoutubeId(vid.youtubeUrl);
                const thumb =
                  vid.thumbnailUrl ||
                  (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : null);
                return (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => setActiveVideo(vid)}
                    className="group text-left space-y-2.5"
                  >
                    <div className="relative aspect-video rounded-2xl overflow-hidden bg-[#0B1F4A] border border-slate-200">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={lang === 'as' ? vid.titleAs || vid.titleEn : vid.titleEn}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-school-lattice" />
                      )}
                      <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                        <span className="w-12 h-12 rounded-full bg-[#C9A227] group-hover:bg-[#b8921f] text-[#071535] flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                          <Play className="w-5 h-5 fill-current ml-0.5" />
                        </span>
                      </div>
                    </div>
                    <p className="text-sm font-semibold text-[#0B1F4A] line-clamp-2">
                      {lang === 'as' ? vid.titleAs || vid.titleEn : vid.titleEn}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <EmptyState
              compact
              title={t.noDataYet}
              description={t.homeLayout.videoGalleryEmpty}
              icon={<Video className="w-5 h-5" />}
            />
          )}
        </div>
      </section>

      {/* 8. IMPORTANT LINKS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 shadow-xs space-y-5">
          <SectionHeading title={t.homeLayout.importantLinksTitle} />

          {importantLinks.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {importantLinks.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group rounded-xl bg-white border border-slate-200 hover:border-[#C9A227] p-4 flex flex-col items-center justify-center text-center gap-2 transition-all hover:shadow-sm"
                >
                  {link.logoUrl ? (
                    <img
                      src={link.logoUrl}
                      alt={link.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-10 w-auto object-contain grayscale group-hover:grayscale-0 transition-all"
                    />
                  ) : (
                    <Link2 className="w-6 h-6 text-slate-400 group-hover:text-[#0B1F4A] transition-colors" />
                  )}
                  <span className="text-xs font-semibold text-slate-600 group-hover:text-[#0B1F4A] inline-flex items-center gap-1">
                    {link.title}
                    <ExternalLink className="w-3 h-3 opacity-60" />
                  </span>
                </a>
              ))}
            </div>
          ) : (
            <EmptyState
              compact
              title={t.noDataYet}
              description={t.homeLayout.importantLinksEmpty}
              icon={<Link2 className="w-5 h-5" />}
            />
          )}
        </div>
      </section>

      {/* News & Events Detail Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-2xl bg-white overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <p className="font-mono-tabular text-xs text-slate-500">{selectedEvent.date}</p>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label={t.common.close}
                className="text-slate-500 hover:text-[#0B1F4A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {selectedEvent.imageUrl && (
              <img
                src={selectedEvent.imageUrl}
                alt={selectedEvent.titleEn}
                referrerPolicy="no-referrer"
                className="w-full max-h-60 object-cover"
              />
            )}
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <h3 className="font-display text-xl font-semibold text-[#0B1F4A]">
                {lang === 'as' ? selectedEvent.titleAs || selectedEvent.titleEn : selectedEvent.titleEn}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {lang === 'as'
                  ? selectedEvent.descriptionAs || selectedEvent.descriptionEn
                  : selectedEvent.descriptionEn}
              </p>
              {selectedEvent.galleryPhotos && selectedEvent.galleryPhotos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2">
                  {selectedEvent.galleryPhotos.map((imgUrl, idx) => (
                    <img
                      key={`${selectedEvent.id}-gp-${idx}`}
                      src={imgUrl}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-24 object-cover rounded-xl border border-slate-200"
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Video Gallery Lightbox Player */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="max-w-4xl w-full rounded-2xl bg-white overflow-hidden shadow-2xl">
            <div className="p-4 flex items-center justify-between border-b border-slate-100">
              <p className="font-display text-base font-semibold text-[#0B1F4A]">
                {lang === 'as' ? activeVideo.titleAs || activeVideo.titleEn : activeVideo.titleEn}
              </p>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label={t.common.close}
                className="text-slate-500 hover:text-[#0B1F4A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {extractYoutubeId(activeVideo.youtubeUrl) ? (
              <div className="aspect-video bg-black">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${extractYoutubeId(
                    activeVideo.youtubeUrl
                  )}?autoplay=1`}
                  title={activeVideo.titleEn}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-slate-600">
                <a
                  href={activeVideo.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#0B1F4A] font-semibold underline"
                >
                  Open video link
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
