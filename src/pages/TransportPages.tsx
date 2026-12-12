import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bus,
  CheckCircle2,
  Clock,
  IndianRupee,
  Info,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ContentPageHero, usePageMeta } from '../components/PageMetaAndBreadcrumb';
import {
  ApiAuthError,
  getCurrentStudentSession,
  getMyTransport,
  getSchoolInfo,
  getTransportRoutes,
  getTransportRules,
  isStudentSessionIdleExpired,
  studentLogout,
  touchStudentSession,
  type PublicTransportRouteRecord,
  type SchoolInfoRecord,
  type StudentSession,
  type StudentTransportRecord,
  type StudentTransportStatus,
  type TransportRuleItem,
} from '../services/api';

function SampleBanner({ lang }: { lang: 'en' | 'as' }) {
  return (
    <div
      className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-sm text-amber-950 flex items-center gap-2.5"
      role="note"
    >
      <Info className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
      <span>
        {lang === 'as'
          ? 'নমুনা তথ্য: বিদ্যালয়ৰ মূল পৰিবহণ সূচী সংযুক্ত হ’লে ইয়াত আপডেট হ’ব।'
          : 'Sample mock data shown for preview. Live transport records will appear once connected.'}
      </span>
    </div>
  );
}

function formatCurrency(amount: number, currency: string): string {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  if (currency.toUpperCase() === 'INR') {
    return `₹${safeAmount.toLocaleString('en-IN')}`;
  }
  return `${currency} ${safeAmount.toLocaleString('en-IN')}`;
}

function getStatusBadgeStyle(status: StudentTransportStatus): {
  bg: string;
  labelEn: string;
  labelAs: string;
} {
  switch (status) {
    case 'Pending':
      return {
        bg: 'bg-amber-100 text-amber-900 border-amber-300',
        labelEn: 'Pending',
        labelAs: 'বিচাৰাধীন',
      };
    case 'Suspended':
      return {
        bg: 'bg-red-100 text-red-900 border-red-300',
        labelEn: 'Suspended',
        labelAs: 'স্থগিত',
      };
    case 'Active':
    default:
      return {
        bg: 'bg-emerald-100 text-emerald-900 border-emerald-300',
        labelEn: 'Active',
        labelAs: 'সক্ৰিয়',
      };
  }
}

