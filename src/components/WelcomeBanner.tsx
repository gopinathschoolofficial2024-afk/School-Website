import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Award, BookOpen, GraduationCap, Layers, Pencil, Quote, Star } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getSchoolMottos,
  getWelcomeMessage,
  type SchoolInfoRecord,
  type SchoolMottoRecord,
  type WelcomeMessageRecord,
} from '../services/api';

interface WelcomeBannerProps {
  schoolInfo: SchoolInfoRecord | null;
}

function renderMessageWithSchoolHighlight(
  message: string,
  candidates: string[]
): React.ReactNode {
  if (!message) return null;
  const cleanCandidates = candidates
    .map((c) => c.trim())
    .filter((c) => c.length >= 4)
    .sort((a, b) => b.length - a.length);

  if (cleanCandidates.length === 0) {
    return message;
  }

  const lowerMsg = message.toLowerCase();
  for (const candidate of cleanCandidates) {
    const idx = lowerMsg.indexOf(candidate.toLowerCase());
    if (idx !== -1) {
      const before = message.slice(0, idx);
      const matched = message.slice(idx, idx + candidate.length);
      const after = message.slice(idx + candidate.length);
      return (
        <>
          {before}
          <strong className="welcome-school-highlight font-bold">{matched}</strong>
          {after}
        </>
      );
    }
  }

  return message;
}

const CHIP_DELAY_CLASSES = [
  '[animation-delay:0ms]',
  '[animation-delay:120ms]',
  '[animation-delay:240ms]',
] as const;

