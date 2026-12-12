import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Bus,
  ChevronRight,
  Compass,
  Eye,
  GraduationCap,
  Home,
  Layers,
  Phone,
  Quote,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { pickLang } from '../i18n/translations';
import { SCHOOL_LOGO } from '../config/branding';
import {
  ABOUT_CONTENT,
  type AboutContentConfig,
  type AboutFacilityConfig,
  type BilingualText,
} from '../config/aboutContent';
import { ContentPageHero, usePageMeta } from './PageMetaAndBreadcrumb';
import { SectionDivider } from './SectionDivider';
import {
  getAboutContent,
  getAdmissionConfig,
  getSchoolInfo,
  type SchoolInfoRecord,
} from '../services/api';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function stripSamplePrefix(value: string): string {
  return value.replace(/^\s*\[(Sample|নমুনা)\]\s*/i, '').trim();
}

function getInitials(name: string): string {
  const clean = name.replace(/\(.*?\)/g, '').trim();
  if (!clean) return 'PR';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

function resolveFacilityIcon(iconName: AboutFacilityConfig['icon'] | string): React.ReactNode {
  const cls = 'w-5 h-5';
  switch (iconName) {
    case 'BookOpen':
      return <BookOpen className={cls} aria-hidden="true" />;
    case 'Bus':
      return <Bus className={cls} aria-hidden="true" />;
    case 'Building2':
      return <Building2 className={cls} aria-hidden="true" />;
    case 'Compass':
      return <Compass className={cls} aria-hidden="true" />;
    case 'Trophy':
      return <Trophy className={cls} aria-hidden="true" />;
    case 'ShieldCheck':
      return <ShieldCheck className={cls} aria-hidden="true" />;
    default:
      return <Sparkles className={cls} aria-hidden="true" />;
  }
}

const FACILITY_PASTEL_THEMES: Record<
  AboutFacilityConfig['colorTheme'],
  {
    card: string;
    topBar: string;
    chip: string;
  }
> = {
  blue: {
    card: 'bg-gradient-to-br from-[#F0F7FF] via-white to-[#E6F0FF] border-blue-200/85 hover:border-blue-300',
    topBar: 'bg-gradient-to-r from-[#1D4ED8] to-[#3B82F6]',
    chip: 'bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-blue-500/25',
  },
  teal: {
    card: 'bg-gradient-to-br from-[#EFFCFA] via-white to-[#E1F7F3] border-teal-200/85 hover:border-teal-300',
    topBar: 'bg-gradient-to-r from-[#0F766E] to-[#14B8A6]',
    chip: 'bg-gradient-to-br from-teal-600 to-cyan-700 text-white shadow-teal-500/25',
  },
  amber: {
    card: 'bg-gradient-to-br from-[#FFFDF2] via-white to-[#FEF3D1] border-amber-200/90 hover:border-amber-300',
    topBar: 'bg-gradient-to-r from-[#B48214] to-[#E2BE4B]',
    chip: 'bg-gradient-to-br from-amber-500 to-[#A6780E] text-white shadow-amber-500/25',
  },
  emerald: {
    card: 'bg-gradient-to-br from-[#F0FDF7] via-white to-[#DCFCEB] border-emerald-200/85 hover:border-emerald-300',
    topBar: 'bg-gradient-to-r from-[#047857] to-[#10B981]',
    chip: 'bg-gradient-to-br from-emerald-600 to-green-700 text-white shadow-emerald-500/25',
  },
  violet: {
    card: 'bg-gradient-to-br from-[#F6F3FF] via-white to-[#ECE5FF] border-violet-200/85 hover:border-violet-300',
    topBar: 'bg-gradient-to-r from-[#6D28D9] to-[#8B5CF6]',
    chip: 'bg-gradient-to-br from-violet-600 to-purple-700 text-white shadow-violet-500/25',
  },
  rose: {
    card: 'bg-gradient-to-br from-[#FFF4F6] via-white to-[#FFE4EA] border-rose-200/85 hover:border-rose-300',
    topBar: 'bg-gradient-to-r from-[#BE123C] to-[#F43F5E]',
    chip: 'bg-gradient-to-br from-rose-600 to-pink-600 text-white shadow-rose-500/25',
  },
};

function AnimatedNumber({ target }: { target: number }) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const [displayNum, setDisplayNum] = useState<number>(target);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    setDisplayNum(target);
    if (!Number.isFinite(target) || target <= 0) return;
    if (prefersReducedMotion()) {
      hasAnimatedRef.current = true;
      return;
    }

    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    let rafId = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !hasAnimatedRef.current) {
            hasAnimatedRef.current = true;
            observer.disconnect();
            const startVal = target >= 1900 ? Math.max(target - 24, 1990) : 0;
            const duration = 550;
            const startTime = performance.now();

            const tick = (now: number) => {
              const elapsed = now - startTime;
              const progress = Math.min(elapsed / duration, 1);
              const eased = 1 - Math.pow(1 - progress, 3);
              const current = Math.round(startVal + (target - startVal) * eased);
              setDisplayNum(current);
              if (progress < 1) {
                rafId = window.requestAnimationFrame(tick);
              }
            };
            setDisplayNum(startVal);
            rafId = window.requestAnimationFrame(tick);
            break;
          }
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [target]);

  return (
    <span ref={containerRef} className="tabular-nums">
      {displayNum}
    </span>
  );
}