// ============================================================================
// /transport — PUBLIC TRANSPORT PAGE (ZERO driver names or personal phones)
// ============================================================================
export function PublicTransportPage() {
  const { lang, navigate } = useApp();

  const [school, setSchool] = useState<SchoolInfoRecord | null>(null);
  const [routes, setRoutes] = useState<PublicTransportRouteRecord[]>([]);
  const [rules, setRules] = useState<TransportRuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [stopQuery, setStopQuery] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [schoolInfo, routeList, ruleList] = await Promise.all([
        getSchoolInfo(),
        getTransportRoutes(),
        getTransportRules(),
      ]);
      setSchool(schoolInfo);
      setRoutes(routeList);
      setRules(ruleList);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'এই মুহূৰ্তত বাছ পথৰ তথ্য লোড কৰিব পৰা নগ’ল। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।'
            : 'Unable to load transport routes right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const schoolName = school
    ? lang === 'as'
      ? school.schoolNameAs || school.schoolNameEn
      : school.schoolNameEn
    : lang === 'as'
      ? 'বিদ্যালয় ৱেবছাইট'
      : 'School Website';

  usePageMeta(
    lang === 'as'
      ? `পৰিবহণ সেৱা — ${school?.schoolNameAs || school?.schoolNameEn || 'বিদ্যালয় ৱেবছাইট'}`
      : `School Transport — ${school?.schoolNameEn || 'School Website'}`,
    lang === 'as'
      ? `${school?.schoolNameAs || school?.schoolNameEn || 'বিদ্যালয়'}ৰ প্ৰকাশিত বাছ পথ, ষ্টপেজৰ সময়সূচী, হেল্পলাইন আৰু সুৰক্ষা নিয়মসমূহ।`
      : `Published school bus routes, stop timings, transport helpline, and safety rules for ${school?.schoolNameEn || 'the school'}.`
  );

  const normalizedQuery = stopQuery.trim().toLowerCase();

  const filteredRoutes = useMemo(() => {
    if (!normalizedQuery) return routes;
    return routes.filter((rt) =>
      rt.stops.some((st) => st.name.toLowerCase().includes(normalizedQuery))
    );
  }, [routes, normalizedQuery]);

  const matchedStopsCount = useMemo(() => {
    if (!normalizedQuery) return 0;
    return filteredRoutes.reduce(
      (sum, rt) =>
        sum +
        rt.stops.filter((st) => st.name.toLowerCase().includes(normalizedQuery)).length,
      0
    );
  }, [filteredRoutes, normalizedQuery]);

  const showSampleBanner = Boolean(
    school?.isSample || routes.some((rt) => rt.isSample)
  );

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={lang === 'as' ? 'পৰিবহণ সেৱা' : 'School Transport'}
        subtitle={
          lang === 'as'
            ? 'বিদ্যালয়ৰ বাছ পথ, ষ্টপেজ, সময়সূচী আৰু সুৰক্ষা নিয়মসমূহ।'
            : 'Published school bus routes, stop pickup/drop timings, helpline, and safety rules.'
        }
        breadcrumbs={[{ label: lang === 'as' ? 'পৰিবহণ' : 'Transport' }]}
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {loading ? (
          <div className="space-y-6" aria-busy="true" aria-label="Loading transport details">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-3 animate-pulse">
                <div className="h-6 w-48 bg-slate-200 rounded" />
                <div className="h-4 w-full bg-slate-200 rounded" />
                <div className="h-4 w-4/5 bg-slate-200 rounded" />
                <div className="h-11 w-44 bg-slate-200 rounded-xl mt-2" />
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 animate-pulse">
                <div className="h-6 w-40 bg-slate-200 rounded" />
                <div className="h-4 w-3/4 bg-slate-200 rounded" />
                <div className="h-4 w-2/3 bg-slate-200 rounded" />
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 animate-pulse">
              <div className="h-11 w-full bg-slate-200 rounded-xl" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 animate-pulse"
                >
                  <div className="h-6 w-56 bg-slate-200 rounded" />
                  <div className="h-4 w-40 bg-slate-200 rounded" />
                  <div className="space-y-2 pt-2">
                    <div className="h-9 w-full bg-slate-100 rounded" />
                    <div className="h-9 w-full bg-slate-100 rounded" />
                    <div className="h-9 w-full bg-slate-100 rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : error ? (
          <div
            className="bg-white rounded-2xl border border-red-200 p-8 text-center space-y-4"
            role="alert"
          >
            <AlertCircle className="w-10 h-10 text-red-600 mx-auto" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
                {lang === 'as' ? 'তথ্য লোড কৰিব পৰা নগ’ল' : 'Could Not Load Transport Details'}
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold hover:bg-[#132F6B] transition-colors"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'as' ? 'পুনৰ চেষ্টা কৰক' : 'Retry'}</span>
            </button>
          </div>
        ) : (
          <>
            {showSampleBanner && <SampleBanner lang={lang} />}

            {/* Overview + Transport Helpline */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <section className="lg:col-span-2 card-gradient-static card-theme-navy bg-white p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="inline-flex items-center gap-2 text-sm font-bold text-[#0B1F4A]">
                    <Bus className="w-5 h-5 text-[#C9A227]" aria-hidden="true" />
                    <span>
                      {lang === 'as'
                        ? `${schoolName} — পৰিবহণ ব্যৱস্থা`
                        : `${schoolName} — Bus Service`}
                    </span>
                  </div>
                  <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                    {school?.transport?.summary ||
                      (lang === 'as'
                        ? 'তলত প্ৰকাশিত বাছ পথ আৰু ষ্টপেজসমূহৰ সময়সূচী চাওক। অনুগ্ৰহ কৰি নিৰ্ধাৰিত সময়ৰ ১০ মিনিট আগতেই ষ্টপেজত উপস্থিত থাকক।'
                        : 'Check the published school bus routes and stop timings below. Students are advised to arrive at their pickup point at least 10 minutes early.')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => navigate('/student/transport')}
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C9A227] to-[#B08A1A] text-[#0B1F4A] text-sm font-bold hover:brightness-105 shadow-xs transition-all focus:outline-none focus:ring-2 focus:ring-[#0B1F4A]"
                  >
                    <span>
                      {lang === 'as' ? 'মোৰ পৰিবহণ তথ্য (ছাত্ৰ-ছাত্ৰী)' : 'My Transport (Student Portal)'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span className="text-sm text-slate-600">
                    {lang === 'as'
                      ? `মুঠ পথ: ${routes.length}`
                      : `Published Routes: ${routes.length}`}
                  </span>
                </div>
              </section>

              {/* Transport Helpline (from getSchoolInfo only — no personal driver numbers) */}
              <aside
                className="card-gradient-static card-theme-teal bg-white p-6 space-y-3"
                aria-label={lang === 'as' ? 'পৰিবহণ হেল্পলাইন' : 'Transport Helpline'}
              >
                <div className="flex items-center gap-2 text-[#0B1F4A]">
                  <Phone className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
                  <h2 className="font-display text-lg font-bold">
                    {lang === 'as' ? 'পৰিবহণ হেল্পলাইন' : 'Transport Helpline'}
                  </h2>
                </div>
                <p className="text-sm text-slate-600">
                  {lang === 'as'
                    ? 'পথ বা ষ্টপেজ সম্পৰ্কীয় যিকোনো তথ্যৰ বাবে বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক:'
                    : 'For route enquiries, stop changes, or fee queries, contact the school office:'}
                </p>

                <div className="space-y-2 pt-1 text-sm text-[#0B1F4A]">
                  {school?.phones && school.phones.length > 0 ? (
                    school.phones.map((ph) => (
                      <div key={ph} className="flex items-center gap-2 font-mono-tabular">
                        <Phone className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                        <a
                          href={`tel:${ph.replace(/\s+/g, '')}`}
                          className="font-semibold hover:text-[#0F766E] underline-offset-2 hover:underline"
                        >
                          {ph}
                        </a>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-slate-500">
                      {lang === 'as'
                        ? 'কাৰ্যালয়ৰ ফোন নম্বৰ শীঘ্ৰে আপডেট হ’ব।'
                        : 'Office phone number to be updated.'}
                    </p>
                  )}

                  {school?.email && (
                    <div className="flex items-center gap-2 break-all">
                      <Mail className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                      <a
                        href={`mailto:${school.email}`}
                        className="font-medium hover:text-[#0F766E] underline-offset-2 hover:underline"
                      >
                        {school.email}
                      </a>
                    </div>
                  )}

                  {(school?.officeHoursEn || school?.officeHoursAs) && (
                    <div className="flex items-start gap-2 pt-1 border-t border-slate-100 text-slate-700">
                      <Clock className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        {lang === 'as'
                          ? school.officeHoursAs || school.officeHoursEn
                          : school.officeHoursEn}
                      </span>
                    </div>
                  )}
                </div>
              </aside>
            </div>

            {/* Search by stop name */}
            <section
              className="bg-white rounded-2xl border border-[#C9D6F2] p-5 space-y-2.5 shadow-xs"
              aria-label={lang === 'as' ? 'ষ্টপেজ অনুসন্ধান' : 'Search by stop name'}
            >
              <label
                htmlFor="transport-stop-search"
                className="block text-sm font-bold text-[#0B1F4A]"
              >
                {lang === 'as'
                  ? 'ষ্টপেজৰ নাম অনুসৰি পথ বিচাৰক'
                  : 'Search Route by Stop Name'}
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="transport-stop-search"
                    type="text"
                    value={stopQuery}
                    maxLength={100}
                    onChange={(e) => setStopQuery(e.target.value)}
                    placeholder={
                      lang === 'as'
                        ? 'যেনে: বজাৰ, চক, কলেজ ৰোড...'
                        : 'Type a stop name to filter routes...'
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-10 pr-10 py-2.5 text-sm text-[#0B1F4A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                  {stopQuery && (
                    <button
                      type="button"
                      onClick={() => setStopQuery('')}
                      aria-label={lang === 'as' ? 'অনুসন্ধান মচক' : 'Clear stop search'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {stopQuery && (
                  <button
                    type="button"
                    onClick={() => setStopQuery('')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-[#0B1F4A] transition-colors"
                  >
                    {lang === 'as' ? 'সকলো পথ চাওক' : 'Show All Routes'}
                  </button>
                )}
              </div>

              {normalizedQuery && (
                <p className="text-sm text-slate-600" aria-live="polite">
                  {lang === 'as'
                    ? `"${stopQuery.trim()}" ৰ বাবে ${filteredRoutes.length} টা পথত ${matchedStopsCount} টা ষ্টপেজ পোৱা গৈছে।`
                    : `Found ${matchedStopsCount} matching stop${matchedStopsCount === 1 ? '' : 's'} across ${filteredRoutes.length} route${filteredRoutes.length === 1 ? '' : 's'} for "${stopQuery.trim()}".`}
                </p>
              )}
            </section>

            {/* Route Cards */}
            {routes.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
                <Bus className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
                  {lang === 'as'
                    ? 'কোনো বাছ পথ প্ৰকাশিত হোৱা নাই'
                    : 'No Transport Routes Published Yet'}
                </h2>
                <p className="text-sm text-slate-600">
                  {lang === 'as'
                    ? 'অনুগ্ৰহ কৰি পৰিবহণ সূচীৰ বাবে বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক।'
                    : 'Please check back later or contact the school office helpline.'}
                </p>
              </div>
            ) : filteredRoutes.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
                <MapPin className="w-9 h-9 text-slate-400 mx-auto" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
                  {lang === 'as'
                    ? 'কোনো মিল থকা ষ্টপেজ পোৱা নগ’ল'
                    : 'No Matching Stop Found'}
                </h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  {lang === 'as'
                    ? `"${stopQuery.trim()}" নামেৰে কোনো ষ্টপেজ পোৱা নগ’ল। অনুগ্ৰহ কৰি বেলেগ নাম চেষ্টা কৰক বা কাৰ্যালয়ত যোগাযোগ কৰক।`
                    : `No bus stop matched "${stopQuery.trim()}". Try another keyword or contact the school office helpline.`}
                </p>
                <button
                  type="button"
                  onClick={() => setStopQuery('')}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold hover:bg-[#132F6B]"
                >
                  {lang === 'as' ? 'অনুসন্ধান মচক' : 'Clear Search'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {filteredRoutes.map((rt) => (
                  <article
                    key={rt.id}
                    className="card-gradient-static card-theme-navy bg-white p-5 sm:p-6 flex flex-col gap-4"
                  >
                    {/* Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0B1F4A] text-[#E2BB4B] font-mono-tabular text-xs font-bold tracking-wide">
                            <Bus className="w-3.5 h-3.5" aria-hidden="true" />
                            {rt.routeNo}
                          </span>
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-800 font-mono-tabular text-xs font-semibold">
                            {rt.vehicleNumber}
                          </span>
                        </div>
                        <h2 className="font-display text-lg font-bold text-[#0B1F4A] leading-snug pt-0.5">
                          {rt.routeName}
                        </h2>
                      </div>

                      <div className="flex items-center gap-1.5 text-sm font-mono-tabular text-[#0B1F4A] bg-[#F4F7FB] border border-[#C9D6F2] rounded-xl px-3 py-1.5 shrink-0">
                        <Clock className="w-4 h-4 text-[#C9A227]" aria-hidden="true" />
                        <span>
                          {rt.startTime} – {rt.endTime}
                        </span>
                      </div>
                    </div>

                    {/* Stops table */}
                    <div className="overflow-x-auto -mx-1 px-1">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-[#0B1F4A]">
                            <th className="py-2 pr-3 font-bold">
                              {lang === 'as' ? 'ষ্টপেজ' : 'Stop Name'}
                            </th>
                            <th className="py-2 px-2 font-bold whitespace-nowrap">
                              {lang === 'as' ? 'পিকআপ' : 'Pickup'}
                            </th>
                            <th className="py-2 pl-2 font-bold whitespace-nowrap text-right">
                              {lang === 'as' ? 'ড্ৰপ' : 'Drop'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {rt.stops.map((st) => {
                            const isMatch =
                              Boolean(normalizedQuery) &&
                              st.name.toLowerCase().includes(normalizedQuery);
                            return (
                              <tr
                                key={st.id}
                                className={
                                  isMatch
                                    ? 'bg-amber-50/90 font-semibold text-[#0B1F4A]'
                                    : 'text-slate-700'
                                }
                              >
                                <td className="py-2.5 pr-3">
                                  <span className="inline-flex items-center gap-1.5">
                                    <MapPin
                                      className={`w-3.5 h-3.5 shrink-0 ${
                                        isMatch ? 'text-[#C9A227]' : 'text-slate-400'
                                      }`}
                                      aria-hidden="true"
                                    />
                                    <span>{st.name}</span>
                                  </span>
                                </td>
                                <td className="py-2.5 px-2 font-mono-tabular whitespace-nowrap text-[#0B1F4A]">
                                  {st.pickupTime}
                                </td>
                                <td className="py-2.5 pl-2 font-mono-tabular whitespace-nowrap text-right text-[#0B1F4A]">
                                  {st.dropTime}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Transport Rules & Instructions */}
            {rules.length > 0 && (
              <section className="card-gradient-static card-theme-gold bg-white p-6 space-y-4">
                <div className="flex items-center gap-2.5 text-[#0B1F4A]">
                  <ShieldCheck className="w-5 h-5 text-[#C9A227]" aria-hidden="true" />
                  <h2 className="font-display text-lg sm:text-xl font-bold">
                    {lang === 'as'
                      ? 'পৰিবহণ নিয়ম আৰু নিৰ্দেশনাৱলী'
                      : 'Transport Rules & Instructions'}
                  </h2>
                </div>
                <ul className="space-y-2.5 text-sm sm:text-[15px] text-slate-700">
                  {rules.map((rule) => (
                    <li key={rule.id} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-4 h-4 text-[#0F766E] shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>{lang === 'as' ? rule.textAs || rule.textEn : rule.textEn}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-sm text-slate-500 pt-2 border-t border-slate-100">
                  {lang === 'as'
                    ? 'গোপনীয়তা আৰু সুৰক্ষাৰ বাবে চালক বা কৰ্মচাৰীৰ ব্যক্তিগত নাম আৰু ফোন নম্বৰ ৱেবছাইটত প্ৰকাশ কৰা নহয়। যিকোনো সহায়ৰ বাবে বিদ্যালয়ৰ হেল্পলাইনত যোগাযোগ কৰক।'
                    : 'For staff privacy and student safety, driver names and personal phone numbers are not published online. Please use the school office helpline above for all transport queries.'}
                </p>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// /student/transport — PROTECTED STUDENT TRANSPORT PAGE
// ============================================================================
export function StudentTransportPage() {
  const { lang, navigate } = useApp();

  const [session, setSession] = useState<StudentSession | null>(() =>
    getCurrentStudentSession()
  );
  const [record, setRecord] = useState<StudentTransportRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loggingOutRef = useRef(false);

  const handleLogout = useCallback(
    async (idle = false) => {
      if (loggingOutRef.current) return;
      loggingOutRef.current = true;
      try {
        await studentLogout();
      } finally {
        setSession(null);
        navigate(idle ? '/student/login?reason=idle' : '/student/login');
      }
    },
    [navigate]
  );

  // Redirect unauthenticated users immediately
  useEffect(() => {
    if (!session) {
      navigate('/student/login');
    }
  }, [session, navigate]);

  // 30-minute idle logout watcher (matches StudentDashboardPage)
  useEffect(() => {
    if (!session) return;
    const onActivity = () => touchStudentSession();
    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'keydown',
      'click',
      'scroll',
      'touchstart',
    ];
    events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));

    const timer = window.setInterval(() => {
      const curr = getCurrentStudentSession();
      if (!curr || isStudentSessionIdleExpired(curr)) {
        void handleLogout(true);
      }
    }, 30_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, onActivity));
      window.clearInterval(timer);
    };
  }, [session, handleLogout]);

  const loadTransport = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getMyTransport();
      setRecord(data);
    } catch (err) {
      if (err instanceof ApiAuthError) {
        await handleLogout(true);
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'আপোনাৰ পৰিবহণ তথ্য লোড কৰিব পৰা নগ’ল। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।'
            : 'Unable to load your transport assignment. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [session, handleLogout, lang]);

  useEffect(() => {
    void loadTransport();
  }, [loadTransport]);

  usePageMeta(
    lang === 'as' ? 'মোৰ পৰিবহণ — ছাত্ৰ পৰ্টেল' : 'My Transport — Student Portal',
    lang === 'as'
      ? 'আপোনাৰ আবণ্টিত বাছ পথ, ষ্টপেজ, সময়সূচী, গাড়ী নম্বৰ, স্থিতি আৰু পৰিবহণ মাচুলৰ বিৱৰণ চাওক।'
      : 'View your assigned school bus route, stop, pickup and drop timings, vehicle number, status, and transport fee note.'
  );

  if (!session) {
    return null;
  }

  const statusMeta = record ? getStatusBadgeStyle(record.status) : null;

  return (
    <div className="bg-[#F4F7FB] min-h-screen py-8 sm:py-10 text-[15px]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Student Header Bar */}
        <header className="card-gradient-static card-theme-navy bg-[#0B1F4A] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src={session.photoUrl}
              alt={session.studentName}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover bg-white border-2 border-[#C9A227] shrink-0"
            />
            <div className="min-w-0">
              <p className="font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#E2BB4B]">
                {session.admissionNo} · {lang === 'as' ? 'শিক্ষাবৰ্ষ' : 'Session'}{' '}
                {session.session}
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
                {lang === 'as' ? 'মোৰ পৰিবহণ সেৱা' : 'My Transport'}
              </h1>
              <p className="text-sm text-slate-200 truncate">
                {session.studentName} · {session.className}
                {session.section ? ` (${session.section})` : ''} ·{' '}
                {lang === 'as' ? 'ৰোল নং' : 'Roll No.'}:{' '}
                <strong className="font-mono-tabular text-white">{session.rollNo}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
            <button
              type="button"
              onClick={() => navigate('/student/dashboard')}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-sm font-semibold text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'as' ? 'ডেশ্বব’ৰ্ড' : 'Dashboard'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout(false)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-red-600/80 hover:bg-red-600 border border-red-400/40 text-sm font-semibold text-white transition-colors"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'as' ? 'লগআউট' : 'Logout'}</span>
            </button>
          </div>
        </header>

        {loading ? (
          <div
            className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5 animate-pulse"
            aria-busy="true"
            aria-label="Loading student transport assignment"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="h-7 w-48 bg-slate-200 rounded" />
              <div className="h-7 w-24 bg-slate-200 rounded-full" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-20 bg-slate-100 rounded-xl" />
              ))}
            </div>
            <div className="h-16 bg-amber-50 rounded-xl" />
          </div>
        ) : error ? (
          <div
            className="bg-white rounded-2xl border border-red-200 p-8 text-center space-y-4"
            role="alert"
          >
            <AlertCircle className="w-10 h-10 text-red-600 mx-auto" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
                {lang === 'as'
                  ? 'পৰিবহণ তথ্য লোড কৰিব পৰা নগ’ল'
                  : 'Unable to Load Transport Details'}
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadTransport()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold hover:bg-[#132F6B]"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'as' ? 'পুনৰ চেষ্টা কৰক' : 'Retry'}</span>
            </button>
          </div>
        ) : !record ? (
          <div className="bg-white rounded-2xl border border-[#C9D6F2] p-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#F4F7FB] border border-[#C9D6F2] flex items-center justify-center mx-auto">
              <Bus className="w-7 h-7 text-[#0B1F4A]" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                {lang === 'as' ? 'পৰিবহণ আবণ্টন কৰা হোৱা নাই' : 'Transport not assigned'}
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                {lang === 'as'
                  ? 'বৰ্তমান আপোনাৰ নামত কোনো বিদ্যালয়ৰ বাছ পথ আবণ্টিত নাই। পৰিবহণ সেৱা গ্ৰহণ কৰিবলৈ বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক।'
                  : 'No school bus route is currently assigned to your admission number. Contact the school office to request transport.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('/transport')}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold hover:bg-[#132F6B]"
              >
                <span>{lang === 'as' ? 'সকলো বাছ পথ চাওক' : 'View All Bus Routes'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/student/dashboard')}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0B1F4A] text-sm font-semibold hover:bg-slate-50"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'as' ? 'ডেশ্বব’ৰ্ডলৈ উভতি যাওক' : 'Back to Dashboard'}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {record.isSample && <SampleBanner lang={lang} />}

            {/* My Transport Card */}
            <section className="card-gradient-static card-theme-navy bg-white p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0B1F4A] to-[#0F766E] text-white flex items-center justify-center shrink-0">
                    <Bus className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                      {lang === 'as' ? 'মোৰ পৰিবহণ তথ্য' : 'My Transport'}
                    </h2>
                    <p className="text-sm text-slate-600">
                      {lang === 'as'
                        ? 'আবণ্টিত বাছ পথ আৰু সময়সূচী'
                        : 'Assigned route, stop, and daily timings'}
                    </p>
                  </div>
                </div>

                {statusMeta && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-sm font-bold ${statusMeta.bg}`}
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>{lang === 'as' ? statusMeta.labelAs : statusMeta.labelEn}</span>
                  </span>
                )}
              </div>

              {/* Detail Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="rounded-xl bg-[#F4F7FB] border border-[#C9D6F2] p-4 space-y-1 sm:col-span-2 lg:col-span-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {lang === 'as' ? 'বাছ পথ' : 'Route'}
                  </p>
                  <p className="text-base font-bold text-[#0B1F4A]">
                    <span className="font-mono-tabular text-[#0F766E] mr-2">
                      {record.routeNo}
                    </span>
                    {record.routeName}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F4F7FB] border border-[#C9D6F2] p-4 space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {lang === 'as' ? 'গাড়ী নম্বৰ' : 'Vehicle Number'}
                  </p>
                  <p className="text-base font-bold font-mono-tabular text-[#0B1F4A]">
                    {record.vehicleNumber}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F4F7FB] border border-[#C9D6F2] p-4 space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#C9A227]" aria-hidden="true" />
                    <span>{lang === 'as' ? 'ষ্টপেজ' : 'Assigned Stop'}</span>
                  </p>
                  <p className="text-base font-bold text-[#0B1F4A]">{record.stopName}</p>
                </div>

                <div className="rounded-xl bg-[#F4F7FB] border border-[#C9D6F2] p-4 space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                    <span>{lang === 'as' ? 'পিকআপ সময়' : 'Pickup Time'}</span>
                  </p>
                  <p className="text-base font-bold font-mono-tabular text-[#0B1F4A]">
                    {record.pickupTime}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F4F7FB] border border-[#C9D6F2] p-4 space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#C9A227]" aria-hidden="true" />
                    <span>{lang === 'as' ? 'ড্ৰপ সময়' : 'Drop Time'}</span>
                  </p>
                  <p className="text-base font-bold font-mono-tabular text-[#0B1F4A]">
                    {record.dropTime}
                  </p>
                </div>
              </div>

              {/* Transport Fee Due Note */}
              <div
                className={`rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  record.feeDueAmount > 0
                    ? 'bg-amber-50 border-amber-300 text-amber-950'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                }`}
              >
                <div className="flex items-start gap-3">
                  <IndianRupee
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      record.feeDueAmount > 0 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold">
                      {lang === 'as' ? 'পৰিবহণ মাচুলৰ স্থিতি' : 'Transport Fee Due'}
                    </p>
                    <p className="text-sm">
                      {lang === 'as'
                        ? record.feeNoteAs || 'বিদ্যালয়ৰ কাৰ্যালয়ত জমা দিয়ক'
                        : record.feeNoteEn || 'Pay at school office'}
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <p className="font-mono-tabular text-lg font-bold">
                    {record.feeDueAmount > 0
                      ? formatCurrency(record.feeDueAmount, record.feeCurrency)
                      : lang === 'as'
                        ? '₹0 (বকেয়া নাই)'
                        : '₹0 (No dues)'}
                  </p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <p className="text-sm text-slate-600">
                  {lang === 'as'
                    ? 'ষ্টপেজ বা পথ সলনিৰ বাবে বিদ্যালয়ৰ কাৰ্যালয়ত লিখিত আবেদন জমা দিয়ক।'
                    : 'To update your stop or route, please submit a request at the school office.'}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/transport')}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#0B1F4A] text-[#0B1F4A] hover:bg-[#0B1F4A] hover:text-white text-sm font-semibold transition-colors"
                >
                  <span>{lang === 'as' ? 'সকলো পথ চাওক' : 'View All Routes'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
