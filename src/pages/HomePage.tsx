import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Building2,
  Bus,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Compass,
  CreditCard,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  GraduationCap,
  HelpCircle,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Lock,
  MessageSquare,
  Phone,
  Play,
  Shield,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { erpService } from '../services/erp';
import type {
  AchievementRecord,
  NewsEventItem,
  NoticeItem,
  QuickLinkConfigItem,
  QuickLinkIconName,
  VideoCardItem,
} from '../types/school';
import { EmptyState } from '../components/SchoolCrest';
import {
  computeHeroSlideFraming,
  DEFAULT_FOCAL_X,
  DEFAULT_FOCAL_Y,
  DEFAULT_SLIDER_ASPECT,
} from '../utils/heroCrop';
import {
  getCalendarEvents,
  getNotices,
  getSchoolInfo,
  getSliderImages,
  isNoticeRecent,
  isSafeHref,
  type CalendarEventRecord,
  type PublicNoticeRecord,
  type SchoolInfoRecord,
  type SliderImageRecord,
} from '../services/api';
import { EVENT_TYPE_STYLES } from './PublicCalendarAndHolidayPages';

type SectionAccent = 'navy' | 'gold' | 'teal' | 'indigo' | 'orange' | 'rose';

const HEADING_BAR_CLASSES: Record<SectionAccent, string> = {
  navy: 'bg-gradient-to-b from-[#0B1F4A] to-[#2563EB]',
  gold: 'bg-gradient-to-b from-[#D9B338] to-[#9A7A16]',
  teal: 'bg-gradient-to-b from-[#0F766E] to-[#14B8A6]',
  indigo: 'bg-gradient-to-b from-[#3730A3] to-[#6366F1]',
  orange: 'bg-gradient-to-b from-[#C2410C] to-[#F97316]',
  rose: 'bg-gradient-to-b from-[#9F1239] to-[#E11D48]',
};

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
    case 'KeyRound':
      return <KeyRound className="w-4 h-4" />;
    case 'HelpCircle':
      return <HelpCircle className="w-4 h-4" />;
    case 'ClipboardList':
      return <ClipboardList className="w-4 h-4" />;
    case 'CreditCard':
      return <CreditCard className="w-4 h-4" />;
    case 'CheckSquare':
      return <CheckSquare className="w-4 h-4" />;
    case 'Phone':
      return <Phone className="w-4 h-4" />;
    case 'Building2':
      return <Building2 className="w-4 h-4" />;
    case 'Compass':
      return <Compass className="w-4 h-4" />;
    case 'UserPlus':
      return <UserPlus className="w-4 h-4" />;
    case 'AlertCircle':
      return <AlertCircle className="w-4 h-4" />;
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

function SectionHeading({ title, accent = 'gold' }: { title: string; accent?: SectionAccent }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`w-1.5 h-6 rounded-full shrink-0 ${HEADING_BAR_CLASSES[accent]}`} aria-hidden="true" />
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

const DEFAULT_SCHOOL_PORTAL_LINKS: QuickLinkConfigItem[] = [
  { id: 'sp-adm-enq', labelEn: 'Admission Enquiry', labelAs: 'নামভৰ্তি অনুসন্ধান', path: '/admission', icon: 'GraduationCap', openInNewTab: false, isNew: false },
  { id: 'sp-adm-proc', labelEn: 'Admission Process', labelAs: 'নামভৰ্তি প্ৰক্ৰিয়া', path: '/admission', icon: 'ClipboardList', openInNewTab: false, isNew: false },
  { id: 'sp-cal', labelEn: 'Academic Calendar', labelAs: 'শৈক্ষিক পঞ্জিকা', path: '/academic-calendar', icon: 'Calendar', openInNewTab: false, isNew: false },
  { id: 'sp-exam', labelEn: 'Exam Routine', labelAs: 'পৰীক্ষাৰ সূচী', path: '/exam-routine', icon: 'Clock', openInNewTab: false, isNew: false },
  { id: 'sp-holiday', labelEn: 'Holiday List', labelAs: 'বন্ধৰ তালিকা', path: '/holiday-list', icon: 'Calendar', openInNewTab: false, isNew: false },
  { id: 'sp-notices', labelEn: 'Notices & Circulars', labelAs: 'জাননী আৰু বিজ্ঞপ্তি', path: '/notices', icon: 'Bell', openInNewTab: false, isNew: false },
  { id: 'sp-downloads', labelEn: 'Downloads (Prospectus, Syllabus, Forms)', labelAs: 'ডাউনলোড (বিৱৰণ পত্ৰ, পাঠ্যক্ৰম, প্ৰপত্ৰ)', path: '/downloads', icon: 'Download', openInNewTab: false, isNew: false },
  { id: 'sp-library', labelEn: 'Library', labelAs: 'পুথিভঁৰাল', path: '/library', icon: 'BookOpen', openInNewTab: false, isNew: false },
  { id: 'sp-rules', labelEn: 'Rules & Regulations', labelAs: 'নিয়ম আৰু নীতি-নিৰ্দেশনা', path: '/rules', icon: 'FileCheck2', openInNewTab: false, isNew: false },
  { id: 'sp-faculty', labelEn: 'Faculty & Staff', labelAs: 'শিক্ষক আৰু কৰ্মচাৰী', path: '/faculty', icon: 'Users', openInNewTab: false, isNew: false },
  { id: 'sp-transport', labelEn: 'Transport', labelAs: 'পৰিবহণ সেৱা', path: '/transport', icon: 'Bus', openInNewTab: false, isNew: false },
  { id: 'sp-hostel', labelEn: 'Hostel', labelAs: 'হোষ্টেল', path: '/hostel', icon: 'Building2', openInNewTab: false, isNew: false },
  { id: 'sp-events', labelEn: 'Activities & Events', labelAs: 'কাৰ্যসূচী আৰু অনুষ্ঠান', path: '/activities', icon: 'Sparkles', openInNewTab: false, isNew: false },
  { id: 'sp-links', labelEn: 'Important Links', labelAs: 'গুৰুত্বপূৰ্ণ লিংকসমূহ', path: '/#important-links', icon: 'Link2', openInNewTab: false, isNew: false },
  { id: 'sp-contact', labelEn: 'Contact School Office', labelAs: 'বিদ্যালয় কাৰ্যালয়ৰ সৈতে যোগাযোগ', path: '/contact', icon: 'Phone', openInNewTab: false, isNew: false },
];

