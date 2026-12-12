import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Pencil, Quote, Star } from 'lucide-react';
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

export function WelcomeBanner({ schoolInfo }: WelcomeBannerProps) {
  const { lang } = useApp();
  const [welcome, setWelcome] = useState<WelcomeMessageRecord | null>(null);
  const [mottos, setMottos] = useState<SchoolMottoRecord[]>([]);
  const [mottoIndex, setMottoIndex] = useState(0);
  const [hasAnimatedSlide, setHasAnimatedSlide] = useState(false);
  const [isSliderPaused, setIsSliderPaused] = useState(false);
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
      isSliderPaused ||
      !isInView ||
      !isTabVisible
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setHasAnimatedSlide(true);
      setMottoIndex((prev) => (prev + 1) % mottos.length);
    }, 5000);
    return () => {
      window.clearInterval(timer);
    };
  }, [mottos.length, prefersReducedMotion, isSliderPaused, isInView, isTabVisible, mottoIndex]);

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

  const hasMottos = mottos.length > 0;
  const safeIndex = prefersReducedMotion || !hasMottos ? 0 : mottoIndex % mottos.length;
  const activeMotto = hasMottos ? mottos[safeIndex] : null;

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
        className="welcome-banner-shell h-auto min-[1100px]:h-[100px] min-[1100px]:min-h-[96px] min-[1100px]:max-h-[108px]"
        data-anim-paused={isAnimPaused ? 'true' : undefined}
      >
        <div className="relative welcome-banner-surface w-full overflow-hidden h-auto min-[1100px]:h-full">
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
            className={`relative z-10 w-full px-4 py-3 sm:px-[20px] sm:py-3 min-[1100px]:h-full min-[1100px]:px-[20px] min-[1100px]:py-[10px] grid grid-cols-1 items-center gap-3 min-[1100px]:gap-5 ${
              hasMottos
                ? 'min-[1100px]:grid-cols-[minmax(0,1.6fr)_auto_minmax(0,1fr)]'
                : 'min-[1100px]:grid-cols-[minmax(0,1fr)]'
            }`}
          >
            {/* LEFT ZONE: Flex row, vertically centred, gap 16px: emblem + heading/caption, then welcome message */}
            <div className="min-w-0 flex flex-col sm:flex-row items-center gap-3 sm:gap-[16px] text-center sm:text-left">
              <div className="flex flex-col items-center sm:items-start shrink-0">
                <div className="flex items-center justify-center sm:justify-start gap-2.5">
                  <div
                    className="flex items-center justify-center w-7 h-7 shrink-0"
                    aria-hidden="true"
                  >
                    <svg
                      viewBox="0 0 36 36"
                      className="w-7 h-7 drop-shadow-[0_2px_4px_rgba(122,86,10,0.28)]"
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
                      className="welcome-heading-as font-bold leading-[1.3] tracking-tight"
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

              <div className="min-w-0 flex-1">
                <p
                  lang={lang === 'as' ? 'as' : 'en'}
                  className={`text-[16px] sm:text-[16.5px] min-[1100px]:text-[17px] font-medium text-[#0B1F4A] min-[1100px]:line-clamp-2 ${
                    lang === 'as' ? 'font-assamese leading-[1.55]' : 'leading-[1.42]'
                  }`}
                >
                  {renderMessageWithSchoolHighlight(activeMessage, schoolNameCandidates)}
                </p>
              </div>
            </div>

            {/* MIDDLE: Thin vertical gold gradient line (1px, 60% height on desktop; subtle horizontal hairline when stacked) */}
            {hasMottos && (
              <div
                aria-hidden="true"
                className="w-28 h-[1px] mx-auto bg-gradient-to-r from-transparent via-[#C9A227]/75 to-transparent min-[1100px]:mx-0 min-[1100px]:w-[1px] min-[1100px]:h-[60%] min-[1100px]:min-h-[46px] min-[1100px]:bg-gradient-to-b shrink-0"
              />
            )}

            {/* RIGHT ZONE: Bilingual Slogan Slider (Assamese + English together) */}
            {hasMottos && activeMotto && (
              <div
                onMouseEnter={() => setIsSliderPaused(true)}
                onMouseLeave={() => setIsSliderPaused(false)}
                onFocus={() => setIsSliderPaused(true)}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setIsSliderPaused(false);
                  }
                }}
                aria-live="off"
                className="min-w-0 w-full min-[1100px]:min-w-[320px] flex flex-col items-center min-[1100px]:items-start justify-center"
              >
                <div className="w-full min-h-[54px] min-[1100px]:h-[56px] flex items-center justify-center min-[1100px]:justify-start">
                  <div
                    key={safeIndex}
                    className={`w-full flex items-start justify-center min-[1100px]:justify-start gap-2 ${
                      hasAnimatedSlide && !prefersReducedMotion ? 'welcome-motto-enter' : ''
                    }`}
                  >
                    <Quote
                      className="w-4 h-4 text-[#B48712] shrink-0 rotate-180 mt-1"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 text-center min-[1100px]:text-left">
                      {activeMotto.as && (
                        <p
                          lang="as"
                          title={activeMotto.as}
                          className="font-['Noto_Sans_Assamese','Noto_Sans_Bengali',sans-serif] text-[18px] min-[1100px]:text-[18.5px] font-semibold leading-[1.4] text-[#0B1F4A] line-clamp-2"
                        >
                          {activeMotto.as}
                        </p>
                      )}
                      {activeMotto.en && (
                        <p
                          lang="en"
                          title={activeMotto.en}
                          className="font-display italic text-[14px] min-[1100px]:text-[14.5px] leading-[1.3] text-slate-700 line-clamp-2 mt-0.5"
                        >
                          {activeMotto.en}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {mottos.length > 1 && !prefersReducedMotion && (
                  <div
                    className="flex items-center justify-center min-[1100px]:justify-start gap-1.5 mt-1"
                    role="group"
                    aria-label={lang === 'as' ? 'শ্লোগান স্লাইড' : 'Slogan slides'}
                  >
                    {mottos.map((_, idx) => {
                      const isActive = idx === safeIndex;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setHasAnimatedSlide(true);
                            setMottoIndex(idx);
                          }}
                          aria-label={lang === 'as' ? `শ্লোগান ${idx + 1} চাওক` : `Show slogan ${idx + 1}`}
                          aria-pressed={isActive}
                          className="flex items-center justify-center leading-none p-[2px] rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227]"
                        >
                          <span
                            aria-hidden="true"
                            className={`block h-[6px] rounded-full transition-all duration-300 ease-out ${
                              isActive
                                ? 'w-4 bg-[#B48712]'
                                : 'w-[6px] bg-[#0B1F4A]/25 hover:bg-[#0B1F4A]/50'
                            }`}
                          />
                        </button>
                      );
                    })}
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
