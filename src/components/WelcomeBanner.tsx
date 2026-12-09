import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Pencil, Star } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getWelcomeMessage,
  type SchoolInfoRecord,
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
  const sectionRef = useRef<HTMLElement | null>(null);
  const [animReady, setAnimReady] = useState(false);
  const [revealed, setRevealed] = useState(true);
  const [isInView, setIsInView] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
  );

  useEffect(() => {
    let active = true;
    getWelcomeMessage()
      .then((data) => {
        if (active) setWelcome(data);
      })
      .catch(() => {
        if (active) setWelcome(null);
      });
    return () => {
      active = false;
    };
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
        <div className="relative welcome-banner-surface overflow-hidden">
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

          <div className="relative z-10 px-4 py-3.5 sm:px-6 sm:py-4 lg:px-8 lg:py-3 grid grid-cols-1 lg:grid-cols-[auto_minmax(0,1fr)] items-center gap-3 sm:gap-4 lg:gap-8 text-center lg:text-left">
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

            {/* RIGHT/CENTRE: Message text filling remaining width, vertically centred, 16-18px, max 2 lines on desktop */}
            <div className="min-w-0">
              <p
                lang={lang === 'as' ? 'as' : 'en'}
                className="text-[16px] sm:text-[17px] lg:text-[17.5px] leading-[1.52] font-medium text-[#0B1F4A] line-clamp-3 lg:line-clamp-2"
              >
                {renderMessageWithSchoolHighlight(activeMessage, schoolNameCandidates)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
