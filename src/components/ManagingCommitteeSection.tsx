import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { type CommitteeMemberRecord } from '../services/api';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getInitials(name: string): string {
  const clean = name.replace(/\(.*?\)/g, '').trim();
  if (!clean) return 'MC';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

const CARD_TOP_GRADIENTS = [
  'bg-gradient-to-r from-[#0B1F4A] via-[#1D4ED8] to-[#C9A227]',
  'bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#C9A227]',
  'bg-gradient-to-r from-[#5B21B6] via-[#8B5CF6] to-[#C9A227]',
] as const;

interface ManagingCommitteeSectionProps {
  members: CommitteeMemberRecord[];
  lang: 'en' | 'as';
}

export function ManagingCommitteeSection({
  members,
  lang,
}: ManagingCommitteeSectionProps) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [hiddenUntilView, setHiddenUntilView] = useState(false);
  const [revealed, setRevealed] = useState(true);
  const [failedPhotoIds, setFailedPhotoIds] = useState<Record<string, boolean>>({});

  useLayoutEffect(() => {
    const el = gridRef.current;
    if (!el || typeof window === 'undefined') return;
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      setHiddenUntilView(false);
      setRevealed(true);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight - 16) {
      setHiddenUntilView(false);
      setRevealed(true);
      return;
    }
    setHiddenUntilView(true);
    setRevealed(false);
  }, [members.length]);

  useEffect(() => {
    if (!hiddenUntilView || revealed) return;
    const el = gridRef.current;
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
      { threshold: 0.12, rootMargin: '0px 0px -16px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hiddenUntilView, revealed]);

  const handlePhotoError = (id: string) => {
    setFailedPhotoIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const committeeTitleMap: Record<string, string> = {
    'Committee President': 'সমিতিৰ সভাপতি',
    'Committee Secretary': 'সমিতিৰ সম্পাদক',
    'Academic Representative': 'শৈক্ষিক প্ৰতিনিধি',
  };

  return (
    <section id="management" className="scroll-mt-20 space-y-5">
      <div>
        <h2
          {...(lang === 'as' ? { lang: 'as' as const } : {})}
          className={`font-display text-2xl font-bold text-[#0B1F4A] ${
            lang === 'as' ? 'font-assamese leading-[1.7]' : ''
          }`}
        >
          {lang === 'as' ? 'পৰিচালনা সমিতি' : 'Managing Committee'}
        </h2>
      </div>

      {members.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-600">
          {lang === 'as'
            ? 'পৰিচালনা সমিতিৰ তথ্য শীঘ্ৰেই উপলব্ধ হ’ব।'
            : 'Managing Committee details will appear here once updated by the school.'}
        </div>
      ) : (
        <div
          ref={gridRef}
          className="grid grid-cols-[minmax(0,260px)] sm:grid-cols-[repeat(2,minmax(0,260px))] lg:grid-cols-[repeat(3,minmax(0,260px))] justify-center gap-[20px]"
        >
          {members.map((member, idx) => {
            const topGradient =
              CARD_TOP_GRADIENTS[idx % CARD_TOP_GRADIENTS.length];
            const photoSrc = (member.photo || '').trim();
            const showPhoto = Boolean(photoSrc) && !failedPhotoIds[member.id];

            const roleEn = (member.role?.en || '').trim();
            const roleAs = (member.role?.as || '').trim();
            const primaryRole =
              lang === 'as' ? roleAs || roleEn : roleEn || roleAs;
            const primaryIsAs =
              (lang === 'as' && Boolean(roleAs)) || (!roleEn && Boolean(roleAs));
            const displayTitle =
              lang === 'as' && member.title
                ? committeeTitleMap[member.title] || member.title
                : member.title;
            const titleIsAs =
              lang === 'as' && Boolean(displayTitle && committeeTitleMap[member.title || '']);

            const revealClasses = hiddenUntilView
              ? `committee-fade-item ${
                  revealed
                    ? 'opacity-100 translate-y-0'
                    : 'opacity-0 translate-y-3.5'
                }`
              : '';

            return (
              <div
                key={member.id || `${member.name}-${idx}`}
                className={revealClasses}
                style={
                  hiddenUntilView && revealed
                    ? { transitionDelay: `${idx * 120}ms` }
                    : undefined
                }
              >
                <article className="committee-card h-full w-full max-w-[260px] mx-auto bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
                  <div
                    aria-hidden="true"
                    className={`h-[3.5px] w-full ${topGradient}`}
                  />

                  <div className="p-4 flex-1 flex flex-col items-center text-center min-w-0">
                    {/* Portrait Photo (4:5 ratio, top-center crop, 3px gold gradient border + thin navy ring + rgba(11,31,75,0.06) overlay) */}
                    <div className="w-[140px] sm:w-[clamp(130px,19vw,150px)] mx-auto aspect-[4/5] rounded-xl p-[3px] bg-gradient-to-br from-[#F6DF92] via-[#C9A227] to-[#9A7A16] ring-1 ring-[#0B1F4A]/25 shadow-[0_10px_24px_-10px_rgba(11,31,74,0.22)]">
                      <div className="relative w-full h-full rounded-[9px] overflow-hidden bg-[#F4F7FB]">
                        {showPhoto ? (
                          <>
                            <img
                              src={photoSrc}
                              alt={`${member.name}${primaryRole ? ` — ${primaryRole}` : ''}`}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onError={() => handlePhotoError(member.id)}
                              className="committee-photo-img w-full h-full object-cover object-top"
                            />
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 bg-[#0B1F4A]/[0.06] ring-1 ring-inset ring-[#0B1F4A]/10 rounded-[9px]"
                            />
                          </>
                        ) : (
                          <div
                            aria-hidden="true"
                            className="w-full h-full bg-gradient-to-br from-[#0B1F4A] to-[#1D4ED8] text-[#F6DF92] flex items-center justify-center font-display text-2xl font-bold ring-1 ring-inset ring-[#0B1F4A]/20 rounded-[9px]"
                          >
                            {getInitials(member.name)}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Role Badge (Gold Pill, single language per toggle) */}
                    {primaryRole && (
                      <div className="mt-[10px] inline-flex flex-col items-center px-3 py-0.5 rounded-full bg-gradient-to-r from-[#FEF7E0] via-[#FDEEB9] to-[#FEF7E0] border border-[#C9A227]/65 shadow-xs max-w-full">
                        <span
                          {...(primaryIsAs ? { lang: 'as' as const } : {})}
                          className={`text-[11px] sm:text-[12px] font-bold tracking-wide text-[#7A5B06] ${
                            primaryIsAs ? 'font-assamese leading-[1.6]' : ''
                          }`}
                        >
                          {primaryRole}
                        </span>
                      </div>
                    )}

                    {/* Member Name & Designation */}
                    <div className={`${primaryRole ? 'mt-[8px]' : 'mt-[10px]'} min-w-0 w-full`}>
                      <h3 className="font-display text-[16px] font-bold text-[#0B1F4A] leading-snug break-words">
                        {member.name}
                      </h3>
                      {displayTitle && (
                        <p
                          {...(titleIsAs ? { lang: 'as' as const } : {})}
                          className={`mt-[4px] text-[13px] font-medium text-slate-600 break-words ${
                            titleIsAs ? 'font-assamese leading-[1.6]' : ''
                          }`}
                        >
                          {displayTitle}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