const DEFAULT_STUDENT_PORTAL_LINKS: QuickLinkConfigItem[] = [
  { id: 'st-new-admission', labelEn: 'New Admission', labelAs: 'নতুন নামভৰ্তি', path: '/admission/apply', icon: 'GraduationCap', openInNewTab: false, isNew: true },
  { id: 'st-login', labelEn: 'Student Login', labelAs: 'ছাত্ৰ লগইন', path: '/student/login', icon: 'Lock', openInNewTab: false, isNew: false },
];

export function HomePage() {
  const { lang, t, navigate, siteContent } = useApp();

  // Notices from ERP + siteContent + contentApi
  const [erpNotices, setErpNotices] = useState<NoticeItem[]>([]);
  const [apiSlides, setApiSlides] = useState<SliderImageRecord[]>([]);
  const [apiNotices, setApiNotices] = useState<PublicNoticeRecord[]>([]);
  const [apiCalendarEvents, setApiCalendarEvents] = useState<CalendarEventRecord[]>([]);
  const [apiSchoolInfo, setApiSchoolInfo] = useState<SchoolInfoRecord | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  // Achievements strictly from ERP
  const [achievementsConnected, setAchievementsConnected] = useState(false);
  const [achievementSessions, setAchievementSessions] = useState<string[]>(['2026-27']);
  const [activeSession, setActiveSession] = useState('2026-27');
  const [achievements, setAchievements] = useState<AchievementRecord[]>([]);
  const [achOffset, setAchOffset] = useState(0);

  // Mobile accordion for School Information card
  const [mobileSchoolOpen, setMobileSchoolOpen] = useState(false);

  // Hero Slider
  const [slideIdx, setSlideIdx] = useState(0);
  const [isHoverPaused, setIsHoverPaused] = useState(false);
  const [isTouchPaused, setIsTouchPaused] = useState(false);
  const sliderBoxRef = useRef<HTMLDivElement | null>(null);
  const [sliderAspect, setSliderAspect] = useState(DEFAULT_SLIDER_ASPECT);
  const [slideDims, setSlideDims] = useState<Record<string, { w: number; h: number }>>({});
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const touchResumeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const el = sliderBoxRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSliderAspect(rect.width / rect.height);
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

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

    let active = true;
    getSliderImages()
      .then((items) => {
        if (active) setApiSlides(items);
      })
      .catch(() => {
        if (active) setApiSlides([]);
      });
    getNotices({ page: 1, pageSize: 6 })
      .then((res) => {
        if (active) setApiNotices(res.items || []);
      })
      .catch(() => {
        if (active) setApiNotices([]);
      });
    getSchoolInfo()
      .then((info) => {
        if (active) setApiSchoolInfo(info);
      })
      .catch(() => {
        if (active) setApiSchoolInfo(null);
      });
    getCalendarEvents()
      .then((list) => {
        if (active) setApiCalendarEvents(list.filter((ev) => ev.showOnWebsite));
      })
      .catch(() => {
        if (active) setApiCalendarEvents([]);
      });

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setPrefersReducedMotion(mq.matches);
      const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
      mq.addEventListener?.('change', onChange);
      return () => {
        active = false;
        mq.removeEventListener?.('change', onChange);
      };
    }

    return () => {
      active = false;
    };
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
    const cmsSlides = rawSlides
      .map((s, idx) => ({ slide: s, idx }))
      .filter(({ slide }) => slide.active !== false && Boolean(slide.image || slide.imageUrl))
      .sort((a, b) => (a.slide.order ?? a.idx) - (b.slide.order ?? b.idx))
      .map(({ slide }) => ({
        id: slide.id,
        src: slide.image || slide.imageUrl || '',
        title:
          lang === 'as'
            ? (slide.titleAs || slide.title || slide.titleEn || '').trim()
            : (slide.title || slide.titleEn || '').trim(),
        caption:
          lang === 'as'
            ? (slide.captionAs || slide.captionEn || slide.caption || '').trim()
            : (slide.captionEn || slide.caption || '').trim(),
        focalX:
          typeof slide.focalX === 'number' && Number.isFinite(slide.focalX)
            ? slide.focalX
            : DEFAULT_FOCAL_X,
        focalY:
          typeof slide.focalY === 'number' && Number.isFinite(slide.focalY)
            ? slide.focalY
            : DEFAULT_FOCAL_Y,
        fitMode: slide.fitMode === 'contain' ? ('contain' as const) : ('cover' as const),
        faceBounds: slide.faceBounds || null,
        imageWidth: slide.imageWidth,
        imageHeight: slide.imageHeight,
      }));

    if (cmsSlides.length > 0) return cmsSlides;

    return apiSlides
      .slice()
      .sort((a, b) => a.order - b.order)
      .filter((s) => Boolean(s.imageUrl))
      .map((s) => ({
        id: s.id,
        src: s.imageUrl,
        title: (s.title || '').trim(),
        caption: (s.caption || '').trim(),
        focalX: DEFAULT_FOCAL_X,
        focalY: DEFAULT_FOCAL_Y,
        fitMode: 'cover' as const,
        faceBounds: null,
        imageWidth: undefined,
        imageHeight: undefined,
      }));
  }, [siteContent?.heroSlides, apiSlides, lang]);

  const safeSlideIdx = slides.length > 0 ? slideIdx % slides.length : 0;
  const activeSlide = slides.length > 0 ? slides[safeSlideIdx] : null;
  const activeSlideDims = activeSlide ? slideDims[activeSlide.id] : undefined;
  const activeSlideFraming = useMemo(() => {
    if (!activeSlide) {
      return {
        posX: DEFAULT_FOCAL_X,
        posY: DEFAULT_FOCAL_Y,
        rawFaceCut: false,
        faceStillCut: false,
        faceInBottom30: false,
      };
    }
    return computeHeroSlideFraming({
      naturalWidth: activeSlide.imageWidth || activeSlideDims?.w,
      naturalHeight: activeSlide.imageHeight || activeSlideDims?.h,
      containerAspect: sliderAspect,
      focalX: activeSlide.focalX,
      focalY: activeSlide.focalY,
      fitMode: activeSlide.fitMode,
      faceBounds: activeSlide.faceBounds,
      autoShift: true,
    });
  }, [activeSlide, activeSlideDims, sliderAspect]);

  useEffect(() => {
    if (slideIdx >= slides.length && slides.length > 0) {
      setSlideIdx(0);
    }
  }, [slideIdx, slides.length]);

  useEffect(() => {
    if (slides.length <= 1 || isHoverPaused || isTouchPaused || prefersReducedMotion) return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => window.clearInterval(id);
  }, [slides.length, isHoverPaused, isTouchPaused, prefersReducedMotion]);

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
    const primary = [...erpNotices, ...(siteContent?.notices || [])].map((n) => ({
      id: n.id,
      titleEn: n.titleEn,
      titleAs: n.titleAs,
      date: n.date,
      category: n.category,
      pinned: Boolean(n.pinned),
      isNew: Boolean(n.isNew || isNoticeRecent(n.date, 7)),
      detailPath: '/notices',
    }));
    if (primary.length > 0) return primary;
    return apiNotices.map((n) => ({
      id: n.id,
      titleEn: n.title,
      titleAs: n.title,
      date: n.date,
      category: n.type,
      pinned: n.pinned,
      isNew: isNoticeRecent(n.date, 7),
      detailPath: `/notices/${encodeURIComponent(n.id)}`,
    }));
  }, [erpNotices, siteContent?.notices, apiNotices]);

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
      linkUrl: n.detailPath || `/notices/${encodeURIComponent(n.id)}`,
      openInNewTab: false,
    }));
    return [...anns, ...nts];
  }, [siteContent?.announcements, allNotices, lang]);

  const leftPortalLinks = useMemo(() => {
    const source =
      siteContent?.quickLinksLeft && siteContent.quickLinksLeft.length > 0
        ? siteContent.quickLinksLeft
        : DEFAULT_SCHOOL_PORTAL_LINKS;
    return source
      .filter(
        (item) =>
          item.visible !== false &&
          item.status !== 'draft' &&
          item.id !== 'sp-staff' &&
          item.id !== 'sp-teacher' &&
          item.path !== '/staff-login' &&
          item.path !== '/teacher-login' &&
          item.path !== '/coming-soon/teacher-login'
      )
      .map((item, idx) => ({
        ...item,
        label: lang === 'as' ? item.labelAs || item.labelEn : item.labelEn,
        iconNode: resolveQuickLinkIcon(item.icon, idx),
      }));
  }, [siteContent?.quickLinksLeft, lang]);

  const studentPortalTileConfig = useMemo(() => {
    const source =
      siteContent?.quickLinksRight && siteContent.quickLinksRight.length > 0
        ? siteContent.quickLinksRight
        : DEFAULT_STUDENT_PORTAL_LINKS;
    const admItem =
      source.find((i) => i.id === 'st-new-admission' || i.path === '/admission/apply') ||
      DEFAULT_STUDENT_PORTAL_LINKS[0];
    const loginItem =
      source.find(
        (i) => i.id === 'st-login' || i.path === '/student-login' || i.path.startsWith('/portal')
      ) || DEFAULT_STUDENT_PORTAL_LINKS[1];
    return { admItem, loginItem };
  }, [siteContent?.quickLinksRight]);

  const handlePortalLinkClick = (path: string) => {
    if (path.startsWith('#')) {
      const target = document.querySelector(path) || document.querySelector('footer');
      target?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    navigate(path);
  };

  const glimpses = siteContent?.glimpses || [];
  const newsEvents = siteContent?.newsEvents || [];
  const videoGallery = siteContent?.videoGallery || [];
  const importantLinks = useMemo(() => {
    const cmsLinks = siteContent?.importantLinks || [];
    if (cmsLinks.length > 0) {
      return cmsLinks.map((link) => ({
        id: link.id,
        title: link.title,
        url: link.url,
        logoUrl: link.logoUrl,
        isExternal: link.url.startsWith('http://') || link.url.startsWith('https://'),
      }));
    }
    return (apiSchoolInfo?.importantLinks || []).map((link) => ({
      id: link.id,
      title: lang === 'as' ? link.labelAs || link.labelEn : link.labelEn,
      url: link.url,
      logoUrl: undefined,
      isExternal: link.isExternal,
    }));
  }, [siteContent?.importantLinks, apiSchoolInfo?.importantLinks, lang]);

  const principalMsg =
    lang === 'as'
      ? siteContent?.principal.messageAs || siteContent?.principal.messageEn
      : siteContent?.principal.messageEn;

  const schoolName =
    lang === 'as'
      ? siteContent?.school.nameAs || t.schoolName
      : siteContent?.school.nameEn || t.schoolName;

  const upcomingCalendarEvents = useMemo(() => {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    return apiCalendarEvents
      .filter((ev) => ev.showOnWebsite && (ev.endDate || ev.date) >= todayIso)
      .slice(0, 5);
  }, [apiCalendarEvents]);

  const visibleAchievements = achievements.slice(achOffset, achOffset + 3);
  const visibleEvents = newsEvents.slice(eventOffset, eventOffset + 2);

  const renderPortalRow = (
    item: (typeof leftPortalLinks)[number],
    variant: 'school' | 'student'
  ) => {
    const isExternal = item.path.startsWith('http://') || item.path.startsWith('https://');
    const barGradient =
      variant === 'school'
        ? 'bg-gradient-to-b from-[#1D4ED8] to-[#C9A227]'
        : 'bg-gradient-to-b from-[#C9A227] to-[#0B1F4A]';
    const isHighlightAdmission =
      variant === 'student' &&
      (item.id === 'st-new-admission' || item.path === '/admission/apply');
    const rowClasses = isHighlightAdmission
      ? 'group relative w-full min-h-[44px] flex items-center justify-between gap-2.5 px-3.5 py-2 text-left text-xs font-bold text-[#0B1F4A] bg-gradient-to-r from-[#FEF9E7] via-[#FCEFB8] to-[#FEF9E7] hover:from-[#FCEFB8] hover:to-[#F9E392] border-b border-[#C9A227]/45 transition-all duration-200'
      : 'group relative w-full min-h-[44px] flex items-center justify-between gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-gradient-to-r hover:from-[#F4F7FF] hover:to-[#FEF9E7]/80 border-b border-slate-100/90 last:border-b-0 transition-all duration-200';

    const inner = (
      <>
        <span
          aria-hidden="true"
          className={`absolute left-0 top-1 bottom-1 w-[3px] rounded-r-full ${barGradient} ${
            isHighlightAdmission ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          } transition-opacity duration-200`}
        />
        <span className="inline-flex items-center gap-2.5 min-w-0 transition-transform duration-200 group-hover:translate-x-1">
          <span
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all duration-200 ${
              isHighlightAdmission
                ? 'bg-gradient-to-br from-[#D9B338] to-[#B08A17] text-[#071535] shadow-xs'
                : 'bg-[#F4F7FB] text-[#0B1F4A] group-hover:bg-gradient-to-br group-hover:from-[#E2BE4B] group-hover:to-[#B38A16] group-hover:text-[#071535] group-hover:shadow-xs'
            }`}
          >
            {item.iconNode}
          </span>
          <span
            className={`truncate transition-colors ${
              isHighlightAdmission
                ? 'text-[#0B1F4A] font-bold'
                : 'group-hover:text-[#0B1F4A] group-hover:font-semibold'
            }`}
          >
            {item.label}
          </span>
        </span>
        {item.isNew && (
          <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-red-600 text-white rounded shrink-0 badge-new-pulse">
            NEW
          </span>
        )}
      </>
    );

    if (isExternal || item.openInNewTab) {
      return (
        <a
          key={item.id}
          href={item.path}
          target={item.openInNewTab || isExternal ? '_blank' : undefined}
          rel={item.openInNewTab || isExternal ? 'noopener noreferrer' : undefined}
          className={rowClasses}
        >
          {inner}
        </a>
      );
    }

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handlePortalLinkClick(item.path)}
        className={rowClasses}
      >
        {inner}
      </button>
    );
  };

  return (
    <div className="bg-[#F4F7FB]">
      {/* 3. HERO ROW (Full-Width Edge-to-Edge: Quick Links | Flexible Slider | Portals) */}
      <section className="w-full px-[10px] sm:px-[12px] lg:px-[16px] pt-4 pb-[14px]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[290px_minmax(0,1fr)_310px] gap-[12px] items-stretch">
          {/* Left Card: QUICK LINKS */}
          <div className="order-3 sm:col-span-2 lg:col-span-1 lg:order-1 card-gradient-border card-theme-navy bg-white overflow-hidden flex flex-col lg:min-h-[480px] lg:h-[520px]">
            <button
              type="button"
              onClick={() => setMobileSchoolOpen((o) => !o)}
              aria-expanded={mobileSchoolOpen}
              className="w-full bg-gradient-to-r from-[#0B1F4A] via-[#122D68] to-[#1B428A] text-white px-4 py-3 flex items-center justify-between gap-2.5 shrink-0 border-b-2 border-[#C9A227] sm:pointer-events-none text-left"
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Building2 className="w-4 h-4 text-[#E2BE4B] shrink-0" />
                <h2 className="text-xs font-bold uppercase tracking-wider truncate">
                  {lang === 'as' ? 'দ্ৰুত লিংকসমূহ' : 'QUICK LINKS'}
                </h2>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#E2BE4B] sm:hidden transition-transform duration-200 ${
                  mobileSchoolOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div
              className={`${
                mobileSchoolOpen ? 'block max-h-[340px]' : 'hidden sm:block'
              } sm:h-[260px] lg:h-auto lg:flex-1 overflow-y-auto custom-gold-scroll`}
            >
              {leftPortalLinks.map((item) => renderPortalRow(item, 'school'))}
            </div>
          </div>

          {/* Centre: Rounded Full-Bleed Photo Slider ONLY */}
          <div className="order-1 sm:col-span-2 lg:col-span-1 lg:order-2">
            <div
              ref={sliderBoxRef}
              className="relative aspect-[4/3] sm:aspect-auto sm:h-[380px] lg:min-h-[480px] lg:h-[520px] rounded-2xl overflow-hidden border-[1.5px] border-[#0B1F4A]/30 bg-[#0B1F4A] shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227]"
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
              {activeSlide ? (
                <>
                  <AnimatePresence initial={false} mode="sync">
                    <motion.div
                      key={activeSlide.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.75, ease: 'easeInOut' }}
                      className="absolute inset-0 overflow-hidden bg-[#0B1F4A]"
                    >
                      {activeSlide.fitMode === 'contain' ? (
                        <>
                          <img
                            src={activeSlide.src}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl brightness-[0.42] select-none pointer-events-none"
                          />
                          <img
                            src={activeSlide.src}
                            alt={activeSlide.title || activeSlide.caption || schoolName}
                            referrerPolicy="no-referrer"
                            loading="eager"
                            decoding="async"
                            onLoad={(e) => {
                              const img = e.currentTarget;
                              if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                                setSlideDims((prev) =>
                                  prev[activeSlide.id]?.w === img.naturalWidth &&
                                  prev[activeSlide.id]?.h === img.naturalHeight
                                    ? prev
                                    : {
                                        ...prev,
                                        [activeSlide.id]: {
                                          w: img.naturalWidth,
                                          h: img.naturalHeight,
                                        },
                                      }
                                );
                              }
                            }}
                            className="relative z-[1] w-full h-full object-contain select-none"
                          />
                        </>
                      ) : (
                        <img
                          src={activeSlide.src}
                          alt={activeSlide.title || activeSlide.caption || schoolName}
                          referrerPolicy="no-referrer"
                          loading="eager"
                          decoding="async"
                          onLoad={(e) => {
                            const img = e.currentTarget;
                            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                              setSlideDims((prev) =>
                                prev[activeSlide.id]?.w === img.naturalWidth &&
                                prev[activeSlide.id]?.h === img.naturalHeight
                                  ? prev
                                  : {
                                      ...prev,
                                      [activeSlide.id]: {
                                        w: img.naturalWidth,
                                        h: img.naturalHeight,
                                      },
                                    }
                              );
                            }
                          }}
                          style={{
                            objectPosition: `${activeSlideFraming.posX}% ${activeSlideFraming.posY}%`,
                            transformOrigin: `${activeSlideFraming.posX}% ${activeSlideFraming.posY}%`,
                          }}
                          className="w-full h-full object-cover select-none hero-ken-burns"
                        />
                      )}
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

                  {/* Caption overlay: shifts to compact bottom-left corner when a face is in the bottom 30% */}
                  {(activeSlide.title || activeSlide.caption) && (
                    <div
                      className={
                        activeSlideFraming.faceInBottom30
                          ? 'pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-5 sm:px-14 pt-8 pb-3.5 sm:pb-4 text-left'
                          : 'pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-12 sm:px-14 pt-16 pb-6 sm:pb-7 text-center'
                      }
                    >
                      {activeSlide.title && (
                        <h2
                          className={`${
                            activeSlideFraming.faceInBottom30
                              ? 'text-lg sm:text-xl lg:text-2xl max-w-md'
                              : 'text-2xl sm:text-3xl lg:text-[42px]'
                          } font-bold leading-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] ${
                            lang === 'as' ? 'font-assamese' : 'font-display'
                          }`}
                        >
                          {activeSlide.title}
                        </h2>
                      )}
                      {activeSlide.caption && (
                        <p
                          className={`${
                            activeSlideFraming.faceInBottom30
                              ? 'mt-0.5 text-[11px] sm:text-xs max-w-md'
                              : 'mt-1.5 text-xs sm:text-sm max-w-2xl mx-auto'
                          } text-white/95 truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)]`}
                        >
                          {activeSlide.caption}
                        </p>
                      )}
                    </div>
                  )}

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
                    </>
                  )}
                </>
              ) : (
                /* Empty State: Plain quiet navy panel with subtle photo icon and small text */
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#0B1F4A] select-none">
                  <ImageIcon className="w-9 h-9 text-white/35 mb-2.5" strokeWidth={1.5} />
                  <p className="text-xs sm:text-sm font-medium text-white/65">
                    {lang === 'as' ? 'ফটো ইয়াত দেখা যাব' : 'Photos will appear here'}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Two Separate Stacked Portal Cards (Student Portal + School Portal) */}
          <div className="order-2 sm:col-span-2 lg:col-span-1 lg:order-3 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col gap-[8px] lg:min-h-[480px] lg:h-[520px]">
            {/* CARD 1 (Top): STUDENT PORTAL */}
            <div className="card-gradient-border card-theme-gold bg-[#F5F8FD] overflow-hidden flex flex-col lg:flex-1 lg:min-h-0 shadow-sm">
              <div className="w-full bg-gradient-to-r from-[#0B1F4A] via-[#163473] to-[#0B1F4A] text-white px-3.5 py-2.5 flex items-center gap-2 shrink-0 border-b-2 border-[#C9A227]">
                <GraduationCap className="w-4 h-4 text-[#E2BE4B] shrink-0" />
                <h2 className="text-[11.5px] font-bold uppercase tracking-wider leading-none">
                  {lang === 'as' ? 'ছাত্ৰ পৰ্টেল' : 'STUDENT PORTAL'}
                </h2>
              </div>

              <div className="flex flex-col gap-[8px] p-[10px] flex-1 min-h-0 bg-[#F5F8FD]">
                {/* Option 1: New Admission (Primary highlight with gold border & gold icon tile) */}
                <a
                  href="/admission/apply"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/admission/apply');
                  }}
                  className="service-portal-card service-portal-card-primary group flex-1 min-h-[72px] px-[14px] py-[12px] flex items-center gap-2.5"
                >
                  <span className="service-portal-icon service-portal-icon-gold flex items-center justify-center text-[#0B1F4A] shrink-0">
                    <GraduationCap className="w-6 h-6" strokeWidth={2} />
                  </span>

                  <div className="flex-1 min-w-0 flex items-center gap-2">
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[16px] font-semibold leading-[1.2] text-[#0B1F4A] whitespace-nowrap">
                      {lang === 'as' ? 'নতুন নামভৰ্তি' : 'New Admission'}
                    </p>
                    {studentPortalTileConfig.admItem.isNew !== false && (
                      <span className="px-1.5 py-[2px] text-[9px] font-bold uppercase tracking-wider bg-red-600 text-white rounded shrink-0 badge-new-pulse leading-tight">
                        NEW
                      </span>
                    )}
                  </div>
                </a>

                {/* Option 2: Student Login */}
                <a
                  href="/student/login"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/student/login');
                  }}
                  className="service-portal-card group flex-1 min-h-[72px] px-[14px] py-[12px] flex items-center gap-2.5"
                >
                  <span className="service-portal-icon flex items-center justify-center text-white shrink-0">
                    <Lock className="w-5 h-5" strokeWidth={2} />
                  </span>

                  <div className="flex-1 min-w-0">
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[16px] font-semibold leading-[1.2] text-[#0B1F4A] whitespace-nowrap">
                      {lang === 'as' ? 'ছাত্ৰ লগইন' : 'Student Login'}
                    </p>
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[12.5px] font-normal text-[#5B6B86] leading-[1.25] mt-0.5 tracking-[-0.01em] sm:whitespace-nowrap">
                      {lang === 'as'
                        ? 'প্ৰ’ফাইল, মাচুল, ফলাফল আদি'
                        : 'Profile, fees, results and more'}
                    </p>
                  </div>
                </a>
              </div>
            </div>

            {/* CARD 2 (Bottom): SCHOOL PORTAL */}
            <div className="card-gradient-border card-theme-teal bg-[#F5F8FD] overflow-hidden flex flex-col lg:flex-1 lg:min-h-0 shadow-sm">
              <div className="w-full bg-gradient-to-r from-[#0B1F4A] via-[#133B7C] to-[#0F766E] text-white px-3.5 py-2.5 flex items-center gap-2 shrink-0 border-b-2 border-[#14B8A6]">
                <Building2 className="w-4 h-4 text-[#5EEAD4] shrink-0" />
                <h2 className="text-[11.5px] font-bold uppercase tracking-wider leading-none">
                  {lang === 'as' ? 'বিদ্যালয় পৰ্টেল' : 'SCHOOL PORTAL'}
                </h2>
              </div>

              <div className="flex flex-col gap-[8px] p-[10px] flex-1 min-h-0 bg-[#F5F8FD]">
                {/* Option 1: Staff Login */}
                <a
                  href="/staff-login"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/staff-login');
                  }}
                  className="service-portal-card group flex-1 min-h-[72px] px-[14px] py-[12px] flex items-center gap-2.5"
                >
                  <span className="service-portal-icon flex items-center justify-center text-white shrink-0">
                    <Shield className="w-5 h-5" strokeWidth={2} />
                  </span>

                  <div className="flex-1 min-w-0">
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[16px] font-semibold leading-[1.2] text-[#0B1F4A] whitespace-nowrap">
                      {lang === 'as' ? 'কৰ্মচাৰী লগইন' : 'Staff Login'}
                    </p>
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[12.5px] font-normal text-[#5B6B86] leading-[1.25] mt-0.5 tracking-[-0.01em] sm:whitespace-nowrap">
                      {lang === 'as' ? 'প্ৰশাসক / অধ্যক্ষ' : 'Admin / Principal'}
                    </p>
                  </div>
                </a>

                {/* Option 2: Teacher Login */}
                <a
                  href="/teacher-login"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/teacher-login');
                  }}
                  className="service-portal-card group flex-1 min-h-[72px] px-[14px] py-[12px] flex items-center gap-2.5"
                >
                  <span className="service-portal-icon flex items-center justify-center text-white shrink-0">
                    <UserCheck className="w-5 h-5" strokeWidth={2} />
                  </span>

                  <div className="flex-1 min-w-0">
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[16px] font-semibold leading-[1.2] text-[#0B1F4A] whitespace-nowrap">
                      {lang === 'as' ? 'শিক্ষক লগইন' : 'Teacher Login'}
                    </p>
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[12.5px] font-normal text-[#5B6B86] leading-[1.25] mt-0.5 tracking-[-0.01em] sm:whitespace-nowrap">
                      {lang === 'as' ? 'শিক্ষক পৰ্টেল আৰু শ্ৰেণী' : 'Faculty & class portal'}
                    </p>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. LATEST UPDATES TICKER (Full Width, Teal Accent) */}
      <section className="w-full px-[10px] sm:px-[12px] lg:px-[16px] pb-[20px]">
        <div className="card-gradient-border card-theme-teal bg-white overflow-hidden flex items-stretch">
          <div className="bg-gradient-to-r from-[#0F766E] to-[#0B1F4A] text-white px-4 py-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0">
            <Bell className="w-3.5 h-3.5 text-[#E2BE4B]" />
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
                        className="inline-flex items-center gap-2 whitespace-nowrap hover:text-[#0B1F4A] font-medium"
                      >
                        <span className="text-[#0F766E] font-bold">•</span>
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
                      className="inline-flex items-center gap-2 whitespace-nowrap hover:text-[#0B1F4A] font-medium"
                    >
                      <span className="text-[#0F766E] font-bold">•</span>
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

      {/* 5. MAIN CONTENT AREA (~72% Left / ~28% Right Sticky Sidebar) */}
      <section className="w-full px-[10px] sm:px-[12px] lg:px-[16px] pb-7">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,72fr)_minmax(0,28fr)] gap-[14px] items-start">
          {/* LEFT (~72%) */}
          <div className="space-y-6">
            {/* 5a. GLIMPSES (Purple/Indigo Theme) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              className="card-gradient-border card-theme-indigo bg-white overflow-hidden"
            >
              <div className="h-[3px] bg-gradient-to-r from-[#3730A3] via-[#6366F1] to-[#C9A227]" />
              <div className="p-5 sm:p-6 space-y-5">
                <SectionHeading title={t.homeLayout.glimpsesTitle} accent="indigo" />

                {glimpses.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {glimpses.slice(0, 2).map((vid) => {
                      const ytId = extractYoutubeId(vid.youtubeUrl);
                      return (
                        <div
                          key={vid.id}
                          className="rounded-2xl border-[1.5px] border-[#4338CA]/20 overflow-hidden bg-[#F4F7FB]"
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
                    accent="indigo"
                    title={t.noDataYet}
                    description={t.homeLayout.glimpsesEmpty}
                    icon={<Video className="w-5 h-5" />}
                  />
                )}
              </div>
            </motion.div>

            {/* 5b. ACHIEVEMENT (Gold Theme) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              className="card-gradient-border card-theme-gold bg-white overflow-hidden"
            >
              <div className="h-[3px] bg-gradient-to-r from-[#B48214] via-[#E0B941] to-[#0B1F4A]" />
              <div className="p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <SectionHeading title={t.homeLayout.achievementTitle} accent="gold" />

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F7FB] border border-[#C9A227]/35">
                      {achievementSessions.map((ses) => (
                        <button
                          key={ses}
                          type="button"
                          onClick={() => setActiveSession(ses)}
                          className={`px-3 py-1 text-xs font-semibold rounded-lg font-mono-tabular transition-colors ${
                            activeSession === ses
                              ? 'bg-[#0B1F4A] text-white shadow-xs'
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
                          className="btn-pro btn-pro-outline w-8 h-8 !rounded-full"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setAchOffset((o) => (o + 3 < achievements.length ? o + 1 : 0))
                          }
                          aria-label="Next achievements"
                          className="btn-pro btn-pro-outline w-8 h-8 !rounded-full"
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
                        className="rounded-2xl bg-gradient-to-b from-[#FEF9E7]/60 to-[#F4F7FB] border-[1.5px] border-[#C9A227]/40 p-5 text-center space-y-3"
                      >
                        {ach.photoUrl ? (
                          <img
                            src={ach.photoUrl}
                            alt={ach.studentName}
                            referrerPolicy="no-referrer"
                            className="w-20 h-20 rounded-full mx-auto object-cover ring-2 ring-[#C9A227]"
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
                    accent="gold"
                    title={t.homeLayout.achievementEmpty}
                    description={t.erpPendingNote}
                    icon={<Award className="w-5 h-5" />}
                  />
                )}
              </div>
            </motion.div>
          </div>

          {/* RIGHT (~28% Sticky Sidebar): NOTIFICATIONS (Orange/Red Accent Theme) */}
          <aside className="lg:sticky lg:top-16">
            <div className="card-gradient-border card-theme-orange bg-white overflow-hidden">
              <div className="h-[3px] bg-gradient-to-r from-[#C2410C] via-[#F97316] to-[#C9A227]" />
              <div className="p-5 space-y-4">
                <SectionHeading title={t.homeLayout.notificationsTitle} accent="orange" />

                {allNotices.length > 0 ? (
                  <div className="divide-y divide-slate-100 max-h-[430px] overflow-y-auto custom-gold-scroll pr-1">
                    {allNotices.slice(0, 5).map((n) => {
                      const { day, month } = parseDayMonth(n.date);
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => navigate(n.detailPath || '/notices')}
                          className="group w-full py-3 flex items-start gap-3 text-left hover:bg-[#FFF7ED]/70 rounded-xl px-2 transition-colors"
                        >
                          <div className="w-11 rounded-xl bg-gradient-to-br from-[#0B1F4A] to-[#1B428A] text-white text-center py-1.5 shrink-0 shadow-xs">
                            <p className="font-mono-tabular text-sm font-bold leading-none">{day}</p>
                            <p className="text-[9px] font-semibold text-[#E6D399] mt-0.5">{month}</p>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start gap-1.5">
                              <p className="text-sm font-semibold text-[#0B1F4A] group-hover:text-[#C2410C] line-clamp-2 leading-snug flex-1 transition-colors">
                                {lang === 'as' ? n.titleAs || n.titleEn : n.titleEn}
                              </p>
                              {n.isNew && (
                                <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-red-600 text-white rounded shrink-0 badge-new-pulse">
                                  NEW
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {n.category}
                              {n.pinned ? (lang === 'as' ? ' · পিন কৰা' : ' · Pinned') : ''}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    compact
                    accent="orange"
                    title={t.homeLayout.notificationsEmpty}
                    icon={<Bell className="w-5 h-5" />}
                  />
                )}

                <button
                  type="button"
                  onClick={() => navigate('/notices')}
                  className="btn-pro btn-pro-navy w-full py-2.5 text-xs uppercase tracking-wider group"
                >
                  <span>{t.homeLayout.viewAllNotifications}</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
              </div>
            </div>

            {/* UPCOMING HOLIDAYS & EVENTS (Next 5, showOnWebsite = true) */}
            <div className="mt-4 card-gradient-border card-theme-teal bg-white overflow-hidden">
              <div className="h-[3px] bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#C9A227]" />
              <div className="p-5 space-y-4">
                <SectionHeading
                  title={
                    lang === 'as'
                      ? 'আগন্তুক বন্ধ আৰু অনুষ্ঠান'
                      : 'Upcoming Holidays & Events'
                  }
                  accent="teal"
                />

                {upcomingCalendarEvents.length > 0 ? (
                  <ul className="divide-y divide-slate-100">
                    {upcomingCalendarEvents.map((ev) => {
                      const { day, month } = parseDayMonth(ev.date);
                      const st = EVENT_TYPE_STYLES[ev.type];
                      return (
                        <li key={ev.id}>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                ev.type === 'Holiday' || ev.type === 'Vacation'
                                  ? '/holiday-list'
                                  : '/academic-calendar'
                              )
                            }
                            className="group w-full py-2.5 px-2 flex items-start gap-3 text-left rounded-xl hover:bg-[#F0FDFA] transition-colors"
                          >
                            <div className="w-11 rounded-xl bg-gradient-to-br from-[#0F766E] to-[#0B1F4A] text-white text-center py-1.5 shrink-0 shadow-xs">
                              <p className="font-mono-tabular text-sm font-bold leading-none">
                                {day}
                              </p>
                              <p className="text-[10px] font-semibold text-[#E6D399] mt-0.5">
                                {month}
                              </p>
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="text-sm font-semibold text-[#0B1F4A] group-hover:text-[#0F766E] line-clamp-2 leading-snug transition-colors">
                                {ev.title}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold ${st.badge}`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${st.dot}`}
                                    aria-hidden="true"
                                  />
                                  {lang === 'as' ? st.labelAs : st.labelEn}
                                </span>
                                {(ev.daysCount || 1) > 1 && (
                                  <span className="text-xs text-slate-500 font-mono-tabular">
                                    {ev.daysCount} {lang === 'as' ? 'দিন' : 'days'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <EmptyState
                    compact
                    accent="teal"
                    title={
                      lang === 'as'
                        ? 'কোনো আগন্তুক অনুষ্ঠান নাই'
                        : 'No upcoming holidays or events'
                    }
                    icon={<Calendar className="w-5 h-5" />}
                  />
                )}

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('/academic-calendar')}
                    className="btn-pro btn-pro-navy w-full py-2.5 text-xs uppercase tracking-wider group"
                  >
                    <span>
                      {lang === 'as' ? 'সম্পূৰ্ণ পঞ্জিকা চাওক' : 'Open Academic Calendar'}
                    </span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* 6. TWO CARDS ROW (Principal's Desk + News & Events) */}
      <section className="w-full px-[10px] sm:px-[12px] lg:px-[16px] pb-7">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[14px] items-stretch">
          {/* PRINCIPAL'S DESK (Navy/Blue Theme) */}
          <div id="principals-desk" className="scroll-mt-16 card-gradient-border card-theme-navy bg-white overflow-hidden flex flex-col">
            <div className="h-[3px] bg-gradient-to-r from-[#0B1F4A] via-[#2563EB] to-[#C9A227]" />
            <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-5">
                <SectionHeading title={t.homeLayout.principalsDeskTitle} accent="navy" />

                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                  {siteContent?.principal.photoUrl ? (
                    <img
                      src={siteContent.principal.photoUrl}
                      alt={siteContent.principal.name || t.homeLayout.principalsDeskTitle}
                      referrerPolicy="no-referrer"
                      className="w-24 h-24 rounded-full object-cover ring-2 ring-[#C9A227] shrink-0"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#F4F7FF] to-[#FEF9E7] border-[1.5px] border-dashed border-[#1D4ED8]/40 ring-2 ring-[#C9A227]/35 flex items-center justify-center text-center p-2 shrink-0">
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
                  className="btn-pro btn-pro-outline px-5 py-2.5 text-xs uppercase tracking-wider group"
                >
                  <span>{t.homeLayout.knowMore}</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          </div>

          {/* NEWS & EVENTS (Gold Theme) */}
          <div id="news-events" className="scroll-mt-16 card-gradient-border card-theme-gold bg-white overflow-hidden flex flex-col">
            <div className="h-[3px] bg-gradient-to-r from-[#B48214] via-[#E0B941] to-[#0B1F4A]" />
            <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
              <div className="flex items-center justify-between gap-4">
                <SectionHeading title={t.homeLayout.newsEventsTitle} accent="gold" />
                {newsEvents.length > 2 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEventOffset((o) => Math.max(0, o - 1))}
                      aria-label="Previous news"
                      className="btn-pro btn-pro-outline w-8 h-8 !rounded-full"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEventOffset((o) => (o + 2 < newsEvents.length ? o + 1 : 0))
                      }
                      aria-label="Next news"
                      className="btn-pro btn-pro-outline w-8 h-8 !rounded-full"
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
                      className="rounded-xl border-[1.5px] border-[#C9A227]/35 overflow-hidden bg-[#F4F7FB] flex flex-col justify-between"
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
                      <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                        <div>
                          <p className="font-mono-tabular text-[11px] text-slate-500">{ev.date}</p>
                          <p className="font-display text-sm font-semibold text-[#0B1F4A] mt-0.5 line-clamp-2">
                            {lang === 'as' ? ev.titleAs || ev.titleEn : ev.titleEn}
                          </p>
                        </div>
                        <div>
                          <button
                            type="button"
                            onClick={() => setSelectedEvent(ev)}
                            className="btn-pro btn-pro-gold px-3.5 py-1.5 text-[11px] uppercase tracking-wider group"
                          >
                            <span>{t.homeLayout.viewDetails}</span>
                            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  compact
                  accent="gold"
                  title={t.noDataYet}
                  description={t.homeLayout.newsEventsEmpty}
                  icon={<FileText className="w-5 h-5" />}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 7. VIDEO GALLERY (Rose/Magenta Accent Theme) */}
      <section id="video-gallery" className="scroll-mt-16 w-full px-[10px] sm:px-[12px] lg:px-[16px] pb-7">
        <div className="card-gradient-border card-theme-rose bg-white overflow-hidden">
          <div className="h-[3px] bg-gradient-to-r from-[#9F1239] via-[#E11D48] to-[#C9A227]" />
          <div className="p-5 sm:p-6 space-y-5">
            <SectionHeading title={t.homeLayout.videoGalleryTitle} accent="rose" />

            {videoGallery.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                      <div className="relative aspect-video rounded-2xl overflow-hidden bg-[#0B1F4A] border-[1.5px] border-[#E11D48]/30 group-hover:border-[#E11D48]/65 transition-colors">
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
                          <span className="w-12 h-12 rounded-full bg-gradient-to-br from-[#E2BE4B] to-[#B38A16] text-[#071535] flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </span>
                        </div>
                      </div>
                      <p className="text-sm font-semibold text-[#0B1F4A] group-hover:text-[#9F1239] line-clamp-2 transition-colors">
                        {lang === 'as' ? vid.titleAs || vid.titleEn : vid.titleEn}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                compact
                accent="rose"
                title={t.noDataYet}
                description={t.homeLayout.videoGalleryEmpty}
                icon={<Video className="w-5 h-5" />}
              />
            )}
          </div>
        </div>
      </section>

      {/* 8. IMPORTANT LINKS (Teal Theme) */}
      <section id="important-links" className="w-full px-[10px] sm:px-[12px] lg:px-[16px] pb-10">
        <div className="card-gradient-border card-theme-teal bg-white overflow-hidden">
          <div className="h-[3px] bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#0B1F4A]" />
          <div className="p-5 sm:p-6 space-y-5">
            <SectionHeading title={t.homeLayout.importantLinksTitle} accent="teal" />

            {importantLinks.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {importantLinks
                  .filter((link) => isSafeHref(link.url))
                  .map((link) =>
                    link.isExternal ? (
                      <a
                        key={link.id}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group card-gradient-border card-theme-teal bg-white p-4 flex flex-col items-center justify-center text-center gap-2"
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
                          <Link2 className="w-6 h-6 text-[#0F766E] group-hover:text-[#0B1F4A] transition-colors" />
                        )}
                        <span className="text-xs font-semibold text-slate-600 group-hover:text-[#0B1F4A] inline-flex items-center gap-1">
                          {link.title}
                          <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                        </span>
                      </a>
                    ) : (
                      <button
                        key={link.id}
                        type="button"
                        onClick={() => navigate(link.url)}
                        className="group card-gradient-border card-theme-teal bg-white p-4 flex flex-col items-center justify-center text-center gap-2"
                      >
                        <Link2 className="w-6 h-6 text-[#0F766E] group-hover:text-[#0B1F4A] transition-colors" />
                        <span className="text-xs font-semibold text-slate-600 group-hover:text-[#0B1F4A] inline-flex items-center gap-1">
                          {link.title}
                          <ArrowRight className="w-3 h-3 opacity-60 shrink-0" />
                        </span>
                      </button>
                    )
                  )}
              </div>
            ) : (
              <EmptyState
                compact
                accent="teal"
                title={t.noDataYet}
                description={t.homeLayout.importantLinksEmpty}
                icon={<Link2 className="w-5 h-5" />}
              />
            )}
          </div>
        </div>
      </section>

      {/* News & Events Detail Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-lg w-full card-gradient-static card-theme-gold bg-white overflow-hidden shadow-2xl">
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
          <div className="max-w-4xl w-full card-gradient-static card-theme-rose bg-white overflow-hidden shadow-2xl">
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