export function WelcomeBanner({ schoolInfo }: WelcomeBannerProps) {
  const { lang } = useApp();
  const [welcome, setWelcome] = useState<WelcomeMessageRecord | null>(null);
  const [mottos, setMottos] = useState<SchoolMottoRecord[]>([]);
  const [mottoIndex, setMottoIndex] = useState(0);
  const [hasRotatedMotto, setHasRotatedMotto] = useState(false);
  const [isMottoHovered, setIsMottoHovered] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const sectionRef = useRef<HTMLElement | null>(null);
  const [animReady, setAnimReady] = useState(false);
  const [revealed, setRevealed] = useState(true);
  const [isInView, setIsInView] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      getWelcomeMessage().catch(() => null),
      getSchoolMottos().catch(() => [] as SchoolMottoRecord[]),
    ]).then(([welcomeData, mottoData]) => {
      if (!active) return;
      setWelcome(welcomeData);
      setMottos(Array.isArray(mottoData) ? mottoData : []);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncReduced = () => setPrefersReducedMotion(mq.matches);
    syncReduced();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncReduced);
      return () => mq.removeEventListener('change', syncReduced);
    }
    mq.addListener(syncReduced);
    return () => mq.removeListener(syncReduced);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      setIsTabVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (
      mottos.length <= 1 ||
      prefersReducedMotion ||
      isMottoHovered ||
      !isInView ||
      !isTabVisible
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setHasRotatedMotto(true);
      setMottoIndex((prev) => (prev + 1) % mottos.length);
    }, 5000);
    return () => {
      window.clearInterval(timer);
    };
  }, [mottos.length, prefersReducedMotion, isMottoHovered, isInView, isTabVisible]);

  const hasContent = Boolean(
    welcome && (welcome.messageEn.trim() || welcome.messageAs.trim())
  );

  useLayoutEffect(() => {
    if (!hasContent) return;
    const el = sectionRef.current;
    if (!el || typeof window === 'undefined') return;

    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      setAnimReady(false);
      setRevealed(true);
      setIsInView(true);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight - 16) {
      setAnimReady(false);
      setRevealed(true);
    } else {
      setRevealed(false);
      setAnimReady(true);
    }
  }, [hasContent]);

  useEffect(() => {
    if (!hasContent) return;
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      setIsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsInView(entry.isIntersecting);
          if (entry.isIntersecting) {
            setRevealed(true);
          }
        }
      },
      { threshold: 0.04 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasContent]);

  const schoolNameCandidates = useMemo(() => {
    const list: string[] = [];
    if (schoolInfo?.schoolNameEn) list.push(schoolInfo.schoolNameEn);
    if (schoolInfo?.schoolNameAs) list.push(schoolInfo.schoolNameAs);
    return list;
  }, [schoolInfo]);

  const highlightChips = useMemo(() => {
    const items: Array<{
      id: string;
      label: string;
      icon: React.ReactNode;
      toneClass: string;
    }> = [];

    const classRange = schoolInfo?.classRange?.trim();
    if (classRange) {
      items.push({
        id: 'classes',
        label: classRange,
        icon: <GraduationCap className="w-3.5 h-3.5 shrink-0 text-[#1D4ED8]" aria-hidden="true" />,
        toneClass: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]',
      });
    }

    const streams = schoolInfo?.streams?.trim();
    if (streams) {
      items.push({
        id: 'streams',
        label: streams,
        icon: <Layers className="w-3.5 h-3.5 shrink-0 text-[#059669]" aria-hidden="true" />,
        toneClass: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
      });
    }

    const board = schoolInfo?.board?.trim();
    if (board) {
      items.push({
        id: 'board',
        label: board,
        icon: <Award className="w-3.5 h-3.5 shrink-0 text-[#B48712]" aria-hidden="true" />,
        toneClass: 'bg-[#FEF9E7] border-[#E8C967] text-[#7A4B04]',
      });
    }

    return items.slice(0, 3);
  }, [schoolInfo]);

  if (!welcome || !hasContent) {
    return null;
  }

  const activeMessage =
    lang === 'as'
      ? welcome.messageAs || welcome.messageEn
      : welcome.messageEn || welcome.messageAs;

  if (!activeMessage.trim()) {
    return null;
  }

  const safeIndex = prefersReducedMotion || mottos.length === 0 ? 0 : mottoIndex % mottos.length;
  const activeMotto = mottos[safeIndex] || null;
  const activeMottoText = activeMotto
    ? (lang === 'as' ? activeMotto.as || activeMotto.en : activeMotto.en || activeMotto.as).trim()
    : '';
  const activeMottoLang: 'as' | 'en' =
    activeMotto && lang === 'as' && activeMotto.as.trim()
      ? 'as'
      : activeMotto && !activeMotto.en.trim() && activeMotto.as.trim()
        ? 'as'
        : 'en';

  const hasMottos = Boolean(activeMottoText);
  const hasChips = highlightChips.length > 0;
  const hasRightZone = hasMottos || hasChips;

  const revealClasses = animReady
    ? `welcome-banner-reveal ${
        revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-[14px]'
      }`
    : '';

  const isAnimPaused = !isInView || !isTabVisible;

  return (
    <section
      ref={sectionRef}
      aria-label={lang === 'as' ? 'স্বাগতম বাৰ্তা' : 'School Welcome Banner'}
      className={`w-full px-[10px] sm:px-[12px] lg:px-[16px] my-[14px] ${revealClasses}`.trim()}
    >
      <div
        className="welcome-banner-shell lg:h-[87.5px]"
        data-anim-paused={isAnimPaused ? 'true' : undefined}
      >
        <div className="relative welcome-banner-surface overflow-hidden lg:h-full lg:flex lg:items-center">
          {/* Three slowly drifting soft colour blobs */}
          <div aria-hidden="true" className="welcome-blob welcome-blob-teal" />
          <div aria-hidden="true" className="welcome-blob welcome-blob-gold" />
          <div aria-hidden="true" className="welcome-blob welcome-blob-blue" />

          {/* Subtle lattice pattern matching the header at 6% opacity */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 welcome-banner-pattern opacity-[0.06]"
          />

          {/* Subtle floating educational icons at 8% opacity on desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden lg:block absolute inset-0 overflow-hidden text-[#0B1F4A] opacity-[0.08]"
          >
            <BookOpen className="welcome-float-icon absolute top-2 left-[24%] w-5 h-5" />
            <Pencil className="welcome-float-icon welcome-float-icon-delay absolute bottom-2 right-[18%] w-4 h-4" />
            <Star className="welcome-float-icon absolute top-2 right-[8%] w-4 h-4 text-[#B45309]" />
          </div>

          <div
            className={`relative z-10 w-full px-4 py-3.5 sm:px-6 sm:py-4 lg:px-8 lg:py-3 grid grid-cols-1 lg:grid-cols-[auto_minmax(0,1fr)] items-center gap-3 sm:gap-4 lg:gap-8 text-center lg:text-left ${
              hasRightZone
                ? 'min-[1100px]:px-7 min-[1100px]:py-2 min-[1100px]:grid-cols-[auto_minmax(0,1fr)_auto_minmax(300px,29%)] min-[1100px]:gap-5'
                : ''
            }`}
          >
            {/* LEFT: Gold diamond emblem with 3 sparkles + Assamese shimmer heading + small WELCOME caption */}
            <div className="flex flex-col items-center lg:items-start shrink-0">
              <div className="flex items-center justify-center lg:justify-start gap-2.5">
                <div
                  className="relative flex items-center justify-center w-8 h-8 shrink-0"
                  aria-hidden="true"
                >
                  <span className="welcome-emblem-halo absolute inset-0 rounded-full" />
                  <span className="welcome-sparkle-dot welcome-sparkle-1" />
                  <span className="welcome-sparkle-dot welcome-sparkle-2" />
                  <span className="welcome-sparkle-dot welcome-sparkle-3" />
                  <svg
                    viewBox="0 0 36 36"
                    className="relative w-7 h-7 drop-shadow-[0_2px_4px_rgba(122,86,10,0.28)]"
                    fill="none"
                  >
                    <defs>
                      <linearGradient
                        id="welcomeDiamondGrad"
                        x1="4"
                        y1="4"
                        x2="32"
                        y2="32"
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop offset="0%" stopColor="#F5D76E" />
                        <stop offset="50%" stopColor="#D99E1C" />
                        <stop offset="100%" stopColor="#9A6B0A" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M18 3L33 18L18 33L3 18L18 3Z"
                      fill="url(#welcomeDiamondGrad)"
                      stroke="#7A560A"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M18 9L27 18L18 27L9 18L18 9Z"
                      fill="none"
                      stroke="#FFFDF7"
                      strokeOpacity="0.78"
                      strokeWidth="1.1"
                    />
                    <circle cx="18" cy="18" r="2.6" fill="#0B1F4A" />
                  </svg>
                </div>

                {welcome.headingAs && (
                  <h2
                    lang="as"
                    className="welcome-heading-as font-bold leading-[1.2] tracking-tight"
                  >
                    {welcome.headingAs}
                  </h2>
                )}
              </div>

              <div
                aria-hidden="true"
                className="mt-1 h-[2px] w-14 rounded-full bg-gradient-to-r from-[#C9A227] via-[#F59E0B] to-[#9A6B0A]"
              />

              <p className="mt-1 text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#7A560A] leading-none">
                {welcome.headingEn || 'WELCOME'}
              </p>
            </div>

            {/* CENTRE: Message text filling flexible width, vertically centred, 16-18px, max 2 lines on desktop */}
            <div className="min-w-0">
              <p
                lang={lang === 'as' ? 'as' : 'en'}
                className="text-[16px] sm:text-[17px] lg:text-[17.5px] leading-[1.52] font-medium text-[#0B1F4A] line-clamp-3 lg:line-clamp-2"
              >
                {renderMessageWithSchoolHighlight(activeMessage, schoolNameCandidates)}
              </p>
            </div>

            {/* Thin vertical gold gradient line separating centre and right (>= 1100px only) */}
            {hasRightZone && (
              <div
                aria-hidden="true"
                className="hidden min-[1100px]:block w-[1.5px] h-[54px] rounded-full bg-gradient-to-b from-transparent via-[#C9A227]/80 to-transparent shrink-0"
              />
            )}

            {/* RIGHT ZONE (>= 1100px only): Rotating motto + up to 3 highlight chips */}
            {hasRightZone && (
              <div
                onMouseEnter={() => setIsMottoHovered(true)}
                onMouseLeave={() => setIsMottoHovered(false)}
                className={`hidden min-[1100px]:flex flex-col justify-center items-start min-w-0 ${
                  hasMottos && hasChips ? 'gap-1.5' : ''
                }`}
              >
                {hasMottos && (
                  <div
                    aria-live="off"
                    className="w-full min-w-0 flex items-center gap-1.5"
                  >
                    <Quote
                      className="w-3.5 h-3.5 text-[#B48712] shrink-0 rotate-180"
                      aria-hidden="true"
                    />
                    <p
                      key={safeIndex}
                      lang={activeMottoLang}
                      title={activeMottoText}
                      className={`min-w-0 truncate text-[15px] text-[#0B1F4A] ${
                        activeMottoLang === 'as'
                          ? "font-['Noto_Sans_Assamese','Noto_Sans_Bengali',sans-serif] not-italic font-medium leading-[1.55]"
                          : 'font-display italic font-semibold leading-[1.3]'
                      } ${
                        hasRotatedMotto && !prefersReducedMotion ? 'welcome-motto-enter' : ''
                      }`}
                    >
                      {activeMottoText}
                    </p>
                  </div>
                )}

                {hasChips && (
                  <div className="w-full min-w-0 flex items-center flex-nowrap gap-1.5">
                    {highlightChips.map((chip, idx) => (
                      <span
                        key={chip.id}
                        title={chip.label}
                        className={`inline-flex items-center gap-1 min-w-0 px-[7px] py-[2.5px] rounded-md border text-[12px] leading-[1.2] font-semibold whitespace-nowrap transition-transform duration-200 ease-out hover:-translate-y-[1px] ${
                          chip.toneClass
                        } ${
                          revealed && !prefersReducedMotion
                            ? `welcome-chip-enter ${CHIP_DELAY_CLASSES[idx] || ''}`
                            : ''
                        }`}
                      >
                        {chip.icon}
                        <span className="truncate">{chip.label}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
