import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Pin,
  Search,
  Share2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ContentPageHero,
  usePageMeta,
} from '../components/PageMetaAndBreadcrumb';
import {
  getAlbum,
  getAlbums,
  getNotice,
  getNotices,
  getSchoolInfo,
  isNoticeRecent,
  isSafeHref,
  PUBLIC_NOTICE_TYPES,
  type GalleryAlbumDetail,
  type GalleryAlbumSummary,
  type PublicNoticeRecord,
  type PublicNoticeType,
  type SchoolInfoRecord,
} from '../services/api';

function noticeTypeBadge(type: PublicNoticeType): string {
  switch (type) {
    case 'Admission':
      return 'bg-[#FEF9E7] text-[#8A6A08] border-[#C9A227]/50';
    case 'Holiday':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Event':
      return 'bg-purple-50 text-purple-800 border-purple-200';
    case 'Result':
      return 'bg-blue-50 text-blue-800 border-blue-200';
    case 'Update':
      return 'bg-teal-50 text-teal-800 border-teal-200';
    default:
      return 'bg-slate-100 text-[#0B1F4A] border-slate-200';
  }
}

function noticeTypeLabel(type: PublicNoticeType | 'All', lang: 'en' | 'as'): string {
  if (lang !== 'as') return type;
  const map: Record<PublicNoticeType | 'All', string> = {
    All: 'সকলো',
    Notice: 'জাননী',
    Update: 'আপডেট',
    Event: 'অনুষ্ঠান',
    Result: 'ফলাফল',
    Admission: 'নামভৰ্তি',
    Holiday: 'বন্ধ',
  };
  return map[type];
}

