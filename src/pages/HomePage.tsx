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
  FileSearch,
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
  Quote,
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
import { SectionDivider, SectionReveal } from '../components/SectionDivider';
import { WelcomeBanner } from '../components/WelcomeBanner';
import { getErpLoginUrl, notifyErpLoginNotConfigured } from '../config/erpLinks';
import {
  computeHeroSlideFraming,
  DEFAULT_FOCAL_X,
  DEFAULT_FOCAL_Y,
  DEFAULT_SLIDER_ASPECT,
} from '../utils/heroCrop';
import {
  getApiMode,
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

function stripSampleSuffix(text: string, isMockMode: boolean): string {
  if (!text) return '';
  if (isMockMode) return text;
  return text
    .replace(/\s*\((?:sample|tentative sample|mock|নমুনা)\)\s*/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isPlaceholderBracketText(text: string | undefined): boolean {
  if (!text) return true;
  const trimmed = text.trim();
  if (!trimmed) return true;
  return /^\[.*to be updated.*\]$/i.test(trimmed) || /^to be updated/i.test(trimmed);
}

function isSampleBannerDataUri(src: string): boolean {
  return (
    src.startsWith('data:image/svg+xml') &&
    (src.includes('SAMPLE%20PLACEHOLDER') || src.includes('SAMPLE PLACEHOLDER'))
  );
}

function getInitials(name: string | undefined): string {
  if (!name) return '';
  const words = name
    .replace(/\b(dr|mr|mrs|ms|prof|shri|smt|principal)\.?\b/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return name.trim().charAt(0).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0].charAt(0)}${words[words.length - 1].charAt(0)}`.toUpperCase();
}

function CompactEmptySectionCard({
  title,
  message,
  accent,
  barClass,
  icon,
  id,
}: {
  title: string;
  message: string;
  accent: SectionAccent;
  barClass: string;
  icon: React.ReactNode;
  id?: string;
}) {
  return (
    <div
      id={id}
      className={`scroll-mt-16 card-gradient-border card-theme-${accent} bg-white overflow-hidden max-h-[120px] flex flex-col justify-center`}
    >
      <div className={`h-[3px] shrink-0 ${barClass}`} />
      <div className="px-5 py-4 flex items-center justify-between gap-4 min-w-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#F4F7FB] border border-slate-200 text-[#0B1F4A] flex items-center justify-center shrink-0">
            {icon}
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-semibold text-[#0B1F4A] truncate">
              {title}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 truncate mt-0.5">{message}</p>
          </div>
        </div>
      </div>
    </div>
  );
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
  { id: 'st-track-admission', labelEn: 'Track Admission', labelAs: 'আবেদন ট্ৰেক কৰক', path: '/admission/track', icon: 'FileCheck2', openInNewTab: false, isNew: false },
  { id: 'st-login', labelEn: 'Student Login', labelAs: 'ছাত্ৰ লগইন', path: '/student/login', icon: 'Lock', openInNewTab: false, isNew: false },
];

export function getQuickLinks(cmsLinks?: QuickLinkConfigItem[]): QuickLinkConfigItem[] {
  const source = cmsLinks && cmsLinks.length > 0 ? cmsLinks : DEFAULT_SCHOOL_PORTAL_LINKS;
  return source.filter(
    (item) =>
      item.visible !== false &&
      item.status !== 'draft' &&
      item.id !== 'sp-staff' &&
      item.id !== 'sp-teacher' &&
      item.path !== '/staff-login' &&
      item.path !== '/teacher-login' &&
      item.path !== '/coming-soon/teacher-login'
  );
}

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
  const [principalImgError, setPrincipalImgError] = useState(false);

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
        isSample: false,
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
        isSample: Boolean(
          isSampleBannerDataUri(s.imageUrl) || /\((?:sample|নমুনা)\)/i.test(s.title || '')
        ),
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
    const sortPinnedLatest = <T extends { pinned: boolean; date: string }>(items: T[]) =>
      items
        .slice()
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return Number(b.pinned) - Number(a.pinned);
          return (b.date || '').localeCompare(a.date || '');
        });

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
    if (primary.length > 0) return sortPinnedLatest(primary);
    return sortPinnedLatest(
      apiNotices.map((n) => ({
        id: n.id,
        titleEn: n.title,
        titleAs: n.title,
        date: n.date,
        category: n.type,
        pinned: n.pinned,
        isNew: isNoticeRecent(n.date, 7),
        detailPath: `/notices/${encodeURIComponent(n.id)}`,
      }))
    );
  }, [erpNotices, siteContent?.notices, apiNotices]);

  const tickerItems = useMemo(() => {
    const anns = (siteContent?.announcements || []).map((a) => ({
      id: a.id,
      text: lang === 'as' ? a.textAs || a.textEn : a.textEn,
      date: a.date,
      pinned: true,
      linkUrl: a.linkUrl || '/notices',
      openInNewTab: Boolean(a.openInNewTab),
    }));
    const nts = allNotices.slice(0, 8).map((n) => ({
      id: n.id,
      text: lang === 'as' ? n.titleAs || n.titleEn : n.titleEn,
      date: n.date,
      pinned: n.pinned,
      linkUrl: n.detailPath || `/notices/${encodeURIComponent(n.id)}`,
      openInNewTab: false,
    }));
    return [...nts, ...anns].sort((a, b) => {
      if (a.pinned !== b.pinned) return Number(b.pinned) - Number(a.pinned);
      return (b.date || '').localeCompare(a.date || '');
    });
  }, [siteContent?.announcements, allNotices, lang]);

  const leftPortalLinks = useMemo(() => {
    return getQuickLinks(siteContent?.quickLinksLeft).map((item, idx) => ({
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
    const trackItem =
      source.find((i) => i.id === 'st-track-admission' || i.path === '/admission/track') ||
      DEFAULT_STUDENT_PORTAL_LINKS[1];
    const loginItem =
      source.find(
        (i) => i.id === 'st-login' || i.path === '/student-login' || i.path.startsWith('/portal')
      ) || DEFAULT_STUDENT_PORTAL_LINKS[2];
    return { admItem, trackItem, loginItem };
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

  const isMockMode = getApiMode() === 'mock';
  const hideEmptySections = (() => {
    const raw = String(import.meta.env?.VITE_HIDE_EMPTY_SECTIONS ?? '')
      .trim()
      .toLowerCase();
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return !isMockMode;
  })();

  const principalSource = apiSchoolInfo?.principal;
  const fallbackPrincipal = siteContent?.principal;

  const cleanMsgEn = isPlaceholderBracketText(principalSource?.message)
    ? isPlaceholderBracketText(fallbackPrincipal?.messageEn)
      ? ''
      : (fallbackPrincipal?.messageEn || '').trim()
    : (principalSource?.message || '').trim();
  const cleanMsgAs = isPlaceholderBracketText(principalSource?.messageAs)
    ? isPlaceholderBracketText(fallbackPrincipal?.messageAs)
      ? ''
      : (fallbackPrincipal?.messageAs || '').trim()
    : (principalSource?.messageAs || '').trim();

  const principalMsg =
    lang === 'as' ? cleanMsgAs || cleanMsgEn : cleanMsgEn || cleanMsgAs;
  const isPrincipalMsgAs = Boolean(
    principalMsg && ((lang === 'as' && cleanMsgAs) || (!cleanMsgEn && cleanMsgAs))
  );

  const rawPrincipalName =
    principalSource?.name || fallbackPrincipal?.name || '';
  const principalName = isPlaceholderBracketText(rawPrincipalName)
    ? ''
    : rawPrincipalName.trim();

  const rawPrincipalDesignation =
    lang === 'as'
      ? principalSource?.designationAs ||
        principalSource?.designation ||
        fallbackPrincipal?.designationAs ||
        fallbackPrincipal?.designationEn ||
        ''
      : principalSource?.designation ||
        principalSource?.designationAs ||
        fallbackPrincipal?.designationEn ||
        fallbackPrincipal?.designationAs ||
        '';
  const principalDesignation = isPlaceholderBracketText(rawPrincipalDesignation)
    ? ''
    : rawPrincipalDesignation.trim();

  const principalPhoto = (
    principalSource?.photo ||
    principalSource?.photoUrl ||
    fallbackPrincipal?.photoUrl ||
    ''
  ).trim();
  const principalInitials = getInitials(principalName);

  useEffect(() => {
    setPrincipalImgError(false);
  }, [principalPhoto]);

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

  const hasGlimpses = glimpses.length > 0;
  const hasAchievements = achievementsConnected && visibleAchievements.length > 0;
  const hasNewsEvents = visibleEvents.length > 0;
  const hasVideoGallery = videoGallery.length > 0;

  const showGlimpses = hasGlimpses || !hideEmptySections;
  const showAchievements = hasAchievements || !hideEmptySections;
  const showNewsEvents = hasNewsEvents || !hideEmptySections;
  const showVideoGallery = hasVideoGallery || !hideEmptySections;
  const hasAnyLeftMainSection = showGlimpses || showAchievements || showNewsEvents;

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
          <span
            {...(lang === 'as' ? { lang: 'as' as const } : {})}
            className={`px-1.5 py-0.5 text-[9px] font-bold uppercase bg-red-600 text-white rounded shrink-0 badge-new-pulse ${
              lang === 'as' ? 'font-assamese' : ''
            }`}
          >
            {lang === 'as' ? 'নতুন' : 'NEW'}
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
    <div className="bg-[#F4F7FB] overflow-x-clip">
      {/* 3. LATEST UPDATES TICKER BAR (Directly below main navbar, compact 38px, Full Width) */}
      <section className="w-full px-[10px] sm:px-[12px] lg:px-[16px] pt-[12px]">
        <div className="latest-updates-border bg-white overflow-hidden flex items-stretch h-[38px] min-h-[38px]">
          <div className="bg-gradient-to-r from-[#0F766E] to-[#0B1F4A] text-white px-3 sm:px-3.5 flex items-center gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0">
            <Bell className="w-3.5 h-3.5 text-[#E2BE4B] shrink-0" />
            <span>{t.homeLayout.latestUpdatesLabel}</span>
          </div>
          <div
            className={`flex-1 min-w-0 h-[33px] px-3 sm:px-4 flex items-center ${
              prefersReducedMotion ? 'overflow-x-auto custom-gold-scroll' : 'overflow-hidden'
            }`}
          >
            {tickerItems.length > 0 ? (
              <div
                className={`${
                  prefersReducedMotion
                    ? 'flex items-center gap-8 whitespace-nowrap'
                    : 'animate-ticker gap-10'
                } text-xs sm:text-sm text-slate-700`}
              >
                {(prefersReducedMotion ? tickerItems : [...tickerItems, ...tickerItems]).map(
                  (item, idx) => {
                    const isExt =
                      item.linkUrl.startsWith('http://') || item.linkUrl.startsWith('https://');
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
                  }
                )}
              </div>
            ) : (
              <p className="text-xs sm:text-sm text-slate-500 truncate">
                {t.homeLayout.noUpdatesYet}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 4. FIRST SCREEN HERO ROW (Full-Width Edge-to-Edge: Quick Links | Equal-Height Slider | Portals) */}
      <section className="w-full px-[10px] sm:px-[12px] lg:px-[16px] pt-[12px] pb-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[270px_minmax(0,1fr)_295px] xl:grid-cols-[290px_minmax(0,1fr)_315px] gap-[12px] items-stretch lg:h-[clamp(340px,calc(100vh-312px),560px)]">
          {/* Left Card: QUICK LINKS (Fixed equal height on desktop, internal scroll + subtle bottom fade) */}
          <div className="order-3 sm:col-span-2 lg:col-span-1 lg:order-1 card-gradient-border card-theme-navy bg-white overflow-hidden flex flex-col lg:h-full lg:min-h-0">
            <button
              type="button"
              onClick={() => setMobileSchoolOpen((o) => !o)}
              aria-expanded={mobileSchoolOpen}
              className="w-full bg-gradient-to-r from-[#0B1F4A] via-[#122D68] to-[#1B428A] text-white px-4 py-2 flex items-center justify-between gap-2.5 shrink-0 border-b-2 border-[#C9A227] sm:pointer-events-none text-left"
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

            <div className="relative flex-1 min-h-0 flex flex-col">
              <div
                tabIndex={0}
                role="region"
                aria-label={lang === 'as' ? 'দ্ৰুত লিংকসমূহৰ তালিকা' : 'Quick Links list'}
                className={`${
                  mobileSchoolOpen ? 'block max-h-[340px]' : 'hidden sm:block'
                } sm:max-h-[300px] lg:max-h-none lg:flex-1 lg:min-h-0 overflow-y-auto custom-gold-scroll pb-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C9A227]`}
              >
                {leftPortalLinks.map((item) => renderPortalRow(item, 'school'))}
              </div>
              {/* Subtle gradient fade indicator at bottom of Quick Links */}
              <div
                aria-hidden="true"
                className={`${
                  mobileSchoolOpen ? 'block' : 'hidden sm:block'
                } pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-white via-white/85 to-transparent`}
              />
            </div>
          </div>

          {/* Centre: Rounded Full-Bleed Photo Slider ONLY (4:3 mobile, equal first-screen height desktop) */}
          <div className="order-1 sm:col-span-2 lg:col-span-1 lg:order-2 flex lg:h-full min-h-0">
            <div
              ref={sliderBoxRef}
              className="relative w-full aspect-[4/3] sm:aspect-[16/9] lg:aspect-auto lg:h-full lg:min-h-0 rounded-2xl overflow-hidden border-[1.5px] border-[#0B1F4A]/30 bg-[#0B1F4A] shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227]"
              tabIndex={slides.length > 1 ? 0 : undefined}
              role={slides.length > 0 ? 'region' : undefined}
              aria-roledescription={slides.length > 0 ? 'carousel' : undefined}
              aria-label={lang === 'as' ? 'চৌহদ ফটো স্লাইডাৰ' : 'Campus photo slider'}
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
              {activeSlide ? (() => {
                const isSampleSvg = isSampleBannerDataUri(activeSlide.src);
                const cleanTitle = stripSampleSuffix(activeSlide.title, isMockMode);
                const cleanCaption = stripSampleSuffix(activeSlide.caption, isMockMode);
                const showSampleTag = isMockMode && activeSlide.isSample;
                const sampleGradients = [
                  'from-[#0B1F4A] via-[#12306E] to-[#1B3A7A]',
                  'from-[#0F3D3E] via-[#0B2A4A] to-[#0B1F4A]',
                  'from-[#1E293B] via-[#13294E] to-[#0B1F4A]',
                ];
                const sampleBg = sampleGradients[safeSlideIdx % sampleGradients.length];

                return (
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
                        {isSampleSvg ? (
                          /* Clean decorative backdrop for mock placeholder slides — prevents duplicate stacked text */
                          <div
                            className={`w-full h-full bg-gradient-to-br ${sampleBg} relative`}
                            aria-hidden="true"
                          >
                            <div className="absolute inset-0 bg-school-lattice opacity-90" />
                            <div className="absolute inset-4 sm:inset-6 rounded-xl border border-[#C9A227]/35 pointer-events-none" />
                          </div>
                        ) : activeSlide.fitMode === 'contain' ? (
                          <>
                            <img
                              src={activeSlide.src}
                              alt=""
                              aria-hidden="true"
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl brightness-[0.42] select-none pointer-events-none"
                            />
                            <img
                              src={activeSlide.src}
                              alt={cleanTitle || cleanCaption || schoolName}
                              referrerPolicy="no-referrer"
                              loading="lazy"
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
                            alt={cleanTitle || cleanCaption || schoolName}
                            referrerPolicy="no-referrer"
                            loading="lazy"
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

                    {/* Single-flow caption block with dark gradient ONLY behind caption */}
                    {(showSampleTag || cleanTitle || cleanCaption) && (
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#06122E]/92 via-[#06122E]/65 to-transparent px-4 sm:px-14 pt-12 pb-8 sm:pb-9 flex flex-col items-start gap-1.5 text-left">
                        {showSampleTag && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded border border-[#C9A227]/70 bg-[#0B1F4A]/80 text-[#F4D67B] text-[10px] font-bold uppercase tracking-[0.14em]">
                            {lang === 'as' ? 'নমুনা প্লেচহ’ল্ডাৰ' : 'SAMPLE PLACEHOLDER'}
                          </span>
                        )}
                        {cleanTitle && (
                          <h2
                            style={{ fontSize: 'clamp(1.1rem, 2.3vw, 2.15rem)' }}
                            className={`font-bold leading-[1.2] text-white line-clamp-2 max-w-3xl drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)] ${
                              lang === 'as' ? 'font-assamese' : 'font-display'
                            }`}
                          >
                            {cleanTitle}
                          </h2>
                        )}
                        {cleanCaption && (
                          <p className="text-xs sm:text-sm leading-snug text-slate-100/95 line-clamp-2 max-w-2xl drop-shadow-[0_1px_5px_rgba(0,0,0,0.65)]">
                            {cleanCaption}
                          </p>
                        )}
                      </div>
                    )}

                    {slides.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={goPrevSlide}
                          aria-label={lang === 'as' ? 'পূৰ্বৰ স্লাইড' : 'Previous slide'}
                          className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-sm text-white flex items-center justify-center transition-colors"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={goNextSlide}
                          aria-label={lang === 'as' ? 'পৰৱৰ্তী স্লাইড' : 'Next slide'}
                          className="absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-sm text-white flex items-center justify-center transition-colors"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>

                        {/* Slide Indicator Dots */}
                        <div
                          className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5"
                          role="tablist"
                          aria-label={lang === 'as' ? 'স্লাইড নিৰ্বাচক' : 'Slide selector'}
                        >
                          {slides.map((s, idx) => (
                            <button
                              key={`dot-${s.id}`}
                              type="button"
                              role="tab"
                              aria-selected={idx === safeSlideIdx}
                              aria-label={lang === 'as' ? `স্লাইড ${idx + 1}` : `Slide ${idx + 1}`}
                              onClick={() => setSlideIdx(idx)}
                              className={`h-2 rounded-full transition-all ${
                                idx === safeSlideIdx
                                  ? 'w-5 bg-[#C9A227]'
                                  : 'w-2 bg-white/50 hover:bg-white/80'
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </>
                );
              })() : (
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
          <div className="order-2 sm:col-span-2 lg:col-span-1 lg:order-3 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col gap-[6px] lg:h-full lg:min-h-0">
            {/* CARD 1 (Top): STUDENT PORTAL (3 cards: New Admission -> Track Admission -> Student Login) */}
            <div className="card-gradient-border card-theme-gold bg-[#F5F8FD] overflow-hidden flex flex-col lg:flex-[1.4] lg:min-h-0 shadow-sm">
              <div className="w-full bg-gradient-to-r from-[#0B1F4A] via-[#163473] to-[#0B1F4A] text-white px-3 py-1.5 flex items-center gap-2 shrink-0 border-b-2 border-[#C9A227]">
                <GraduationCap className="w-4 h-4 text-[#E2BE4B] shrink-0" />
                <h2
                  {...(lang === 'as' ? { lang: 'as' as const } : {})}
                  className={`text-[11.5px] font-bold uppercase tracking-wider ${
                    lang === 'as' ? 'font-assamese leading-snug' : 'leading-none'
                  }`}
                >
                  {lang === 'as' ? 'ছাত্ৰ পৰ্টেল' : 'STUDENT PORTAL'}
                </h2>
              </div>

              <div className="flex flex-col gap-[5px] p-[6px] flex-1 min-h-0 bg-[#F5F8FD]">
                {/* Option 1: New Admission (Primary highlight with gold border & gold icon tile) */}
                <a
                  href="/admission/apply"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/admission/apply');
                  }}
                  className="service-portal-card service-portal-card-primary group flex-1 min-h-[46px] lg:min-h-0 px-2.5 py-1 flex items-center gap-2.5"
                >
                  <span className="service-portal-icon service-portal-icon-gold flex items-center justify-center text-[#0B1F4A] shrink-0">
                    <GraduationCap className="w-4 h-4 xl:w-5 xl:h-5" strokeWidth={2} />
                  </span>

                  <div className="flex-1 min-w-0 flex items-center gap-2">
                    <p
                      {...(lang === 'as' ? { lang: 'as' as const } : {})}
                      className={`text-[14px] xl:text-[15px] font-semibold text-[#0B1F4A] whitespace-nowrap ${
                        lang === 'as'
                          ? 'font-assamese leading-[1.45]'
                          : "font-['Plus_Jakarta_Sans',sans-serif] leading-[1.2]"
                      }`}
                    >
                      {lang === 'as' ? 'নতুন নামভৰ্তি' : 'New Admission'}
                    </p>
                    {studentPortalTileConfig.admItem.isNew !== false && (
                      <span
                        {...(lang === 'as' ? { lang: 'as' as const } : {})}
                        className={`px-1.5 py-[2px] text-[9px] font-bold uppercase tracking-wider bg-red-600 text-white rounded shrink-0 badge-new-pulse leading-tight ${
                          lang === 'as' ? 'font-assamese' : ''
                        }`}
                      >
                        {lang === 'as' ? 'নতুন' : 'NEW'}
                      </span>
                    )}
                  </div>
                </a>

                {/* Option 2: Track Admission (BETWEEN New Admission and Student Login) */}
                <a
                  href={studentPortalTileConfig.trackItem.path || '/admission/track'}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(studentPortalTileConfig.trackItem.path || '/admission/track');
                  }}
                  className="service-portal-card group flex-1 min-h-[46px] lg:min-h-0 px-2.5 py-1 flex items-center gap-2.5"
                >
                  <span className="service-portal-icon flex items-center justify-center text-white shrink-0">
                    <FileSearch className="w-4 h-4 xl:w-5 xl:h-5" strokeWidth={2} />
                  </span>

                  <div className="flex-1 min-w-0">
                    <p
                      {...(lang === 'as' ? { lang: 'as' as const } : {})}
                      className={`text-[14px] xl:text-[15px] font-semibold text-[#0B1F4A] whitespace-nowrap ${
                        lang === 'as'
                          ? 'font-assamese leading-[1.45]'
                          : "font-['Plus_Jakarta_Sans',sans-serif] leading-[1.2]"
                      }`}
                    >
                      {lang === 'as'
                        ? studentPortalTileConfig.trackItem.labelAs || 'আবেদন ট্ৰেক কৰক'
                        : studentPortalTileConfig.trackItem.labelEn || 'Track Admission'}
                    </p>
                    <p
                      {...(lang === 'as' ? { lang: 'as' as const } : {})}
                      className={`portal-card-subtitle text-[11px] xl:text-[11.5px] font-normal text-[#5B6B86] mt-0.5 tracking-[-0.01em] truncate ${
                        lang === 'as'
                          ? 'font-assamese leading-[1.45]'
                          : "font-['Plus_Jakarta_Sans',sans-serif] leading-[1.2]"
                      }`}
                    >
                      {lang === 'as'
                        ? 'অৱস্থা চাওক আৰু ফৰ্ম প্ৰিণ্ট কৰক'
                        : 'Check status and print your form'}
                    </p>
                  </div>
                </a>

                {/* Option 3: Student Login */}
                <a
                  href="/student/login"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/student/login');
                  }}
                  className="service-portal-card group flex-1 min-h-[46px] lg:min-h-0 px-2.5 py-1 flex items-center gap-2.5"
                >
                  <span className="service-portal-icon flex items-center justify-center text-white shrink-0">
                    <Lock className="w-4 h-4 xl:w-5 xl:h-5" strokeWidth={2} />
                  </span>

                  <div className="flex-1 min-w-0">
                    <p
                      {...(lang === 'as' ? { lang: 'as' as const } : {})}
                      className={`text-[14px] xl:text-[15px] font-semibold text-[#0B1F4A] whitespace-nowrap ${
                        lang === 'as'
                          ? 'font-assamese leading-[1.45]'
                          : "font-['Plus_Jakarta_Sans',sans-serif] leading-[1.2]"
                      }`}
                    >
                      {lang === 'as' ? 'ছাত্ৰ লগইন' : 'Student Login'}
                    </p>
                    <p
                      {...(lang === 'as' ? { lang: 'as' as const } : {})}
                      className={`portal-card-subtitle text-[11px] xl:text-[11.5px] font-normal text-[#5B6B86] mt-0.5 tracking-[-0.01em] truncate ${
                        lang === 'as'
                          ? 'font-assamese leading-[1.45]'
                          : "font-['Plus_Jakarta_Sans',sans-serif] leading-[1.2]"
                      }`}
                    >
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
              <div className="w-full bg-gradient-to-r from-[#0B1F4A] via-[#133B7C] to-[#0F766E] text-white px-3 py-1.5 flex items-center gap-2 shrink-0 border-b-2 border-[#14B8A6]">
                <Building2 className="w-4 h-4 text-[#5EEAD4] shrink-0" />
                <h2
                  {...(lang === 'as' ? { lang: 'as' as const } : {})}
                  className={`text-[11.5px] font-bold uppercase tracking-wider ${
                    lang === 'as' ? 'font-assamese leading-snug' : 'leading-none'
                  }`}
                >
                  {lang === 'as' ? 'বিদ্যালয় পৰ্টেল' : 'SCHOOL PORTAL'}
                </h2>
              </div>

              <div className="flex flex-col gap-[5px] p-[6px] flex-1 min-h-0 bg-[#F5F8FD]">
                {/* Option 1: Staff Login */}
                <a
                  href={getErpLoginUrl()}
                  rel="noopener"
                  onClick={(e) => {
                    if (getErpLoginUrl() === '#') {
                      e.preventDefault();
                      notifyErpLoginNotConfigured();
                    }
                  }}
                  className="service-portal-card group flex-1 min-h-[46px] lg:min-h-0 px-2.5 py-1 flex items-center gap-2.5"
                >
                  <span className="service-portal-icon flex items-center justify-center text-white shrink-0">
                    <Shield className="w-4 h-4 xl:w-5 xl:h-5" strokeWidth={2} />
                  </span>

                  <div className="flex-1 min-w-0">
                    <p
                      {...(lang === 'as' ? { lang: 'as' as const } : {})}
                      className={`text-[14px] xl:text-[15px] font-semibold text-[#0B1F4A] whitespace-nowrap ${
                        lang === 'as'
                          ? 'font-assamese leading-[1.45]'
                          : "font-['Plus_Jakarta_Sans',sans-serif] leading-[1.2]"
                      }`}
                    >
                      {lang === 'as' ? 'কৰ্মচাৰী লগইন' : 'Staff Login'}
                    </p>
                    <p
                      {...(lang === 'as' ? { lang: 'as' as const } : {})}
                      className={`portal-card-subtitle text-[11px] xl:text-[11.5px] font-normal text-[#5B6B86] mt-0.5 tracking-[-0.01em] truncate ${
                        lang === 'as'
                          ? 'font-assamese leading-[1.45]'
                          : "font-['Plus_Jakarta_Sans',sans-serif] leading-[1.2]"
                      }`}
                    >
                      {lang === 'as' ? 'প্ৰশাসক / অধ্যক্ষ' : 'Admin / Principal'}
                    </p>
                  </div>
                </a>

                {/* Option 2: Teacher Login */}
                <a
                  href={getErpLoginUrl()}
                  rel="noopener"
                  onClick={(e) => {
                    if (getErpLoginUrl() === '#') {
                      e.preventDefault();
                      notifyErpLoginNotConfigured();
                    }
                  }}
                  className="service-portal-card group flex-1 min-h-[46px] lg:min-h-0 px-2.5 py-1 flex items-center gap-2.5"
                >
                  <span className="service-portal-icon flex items-center justify-center text-white shrink-0">
                    <UserCheck className="w-4 h-4 xl:w-5 xl:h-5" strokeWidth={2} />
                  </span>

                  <div className="flex-1 min-w-0">
                    <p
                      {...(lang === 'as' ? { lang: 'as' as const } : {})}
                      className={`text-[14px] xl:text-[15px] font-semibold text-[#0B1F4A] whitespace-nowrap ${
                        lang === 'as'
                          ? 'font-assamese leading-[1.45]'
                          : "font-['Plus_Jakarta_Sans',sans-serif] leading-[1.2]"
                      }`}
                    >
                      {lang === 'as' ? 'শিক্ষক লগইন' : 'Teacher Login'}
                    </p>
                    <p
                      {...(lang === 'as' ? { lang: 'as' as const } : {})}
                      className={`portal-card-subtitle text-[11px] xl:text-[11.5px] font-normal text-[#5B6B86] mt-0.5 tracking-[-0.01em] truncate ${
                        lang === 'as'
                          ? 'font-assamese leading-[1.45]'
                          : "font-['Plus_Jakarta_Sans',sans-serif] leading-[1.2]"
                      }`}
                    >
                      {lang === 'as' ? 'শিক্ষক আৰু শ্ৰেণী পৰ্টেল' : 'Faculty and class portal'}
                    </p>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <WelcomeBanner schoolInfo={apiSchoolInfo} />

      {/* 5. MAIN CONTENT AREA — Balanced 12-Column Grid (Left 8: Glimpses, Achievement, News & Events | Right 4: Notifications, Upcoming Holidays & Events) */}
      <section className="w-full px-[10px] sm:px-[12px] lg:px-[16px] pb-0">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[14px] items-stretch">
          {/* LEFT COLUMN (8 cols): Glimpses, Achievement, News & Events stacked */}
          {hasAnyLeftMainSection && (
            <div className="lg:col-span-8 flex flex-col gap-4 min-w-0">
              {/* 5a. GLIMPSES (Indigo Theme) */}
              {showGlimpses &&
                (hasGlimpses ? (
                  <SectionReveal>
                    <div className="card-gradient-border card-theme-indigo bg-white overflow-hidden">
                    <div className="h-[3px] bg-gradient-to-r from-[#3730A3] via-[#6366F1] to-[#C9A227]" />
                    <div className="p-5 sm:p-6 space-y-4">
                      <SectionHeading title={t.homeLayout.glimpsesTitle} accent="indigo" />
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
                    </div>
                    </div>
                  </SectionReveal>
                ) : (
                  <SectionReveal>
                    <CompactEmptySectionCard
                      title={t.homeLayout.glimpsesTitle}
                      message={t.homeLayout.glimpsesEmpty}
                      accent="indigo"
                      barClass="bg-gradient-to-r from-[#3730A3] via-[#6366F1] to-[#C9A227]"
                      icon={<Video className="w-4 h-4 text-[#4338CA]" />}
                    />
                  </SectionReveal>
                ))}

              {/* 5b. ACHIEVEMENT (Gold Theme) */}
              {showAchievements &&
                (hasAchievements ? (
                  <SectionReveal>
                    <div className="card-gradient-border card-theme-gold bg-white overflow-hidden">
                    <div className="h-[3px] bg-gradient-to-r from-[#B48214] via-[#E0B941] to-[#0B1F4A]" />
                    <div className="p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <SectionHeading title={t.homeLayout.achievementTitle} accent="gold" />

                        <div className="flex items-center gap-2.5">
                          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F7FB] border border-[#C9A227]/35">
                            {achievementSessions.map((ses) => (
                              <button
                                key={ses}
                                type="button"
                                onClick={() => setActiveSession(ses)}
                                className={`px-2.5 py-1 text-xs font-semibold rounded-lg font-mono-tabular transition-colors ${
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
                                aria-label={lang === 'as' ? 'পূৰ্বৰ কৃতিত্বসমূহ' : 'Previous achievements'}
                                className="btn-pro btn-pro-outline w-8 h-8 !rounded-full"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setAchOffset((o) => (o + 3 < achievements.length ? o + 1 : 0))
                                }
                                aria-label={lang === 'as' ? 'পৰৱৰ্তী কৃতিত্বসমূহ' : 'Next achievements'}
                                className="btn-pro btn-pro-outline w-8 h-8 !rounded-full"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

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
                                loading="lazy"
                                decoding="async"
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
                    </div>
                    </div>
                  </SectionReveal>
                ) : (
                  <SectionReveal>
                    <CompactEmptySectionCard
                      title={t.homeLayout.achievementTitle}
                      message={t.homeLayout.achievementEmpty}
                      accent="gold"
                      barClass="bg-gradient-to-r from-[#B48214] via-[#E0B941] to-[#0B1F4A]"
                      icon={<Award className="w-4 h-4 text-[#9A7A16]" />}
                    />
                  </SectionReveal>
                ))}

              {/* 5c. NEWS & EVENTS (Gold Theme) */}
              {showNewsEvents &&
                (hasNewsEvents ? (
                  <SectionReveal className="flex-1 flex flex-col">
                    <div
                      id="news-events"
                      className="scroll-mt-16 card-gradient-border card-theme-gold bg-white overflow-hidden flex-1 flex flex-col"
                    >
                    <div className="h-[3px] bg-gradient-to-r from-[#B48214] via-[#E0B941] to-[#0B1F4A]" />
                    <div className="p-5 sm:p-6 flex-1 flex flex-col gap-4">
                      <div className="flex items-center justify-between gap-4">
                        <SectionHeading title={t.homeLayout.newsEventsTitle} accent="gold" />
                        {newsEvents.length > 2 && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEventOffset((o) => Math.max(0, o - 1))}
                              aria-label={lang === 'as' ? 'পূৰ্বৰ বাতৰি' : 'Previous news'}
                              className="btn-pro btn-pro-outline w-8 h-8 !rounded-full"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEventOffset((o) => (o + 2 < newsEvents.length ? o + 1 : 0))
                              }
                              aria-label={lang === 'as' ? 'পৰৱৰ্তী বাতৰি' : 'Next news'}
                              className="btn-pro btn-pro-outline w-8 h-8 !rounded-full"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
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
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            ) : null}
                            <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                              <div>
                                <p className="font-mono-tabular text-[11px] text-slate-500">
                                  {ev.date}
                                </p>
                                <p className="font-display text-sm font-semibold text-[#0B1F4A] mt-0.5 line-clamp-2">
                                  {stripSampleSuffix(
                                    lang === 'as' ? ev.titleAs || ev.titleEn : ev.titleEn,
                                    isMockMode
                                  )}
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
                    </div>
                    </div>
                  </SectionReveal>
                ) : (
                  <SectionReveal>
                    <CompactEmptySectionCard
                      id="news-events"
                      title={t.homeLayout.newsEventsTitle}
                      message={t.homeLayout.newsEventsEmpty}
                      accent="gold"
                      barClass="bg-gradient-to-r from-[#B48214] via-[#E0B941] to-[#0B1F4A]"
                      icon={<FileText className="w-4 h-4 text-[#9A7A16]" />}
                    />
                  </SectionReveal>
                ))}

              {/* When all 3 left sections are empty compact cards in mock mode, pull a clean quick-browse card to keep columns balanced */}
              {!hasGlimpses && !hasAchievements && !hasNewsEvents && (
                <div className="hidden lg:grid lg:grid-cols-2 gap-4 flex-1">
                  <button
                    type="button"
                    onClick={() => navigate('/gallery')}
                    className="card-gradient-border card-theme-indigo bg-white p-5 text-left flex flex-col justify-between gap-3 hover:bg-[#F8FAFF] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="w-10 h-10 rounded-xl bg-indigo-50 text-[#3730A3] flex items-center justify-center">
                        <ImageIcon className="w-5 h-5" />
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </div>
                    <div>
                      <p className="font-display text-base font-semibold text-[#0B1F4A]">
                        {lang === 'as' ? 'ফটো গেলেৰী' : 'Photo Gallery'}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                        {lang === 'as'
                          ? 'বিদ্যালয়ৰ অনুষ্ঠান আৰু চৌহদৰ এলবাম চাওক'
                          : 'Browse published campus albums and school events'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/academic-calendar')}
                    className="card-gradient-border card-theme-teal bg-white p-5 text-left flex flex-col justify-between gap-3 hover:bg-[#F2FBF9] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="w-10 h-10 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center">
                        <Calendar className="w-5 h-5" />
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </div>
                    <div>
                      <p className="font-display text-base font-semibold text-[#0B1F4A]">
                        {lang === 'as' ? 'শৈক্ষিক পঞ্জিকা আৰু বন্ধ' : 'Academic Calendar & Holidays'}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                        {lang === 'as'
                          ? 'মাহিলী আৰু বাৰ্ষিক শৈক্ষিক সূচী চাওক'
                          : 'View month, year, and list schedule of exams and holidays'}
                      </p>
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* RIGHT COLUMN (4 cols, or 12-col 2-up if all left sections hidden): NOTIFICATIONS + UPCOMING HOLIDAYS & EVENTS */}
          <aside
            className={
              hasAnyLeftMainSection
                ? 'lg:col-span-4 flex flex-col gap-4 min-w-0'
                : 'lg:col-span-12 grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0'
            }
          >
            {/* NOTIFICATIONS (Orange Accent Theme) */}
            <SectionReveal className="flex flex-col flex-1">
              <div className="card-gradient-border card-theme-orange bg-white overflow-hidden flex flex-col flex-1">
              <div className="h-[3px] bg-gradient-to-r from-[#C2410C] via-[#F97316] to-[#C9A227]" />
              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <SectionHeading title={t.homeLayout.notificationsTitle} accent="orange" />

                  {allNotices.length > 0 ? (
                    <div className="divide-y divide-slate-100 max-h-[270px] overflow-y-auto custom-gold-scroll pr-1">
                      {allNotices.slice(0, 5).map((n) => {
                        const { day, month } = parseDayMonth(n.date);
                        const noticeTitle = stripSampleSuffix(
                          lang === 'as' ? n.titleAs || n.titleEn : n.titleEn,
                          isMockMode
                        );
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => navigate(n.detailPath || '/notices')}
                            className="group w-full py-2 flex items-start gap-2.5 text-left hover:bg-[#FFF7ED]/70 rounded-xl px-1.5 transition-colors"
                          >
                            <div className="w-10 rounded-lg bg-gradient-to-br from-[#0B1F4A] to-[#1B428A] text-white text-center py-1 shrink-0 shadow-xs">
                              <p className="font-mono-tabular text-xs font-bold leading-none">
                                {day}
                              </p>
                              <p className="text-[9px] font-semibold text-[#E6D399] mt-0.5">
                                {month}
                              </p>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start gap-1.5">
                                <p className="text-sm font-semibold text-[#0B1F4A] group-hover:text-[#C2410C] line-clamp-2 leading-snug flex-1 transition-colors">
                                  {noticeTitle}
                                </p>
                                {n.isNew && (
                                  <span
                                    {...(lang === 'as' ? { lang: 'as' as const } : {})}
                                    className={`px-1.5 py-0.5 text-[9px] font-bold uppercase bg-red-600 text-white rounded shrink-0 badge-new-pulse ${
                                      lang === 'as' ? 'font-assamese' : ''
                                    }`}
                                  >
                                    {lang === 'as' ? 'নতুন' : 'NEW'}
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
                    <p className="text-sm text-slate-500 py-3">{t.homeLayout.notificationsEmpty}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/notices')}
                  className="btn-pro btn-pro-navy w-full py-2 text-xs uppercase tracking-wider group"
                >
                  <span>{t.homeLayout.viewAllNotifications}</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
              </div>
              </div>
            </SectionReveal>

            {/* UPCOMING HOLIDAYS & EVENTS (Next 5, showOnWebsite = true) */}
            <SectionReveal className="flex flex-col flex-1">
              <div className="card-gradient-border card-theme-teal bg-white overflow-hidden flex flex-col flex-1">
              <div className="h-[3px] bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#C9A227]" />
              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <SectionHeading
                    title={
                      lang === 'as'
                        ? 'আগন্তুক বন্ধ আৰু অনুষ্ঠান'
                        : 'Upcoming Holidays & Events'
                    }
                    accent="teal"
                  />

                  {upcomingCalendarEvents.length > 0 ? (
                    <ul className="divide-y divide-slate-100 max-h-[260px] overflow-y-auto custom-gold-scroll pr-1">
                      {upcomingCalendarEvents.map((ev) => {
                        const { day, month } = parseDayMonth(ev.date);
                        const st = EVENT_TYPE_STYLES[ev.type];
                        const eventTitle = stripSampleSuffix(ev.title, isMockMode);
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
                              className="group w-full py-2 px-1.5 flex items-start gap-2.5 text-left rounded-xl hover:bg-[#F0FDFA] transition-colors"
                            >
                              <div className="w-10 rounded-lg bg-gradient-to-br from-[#0F766E] to-[#0B1F4A] text-white text-center py-1 shrink-0 shadow-xs">
                                <p className="font-mono-tabular text-xs font-bold leading-none">
                                  {day}
                                </p>
                                <p className="text-[9px] font-semibold text-[#E6D399] mt-0.5">
                                  {month}
                                </p>
                              </div>
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <p className="text-sm font-semibold text-[#0B1F4A] group-hover:text-[#0F766E] line-clamp-1 leading-snug transition-colors">
                                  {eventTitle}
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
                    <p className="text-sm text-slate-500 py-3">
                      {lang === 'as'
                        ? 'কোনো আগন্তুক অনুষ্ঠান নাই'
                        : 'No upcoming holidays or events'}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/academic-calendar')}
                  className="btn-pro btn-pro-navy w-full py-2 text-xs uppercase tracking-wider group"
                >
                  <span>
                    {lang === 'as' ? 'সম্পূৰ্ণ পঞ্জিকা চাওক' : 'Open Academic Calendar'}
                  </span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
              </div>
              </div>
            </SectionReveal>
          </aside>
        </div>
      </section>

      <SectionDivider />

      {/* 6. TWO-COLUMN ROW (Principal's Desk + Video Gallery) */}
      <section className="w-full px-[10px] sm:px-[12px] lg:px-[16px] pb-0">
        <div
          className={`grid grid-cols-1 ${
            showVideoGallery ? 'lg:grid-cols-2' : ''
          } gap-[14px] items-stretch`}
        >
          {/* PRINCIPAL'S DESK (Navy/Blue Theme) */}
          <SectionReveal className="flex flex-col">
            <div
              id="principals-desk"
              className="scroll-mt-16 card-gradient-border card-theme-navy bg-white overflow-hidden flex flex-col flex-1"
            >
            <div className="h-[3px] bg-gradient-to-r from-[#0B1F4A] via-[#2563EB] to-[#C9A227]" />
            <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <SectionHeading title={t.homeLayout.principalsDeskTitle} accent="navy" />

                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-6">
                  {/* Left (Top on mobile): 4:5 Portrait Frame + Name & Designation below */}
                  <div className="flex flex-col items-center shrink-0 w-full sm:w-[136px]">
                    <div className="group/photo relative w-[120px] aspect-[4/5] rounded-xl p-[3px] bg-gradient-to-br from-[#F6DF92] via-[#C9A227] to-[#9A7A16] ring-1 ring-[#0B1F4A]/25 shadow-[0_10px_24px_-10px_rgba(11,31,74,0.28)] shrink-0">
                      <div className="relative w-full h-full rounded-[9px] overflow-hidden bg-[#F4F7FB]">
                        {principalPhoto && !principalImgError ? (
                          <>
                            <img
                              src={principalPhoto}
                              alt={principalName || t.homeLayout.principalsDeskTitle}
                              loading="lazy"
                              decoding="async"
                              width={120}
                              height={150}
                              referrerPolicy="no-referrer"
                              onError={() => setPrincipalImgError(true)}
                              className="principal-photo-img w-full h-full object-cover object-top"
                            />
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 bg-[#0B1F4A]/[0.06] ring-1 ring-inset ring-[#0B1F4A]/15 rounded-[9px]"
                            />
                          </>
                        ) : (
                          <div
                            aria-hidden="true"
                            className="w-full h-full bg-gradient-to-br from-[#0B1F4A] via-[#173A7A] to-[#0F766E] text-[#F4D67B] flex items-center justify-center ring-1 ring-inset ring-[#0B1F4A]/20 rounded-[9px]"
                          >
                            {principalInitials ? (
                              <span className="font-display text-2xl sm:text-3xl font-bold tracking-wide">
                                {principalInitials}
                              </span>
                            ) : (
                              <UserCheck className="w-9 h-9 text-[#F4D67B]" />
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {(principalName || principalDesignation) && (
                      <div className="mt-2.5 text-center w-full space-y-0.5">
                        {principalName && (
                          <p className="text-[16px] font-bold text-[#0B1F4A] leading-snug break-words">
                            {principalName}
                          </p>
                        )}
                        {principalDesignation && (
                          <p
                            {...(lang === 'as' ? { lang: 'as' as const } : {})}
                            className={`text-[13px] font-semibold text-[#9A7A16] leading-snug ${
                              lang === 'as' ? 'font-assamese' : ''
                            }`}
                          >
                            {principalDesignation}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Right (Below on mobile): Gold Quote Icon + Message (hidden when empty) */}
                  {principalMsg && (
                    <div className="flex-1 min-w-0 w-full flex flex-col justify-center text-left">
                      <Quote
                        className="w-5 h-5 text-[#C9A227] mb-2 shrink-0"
                        aria-hidden="true"
                      />
                      <p
                        {...(isPrincipalMsgAs ? { lang: 'as' as const } : {})}
                        className={`text-[15px] sm:text-base leading-[1.7] text-slate-700 line-clamp-6 ${
                          isPrincipalMsgAs ? 'font-assamese' : ''
                        }`}
                      >
                        {principalMsg}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-1">
                <a
                  href="/about#principal"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/about#principal');
                  }}
                  className="btn-pro btn-pro-outline px-5 py-2 text-xs uppercase tracking-wider group"
                >
                  <span>{t.homeLayout.knowMore}</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </a>
              </div>
            </div>
            </div>
          </SectionReveal>

          {/* VIDEO GALLERY (Rose/Magenta Accent Theme) */}
          {showVideoGallery &&
            (hasVideoGallery ? (
              <SectionReveal className="flex flex-col">
                <div
                  id="video-gallery"
                  className="scroll-mt-16 card-gradient-border card-theme-rose bg-white overflow-hidden flex flex-col flex-1"
                >
                <div className="h-[3px] bg-gradient-to-r from-[#9F1239] via-[#E11D48] to-[#C9A227]" />
                <div className="p-5 sm:p-6 flex-1 flex flex-col gap-4">
                  <SectionHeading title={t.homeLayout.videoGalleryTitle} accent="rose" />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                          className="group text-left space-y-2"
                        >
                          <div className="relative aspect-video rounded-xl overflow-hidden bg-[#0B1F4A] border-[1.5px] border-[#E11D48]/30 group-hover:border-[#E11D48]/65 transition-colors">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={lang === 'as' ? vid.titleAs || vid.titleEn : vid.titleEn}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <div className="w-full h-full bg-school-lattice" />
                            )}
                            <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                              <span className="w-10 h-10 rounded-full bg-gradient-to-br from-[#E2BE4B] to-[#B38A16] text-[#071535] flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                                <Play className="w-4 h-4 fill-current ml-0.5" />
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
                </div>
                </div>
              </SectionReveal>
            ) : (
              <SectionReveal className="lg:self-start">
                <div
                  id="video-gallery"
                  className="scroll-mt-16 card-gradient-border card-theme-rose bg-white overflow-hidden max-h-[120px] flex flex-col justify-center"
                >
                <div className="h-[3px] shrink-0 bg-gradient-to-r from-[#9F1239] via-[#E11D48] to-[#C9A227]" />
                <div className="px-5 py-4 flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-[#9F1239] flex items-center justify-center shrink-0">
                    <Video className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-sm sm:text-base font-semibold text-[#0B1F4A] truncate">
                      {t.homeLayout.videoGalleryTitle}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 truncate mt-0.5">
                      {t.homeLayout.videoGalleryEmpty}
                    </p>
                  </div>
                </div>
                </div>
              </SectionReveal>
            ))}
        </div>
      </section>

      <SectionDivider />

      {/* 8. IMPORTANT LINKS (Teal Theme) */}
      <section id="important-links" className="w-full px-[10px] sm:px-[12px] lg:px-[16px] pb-10">
        <SectionReveal>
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
        </SectionReveal>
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
                  {lang === 'as' ? 'ভিডিঅ’ লিংক খোলক' : 'Open video link'}
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
