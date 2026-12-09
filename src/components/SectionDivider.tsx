import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

export function SectionDivider({ className = '' }: { className?: string }) {
  return (
    <div
      role="separator"
      aria-hidden="true"
      className={`w-full px-[10px] sm:px-[12px] lg:px-[16px] my-[28px] ${className}`}
    >
      <div className="relative flex items-center justify-center">
        <div className="section-divider-line w-full h-[3px] rounded-full" />
        <span className="section-divider-emblem relative z-10 shrink-0 -mx-2" />
      </div>
    </div>
  );
}

/**
 * Lightweight CSS-only IntersectionObserver entrance reveal:
 * - Elements already visible in the initial viewport do not animate (no flash).
 * - Below-the-fold elements fade-up once (opacity 0->1, translateY 16px->0, 400ms ease-out).
 * - Respects prefers-reduced-motion.
 */
export function SectionReveal({
  children,
  className = '',
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [readyToAnimate, setReadyToAnimate] = useState(false);
  const [revealed, setRevealed] = useState(true);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;

    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      setReadyToAnimate(false);
      setRevealed(true);
      return;
    }

    const rect = el.getBoundingClientRect();
    const alreadyInView = rect.top < window.innerHeight - 16;
    if (alreadyInView) {
      setReadyToAnimate(false);
      setRevealed(true);
      return;
    }

    setRevealed(false);
    setReadyToAnimate(true);
  }, []);

  useEffect(() => {
    if (!readyToAnimate || revealed) return;
    const el = ref.current;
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
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [readyToAnimate, revealed]);

  const animClass = readyToAnimate
    ? `section-reveal-transition ${revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-[16px]'}`
    : '';

  return (
    <div ref={ref} id={id} className={`${animClass} ${className}`.trim()}>
      {children}
    </div>
  );
}