// ============================================================================
// /notices — Filterable, Searchable, Paginated (10/page), Pinned-first
// ============================================================================
export function PublicNoticesListPage() {
  const { lang, navigate, routeSearch } = useApp();
  const [school, setSchool] = useState<SchoolInfoRecord | null>(null);
  const [selectedType, setSelectedType] = useState<PublicNoticeType | 'All'>(() => {
    const qs = new URLSearchParams(
      routeSearch || (typeof window !== 'undefined' ? window.location.search : '')
    );
    const param = qs.get('type') || qs.get('category') || 'All';
    return PUBLIC_NOTICE_TYPES.includes(param as PublicNoticeType)
      ? (param as PublicNoticeType)
      : 'All';
  });
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PublicNoticeRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSchoolInfo().then(setSchool).catch(() => null);
  }, []);

  useEffect(() => {
    const qs = new URLSearchParams(routeSearch);
    const param = qs.get('type') || qs.get('category');
    if (param && PUBLIC_NOTICE_TYPES.includes(param as PublicNoticeType)) {
      setSelectedType(param as PublicNoticeType);
      setPage(1);
    }
  }, [routeSearch]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      getNotices({ type: selectedType, q: query, page, pageSize: 10 })
        .then((res) => {
          if (!active) return;
          setItems(res.items);
          setTotal(res.total);
          setTotalPages(res.totalPages);
        })
        .catch(() => {
          if (!active) return;
          setItems([]);
          setTotal(0);
          setTotalPages(1);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 120);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [selectedType, query, page]);

  const schoolLabel = school
    ? lang === 'as'
      ? school.schoolNameAs || school.schoolNameEn
      : school.schoolNameEn
    : lang === 'as'
      ? 'বিদ্যালয় ৱেবছাইট'
      : 'School Website';
  usePageMeta(
    lang === 'as' ? `জাননী আৰু বিজ্ঞপ্তি — ${schoolLabel}` : `Notices & Circulars — ${schoolLabel}`,
    lang === 'as'
      ? `${schoolLabel}-ৰ আনুষ্ঠানিক জাননী, আপডেট, অনুষ্ঠান, ফলাফল, নামভৰ্তি আৰু বন্ধৰ বিজ্ঞপ্তি।`
      : `Official notices, updates, events, results, admission announcements, and holiday circulars from ${schoolLabel}.`
  );

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={lang === 'as' ? 'জাননী আৰু বিজ্ঞপ্তি' : 'Notices & Circulars'}
        subtitle={
          lang === 'as'
            ? 'প্ৰকাশিত জাননী, আপডেট, অনুষ্ঠান, ফলাফল, নামভৰ্তি আৰু বন্ধৰ তালিকা।'
            : 'Official school notices, updates, events, results, admission circulars, and holiday announcements.'
        }
        breadcrumbs={[
          { label: lang === 'as' ? 'জাননীসমূহ' : 'Notices' },
        ]}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        {/* Search & Type Filter Chips */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <label htmlFor="notices-search" className="sr-only">
                {lang === 'as' ? 'জাননী সন্ধান কৰক' : 'Search notices'}
              </label>
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="notices-search"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={
                  lang === 'as'
                    ? 'শিৰোনাম বা বিৱৰণেৰে সন্ধান কৰক...'
                    : 'Search by title or keyword...'
                }
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
              />
            </div>
            <p className="text-sm text-slate-600 font-medium">
              {lang === 'as' ? `মুঠ ${total} টা জাননী` : `${total} notice${total === 1 ? '' : 's'} found`}
            </p>
          </div>

          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label={lang === 'as' ? 'জাননীৰ প্ৰকাৰ' : 'Filter by notice type'}
          >
            {(['All', ...PUBLIC_NOTICE_TYPES] as const).map((type) => {
              const active = selectedType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setSelectedType(type);
                    setPage(1);
                  }}
                  aria-pressed={active}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold border transition-colors focus:outline-none focus:ring-2 focus:ring-[#C9A227] ${
                    active
                      ? 'bg-[#0B1F4A] text-white border-[#0B1F4A]'
                      : 'bg-[#F4F7FB] text-slate-700 border-slate-300 hover:border-[#0B1F4A]'
                  }`}
                >
                  {noticeTypeLabel(type, lang)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Notice Cards */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <div className="w-9 h-9 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
            <p className="text-sm text-slate-600">
              {lang === 'as' ? 'লোড হৈ আছে...' : 'Loading notices...'}
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-2">
            <Bell className="w-9 h-9 text-slate-300 mx-auto" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              {lang === 'as' ? 'কোনো জাননী পোৱা নগ’ল' : 'No notices found'}
            </h2>
            <p className="text-sm text-slate-600">
              {lang === 'as'
                ? 'অন্য শ্ৰেণী বা শব্দেৰে পুনৰ চেষ্টা কৰক।'
                : 'Try clearing your search or choosing a different category.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {items.map((item) => {
              const recent = isNoticeRecent(item.date, 7);
              return (
                <article
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200 hover:border-[#C9A227] shadow-xs hover:shadow-sm transition-all p-5 sm:p-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.pinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0B1F4A] text-[#E2BB4B] text-xs font-bold uppercase tracking-wide">
                            <Pin className="w-3 h-3" aria-hidden="true" />
                            <span>{lang === 'as' ? 'পিন কৰা' : 'Pinned'}</span>
                          </span>
                        )}
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold border ${noticeTypeBadge(
                            item.type
                          )}`}
                        >
                          {noticeTypeLabel(item.type, lang)}
                        </span>
                        {recent && (
                          <span
                            {...(lang === 'as' ? { lang: 'as' as const } : {})}
                            className={`px-2 py-0.5 rounded bg-red-600 text-white text-xs font-bold uppercase badge-new-pulse ${
                              lang === 'as' ? 'font-assamese' : ''
                            }`}
                          >
                            {lang === 'as' ? 'নতুন' : 'NEW'}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs font-mono-tabular text-slate-500">
                          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                          {item.date}
                        </span>
                      </div>

                      <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B1F4A]">
                        <a
                          href={`/notices/${encodeURIComponent(item.id)}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/notices/${encodeURIComponent(item.id)}`);
                          }}
                          className="hover:text-[#9A7A16] transition-colors focus:outline-none focus:underline"
                        >
                          {item.title}
                        </a>
                      </h2>

                      <p className="text-sm text-slate-600 leading-relaxed">
                        {item.summary}
                      </p>
                    </div>

                    <a
                      href={`/notices/${encodeURIComponent(item.id)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/notices/${encodeURIComponent(item.id)}`);
                      }}
                      className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F4F7FB] border border-[#C9D6F2] text-sm font-semibold text-[#0B1F4A] hover:bg-[#0B1F4A] hover:text-white transition-colors"
                    >
                      <span>{lang === 'as' ? 'বিস্তাৰিত' : 'Read More'}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination (10 per page) */}
        {totalPages > 1 && (
          <nav
            aria-label={lang === 'as' ? 'জাননীৰ পৃষ্ঠা বিভাজন' : 'Notices pagination'}
            className="flex items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 px-5 py-3.5"
          >
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-[#0B1F4A] hover:bg-slate-50 disabled:opacity-45"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{lang === 'as' ? 'পূৰ্বৱৰ্তী' : 'Previous'}</span>
            </button>

            <span className="text-sm font-semibold text-slate-700 font-mono-tabular">
              {lang === 'as'
                ? `পৃষ্ঠা ${page} / ${totalPages}`
                : `Page ${page} of ${totalPages}`}
            </span>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-[#0B1F4A] hover:bg-slate-50 disabled:opacity-45"
            >
              <span>{lang === 'as' ? 'পৰৱৰ্তী' : 'Next'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// /notices/:id — Share-friendly detail page with attachment link/image
// ============================================================================
export function PublicNoticeDetailPage({ id }: { id: string }) {
  const { lang, navigate } = useApp();
  const [school, setSchool] = useState<SchoolInfoRecord | null>(null);
  const [notice, setNotice] = useState<PublicNoticeRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([getSchoolInfo(), getNotice(id)])
      .then(([info, rec]) => {
        if (!active) return;
        setSchool(info);
        setNotice(rec);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const schoolLabel = school
    ? lang === 'as'
      ? school.schoolNameAs || school.schoolNameEn
      : school.schoolNameEn
    : lang === 'as'
      ? 'বিদ্যালয় ৱেবছাইট'
      : 'School Website';
  usePageMeta(
    notice
      ? `${notice.title} — ${schoolLabel}`
      : lang === 'as'
        ? `জাননী — ${schoolLabel}`
        : `Notice — ${schoolLabel}`,
    notice
      ? notice.summary
      : lang === 'as'
        ? `${schoolLabel}-ৰ আনুষ্ঠানিক জাননীৰ বিৱৰণ।`
        : `Official notice detail from ${schoolLabel}.`
  );

  const handleShare = async () => {
    const shareUrl = window.location.href;
    const shareTitle = notice?.title || schoolLabel;
    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, url: shareUrl });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={
          notice
            ? notice.title
            : lang === 'as'
              ? 'জাননীৰ বিৱৰণ'
              : 'Notice Detail'
        }
        breadcrumbs={[
          { label: lang === 'as' ? 'জাননীসমূহ' : 'Notices', href: '/notices' },
          { label: notice ? notice.id : id },
        ]}
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/notices')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B1F4A] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === 'as' ? 'সকলো জাননীলৈ ঘূৰি যাওক' : 'Back to Notices'}</span>
          </button>

          {notice && (
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-300 text-sm font-semibold text-[#0B1F4A] hover:border-[#C9A227]"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>{lang === 'as' ? 'লিংক কপি কৰা হৈছে' : 'Link Copied'}</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  <span>{lang === 'as' ? 'শ্বেয়াৰ কৰক' : 'Share Notice'}</span>
                </>
              )}
            </button>
          )}
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <div className="w-9 h-9 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
          </div>
        ) : !notice ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-2">
            <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
              {lang === 'as' ? 'জাননী পোৱা নগ’ল' : 'Notice not found'}
            </h2>
            <p className="text-sm text-slate-600">
              {lang === 'as'
                ? 'এই জাননীটো আঁতৰোৱা হৈছে বা উপলব্ধ নহয়।'
                : 'The requested notice may have been moved or removed.'}
            </p>
          </div>
        ) : (
          <article className="card-gradient-static card-theme-gold bg-white p-6 sm:p-10 space-y-6">
            <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200 pb-4">
              {notice.pinned && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-[#0B1F4A] text-[#E2BB4B] text-xs font-bold uppercase">
                  <Pin className="w-3 h-3" />
                  <span>{lang === 'as' ? 'পিন কৰা' : 'Pinned'}</span>
                </span>
              )}
              <span
                className={`px-2.5 py-0.5 rounded text-xs font-bold border ${noticeTypeBadge(
                  notice.type
                )}`}
              >
                {noticeTypeLabel(notice.type, lang)}
              </span>
              {isNoticeRecent(notice.date, 7) && (
                <span
                  {...(lang === 'as' ? { lang: 'as' as const } : {})}
                  className={`px-2 py-0.5 rounded bg-red-600 text-white text-xs font-bold uppercase ${
                    lang === 'as' ? 'font-assamese' : ''
                  }`}
                >
                  {lang === 'as' ? 'নতুন' : 'NEW'}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 text-sm font-mono-tabular text-slate-600 ml-auto">
                <Calendar className="w-4 h-4 text-[#9A7A16]" />
                {notice.date}
              </span>
            </div>

            <div className="space-y-4 text-[15px] sm:text-base text-slate-800 leading-relaxed whitespace-pre-line">
              <p className="font-medium text-[#0B1F4A]">{notice.summary}</p>
              <p>{notice.body}</p>
            </div>

            {notice.imageUrl && (
              <figure className="space-y-2 pt-2">
                <img
                  src={notice.imageUrl}
                  alt={notice.title}
                  loading="lazy"
                  className="w-full rounded-xl border border-slate-200 object-cover"
                />
              </figure>
            )}

            {notice.attachmentUrl && isSafeHref(notice.attachmentUrl) && (
              <div className="pt-4 border-t border-slate-200">
                {notice.attachmentUrl.startsWith('/') ? (
                  <button
                    type="button"
                    onClick={() => navigate(notice.attachmentUrl!)}
                    className="btn-pro btn-pro-navy px-5 py-2.5 text-sm"
                  >
                    <FileText className="w-4 h-4" />
                    <span>
                      {notice.attachmentLabel ||
                        (lang === 'as' ? 'সংলগ্ন লিংক খোলক' : 'Open Attachment')}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <a
                    href={notice.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-pro btn-pro-navy px-5 py-2.5 text-sm"
                  >
                    <FileText className="w-4 h-4" />
                    <span>
                      {notice.attachmentLabel ||
                        (lang === 'as' ? 'সংলগ্ন ফাইল খোলক' : 'Open Attachment')}
                    </span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
            )}
          </article>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// /gallery — Albums grid (lazy-loaded)
// ============================================================================
export function PublicGalleryAlbumsPage() {
  const { lang, navigate } = useApp();
  const [school, setSchool] = useState<SchoolInfoRecord | null>(null);
  const [albums, setAlbums] = useState<GalleryAlbumSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([getSchoolInfo(), getAlbums()])
      .then(([info, list]) => {
        if (!active) return;
        setSchool(info);
        setAlbums(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const schoolLabel = school
    ? lang === 'as'
      ? school.schoolNameAs || school.schoolNameEn
      : school.schoolNameEn
    : lang === 'as'
      ? 'বিদ্যালয় ৱেবছাইট'
      : 'School Website';
  usePageMeta(
    lang === 'as' ? `ফটো গেলাৰী — ${schoolLabel}` : `Photo Gallery — ${schoolLabel}`,
    lang === 'as'
      ? `${schoolLabel}-ৰ চৌহদ, ক্ৰীড়া, বিজ্ঞান আৰু সাংস্কৃতিক ফটো এলবামসমূহ।`
      : `Campus, sports, science, and cultural photo albums from ${schoolLabel}.`
  );

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={lang === 'as' ? 'ফটো গেলাৰী' : 'Photo Gallery'}
        subtitle={
          lang === 'as'
            ? 'বিদ্যালয়ৰ অনুষ্ঠান, ক্ৰীড়া, বিজ্ঞান আৰু সাংস্কৃতিক কাৰ্যসূচীৰ এলবামসমূহ।'
            : 'Explore school albums across campus life, sports, science, and cultural observances.'
        }
        breadcrumbs={[{ label: lang === 'as' ? 'গেলাৰী' : 'Gallery' }]}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <div className="w-9 h-9 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
          </div>
        ) : albums.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-14 text-center space-y-2">
            <ImageIcon className="w-10 h-10 text-slate-300 mx-auto" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              {lang === 'as' ? 'কোনো এলবাম আপলোড কৰা হোৱা নাই' : 'No photo albums yet'}
            </h2>
            <p className="text-sm text-slate-600">
              {lang === 'as'
                ? 'বিদ্যালয়ে ফটো এলবাম প্ৰকাশ কৰিলে ইয়াত দেখা যাব।'
                : 'Albums will appear here once published by the school.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {albums.map((alb) => (
              <a
                key={alb.id}
                href={`/gallery/${encodeURIComponent(alb.id)}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/gallery/${encodeURIComponent(alb.id)}`);
                }}
                className="group bg-white rounded-2xl border border-slate-200 hover:border-[#C9A227] overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
              >
                <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                  <img
                    src={alb.coverUrl}
                    alt={alb.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-5 space-y-2 flex-1 flex flex-col">
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono-tabular">
                    <span>{alb.date}</span>
                    <span className="font-semibold text-[#0B1F4A]">
                      {alb.photoCount} {lang === 'as' ? 'খন ফটো' : 'photos'}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#0B1F4A] group-hover:text-[#9A7A16] transition-colors">
                    {alb.title}
                  </h2>
                  <p className="text-sm text-slate-600 line-clamp-2 mt-auto">
                    {alb.description}
                  </p>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// /gallery/:id — Album detail with accessible Lightbox (keyboard + swipe)
// ============================================================================
export function PublicGalleryAlbumDetailPage({ id }: { id: string }) {
  const { lang, navigate } = useApp();
  const [school, setSchool] = useState<SchoolInfoRecord | null>(null);
  const [album, setAlbum] = useState<GalleryAlbumDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([getSchoolInfo(), getAlbum(id)])
      .then(([info, detail]) => {
        if (!active) return;
        setSchool(info);
        setAlbum(detail);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const totalPhotos = album?.photos.length || 0;

  const goPrev = useCallback(() => {
    if (totalPhotos === 0) return;
    setLightboxIdx((prev) =>
      prev === null ? null : (prev - 1 + totalPhotos) % totalPhotos
    );
  }, [totalPhotos]);

  const goNext = useCallback(() => {
    if (totalPhotos === 0) return;
    setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % totalPhotos));
  }, [totalPhotos]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, goPrev, goNext]);

  const schoolLabel = school
    ? lang === 'as'
      ? school.schoolNameAs || school.schoolNameEn
      : school.schoolNameEn
    : lang === 'as'
      ? 'বিদ্যালয় ৱেবছাইট'
      : 'School Website';
  usePageMeta(
    album
      ? `${album.title} — ${schoolLabel}`
      : lang === 'as'
        ? `এলবাম — ${schoolLabel}`
        : `Album — ${schoolLabel}`,
    album
      ? album.description
      : lang === 'as'
        ? `${schoolLabel}-ৰ ফটো এলবাম।`
        : `Photo album from ${schoolLabel}.`
  );

  const activePhoto =
    album && lightboxIdx !== null ? album.photos[lightboxIdx] || null : null;

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={album ? album.title : lang === 'as' ? 'এলবাম' : 'Photo Album'}
        subtitle={album?.description}
        breadcrumbs={[
          { label: lang === 'as' ? 'গেলাৰী' : 'Gallery', href: '/gallery' },
          { label: album ? album.title : id },
        ]}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <button
          type="button"
          onClick={() => navigate('/gallery')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B1F4A] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'as' ? 'সকলো এলবামলৈ উভতি যাওক' : 'Back to Albums'}</span>
        </button>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <div className="w-9 h-9 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
          </div>
        ) : !album || album.photos.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-2">
            <ImageIcon className="w-10 h-10 text-slate-300 mx-auto" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              {lang === 'as' ? 'এলবামত কোনো ফটো নাই' : 'No photos in this album'}
            </h2>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {album.photos.map((photo, idx) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="group text-left bg-white rounded-2xl border border-slate-200 hover:border-[#C9A227] overflow-hidden shadow-xs focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
              >
                <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                  <img
                    src={photo.url}
                    alt={photo.caption}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <p className="px-4 py-3 text-sm text-slate-700 truncate">
                  {photo.caption}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox Modal (Keyboard + Touch Swipe) */}
      {activePhoto && lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.caption}
          onTouchStart={(e) => {
            touchStartXRef.current = e.changedTouches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const start = touchStartXRef.current;
            const end = e.changedTouches[0]?.clientX ?? null;
            touchStartXRef.current = null;
            if (start === null || end === null) return;
            const delta = end - start;
            if (delta > 50) goPrev();
            if (delta < -50) goNext();
          }}
        >
          <div className="w-full max-w-5xl flex items-center justify-between text-white pb-3">
            <span className="font-mono-tabular text-sm text-slate-200">
              {lightboxIdx + 1} / {totalPhotos}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label={lang === 'as' ? 'লাইটবক্স বন্ধ কৰক' : 'Close lightbox'}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative w-full max-w-5xl flex items-center justify-center gap-3">
            {totalPhotos > 1 && (
              <button
                type="button"
                onClick={goPrev}
                aria-label={lang === 'as' ? 'পূৰ্বৰ ফটো' : 'Previous photo'}
                className="shrink-0 p-2.5 sm:p-3 rounded-full bg-white/15 hover:bg-white/30 text-white"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            <img
              src={activePhoto.url}
              alt={activePhoto.caption}
              className="max-h-[74vh] max-w-full rounded-xl object-contain bg-black"
            />

            {totalPhotos > 1 && (
              <button
                type="button"
                onClick={goNext}
                aria-label={lang === 'as' ? 'পৰৱৰ্তী ফটো' : 'Next photo'}
                className="shrink-0 p-2.5 sm:p-3 rounded-full bg-white/15 hover:bg-white/30 text-white"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          <p className="text-sm text-slate-200 text-center mt-4 max-w-2xl">
            {activePhoto.caption}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {lang === 'as'
              ? 'কীব’ৰ্ড তীৰ (← / →) বা ছোৱাইপ ব্যৱহাৰ কৰক · বন্ধ কৰিবলৈ Esc টিপক'
              : 'Use arrow keys (← / →) or swipe · Press Esc to close'}
          </p>
        </div>
      )}
    </div>
  );
}