function ScrollFadeItem({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [hidden, setHidden] = useState(false);
  const [visible, setVisible] = useState(true);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      setHidden(false);
      setVisible(true);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight - 16) {
      setHidden(false);
      setVisible(true);
      return;
    }
    setHidden(true);
    setVisible(false);
  }, []);

  useEffect(() => {
    if (!hidden || visible) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -16px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hidden, visible]);

  const animClass = hidden
    ? `about-reveal ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3.5'}`
    : '';

  return (
    <div ref={ref} className={`${animClass} ${className}`.trim()}>
      {children}
    </div>
  );
}

function pickSingle(text: BilingualText, lang: 'en' | 'as') {
  const value = pickLang(text, lang);
  const en = text.en.trim();
  const as = text.as.trim();
  const isAs = lang === 'as' ? Boolean(as) : !en && Boolean(as);
  return { text: value, isAs };
}

function SectionHeadingBlock({
  eyebrow,
  heading,
  lang,
  centered = false,
}: {
  eyebrow: BilingualText;
  heading: BilingualText;
  lang: 'en' | 'as';
  centered?: boolean;
}) {
  const eyebrowVal = pickSingle(eyebrow, lang);
  const headingVal = pickSingle(heading, lang);

  return (
    <div className={`space-y-1.5 ${centered ? 'text-center max-w-2xl mx-auto' : ''}`}>
      <p
        {...(eyebrowVal.isAs ? { lang: 'as' as const } : {})}
        className={`text-sm font-bold uppercase tracking-wider text-[#9A7A16] ${
          eyebrowVal.isAs ? 'font-assamese leading-[1.7]' : ''
        }`}
      >
        {eyebrowVal.text}
      </p>
      <h2
        {...(headingVal.isAs ? { lang: 'as' as const } : {})}
        className={`font-display text-2xl sm:text-3xl font-bold text-[#0B1F4A] ${
          headingVal.isAs ? 'font-assamese leading-[1.55]' : ''
        }`}
      >
        {headingVal.text}
      </h2>
    </div>
  );
}

function CardTitleBlock({
  title,
  lang,
  asTag = 'h3',
  className = 'font-display text-lg font-bold text-[#0B1F4A]',
}: {
  title: BilingualText;
  lang: 'en' | 'as';
  asTag?: 'h2' | 'h3';
  className?: string;
}) {
  const titleVal = pickSingle(title, lang);
  const Tag = asTag;
  return (
    <div className="min-w-0">
      <Tag
        {...(titleVal.isAs ? { lang: 'as' as const } : {})}
        className={`${className} ${titleVal.isAs ? 'font-assamese leading-[1.6]' : ''} break-words`}
      >
        {titleVal.text}
      </Tag>
    </div>
  );
}

function ParagraphBlock({
  text,
  lang,
  variant = 'light',
}: {
  text: BilingualText;
  lang: 'en' | 'as';
  variant?: 'light' | 'dark';
}) {
  const textVal = pickSingle(text, lang);
  const tone = variant === 'dark' ? 'text-slate-100' : 'text-slate-700';

  return (
    <p
      {...(textVal.isAs ? { lang: 'as' as const } : {})}
      className={`text-[15px] sm:text-base leading-[1.7] ${tone} ${
        textVal.isAs ? 'font-assamese' : ''
      }`}
    >
      {textVal.text}
    </p>
  );
}

