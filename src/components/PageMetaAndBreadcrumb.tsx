import React, { useEffect } from 'react';
import { ChevronRight, Home } from 'lucide-react';
import { useApp } from '../context/AppContext';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

/**
 * Sets document.title and updates <meta name="description"> safely for every public page.
 */
export function usePageMeta(title: string, description: string): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = title;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'description';
      document.head.appendChild(meta);
    }
    meta.content = description;
  }, [title, description]);
}

export function ContentPageHero({
  title,
  subtitle,
  breadcrumbs,
  badge,
}: {
  title: string;
  subtitle?: string;
  breadcrumbs: BreadcrumbItem[];
  badge?: string;
}) {
  const { lang, navigate } = useApp();

  return (
    <section className="bg-[#0B1F4A] text-white border-b-2 border-[#C9A227]/50 relative overflow-hidden">
      <div className="absolute inset-0 bg-school-lattice opacity-65 pointer-events-none" />
      <div
        className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-3"
        {...(lang === 'as' ? { lang: 'as' as const } : {})}
      >
        <nav aria-label={lang === 'as' ? 'ব্ৰেডক্ৰাম্ব' : 'Breadcrumb'}>
          <ol className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-slate-300">
            <li>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/');
                }}
                className="inline-flex items-center gap-1 hover:text-[#E2BB4B] transition-colors"
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'as' ? 'মূল পৃষ্ঠা' : 'Home'}</span>
              </a>
            </li>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <li key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  {crumb.href && !isLast ? (
                    <a
                      href={crumb.href}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(crumb.href!);
                      }}
                      className="hover:text-[#E2BB4B] transition-colors"
                    >
                      {crumb.label}
                    </a>
                  ) : (
                    <span
                      aria-current={isLast ? 'page' : undefined}
                      className="text-[#F6DF92] font-semibold"
                    >
                      {crumb.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        {badge && (
          <p className="text-xs font-bold uppercase tracking-widest text-[#E2BB4B] pt-1">
            {badge}
          </p>
        )}

        <h1
          className={`font-display text-3xl sm:text-4xl font-bold text-white tracking-tight ${
            lang === 'as' ? 'font-assamese leading-[1.45]' : ''
          }`}
        >
          {title}
        </h1>
        {subtitle && (
          <p
            className={`text-sm sm:text-base text-slate-200 max-w-3xl ${
              lang === 'as' ? 'font-assamese leading-[1.7]' : 'leading-relaxed'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}
