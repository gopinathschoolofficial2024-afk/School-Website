import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  IndianRupee,
  Info,
  LogOut,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ContentPageHero, usePageMeta } from '../components/PageMetaAndBreadcrumb';
import { CaptchaBox } from '../components/CaptchaBox';
import {
  computeDueStatus,
  getCurrentStudentSession,
  getLibraryInfo,
  getMyIssuedBooks,
  getMyLibraryFines,
  getSchoolInfo,
  isStudentSessionIdleExpired,
  LIBRARY_BOOK_CATEGORIES,
  searchBooks,
  studentLogout,
  touchStudentSession,
  type BookCategory,
  type IssuedBookRecord,
  type LibraryInfoRecord,
  type SchoolInfoRecord,
  type SearchBooksResult,
  type StudentLibraryFinesData,
  type StudentSession,
} from '../services/api';

function formatReadableDate(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return iso || '—';
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function SampleBanner({ lang }: { lang: 'en' | 'as' }) {
  return (
    <div
      className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-sm text-amber-950 flex items-center gap-2.5"
      role="note"
    >
      <Info className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
      <span>
        {lang === 'as'
          ? 'নমুনা তথ্য: বিদ্যালয়ৰ মূল পুথিভঁৰাল তালিকা সংযুক্ত হ’লে ইয়াত আপডেট হ’ব।'
          : 'Sample mock data shown for preview. Live library records will appear once connected.'}
      </span>
    </div>
  );
}

// ============================================================================
// /library — PUBLIC LIBRARY PAGE (ZERO member or student data anywhere)
// ============================================================================
export function PublicLibraryPage() {
  const { lang, navigate } = useApp();

  const [school, setSchool] = useState<SchoolInfoRecord | null>(null);
  const [libraryInfo, setLibraryInfo] = useState<LibraryInfoRecord | null>(null);
  const [infoLoading, setInfoLoading] = useState(true);
  const [infoError, setInfoError] = useState<string | null>(null);

  // Search form state
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<BookCategory | 'All'>('All');
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaError, setCaptchaError] = useState<string | null>(null);

  // Search results state
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchBooksResult | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const loadInfo = useCallback(async () => {
    setInfoLoading(true);
    setInfoError(null);
    try {
      const [info, lib] = await Promise.all([getSchoolInfo(), getLibraryInfo()]);
      setSchool(info);
      setLibraryInfo(lib);
    } catch (err) {
      setInfoError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'পুথিভঁৰালৰ তথ্য লোড কৰিব পৰা নগ’ল। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।'
            : 'Unable to load library information. Please try again.'
      );
    } finally {
      setInfoLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadInfo();
  }, [loadInfo]);

  const schoolName = school
    ? lang === 'as'
      ? school.schoolNameAs || school.schoolNameEn
      : school.schoolNameEn
    : '';

  usePageMeta(
    lang === 'as'
      ? school
        ? `বিদ্যালয় পুথিভঁৰাল — ${school.schoolNameAs || school.schoolNameEn}`
        : 'বিদ্যালয় পুথিভঁৰাল'
      : school
        ? `School Library — ${school.schoolNameEn}`
        : 'School Library',
    lang === 'as'
      ? 'বিদ্যালয়ৰ পুথিভঁৰালৰ সময়সূচী, পঠন কক্ষৰ নিয়মাৱলী আৰু কিতাপ অনুসন্ধান।'
      : 'School library timings, reading room rules, and public book catalog search.'
  );

  const runSearch = async (targetPage: number) => {
    setSearchError(null);
    setCaptchaError(null);

    const trimmed = query.trim();
    if (!captchaToken) {
      setCaptchaError(
        lang === 'as'
          ? 'অনুসন্ধান কৰাৰ আগতে মানৱ সত্যাপন বাকচত টিক দিয়ক।'
          : 'Please tick the verification checkbox before searching.'
      );
      return;
    }
    if (trimmed.length > 0 && trimmed.length < 3) {
      setSearchError(
        lang === 'as'
          ? 'অনুগ্ৰহ কৰি কমপক্ষে ৩ টা আখৰ লিখক (কিতাপৰ নাম বা লেখক)।'
          : 'Please enter at least 3 characters to search by title or author.'
      );
      return;
    }
    if (trimmed.length === 0 && category === 'All') {
      setSearchError(
        lang === 'as'
          ? 'কমপক্ষে ৩ টা আখৰ লিখক অথবা এটা শ্ৰেণী বাছনি কৰক।'
          : 'Enter at least 3 characters (title/author) or pick a category.'
      );
      return;
    }

    setSearching(true);
    setHasSearched(true);
    try {
      const res = await searchBooks({
        q: trimmed,
        category,
        page: targetPage,
        pageSize: 10,
        captchaToken,
      });
      setResult(res);
    } catch (err) {
      setSearchError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'এই মুহূৰ্তত কিতাপ বিচাৰিব পৰা নগ’ল।'
            : 'Unable to search books right now.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(1);
  };

  const handleClearSearch = () => {
    setQuery('');
    setCategory('All');
    setSearchError(null);
    setCaptchaError(null);
    setResult(null);
    setHasSearched(false);
  };

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={lang === 'as' ? 'বিদ্যালয় পুথিভঁৰাল' : 'School Library'}
        subtitle={
          schoolName
            ? `${schoolName}${school?.session ? ` · ${lang === 'as' ? 'শিক্ষাবৰ্ষ' : 'Session'} ${school.session}` : ''}`
            : undefined
        }
        breadcrumbs={[{ label: lang === 'as' ? 'পুথিভঁৰাল' : 'Library' }]}
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {(school?.isSample || libraryInfo?.isSample) && <SampleBanner lang={lang} />}

        {infoError && (
          <div
            className="rounded-2xl bg-red-50 border border-red-200 p-4 sm:p-5 text-sm text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            role="alert"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{infoError}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadInfo()}
              className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-red-300 text-sm font-semibold text-red-900 hover:bg-red-100"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'as' ? 'পুনৰ চেষ্টা' : 'Retry'}</span>
            </button>
          </div>
        )}

        {/* Intro, Timings & Rules */}
        {infoLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 animate-pulse" aria-busy="true">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <div className="h-6 w-52 rounded bg-slate-200" />
              <div className="h-4 w-full rounded bg-slate-100" />
              <div className="h-4 w-5/6 rounded bg-slate-100" />
              <div className="h-20 w-full rounded-xl bg-slate-100 mt-2" />
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <div className="h-6 w-36 rounded bg-slate-200" />
              <div className="h-4 w-full rounded bg-slate-100" />
              <div className="h-4 w-full rounded bg-slate-100" />
              <div className="h-4 w-3/4 rounded bg-slate-100" />
            </div>
          </div>
        ) : libraryInfo ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            {/* About & Timings Card */}
            <section className="lg:col-span-2 bg-white rounded-2xl border border-[#C9D6F2] shadow-xs overflow-hidden flex flex-col justify-between">
              <div>
                <div className="h-[3px] bg-gradient-to-r from-[#0B1F4A] via-[#C9A227] to-[#0F766E]" />
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0B1F4A] to-[#1D4ED8] text-white flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                        {lang === 'as' ? 'আমাৰ পুথিভঁৰালৰ বিষয়ে' : 'About Our Library'}
                      </h2>
                      {schoolName && (
                        <p className="text-sm text-slate-600">{schoolName}</p>
                      )}
                    </div>
                  </div>

                  <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                    {lang === 'as' ? libraryInfo.introAs : libraryInfo.introEn}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="rounded-xl bg-[#F4F7FB] border border-slate-200 p-3.5 flex items-start gap-3">
                      <Clock
                        className="w-5 h-5 text-[#9A7A16] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="text-sm">
                        <p className="font-bold text-[#0B1F4A]">
                          {lang === 'as' ? 'খোলাৰ সময়' : 'Library Timings'}
                        </p>
                        <p className="text-slate-600 mt-0.5">
                          {lang === 'as' ? libraryInfo.timingsAs : libraryInfo.timingsEn}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#F4F7FB] border border-slate-200 p-3.5 flex items-start gap-3">
                      <MapPin
                        className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="text-sm">
                        <p className="font-bold text-[#0B1F4A]">
                          {lang === 'as' ? 'অৱস্থান আৰু সীমা' : 'Location & Borrowing'}
                        </p>
                        <p className="text-slate-600 mt-0.5">
                          {lang === 'as' ? libraryInfo.locationAs : libraryInfo.locationEn}
                        </p>
                        <p className="text-slate-700 font-medium mt-1">
                          {lang === 'as'
                            ? `সৰ্বাধিক ${libraryInfo.maxBooksPerStudent} খন কিতাপ · ${libraryInfo.loanPeriodDays} দিন`
                            : `Up to ${libraryInfo.maxBooksPerStudent} books · ${libraryInfo.loanPeriodDays} days`}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 sm:px-6 py-4 bg-[#F9FBFF] border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-600">
                  {lang === 'as'
                    ? 'আপোনাৰ লোৱা কিতাপ আৰু জৰিমনা চাবলৈ ছাত্ৰ পৰ্টেলত লগইন কৰক।'
                    : 'Students can check issued books & fines in the Student Portal.'}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/student/library')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4A] hover:bg-[#071535] text-white text-sm font-semibold transition-colors"
                >
                  <BookMarked className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'as' ? 'মোৰ পুথিভঁৰাল' : 'My Issued Books'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </section>

            {/* Library Rules Card */}
            <section className="bg-white rounded-2xl border border-[#C9D6F2] shadow-xs overflow-hidden">
              <div className="h-[3px] bg-gradient-to-r from-[#C9A227] to-[#0B1F4A]" />
              <div className="p-5 sm:p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
                  {lang === 'as' ? 'পুথিভঁৰালৰ নিয়মাৱলী' : 'Library Rules'}
                </h2>
                {libraryInfo.rules.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    {lang === 'as' ? 'নিয়মাৱলী শীঘ্ৰেই আপডেট হ’ব।' : 'Rules will be updated soon.'}
                  </p>
                ) : (
                  <ol className="space-y-2.5 text-sm text-slate-700 list-decimal list-inside">
                    {libraryInfo.rules.map((rule) => (
                      <li key={rule.id} className="leading-relaxed">
                        {lang === 'as' ? rule.textAs : rule.textEn}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </section>
          </div>
        ) : null}

        {/* Public Book Catalog Search */}
        <section
          aria-labelledby="book-search-heading"
          className="bg-white rounded-2xl border border-[#C9D6F2] shadow-xs overflow-hidden"
        >
          <div className="h-[3px] bg-gradient-to-r from-[#0F766E] via-[#2563EB] to-[#C9A227]" />
          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2
                  id="book-search-heading"
                  className="font-display text-xl font-bold text-[#0B1F4A] flex items-center gap-2"
                >
                  <Search className="w-5 h-5 text-[#9A7A16]" aria-hidden="true" />
                  <span>{lang === 'as' ? 'কিতাপ অনুসন্ধান' : 'Book Search'}</span>
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  {lang === 'as'
                    ? 'কিতাপৰ নাম, লেখক (কমপক্ষে ৩ টা আখৰ) অথবা শ্ৰেণী অনুসৰি পুথিভঁৰালৰ কিতাপ বিচাৰক।'
                    : 'Search the catalog by title, author (3+ characters), or category. Shows shelf location and availability only.'}
                </p>
              </div>
              <span className="self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-600">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                {lang === 'as' ? 'প্ৰতি মিনিটত ২০ বাৰ সীমা' : 'Rate-limited · Public catalog'}
              </span>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-7 space-y-1">
                  <label
                    htmlFor="lib-search-q"
                    className="block text-sm font-semibold text-[#0B1F4A]"
                  >
                    {lang === 'as'
                      ? 'কিতাপৰ নাম বা লেখক (৩+ আখৰ)'
                      : 'Title or Author (3+ characters)'}
                  </label>
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="lib-search-q"
                      type="text"
                      value={query}
                      maxLength={120}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        if (searchError) setSearchError(null);
                      }}
                      placeholder={
                        lang === 'as'
                          ? 'যেনে: Science, Assam, Verma, Mathematics...'
                          : 'e.g., Science, Assam, Verma, Mathematics...'
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-10 pr-10 py-2.5 text-sm text-[#0B1F4A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => setQuery('')}
                        aria-label={lang === 'as' ? 'অনুসন্ধান পাঠ মচক' : 'Clear search text'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="md:col-span-5 space-y-1">
                  <label
                    htmlFor="lib-search-cat"
                    className="block text-sm font-semibold text-[#0B1F4A]"
                  >
                    {lang === 'as' ? 'শ্ৰেণী' : 'Category'}
                  </label>
                  <select
                    id="lib-search-cat"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value as BookCategory | 'All');
                      if (searchError) setSearchError(null);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F4A] font-medium focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  >
                    <option value="All">
                      {lang === 'as' ? 'সকলো শ্ৰেণী' : 'All Categories'}
                    </option>
                    {LIBRARY_BOOK_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* CaptchaBox placeholder (mock passes when checked) */}
              <CaptchaBox
                verified={Boolean(captchaToken)}
                onVerifyChange={(tok) => {
                  setCaptchaToken(tok);
                  if (tok) setCaptchaError(null);
                }}
                lang={lang}
                error={captchaError}
              />

              {searchError && (
                <div
                  className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-900 flex items-start gap-2.5"
                  role="alert"
                >
                  <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{searchError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={searching}
                  className="btn-pro btn-pro-gold px-6 py-2.5 text-sm font-bold disabled:opacity-60"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {searching
                      ? lang === 'as'
                        ? 'বিচাৰি থকা হৈছে...'
                        : 'Searching...'
                      : lang === 'as'
                        ? 'কিতাপ বিচাৰক'
                        : 'Search Books'}
                  </span>
                </button>
                {(hasSearched || query || category !== 'All') && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700"
                  >
                    {lang === 'as' ? 'পৰিষ্কাৰ কৰক' : 'Clear'}
                  </button>
                )}
              </div>
            </form>

            {/* Results Area */}
            <div className="pt-2 border-t border-slate-100">
              {searching ? (
                <div className="space-y-3 py-4 animate-pulse" aria-busy="true">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div key={n} className="h-14 w-full rounded-xl bg-slate-100" />
                  ))}
                </div>
              ) : !hasSearched ? (
                /* Initial Empty State */
                <div className="rounded-2xl bg-[#F4F7FB] border border-dashed border-slate-300 p-8 sm:p-10 text-center space-y-2">
                  <BookOpen className="w-9 h-9 text-slate-400 mx-auto" aria-hidden="true" />
                  <p className="font-display text-lg font-bold text-[#0B1F4A]">
                    {lang === 'as'
                      ? 'কিতাপ বিচাৰিবলৈ ওপৰত লিখক'
                      : 'Search the School Library Catalog'}
                  </p>
                  <p className="text-sm text-slate-600 max-w-lg mx-auto">
                    {lang === 'as'
                      ? 'সত্যাপন বাকচত টিক দি কিতাপৰ নাম/লেখক (কমপক্ষে ৩ আখৰ) লিখক বা শ্ৰেণী বাছনি কৰক। যেনে: "Science" বাছনি কৰিলে ২ পৃষ্ঠাৰ ফলাফল দেখা যাব।'
                      : 'Tick the verification box, then enter at least 3 characters (e.g., "Science", "Assam") or choose a category such as Science to browse paged results.'}
                  </p>
                </div>
              ) : result && result.items.length === 0 ? (
                /* No Results State */
                <div className="rounded-2xl bg-[#F4F7FB] border border-dashed border-slate-300 p-8 sm:p-10 text-center space-y-3">
                  <Search className="w-9 h-9 text-slate-400 mx-auto" aria-hidden="true" />
                  <p className="font-display text-lg font-bold text-[#0B1F4A]">
                    {lang === 'as' ? 'কোনো কিতাপ পোৱা নগ’ল' : 'No matching books found'}
                  </p>
                  <p className="text-sm text-slate-600">
                    {lang === 'as'
                      ? 'অনুগ্ৰহ কৰি আন নাম, লেখক বা শ্ৰেণী ব্যৱহাৰ কৰি পুনৰ চেষ্টা কৰক।'
                      : 'Try a different title, author keyword, or switch to All Categories.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#0B1F4A] hover:bg-slate-50"
                  >
                    {lang === 'as' ? 'নতুনকৈ বিচাৰক' : 'Reset Search'}
                  </button>
                </div>
              ) : result ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
                    <p>
                      {lang === 'as'
                        ? `মুঠ ${result.total} খন কিতাপ পোৱা গৈছে · পৃষ্ঠা ${result.page} / ${result.totalPages}`
                        : `Showing ${result.items.length} of ${result.total} matching book${
                            result.total === 1 ? '' : 's'
                          } · Page ${result.page} of ${result.totalPages}`}
                    </p>
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead className="bg-[#0B1F4A] text-white">
                        <tr>
                          <th className="px-4 py-3 font-semibold">
                            {lang === 'as' ? 'কিতাপৰ নাম' : 'Title'}
                          </th>
                          <th className="px-4 py-3 font-semibold">
                            {lang === 'as' ? 'লেখক' : 'Author'}
                          </th>
                          <th className="px-4 py-3 font-semibold">
                            {lang === 'as' ? 'শ্ৰেণী' : 'Category'}
                          </th>
                          <th className="px-4 py-3 font-semibold">
                            {lang === 'as' ? 'ভাষা' : 'Language'}
                          </th>
                          <th className="px-4 py-3 font-semibold">
                            {lang === 'as' ? 'ছেল্ফ' : 'Shelf'}
                          </th>
                          <th className="px-4 py-3 font-semibold">
                            {lang === 'as' ? 'উপলব্ধতা' : 'Availability'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {result.items.map((book) => {
                          const isAvail = book.availability === 'Available';
                          return (
                            <tr key={book.id} className="hover:bg-[#F8FAFE]">
                              <td className="px-4 py-3 font-semibold text-[#0B1F4A]">
                                {book.title}
                              </td>
                              <td className="px-4 py-3 text-slate-700">{book.author}</td>
                              <td className="px-4 py-3">
                                <span className="px-2.5 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold">
                                  {book.category}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-slate-600">{book.language}</td>
                              <td className="px-4 py-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                                {book.shelfLocation}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold ${
                                    isAvail
                                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                      : 'bg-rose-50 text-rose-900 border-rose-300'
                                  }`}
                                >
                                  <span
                                    className={`w-2 h-2 rounded-full ${
                                      isAvail ? 'bg-emerald-600' : 'bg-rose-600'
                                    }`}
                                    aria-hidden="true"
                                  />
                                  {isAvail
                                    ? lang === 'as'
                                      ? 'উপলব্ধ'
                                      : 'Available'
                                    : lang === 'as'
                                      ? 'সকলো কপি ইছ্যু হৈছে'
                                      : 'All copies issued'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <ul className="md:hidden space-y-3">
                    {result.items.map((book) => {
                      const isAvail = book.availability === 'Available';
                      return (
                        <li
                          key={book.id}
                          className="rounded-xl border border-slate-200 bg-[#F9FBFF] p-4 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-base font-bold text-[#0B1F4A] leading-snug">
                              {book.title}
                            </h3>
                            <span
                              className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-xs font-bold ${
                                isAvail
                                  ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                  : 'bg-rose-50 text-rose-900 border-rose-300'
                              }`}
                            >
                              {isAvail
                                ? lang === 'as'
                                  ? 'উপলব্ধ'
                                  : 'Available'
                                : lang === 'as'
                                  ? 'ইছ্যু হৈছে'
                                  : 'All copies issued'}
                            </span>
                          </div>
                          <p className="text-sm text-slate-700">
                            <span className="font-semibold">
                              {lang === 'as' ? 'লেখক: ' : 'Author: '}
                            </span>
                            {book.author}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                            <span className="px-2 py-0.5 rounded bg-slate-200/70 text-slate-800 text-xs font-semibold">
                              {book.category}
                            </span>
                            <span>· {book.language}</span>
                            <span className="font-mono-tabular">· {book.shelfLocation}</span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Pagination */}
                  {result.totalPages > 1 && (
                    <nav
                      aria-label={lang === 'as' ? 'অনুসন্ধান ফলাফলৰ পৃষ্ঠা' : 'Search results pagination'}
                      className="flex items-center justify-between gap-3 pt-2"
                    >
                      <button
                        type="button"
                        disabled={result.page <= 1 || searching}
                        onClick={() => void runSearch(result.page - 1)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0B1F4A] disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                        <span>{lang === 'as' ? 'পূৰ্বৰ' : 'Previous'}</span>
                      </button>

                      <span className="text-sm font-semibold text-[#0B1F4A] font-mono-tabular">
                        {lang === 'as'
                          ? `পৃষ্ঠা ${result.page} / ${result.totalPages}`
                          : `Page ${result.page} of ${result.totalPages}`}
                      </span>

                      <button
                        type="button"
                        disabled={result.page >= result.totalPages || searching}
                        onClick={() => void runSearch(result.page + 1)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0B1F4A] disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <span>{lang === 'as' ? 'পৰৱৰ্তী' : 'Next'}</span>
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </nav>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

// ============================================================================
// /student/library — PROTECTED STUDENT LIBRARY PAGE
// ============================================================================
export function StudentLibraryPage() {
  const { lang, navigate } = useApp();
  const [session, setSession] = useState<StudentSession | null>(() =>
    getCurrentStudentSession()
  );

  const [issuedBooks, setIssuedBooks] = useState<IssuedBookRecord[]>([]);
  const [fines, setFines] = useState<StudentLibraryFinesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const lastTouchRef = useRef<number>(Date.now());

  usePageMeta(
    lang === 'as' ? 'মোৰ পুথিভঁৰাল — ছাত্ৰ পৰ্টেল' : 'My Library — Student Portal',
    lang === 'as'
      ? 'আপোনাৰ লোৱা বিদ্যালয় পুথিভঁৰালৰ কিতাপ, ঘূৰাই দিয়াৰ তাৰিখ আৰু জৰিমনাৰ তথ্য চাওক।'
      : 'View your issued school library books, due dates, overdue alerts, and pending library fines.'
  );

  const handleLogout = useCallback(
    async (idle = false) => {
      try {
        await studentLogout();
      } catch {
        // Ignore
      }
      setSession(null);
      navigate(idle ? '/student/login?reason=idle' : '/student/login');
    },
    [navigate]
  );

  // Redirect unauthenticated visitors immediately
  useEffect(() => {
    const active = getCurrentStudentSession();
    if (!active) {
      navigate('/student/login');
      return;
    }
    setSession(active);
  }, [navigate]);

  // 30-minute idle auto-logout watcher + activity touch (unchanged)
  useEffect(() => {
    if (!session) return;
    const onActivity = () => {
      const now = Date.now();
      if (now - lastTouchRef.current > 15_000) {
        lastTouchRef.current = now;
        const updated = touchStudentSession();
        if (!updated) {
          void handleLogout(true);
        }
      }
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'keydown',
      'click',
      'touchstart',
      'scroll',
    ];
    events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));

    const interval = window.setInterval(() => {
      const curr = getCurrentStudentSession();
      if (!curr || isStudentSessionIdleExpired(curr)) {
        void handleLogout(true);
      }
    }, 30_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, onActivity));
      window.clearInterval(interval);
    };
  }, [session, handleLogout]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [books, fineData] = await Promise.all([
        getMyIssuedBooks(),
        getMyLibraryFines(),
      ]);
      setIssuedBooks(books);
      setFines(fineData);
    } catch (err) {
      const code = (err as Error & { code?: string })?.code;
      if (code === 'UNAUTHORIZED') {
        void handleLogout(true);
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'এই মুহূৰ্তত আপোনাৰ পুথিভঁৰাল একাউণ্ট লোড কৰিব পৰা নগ’ল।'
            : 'Unable to load your library account right now.'
      );
    } finally {
      setLoading(false);
    }
  }, [handleLogout, lang]);

  useEffect(() => {
    if (!session) return;
    void loadData();
  }, [session, loadData]);

  const overdueCount = useMemo(
    () =>
      issuedBooks.filter((b) => computeDueStatus(b.dueDate).state === 'overdue').length,
    [issuedBooks]
  );

  if (!session) {
    return null;
  }

  return (
    <div className="bg-[#F4F7FB] min-h-screen py-8 sm:py-10 text-[15px]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Breadcrumb / Back Navigation */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center justify-between gap-3 text-sm"
        >
          <button
            type="button"
            onClick={() => navigate('/student/dashboard')}
            className="inline-flex items-center gap-2 font-semibold text-[#0B1F4A] hover:underline rounded-lg px-1 py-0.5 focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>
              {lang === 'as' ? 'ডেশ্বব’ৰ্ডলৈ উভতি যাওক' : 'Back to Student Dashboard'}
            </span>
          </button>
          <ol className="flex items-center gap-2 text-slate-600">
            <li>
              <button
                type="button"
                onClick={() => navigate('/student/dashboard')}
                className="hover:text-[#0B1F4A] hover:underline"
              >
                {lang === 'as' ? 'ছাত্ৰ পৰ্টেল' : 'Student Portal'}
              </button>
            </li>
            <li aria-hidden="true">/</li>
            <li className="font-semibold text-[#0B1F4A]" aria-current="page">
              {lang === 'as' ? 'পুথিভঁৰাল' : 'Library'}
            </li>
          </ol>
        </nav>

        {/* Student Header Bar */}
        <header className="card-gradient-static card-theme-navy bg-[#0B1F4A] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src={session.photoUrl}
              alt={session.studentName}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover bg-white border-2 border-[#C9A227] shrink-0"
            />
            <div className="min-w-0">
              <p className="font-mono-tabular text-sm font-bold uppercase tracking-wider text-[#E2BB4B] truncate">
                {session.admissionNo} · {lang === 'as' ? 'শিক্ষাবৰ্ষ' : 'Session'}{' '}
                {session.session}
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
                <BookOpen className="w-6 h-6 text-[#E2BB4B] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {lang === 'as' ? 'মোৰ পুথিভঁৰাল' : 'My Library'}
                </span>
              </h1>
              <p className="text-sm text-slate-200 truncate">
                {session.studentName} · {session.className}
                {session.section ? ` (${session.section})` : ''} ·{' '}
                {lang === 'as' ? 'ৰোল' : 'Roll'}{' '}
                <strong className="font-mono-tabular text-white">{session.rollNo}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout(false)}
            className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-sm font-semibold text-white transition-colors focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'as' ? 'লগআউট' : 'Logout'}</span>
          </button>
        </header>

        {(issuedBooks.some((b) => b.isSample) || fines?.isSample) && (
          <SampleBanner lang={lang} />
        )}

        {error && (
          <div
            className="rounded-2xl bg-red-50 border border-red-200 p-4 sm:p-5 text-sm text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            role="alert"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-red-300 text-sm font-semibold text-red-900 hover:bg-red-100"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'as' ? 'পুনৰ চেষ্টা' : 'Retry'}</span>
            </button>
          </div>
        )}

        {/* 3 Summary Tiles: My Issued Books | My Fines | Book Search */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <a
            href="#issued-books-section"
            className="bg-white rounded-2xl border border-[#C9D6F2] hover:border-[#C9A227] p-5 flex items-start gap-4 shadow-xs transition-all"
          >
            <span className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0B1F4A] to-[#1D4ED8] text-white flex items-center justify-center shrink-0">
              <BookMarked className="w-6 h-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-600">
                {lang === 'as' ? 'মোৰ ইছ্যু হোৱা কিতাপ' : 'My Issued Books'}
              </p>
              <p className="font-mono-tabular text-2xl font-extrabold text-[#0B1F4A] mt-0.5">
                {loading ? '—' : issuedBooks.length}
              </p>
              {!loading && overdueCount > 0 && (
                <p className="text-sm font-semibold text-red-700 mt-0.5">
                  {overdueCount}{' '}
                  {lang === 'as' ? 'খন সময়সীমা উকলিছে' : 'overdue'}
                </p>
              )}
            </div>
          </a>

          <a
            href="#library-fines-section"
            className="bg-white rounded-2xl border border-[#C9D6F2] hover:border-[#C9A227] p-5 flex items-start gap-4 shadow-xs transition-all"
          >
            <span className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#C9A227] to-[#9A7A16] text-white flex items-center justify-center shrink-0">
              <IndianRupee className="w-6 h-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-600">
                {lang === 'as' ? 'মোৰ জৰিমনা' : 'My Fines'}
              </p>
              <p className="font-mono-tabular text-2xl font-extrabold text-[#0B1F4A] mt-0.5">
                {loading ? '—' : `₹${fines?.pendingAmount ?? 0}`}
              </p>
              <p className="text-sm text-slate-600 mt-0.5">
                {lang === 'as'
                  ? fines?.noteAs || 'বিদ্যালয়ৰ কাৰ্যালয়ত জমা দিয়ক'
                  : fines?.noteEn || 'Pay at school office'}
              </p>
            </div>
          </a>

          <button
            type="button"
            onClick={() => navigate('/library')}
            className="text-left bg-white rounded-2xl border border-[#C9D6F2] hover:border-[#C9A227] hover:-translate-y-0.5 p-5 flex items-start gap-4 shadow-xs hover:shadow-md transition-all focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
          >
            <span className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0F766E] to-[#0B1F4A] text-white flex items-center justify-center shrink-0">
              <Search className="w-6 h-6" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-[#0B1F4A] flex items-center gap-1.5">
                <span>{lang === 'as' ? 'কিতাপ অনুসন্ধান' : 'Book Search'}</span>
                <ArrowRight className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
              </p>
              <p className="text-sm text-slate-600 mt-1">
                {lang === 'as'
                  ? 'পুথিভঁৰালৰ উপলব্ধ কিতাপ আৰু ছেল্ফ বিচাৰক'
                  : 'Browse catalog, shelf location & availability'}
              </p>
            </div>
          </button>
        </div>

        {/* Section 1: My Issued Books */}
        <section
          id="issued-books-section"
          aria-labelledby="issued-books-heading"
          className="bg-white rounded-2xl border border-[#C9D6F2] shadow-xs overflow-hidden scroll-mt-20"
        >
          <div className="h-[3px] bg-gradient-to-r from-[#0B1F4A] via-[#2563EB] to-[#C9A227]" />
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2
                id="issued-books-heading"
                className="font-display text-xl font-bold text-[#0B1F4A]"
              >
                {lang === 'as' ? 'মোৰ ইছ্যু হোৱা কিতাপ' : 'My Issued Books'}
              </h2>
              <button
                type="button"
                onClick={() => void loadData()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0B1F4A] disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{lang === 'as' ? 'ৰিফ্ৰেছ' : 'Refresh'}</span>
              </button>
            </div>

            {loading ? (
              <div className="space-y-3 animate-pulse" aria-busy="true">
                {[1, 2].map((n) => (
                  <div key={n} className="h-24 rounded-xl bg-slate-100" />
                ))}
              </div>
            ) : issuedBooks.length === 0 ? (
              <div className="rounded-2xl bg-[#F4F7FB] border border-dashed border-slate-300 p-10 text-center space-y-2">
                <BookOpen className="w-9 h-9 text-slate-400 mx-auto" aria-hidden="true" />
                <p className="font-display text-lg font-bold text-[#0B1F4A]">
                  {lang === 'as' ? 'কোনো কিতাপ ইছ্যু হোৱা নাই' : 'No books issued'}
                </p>
                <p className="text-sm text-slate-600">
                  {lang === 'as'
                    ? 'আপুনি পুথিভঁৰালৰ পৰা কিতাপ নিলে তাৰ বিৱৰণ আৰু ঘূৰাই দিয়াৰ তাৰিখ ইয়াত দেখা যাব।'
                    : 'Books borrowed from the school library will appear here with their due dates.'}
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {issuedBooks.map((book) => {
                  const due = computeDueStatus(book.dueDate);
                  return (
                    <li
                      key={book.id}
                      className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        due.state === 'overdue'
                          ? 'bg-red-50/60 border-red-300'
                          : 'bg-[#F9FBFF] border-slate-200'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <h3 className="font-display text-base sm:text-lg font-bold text-[#0B1F4A]">
                          {book.bookTitle}
                        </h3>
                        <p className="text-sm text-slate-600">
                          {book.author} ·{' '}
                          <span className="font-mono-tabular font-semibold">
                            {book.accessionNo}
                          </span>
                        </p>
                        <p className="text-sm text-slate-700 font-mono-tabular">
                          {lang === 'as' ? 'ইছ্যু তাৰিখ: ' : 'Issued: '}
                          <strong>{formatReadableDate(book.issueDate)}</strong>
                          {' · '}
                          {lang === 'as' ? 'ঘূৰাই দিয়াৰ তাৰিখ: ' : 'Due: '}
                          <strong>{formatReadableDate(book.dueDate)}</strong>
                        </p>
                      </div>

                      <div className="self-start sm:self-center shrink-0">
                        {due.state === 'overdue' ? (
                          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-red-100 border border-red-300 text-red-900 text-sm font-bold">
                            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                            <span>
                              {lang === 'as'
                                ? `${due.days} দিন উকলিছে`
                                : `Overdue by ${due.days} day${due.days === 1 ? '' : 's'}`}
                            </span>
                          </span>
                        ) : due.state === 'today' ? (
                          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-sm font-bold">
                            <Clock className="w-4 h-4" aria-hidden="true" />
                            <span>{lang === 'as' ? 'আজি শেষ তাৰিখ' : 'Due today'}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-900 text-sm font-bold">
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            <span>
                              {lang === 'as'
                                ? `${due.days} দিন বাকী`
                                : `${due.days} day${due.days === 1 ? '' : 's'} left`}
                            </span>
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Section 2: My Fines */}
        <section
          id="library-fines-section"
          aria-labelledby="library-fines-heading"
          className="bg-white rounded-2xl border border-[#C9D6F2] shadow-xs overflow-hidden scroll-mt-20"
        >
          <div className="h-[3px] bg-gradient-to-r from-[#C9A227] via-[#F59E0B] to-[#0B1F4A]" />
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2
                id="library-fines-heading"
                className="font-display text-xl font-bold text-[#0B1F4A]"
              >
                {lang === 'as' ? 'মোৰ জৰিমনা' : 'My Fines'}
              </h2>
              <span className="self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm font-semibold">
                <Info className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <span>
                  {lang === 'as'
                    ? fines?.noteAs || 'বিদ্যালয়ৰ কাৰ্যালয়ত জমা দিয়ক'
                    : fines?.noteEn || 'Pay at school office'}
                </span>
              </span>
            </div>

            {loading ? (
              <div className="h-20 rounded-xl bg-slate-100 animate-pulse" aria-busy="true" />
            ) : !fines || fines.items.length === 0 ? (
              <div className="rounded-2xl bg-[#F4F7FB] border border-dashed border-slate-300 p-8 text-center space-y-1.5">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" aria-hidden="true" />
                <p className="font-display text-base font-bold text-[#0B1F4A]">
                  {lang === 'as' ? 'কোনো বকেয়া জৰিমনা নাই' : 'No pending library fines'}
                </p>
                <p className="text-sm text-slate-600">
                  {lang === 'as'
                    ? 'সময়মতে কিতাপ ঘূৰাই দিয়াৰ বাবে ধন্যবাদ।'
                    : 'All library dues are clear.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl bg-[#0B1F4A] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-[#E2BB4B] font-bold">
                      {lang === 'as' ? 'মুঠ বকেয়া জৰিমনা' : 'Total Pending Fine'}
                    </p>
                    <p className="text-sm text-slate-200 mt-0.5">
                      {lang === 'as' ? fines.noteAs : fines.noteEn}
                    </p>
                  </div>
                  <p className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-[#E2BB4B]">
                    ₹{fines.pendingAmount}
                  </p>
                </div>

                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                  {fines.items.map((item) => (
                    <li
                      key={item.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#F9FBFF]"
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm sm:text-base font-bold text-[#0B1F4A]">
                          {item.bookTitle}
                        </p>
                        <p className="text-sm text-slate-600">
                          {item.reason}
                          {item.overdueDays > 0
                            ? ` · ${item.overdueDays} ${lang === 'as' ? 'দিন বিলম্ব' : 'days overdue'}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono-tabular text-base font-bold text-[#0B1F4A]">
                          ₹{item.amount}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${
                            item.status === 'Paid'
                              ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                              : 'bg-amber-50 text-amber-900 border-amber-300'
                          }`}
                        >
                          {lang === 'as'
                            ? item.status === 'Paid'
                              ? 'পৰিশোধিত'
                              : 'বকেয়া'
                            : item.status}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