export function AboutSchoolView() {
  const { lang, navigate } = useApp();

  const [school, setSchool] = useState<SchoolInfoRecord | null>(null);
  const [about, setAbout] = useState<AboutContentConfig>(ABOUT_CONTENT);
  const [admissionsOpen, setAdmissionsOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [overviewImgFailed, setOverviewImgFailed] = useState(false);
  const [principalImgFailed, setPrincipalImgFailed] = useState(false);
  const [principalExpanded, setPrincipalExpanded] = useState(false);
  const [canExpandPrincipal, setCanExpandPrincipal] = useState(false);
  const principalTextRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      getSchoolInfo().catch(() => null),
      getAboutContent().catch(() => ABOUT_CONTENT),
      getAdmissionConfig().catch(() => null),
    ])
      .then(([info, aboutCfg, admConfig]) => {
        if (!active) return;
        setSchool(info);
        setAbout(aboutCfg || ABOUT_CONTENT);
        const openFromConfig = admConfig ? admConfig.status === 'Open' : undefined;
        setAdmissionsOpen(
          openFromConfig !== undefined
            ? openFromConfig
            : Boolean(info?.admissionsOpen)
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const displayNameEn = school?.schoolNameEn?.trim() || '';
  const displayNameAs = school?.schoolNameAs?.trim() || displayNameEn;
  const displayAddressEn = school?.addressEn?.trim() || '';
  const displayAddressAs = school?.addressAs?.trim() || displayAddressEn;

  const titleSuffix =
    lang === 'as' ? about.meta.titleSuffix.as : about.meta.titleSuffix.en;
  const metaSchoolName = lang === 'as' ? displayNameAs : displayNameEn;
  const metaAddress = lang === 'as' ? displayAddressAs : displayAddressEn;

  usePageMeta(
    metaSchoolName ? `${titleSuffix} — ${metaSchoolName}` : titleSuffix,
    lang === 'as'
      ? metaAddress
        ? `${metaSchoolName}, ${metaAddress}-ৰ প্ৰতিষ্ঠানিক পৰিচয়, ইতিহাস, দৃষ্টিভংগী, লক্ষ্য, সা-সুবিধা আৰু চৰকাৰী তথ্য।`
        : `${metaSchoolName || 'আমাৰ বিদ্যালয়'}-ৰ প্ৰতিষ্ঠানিক পৰিচয়, ইতিহাস, দৃষ্টিভংগী, লক্ষ্য আৰু সা-সুবিধা।`
      : metaAddress
        ? `Institutional profile, history, vision, mission, facilities, and official credentials of ${metaSchoolName}, ${metaAddress}.`
        : `Institutional profile, history, vision, mission, facilities, and official credentials of ${metaSchoolName || 'our school'}.`
  );

  const principalMsgEn = stripSamplePrefix(school?.principal?.message || '');
  const principalMsgAs = stripSamplePrefix(school?.principal?.messageAs || '');
  const principalMsgText: BilingualText = useMemo(
    () => ({ en: principalMsgEn, as: principalMsgAs }),
    [principalMsgEn, principalMsgAs]
  );
  const principalMsgVal = useMemo(
    () => pickSingle(principalMsgText, lang),
    [principalMsgText, lang]
  );

  useEffect(() => {
    setPrincipalExpanded(false);
  }, [lang, principalMsgVal.text]);

  useEffect(() => {
    setPrincipalImgFailed(false);
  }, [school?.principal?.photo, school?.principal?.photoUrl]);

  useEffect(() => {
    if (loading || typeof window === 'undefined') return;
    if (window.location.hash === '#principal') {
      const el = document.getElementById('principal');
      if (el) {
        window.setTimeout(() => {
          el.scrollIntoView({
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            block: 'start',
          });
        }, 60);
      }
    }
  }, [loading]);

  useLayoutEffect(() => {
    const el = principalTextRef.current;
    if (!el || principalExpanded) return;
    const measure = () => {
      setCanExpandPrincipal(el.scrollHeight > el.clientHeight + 2);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [principalMsgVal.text, principalExpanded]);

  const langAttrs = lang === 'as' ? { lang: 'as' as const } : {};

  if (loading) {
    return (
      <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
        <ContentPageHero
          title={lang === 'as' ? about.hero.title.as : about.hero.title.en}
          breadcrumbs={[
            {
              label:
                lang === 'as'
                  ? about.hero.breadcrumbCurrent.as
                  : about.hero.breadcrumbCurrent.en,
            },
          ]}
        />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <div className="w-9 h-9 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
          </div>
        </div>
      </div>
    );
  }

  if (!school) {
    return (
      <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
        <ContentPageHero
          title={lang === 'as' ? about.hero.title.as : about.hero.title.en}
          breadcrumbs={[
            {
              label:
                lang === 'as'
                  ? about.hero.breadcrumbCurrent.as
                  : about.hero.breadcrumbCurrent.en,
            },
          ]}
        />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-600">
            <ParagraphBlock
              text={{
                en: 'School profile information is currently unavailable.',
                as: 'বৰ্তমান বিদ্যালয়ৰ তথ্য উপলব্ধ নহয়।',
              }}
              lang={lang}
            />
          </div>
        </div>
      </div>
    );
  }

  const heroTitleVal = pickSingle(about.hero.title, lang);
  const heroIdentityEn = [displayNameEn, displayAddressEn].filter(Boolean).join(' · ');
  const heroIdentityAs = [displayNameAs, displayAddressAs].filter(Boolean).join(' · ');
  const heroIdentityVal = pickSingle(
    { en: heroIdentityEn, as: heroIdentityAs },
    lang
  );

  const statCards = [
    {
      id: 'established',
      label: about.stats.labels.established,
      numericValue: about.stats.establishedYear,
      textValue: null as BilingualText | null,
      icon: <Compass className="w-5 h-5" aria-hidden="true" />,
      chipGradient: 'bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-blue-500/25',
      topBorder: 'border-t-blue-600',
      spanClass: '',
    },
    {
      id: 'students',
      label: about.stats.labels.students,
      numericValue: about.stats.studentCount,
      textValue: null as BilingualText | null,
      icon: <Users className="w-5 h-5" aria-hidden="true" />,
      chipGradient: 'bg-gradient-to-br from-emerald-500 to-teal-700 text-white shadow-emerald-500/25',
      topBorder: 'border-t-emerald-600',
      spanClass: '',
    },
    {
      id: 'teachers',
      label: about.stats.labels.teachers,
      numericValue: about.stats.teacherCount,
      textValue: null as BilingualText | null,
      icon: <UserCheck className="w-5 h-5" aria-hidden="true" />,
      chipGradient: 'bg-gradient-to-br from-amber-400 to-[#B8860B] text-white shadow-amber-500/25',
      topBorder: 'border-t-[#C9A227]',
      spanClass: '',
    },
    {
      id: 'classes',
      label: about.stats.labels.classes,
      numericValue: null as number | null,
      textValue: about.stats.classRange,
      icon: <Layers className="w-5 h-5" aria-hidden="true" />,
      chipGradient: 'bg-gradient-to-br from-violet-500 to-purple-700 text-white shadow-violet-500/25',
      topBorder: 'border-t-violet-600',
      spanClass: '',
    },
    {
      id: 'streams',
      label: about.stats.labels.streams,
      numericValue: null as number | null,
      textValue: about.stats.streams,
      icon: <GraduationCap className="w-5 h-5" aria-hidden="true" />,
      chipGradient: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-rose-500/25',
      topBorder: 'border-t-rose-500',
      spanClass: 'col-span-2 sm:col-span-1',
    },
  ];

  const overviewPhoto = (
    about.overview.photoUrl ||
    school.overviewPhotoUrl ||
    ''
  ).trim();
  const hasOverview = Boolean(
    about.overview.text.en.trim() || about.overview.text.as.trim()
  );

  const hasVision = Boolean(
    about.visionMission.vision.text.en.trim() || about.visionMission.vision.text.as.trim()
  );
  const hasMission = Boolean(
    about.visionMission.mission.text.en.trim() ||
      about.visionMission.mission.text.as.trim()
  );
  const hasVisionMission = hasVision || hasMission;

  const historyItems = about.history.items.filter(
    (item) =>
      Boolean(item.year?.trim()) &&
      Boolean(item.title.en.trim() || item.title.as.trim()) &&
      Boolean(item.text.en.trim() || item.text.as.trim())
  );
  const hasHistory = historyItems.length > 0;

  const principalName = (school.principal?.name || '').trim();
  const principalDesignationVal = pickSingle(
    {
      en: school.principal?.designation || school.principal?.qualification || '',
      as: school.principal?.designationAs || '',
    },
    lang
  );
  const principalPhoto = (
    school.principal?.photo ||
    school.principal?.photoUrl ||
    ''
  ).trim();
  const hasPrincipal = Boolean(principalName || principalMsgEn || principalMsgAs);

  const enabledFacilities = about.facilitiesSection.items.filter(
    (item) => item.enabled && Boolean(item.title.en.trim() || item.title.as.trim())
  );
  const hasFacilities = enabledFacilities.length > 0;

  const recognitionVal = pickSingle(
    about.affiliationSection.recognitionValue,
    lang
  );
  const affiliationCards = [
    school.udiseCode?.trim()
      ? {
          id: 'udise',
          label: about.affiliationSection.udiseLabel,
          value: school.udiseCode.trim(),
          valueIsAs: false,
          tabular: true,
          accentBorder: 'border-t-[#0B1F4A]',
          tint: 'from-[#F4F7FC] via-white to-white',
        }
      : null,
    school.boardAffiliation?.trim()
      ? {
          id: 'board',
          label: about.affiliationSection.boardLabel,
          value: school.boardAffiliation.trim(),
          valueIsAs: false,
          tabular: false,
          accentBorder: 'border-t-teal-600',
          tint: 'from-[#F1FBFA] via-white to-white',
        }
      : null,
    recognitionVal.text
      ? {
          id: 'recognition',
          label: about.affiliationSection.recognitionLabel,
          value: recognitionVal.text,
          valueIsAs: recognitionVal.isAs,
          tabular: false,
          accentBorder: 'border-t-[#C9A227]',
          tint: 'from-[#FFFDF5] via-white to-white',
        }
      : null,
  ].filter((c): c is NonNullable<typeof c> => c !== null);
  const hasAffiliation = affiliationCards.length > 0;

  const showDividerAfterOverview =
    hasOverview &&
    (hasVisionMission ||
      hasHistory ||
      hasPrincipal ||
      hasFacilities ||
      hasAffiliation ||
      admissionsOpen);
  const showDividerAfterVision =
    hasVisionMission &&
    (hasHistory || hasPrincipal || hasFacilities || hasAffiliation || admissionsOpen);
  const showDividerAfterHistory =
    hasHistory && (hasPrincipal || hasFacilities || hasAffiliation || admissionsOpen);
  const showDividerAfterPrincipal =
    hasPrincipal && (hasFacilities || hasAffiliation || admissionsOpen);
  const showDividerAfterFacilities =
    hasFacilities && (hasAffiliation || admissionsOpen);
  const showDividerAfterAffiliation = hasAffiliation && admissionsOpen;

  const schoolNameVal = pickSingle(
    { en: displayNameEn, as: displayNameAs },
    lang
  );
  const schoolAddressVal = pickSingle(
    { en: displayAddressEn, as: displayAddressAs },
    lang
  );

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px] sm:text-base overflow-x-clip">
      {/* a) HERO: Navy-to-teal gradient, lattice pattern, slow-floating gold/teal blobs, bilingual title, bottom gold bar */}
      <section className="relative bg-gradient-to-br from-[#071535] via-[#0B1F4A] to-[#0E4858] text-white overflow-hidden">
        <div
          className="absolute inset-0 bg-school-lattice opacity-65 pointer-events-none"
          aria-hidden="true"
        />
        <div
          aria-hidden="true"
          className="about-hero-blob-gold pointer-events-none absolute -top-24 right-[-6%] w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-[radial-gradient(circle,rgba(226,190,75,0.24)_0%,rgba(201,162,39,0.06)_48%,transparent_72%)] blur-2xl"
        />
        <div
          aria-hidden="true"
          className="about-hero-blob-teal pointer-events-none absolute -bottom-24 left-[-6%] w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-[radial-gradient(circle,rgba(20,184,166,0.24)_0%,rgba(15,118,110,0.06)_50%,transparent_72%)] blur-2xl"
        />

        <div
          className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-9 sm:pt-12 pb-14 sm:pb-16 space-y-3"
          {...langAttrs}
        >
          <nav aria-label={lang === 'as' ? 'ব্ৰেডক্ৰাম্ব' : 'Breadcrumb'}>
            <ol className="flex flex-wrap items-center gap-1.5 text-sm text-slate-300">
              <li>
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/');
                  }}
                  className={`inline-flex items-center gap-1.5 hover:text-[#F6DF92] transition-colors ${
                    lang === 'as' ? 'font-assamese' : ''
                  }`}
                >
                  <Home className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {lang === 'as'
                      ? about.hero.breadcrumbHome.as
                      : about.hero.breadcrumbHome.en}
                  </span>
                </a>
              </li>
              <li className="inline-flex items-center gap-1.5">
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span
                  aria-current="page"
                  className={`text-[#F6DF92] font-semibold ${
                    lang === 'as' ? 'font-assamese' : ''
                  }`}
                >
                  {lang === 'as'
                    ? about.hero.breadcrumbCurrent.as
                    : about.hero.breadcrumbCurrent.en}
                </span>
              </li>
            </ol>
          </nav>

          <div className="space-y-1">
            <h1
              {...(heroTitleVal.isAs ? { lang: 'as' as const } : {})}
              className={`font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-white tracking-tight ${
                heroTitleVal.isAs ? 'font-assamese leading-[1.45]' : 'leading-[1.2]'
              }`}
            >
              {heroTitleVal.text}
            </h1>
          </div>

          {heroIdentityVal.text && (
            <div className="max-w-4xl pt-1">
              <p
                {...(heroIdentityVal.isAs ? { lang: 'as' as const } : {})}
                className={`text-sm sm:text-base text-slate-100 leading-relaxed ${
                  heroIdentityVal.isAs ? 'font-assamese' : ''
                }`}
              >
                {heroIdentityVal.text}
              </p>
            </div>
          )}
        </div>

        <div
          aria-hidden="true"
          className="h-[3px] w-full bg-gradient-to-r from-[#0B1F4A] via-[#E2BE4B] to-[#0E4858]"
        />
      </section>

      {/* b) STATS STRIP: Overlapping hero bottom by 24px (-mt-6), 5 distinct gradient chips, count-up + hover lift */}
      <section
        aria-label={
          lang === 'as' ? 'বিদ্যালয়ৰ মূল পৰিসংখ্যা' : 'Key school statistics'
        }
        className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6"
        {...langAttrs}
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {statCards.map((stat) => {
            const labelVal = pickSingle(stat.label, lang);
            const valueVal = stat.textValue
              ? pickSingle(stat.textValue, lang)
              : null;

            return (
              <div
                key={stat.id}
                className={`about-stat-card bg-white rounded-2xl border border-slate-200/90 border-t-[3px] ${stat.topBorder} shadow-[0_10px_26px_-14px_rgba(11,31,74,0.22)] p-3.5 sm:p-4 flex flex-col xl:flex-row items-start xl:items-center gap-2.5 xl:gap-3 min-w-0 ${stat.spanClass}`}
              >
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-md ${stat.chipGradient}`}
                >
                  {stat.icon}
                </span>
                <div className="min-w-0 w-full space-y-0.5">
                  <p
                    {...(labelVal.isAs ? { lang: 'as' as const } : {})}
                    className={`text-sm font-semibold text-slate-600 leading-snug ${
                      labelVal.isAs ? 'font-assamese' : ''
                    }`}
                  >
                    {labelVal.text}
                  </p>

                  {stat.numericValue !== null ? (
                    <p className="font-sans text-lg sm:text-xl font-bold text-[#0B1F4A] leading-snug pt-0.5">
                      <AnimatedNumber target={stat.numericValue} />
                    </p>
                  ) : valueVal ? (
                    <p
                      {...(valueVal.isAs ? { lang: 'as' as const } : {})}
                      className={`font-sans text-sm sm:text-[15px] font-bold text-[#0B1F4A] leading-snug break-words pt-0.5 ${
                        valueVal.isAs ? 'font-assamese' : ''
                      }`}
                    >
                      {valueVal.text}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* MAIN CONTENT BODY */}
      <div
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 pb-14"
        {...langAttrs}
      >
        {/* c) OVERVIEW: Single-language text left, campus photo or decorative gold-framed school crest card right */}
        {hasOverview && (
          <ScrollFadeItem>
            <section className="py-2">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <SectionHeadingBlock
                    eyebrow={about.overview.eyebrow}
                    heading={about.overview.heading}
                    lang={lang}
                  />
                  <ParagraphBlock text={about.overview.text} lang={lang} />
                </div>

                <div className="lg:col-span-5">
                  <div className="rounded-2xl p-1.5 bg-gradient-to-br from-[#C9A227]/80 via-[#E2BE4B]/65 to-[#0E7490]/40 shadow-[0_14px_32px_-14px_rgba(11,31,74,0.28)]">
                    <div className="relative aspect-[4/3] w-full rounded-[12px] overflow-hidden bg-gradient-to-br from-[#FFFDF7] via-[#FEF5DA] to-[#EAF4FA] flex items-center justify-center">
                      {overviewPhoto && !overviewImgFailed ? (
                        <img
                          src={overviewPhoto}
                          alt={
                            (lang === 'as' ? displayNameAs : displayNameEn) ||
                            pickSingle(about.overview.heading, lang).text
                          }
                          loading="lazy"
                          onError={() => setOverviewImgFailed(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="relative w-full h-full flex flex-col items-center justify-center text-center px-5 py-5 bg-school-lattice-light space-y-3">
                          <div className="w-20 h-20 rounded-2xl bg-white/95 border border-[#C9A227]/50 shadow-sm p-2.5 flex items-center justify-center">
                            <img
                              src={school.logoUrl || SCHOOL_LOGO}
                              alt={
                                (lang === 'as' ? displayNameAs : displayNameEn) ||
                                pickSingle(about.overview.heading, lang).text
                              }
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="space-y-1 min-w-0 max-w-xs">
                            {schoolNameVal.text && (
                              <p
                                {...(schoolNameVal.isAs
                                  ? { lang: 'as' as const }
                                  : {})}
                                className={`font-display text-base sm:text-lg font-bold text-[#0B1F4A] leading-snug ${
                                  schoolNameVal.isAs ? 'font-assamese leading-[1.6]' : ''
                                }`}
                              >
                                {schoolNameVal.text}
                              </p>
                            )}
                            {schoolAddressVal.text && (
                              <p
                                {...(schoolAddressVal.isAs
                                  ? { lang: 'as' as const }
                                  : {})}
                                className={`text-[13px] text-slate-600 leading-snug pt-0.5 ${
                                  schoolAddressVal.isAs ? 'font-assamese' : ''
                                }`}
                              >
                                {schoolAddressVal.text}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </ScrollFadeItem>
        )}

        {showDividerAfterOverview && <SectionDivider className="my-8 sm:my-10 px-0" />}

        {/* d) VISION & MISSION */}
        {hasVisionMission && (
          <ScrollFadeItem>
            <section className="space-y-6">
              <SectionHeadingBlock
                eyebrow={about.visionMission.eyebrow}
                heading={about.visionMission.heading}
                lang={lang}
                centered
              />

              <div
                className={`grid grid-cols-1 ${
                  hasVision && hasMission ? 'md:grid-cols-2' : 'max-w-3xl mx-auto'
                } gap-6`}
              >
                {hasVision && (
                  <article className="about-vision-card rounded-2xl overflow-hidden border border-teal-200/85 bg-gradient-to-br from-[#EEF6FF] via-white to-[#ECFEFF] shadow-sm">
                    <div
                      aria-hidden="true"
                      className="h-[3.5px] w-full bg-gradient-to-r from-[#0B1F4A] via-[#0D9488] to-[#2563EB]"
                    />
                    <div className="p-6 sm:p-8 space-y-4">
                      <div className="flex items-center gap-3.5">
                        <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0B1F4A] to-[#0D9488] text-white shadow-md shadow-teal-600/20 flex items-center justify-center shrink-0">
                          <Eye className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <CardTitleBlock
                          title={about.visionMission.vision.title}
                          lang={lang}
                          className="font-display text-xl sm:text-2xl font-bold text-[#0B1F4A]"
                        />
                      </div>
                      <ParagraphBlock
                        text={about.visionMission.vision.text}
                        lang={lang}
                      />
                    </div>
                  </article>
                )}

                {hasMission && (
                  <article className="about-vision-card rounded-2xl overflow-hidden border border-amber-200/90 bg-gradient-to-br from-[#FFFDF4] via-white to-[#FEF3C7]/65 shadow-sm">
                    <div
                      aria-hidden="true"
                      className="h-[3.5px] w-full bg-gradient-to-r from-[#C9A227] via-[#F59E0B] to-[#0B1F4A]"
                    />
                    <div className="p-6 sm:p-8 space-y-4">
                      <div className="flex items-center gap-3.5">
                        <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-[#B45309] text-white shadow-md shadow-amber-500/25 flex items-center justify-center shrink-0">
                          <Target className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <CardTitleBlock
                          title={about.visionMission.mission.title}
                          lang={lang}
                          className="font-display text-xl sm:text-2xl font-bold text-[#0B1F4A]"
                        />
                      </div>
                      <ParagraphBlock
                        text={about.visionMission.mission.text}
                        lang={lang}
                      />
                    </div>
                  </article>
                )}
              </div>
            </section>
          </ScrollFadeItem>
        )}

        {showDividerAfterVision && <SectionDivider className="my-8 sm:my-10 px-0" />}

        {/* e) HISTORY */}
        {hasHistory && (
          <section className="space-y-7">
            <SectionHeadingBlock
              eyebrow={about.history.eyebrow}
              heading={about.history.heading}
              lang={lang}
              centered
            />

            {historyItems.length === 1 ? (
              <ScrollFadeItem className="max-w-3xl mx-auto">
                <article className="rounded-2xl overflow-hidden bg-gradient-to-br from-white via-[#FFFDF7] to-[#F4F8FF] border border-slate-200/90 shadow-sm">
                  <div
                    aria-hidden="true"
                    className="h-[3.5px] w-full bg-gradient-to-r from-[#0B1F4A] via-[#C9A227] to-[#14B8A6]"
                  />
                  <div className="p-6 sm:p-8 flex flex-col sm:flex-row items-start gap-5">
                    <div className="shrink-0">
                      <span className="inline-flex items-center px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#0B1F4A] to-[#163A7A] text-[#F6DF92] border border-[#C9A227]/70 text-base font-bold tabular-nums shadow-sm">
                        {historyItems[0].year}
                      </span>
                    </div>
                    <div className="space-y-3 min-w-0 flex-1">
                      <CardTitleBlock
                        title={historyItems[0].title}
                        lang={lang}
                        className="font-display text-xl font-bold text-[#0B1F4A]"
                      />
                      <ParagraphBlock text={historyItems[0].text} lang={lang} />
                    </div>
                  </div>
                </article>
              </ScrollFadeItem>
            ) : (
              <div className="relative max-w-5xl mx-auto">
                <div
                  aria-hidden="true"
                  className="absolute top-2 bottom-2 left-4 md:left-1/2 md:-translate-x-1/2 w-[2px] bg-gradient-to-b from-[#0B1F4A] via-[#C9A227] to-[#14B8A6]"
                />

                <div className="space-y-6 sm:space-y-8">
                  {historyItems.map((item, idx) => {
                    const isLeft = idx % 2 === 0;
                    return (
                      <ScrollFadeItem
                        key={`${item.year}-${idx}`}
                        className="relative grid grid-cols-1 md:grid-cols-2 items-center"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute left-4 md:left-1/2 -translate-x-1/2 top-6 md:top-1/2 md:-translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#C9A227] border-[3px] border-white shadow ring-2 ring-[#0B1F4A]/25 z-10"
                        />

                        <div
                          className={`pl-11 md:pl-0 ${
                            isLeft
                              ? 'md:col-start-1 md:pr-10 md:text-right'
                              : 'md:col-start-2 md:pl-10 md:text-left'
                          }`}
                        >
                          <div className="bg-white rounded-2xl border border-slate-200/90 border-t-[3px] border-t-[#0B1F4A] p-5 sm:p-6 shadow-sm space-y-2.5">
                            <div
                              className={`flex items-center gap-2 ${
                                isLeft ? 'md:justify-end' : 'md:justify-start'
                              }`}
                            >
                              <span className="inline-flex items-center px-3 py-1 rounded-lg bg-[#0B1F4A] text-[#F6DF92] border border-[#C9A227]/60 text-sm font-bold tabular-nums">
                                {item.year}
                              </span>
                            </div>
                            <CardTitleBlock
                              title={item.title}
                              lang={lang}
                              className="font-display text-lg sm:text-xl font-bold text-[#0B1F4A]"
                            />
                            <ParagraphBlock text={item.text} lang={lang} />
                          </div>
                        </div>
                      </ScrollFadeItem>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {showDividerAfterHistory && <SectionDivider className="my-8 sm:my-10 px-0" />}

        {/* f) PRINCIPAL'S MESSAGE (#principal target from Home KNOW MORE) */}
        {hasPrincipal && (
          <ScrollFadeItem>
            <section id="principal" className="scroll-mt-20 space-y-6">
              <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-white via-white to-[#FFFDF5] border border-slate-200/90 shadow-sm">
                <div
                  aria-hidden="true"
                  className="h-[3.5px] w-full bg-gradient-to-r from-[#0B1F4A] via-[#C9A227] to-[#14B8A6]"
                />
                <div className="p-6 sm:p-8 lg:p-10 flex flex-col sm:flex-row items-center sm:items-start gap-6 sm:gap-8">
                  <div className="group/photo relative w-[124px] sm:w-[140px] aspect-[4/5] rounded-xl p-[3px] bg-gradient-to-br from-[#F6DF92] via-[#C9A227] to-[#9A7A16] ring-1 ring-[#0B1F4A]/25 shadow-[0_10px_24px_-10px_rgba(11,31,74,0.28)] shrink-0">
                    <div className="relative w-full h-full rounded-[9px] overflow-hidden bg-[#F4F7FB]">
                      {principalPhoto && !principalImgFailed ? (
                        <>
                          <img
                            src={principalPhoto}
                            alt={
                              principalName ||
                              (lang === 'as' ? 'অধ্যক্ষ' : 'Principal')
                            }
                            loading="lazy"
                            width={140}
                            height={175}
                            onError={() => setPrincipalImgFailed(true)}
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
                          className="w-full h-full bg-gradient-to-br from-[#0B1F4A] to-[#1D4ED8] text-[#F6DF92] flex items-center justify-center font-display text-2xl sm:text-3xl font-bold ring-1 ring-inset ring-[#0B1F4A]/20 rounded-[9px]"
                        >
                          {getInitials(principalName)}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0 space-y-3.5 text-center sm:text-left">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1">
                        <p
                          {...(lang === 'as' ? { lang: 'as' as const } : {})}
                          className={`text-sm font-bold uppercase tracking-wider text-[#9A7A16] ${
                            lang === 'as' ? 'font-assamese leading-[1.7]' : ''
                          }`}
                        >
                          {lang === 'as'
                            ? about.principalSection.eyebrow.as
                            : about.principalSection.eyebrow.en}
                        </p>
                        {principalName && (
                          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F4A]">
                            {principalName}
                          </h2>
                        )}
                        {principalDesignationVal.text && (
                          <p
                            {...(principalDesignationVal.isAs
                              ? { lang: 'as' as const }
                              : {})}
                            className={`text-sm sm:text-[15px] font-semibold text-[#9A7A16] ${
                              principalDesignationVal.isAs
                                ? 'font-assamese leading-[1.7]'
                                : ''
                            }`}
                          >
                            {principalDesignationVal.text}
                          </p>
                        )}
                      </div>

                      <span
                        aria-hidden="true"
                        className="hidden sm:inline-flex w-10 h-10 rounded-xl bg-[#FEF6DF] border border-[#C9A227]/40 text-[#C9A227] items-center justify-center shrink-0"
                      >
                        <Quote className="w-5 h-5" />
                      </span>
                    </div>

                    {principalMsgVal.text && (
                      <div className="space-y-3 text-left">
                        <p
                          ref={principalTextRef}
                          {...(principalMsgVal.isAs
                            ? { lang: 'as' as const }
                            : {})}
                          className={`text-[15px] sm:text-base text-slate-700 leading-[1.7] overflow-visible ${
                            principalMsgVal.isAs ? 'font-assamese' : ''
                          } ${principalExpanded ? '' : 'line-clamp-8'}`}
                        >
                          {principalMsgVal.text}
                        </p>

                        {(canExpandPrincipal || principalExpanded) && (
                          <button
                            type="button"
                            aria-expanded={principalExpanded}
                            onClick={() => setPrincipalExpanded((prev) => !prev)}
                            className={`inline-flex items-center gap-1.5 text-sm font-bold text-[#0B1F4A] hover:text-[#9A7A16] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] rounded-md px-1 py-0.5 cursor-pointer ${
                              lang === 'as' ? 'font-assamese' : ''
                            }`}
                          >
                            <span>
                              {principalExpanded
                                ? lang === 'as'
                                  ? about.principalSection.showLess.as
                                  : about.principalSection.showLess.en
                                : lang === 'as'
                                  ? about.principalSection.readMore.as
                                  : about.principalSection.readMore.en}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </ScrollFadeItem>
        )}

        {showDividerAfterPrincipal && <SectionDivider className="my-8 sm:my-10 px-0" />}

        {/* g) FACILITIES: 3 cols desktop, 6 distinct pastel-themed cards with hover lift + icon bounce */}
        {hasFacilities && (
          <section className="space-y-6">
            <SectionHeadingBlock
              eyebrow={about.facilitiesSection.eyebrow}
              heading={about.facilitiesSection.heading}
              lang={lang}
              centered
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {enabledFacilities.map((facility) => {
                const theme =
                  FACILITY_PASTEL_THEMES[facility.colorTheme] ||
                  FACILITY_PASTEL_THEMES.blue;

                return (
                  <ScrollFadeItem key={facility.id}>
                    <article
                      className={`about-facility-card h-full rounded-2xl border overflow-hidden shadow-sm ${theme.card}`}
                    >
                      <div aria-hidden="true" className={`h-[3px] w-full ${theme.topBar}`} />
                      <div className="p-6 space-y-3.5">
                        <span
                          className={`about-facility-icon w-11 h-11 rounded-xl inline-flex items-center justify-center shadow-md ${theme.chip}`}
                        >
                          {resolveFacilityIcon(facility.icon)}
                        </span>
                        <CardTitleBlock title={facility.title} lang={lang} />
                        {(facility.text.en.trim() || facility.text.as.trim()) && (
                          <ParagraphBlock text={facility.text} lang={lang} />
                        )}
                      </div>
                    </article>
                  </ScrollFadeItem>
                );
              })}
            </div>
          </section>
        )}

        {showDividerAfterFacilities && <SectionDivider className="my-8 sm:my-10 px-0" />}

        {/* h) AFFILIATION & RECOGNITION: 3 info cards in clean sans font + tabular-nums, NO monospace */}
        {hasAffiliation && (
          <ScrollFadeItem>
            <section className="space-y-6">
              <SectionHeadingBlock
                eyebrow={about.affiliationSection.eyebrow}
                heading={about.affiliationSection.heading}
                lang={lang}
                centered
              />

              <div
                className={`grid grid-cols-1 ${
                  affiliationCards.length === 3
                    ? 'md:grid-cols-3'
                    : affiliationCards.length === 2
                      ? 'md:grid-cols-2 max-w-4xl mx-auto'
                      : 'max-w-md mx-auto'
                } gap-5`}
              >
                {affiliationCards.map((card) => {
                  const labelVal = pickSingle(card.label, lang);

                  return (
                    <div
                      key={card.id}
                      className={`rounded-2xl border border-slate-200/90 border-t-[3.5px] ${card.accentBorder} bg-gradient-to-br ${card.tint} p-6 space-y-2.5 shadow-sm`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
                        <Award
                          className="w-4 h-4 text-[#9A7A16] shrink-0"
                          aria-hidden="true"
                        />
                        <span
                          {...(labelVal.isAs ? { lang: 'as' as const } : {})}
                          className={`uppercase tracking-wider ${
                            labelVal.isAs ? 'font-assamese leading-[1.7]' : ''
                          }`}
                        >
                          {labelVal.text}
                        </span>
                      </div>

                      <p
                        {...(card.valueIsAs ? { lang: 'as' as const } : {})}
                        className={`font-sans text-lg sm:text-xl font-bold text-[#0B1F4A] leading-snug break-words ${
                          card.tabular ? 'tabular-nums' : ''
                        } ${card.valueIsAs ? 'font-assamese leading-[1.6]' : ''}`}
                      >
                        {card.value}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </ScrollFadeItem>
        )}

        {showDividerAfterAffiliation && <SectionDivider className="my-8 sm:my-10 px-0" />}

        {/* i) CTA BAND: Gradient navy-gold Admissions Open when open */}
        {admissionsOpen && (
          <ScrollFadeItem>
            <section className="rounded-2xl overflow-hidden bg-gradient-to-r from-[#071535] via-[#0B1F4A] to-[#123D62] text-white border border-[#C9A227]/70 shadow-lg relative">
              <div
                aria-hidden="true"
                className="h-[3px] w-full bg-gradient-to-r from-[#C9A227] via-[#F6DF92] to-[#C9A227]"
              />
              <div
                className="absolute inset-0 bg-school-lattice opacity-45 pointer-events-none"
                aria-hidden="true"
              />
              <div className="relative p-6 sm:p-8 lg:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="space-y-2.5 max-w-2xl min-w-0">
                  <p
                    {...(lang === 'as' ? { lang: 'as' as const } : {})}
                    className={`text-sm font-bold uppercase tracking-wider text-[#F6DF92] ${
                      lang === 'as' ? 'font-assamese' : ''
                    }`}
                  >
                    {lang === 'as'
                      ? `${about.cta.sessionLabel.as} ${school.session}`
                      : `${about.cta.sessionLabel.en} ${school.session}`}
                  </p>
                  <CardTitleBlock
                    title={about.cta.title}
                    lang={lang}
                    asTag="h2"
                    className="font-display text-2xl sm:text-3xl font-bold text-white"
                  />
                  <ParagraphBlock
                    text={about.cta.description}
                    lang={lang}
                    variant="dark"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <a
                    href="/admission"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/admission');
                    }}
                    className={`btn-pro btn-pro-gold px-5 py-3 text-sm sm:text-[15px] ${
                      lang === 'as' ? 'font-assamese' : ''
                    }`}
                  >
                    <span>
                      {lang === 'as'
                        ? about.cta.applyButton.as
                        : about.cta.applyButton.en}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </a>
                  <a
                    href="/contact"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/contact');
                    }}
                    className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[11px] border border-white/35 bg-white/10 hover:bg-white/20 text-white font-semibold text-sm sm:text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] ${
                      lang === 'as' ? 'font-assamese' : ''
                    }`}
                  >
                    <Phone className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {lang === 'as'
                        ? about.cta.contactButton.as
                        : about.cta.contactButton.en}
                    </span>
                  </a>
                </div>
              </div>
            </section>
          </ScrollFadeItem>
        )}
      </div>
    </div>
  );
}
