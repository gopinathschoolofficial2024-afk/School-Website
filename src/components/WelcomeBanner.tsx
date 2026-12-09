import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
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
          <strong className="font-bold text-[#7A560A]">{matched}</strong>
          {after}
        </>
      );
    }
  }

  return message;
}

export function WelcomeBanner({ schoolInfo }: WelcomeBannerProps) {
  const { lang, navigate } = useApp();
  const [welcome, setWelcome] = useState<WelcomeMessageRecord | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const [animReady, setAnimReady] = useState(false);
  const [revealed, setRevealed] = useState(true);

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
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight - 16) {
      setAnimReady(false);
      setRevealed(true);
      return;
    }

    setRevealed(false);
    setAnimReady(true);
  }, [hasContent]);

  useEffect(() => {
    if (!hasContent || !animReady || revealed) return;
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -20px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasContent, animReady, revealed]);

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

  return (
    <section
      ref={sectionRef}
      aria-label={lang === 'as' ? 'স্বাগতম বাৰ্তা' : 'School Welcome Banner'}
      className={`w-full px-[10px] sm:px-[12px] lg:px-[16px] my-[28px] ${revealClasses}`.trim()}
    >
      <div className="relative rounded-[16px] border border-[#C9A227]/65 welcome-banner-surface shadow-[0_6px_24px_-8px_rgba(11,31,74,0.12)] overflow-hidden">
        {/* Subtle lattice pattern matching the header at 6% opacity */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 welcome-banner-pattern opacity-[0.06]"
        />

        {/* Slim navy -> gold -> teal top gradient line with subtle shimmer */}
        <div aria-hidden="true" className="welcome-top-line h-[3.5px] w-full" />

        <div className="relative z-10 px-5 py-5 sm:px-7 sm:py-6 lg:px-8 lg:py-6 grid grid-cols-1 lg:grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-5 lg:gap-8 text-center lg:text-left">
          {/* LEFT: Gold diamond emblem + Assamese heading + gold underline (+ EN label in EN mode) */}
          <div className="flex flex-col items-center lg:items-start shrink-0">
            <div className="flex items-center justify-center lg:justify-start gap-3">
              <div
                className="relative flex items-center justify-center w-9 h-9 shrink-0"
                aria-hidden="true"
              >
                <span className="welcome-emblem-halo absolute inset-0 rounded-full" />
                <svg
                  viewBox="0 0 36 36"
                  className="relative w-8 h-8 drop-shadow-[0_2px_4px_rgba(122,86,10,0.28)]"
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
                      <stop offset="0%" stopColor="#E6C350" />
                      <stop offset="50%" stopColor="#C9A227" />
                      <stop offset="100%" stopColor="#9A7A16" />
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
                    strokeOpacity="0.74"
                    strokeWidth="1.1"
                  />
                  <circle cx="18" cy="18" r="2.6" fill="#0B1F4A" />
                </svg>
              </div>

              {welcome.headingAs && (
                <h2
                  lang="as"
                  className="welcome-heading-as font-bold text-[#0B1F4A] leading-[1.2] tracking-tight"
                >
                  {welcome.headingAs}
                </h2>
              )}
            </div>

            <div
              aria-hidden="true"
              className="mt-2 h-[2.5px] w-16 rounded-full bg-gradient-to-r from-[#C9A227] via-[#E2BE4B] to-[#9A7A16]"
            />

            {lang === 'en' && welcome.headingEn && (
              <p className="mt-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[#7A560A]">
                {welcome.headingEn}
              </p>
            )}
          </div>

          {/* CENTRE: Bilingual welcome message (16-18px, max 3 lines, school name highlighted) */}
          <div className="min-w-0">
            <p
              lang={lang === 'as' ? 'as' : 'en'}
              className="text-[16px] sm:text-[17px] lg:text-[18px] leading-[1.7] text-[#1E293B] line-clamp-3"
            >
              {renderMessageWithSchoolHighlight(activeMessage, schoolNameCandidates)}
            </p>
          </div>

          {/* RIGHT: Two compact buttons */}
          {welcome.showButtons && (
            <div className="flex flex-wrap items-center justify-center lg:justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/admission')}
                className="btn-pro btn-pro-gold px-4 py-2.5 text-sm font-bold whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1F4A] focus-visible:ring-offset-2"
              >
                <span>{lang === 'as' ? 'অনলাইন নামভৰ্তি' : 'Online Admission'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="btn-pro btn-pro-outline px-4 py-2.5 text-sm font-bold whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1F4A] focus-visible:ring-offset-2"
              >
                <span>{lang === 'as' ? 'যোগাযোগ কৰক' : 'Contact Us'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
