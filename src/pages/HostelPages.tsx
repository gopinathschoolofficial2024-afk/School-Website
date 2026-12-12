import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  IndianRupee,
  Info,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ContentPageHero, usePageMeta } from '../components/PageMetaAndBreadcrumb';
import {
  ApiAuthError,
  getCurrentStudentSession,
  getHostelInfo,
  getMessMenu,
  getMyHostel,
  getSchoolInfo,
  isStudentSessionIdleExpired,
  studentLogout,
  touchStudentSession,
  type HostelInfoRecord,
  type HostelLeaveStatus,
  type HostelOccupancyStatus,
  type MessMenuRecord,
  type SchoolInfoRecord,
  type StudentHostelRecord,
  type StudentSession,
} from '../services/api';

const WEEKDAY_NAMES_EN = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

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

function formatCurrency(amount: number, currency: string): string {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  if (currency.toUpperCase() === 'INR') {
    return `₹${safeAmount.toLocaleString('en-IN')}`;
  }
  return `${currency} ${safeAmount.toLocaleString('en-IN')}`;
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
          ? 'নমুনা তথ্য: বিদ্যালয়ৰ মূল হোষ্টেল তথ্য সংযুক্ত হ’লে ইয়াত আপডেট হ’ব।'
          : 'Sample mock data shown for preview. Live hostel records will appear once connected.'}
      </span>
    </div>
  );
}

function getOccupancyBadge(status: HostelOccupancyStatus): {
  classes: string;
  labelEn: string;
  labelAs: string;
} {
  switch (status) {
    case 'Pending':
      return {
        classes: 'bg-amber-100 text-amber-900 border-amber-300',
        labelEn: 'Pending',
        labelAs: 'বিচাৰাধীন',
      };
    case 'Vacated':
      return {
        classes: 'bg-slate-100 text-slate-800 border-slate-300',
        labelEn: 'Vacated',
        labelAs: 'খালী কৰা',
      };
    case 'Suspended':
      return {
        classes: 'bg-red-100 text-red-900 border-red-300',
        labelEn: 'Suspended',
        labelAs: 'স্থগিত',
      };
    case 'Active':
    default:
      return {
        classes: 'bg-emerald-100 text-emerald-900 border-emerald-300',
        labelEn: 'Active',
        labelAs: 'সক্ৰিয়',
      };
  }
}

function getLeaveBadge(status: HostelLeaveStatus): {
  classes: string;
  labelEn: string;
  labelAs: string;
} {
  switch (status) {
    case 'Approved':
      return {
        classes: 'bg-emerald-100 text-emerald-900 border-emerald-300',
        labelEn: 'Approved',
        labelAs: 'অনুমোদিত',
      };
    case 'Rejected':
      return {
        classes: 'bg-red-100 text-red-900 border-red-300',
        labelEn: 'Rejected',
        labelAs: 'অগ্ৰাহ্য',
      };
    case 'Pending':
    default:
      return {
        classes: 'bg-amber-100 text-amber-900 border-amber-300',
        labelEn: 'Pending',
        labelAs: 'বিচাৰাধীন',
      };
  }
}

function WeeklyMessMenuSection({
  menu,
  lang,
}: {
  menu: MessMenuRecord;
  lang: 'en' | 'as';
}) {
  const todayName = useMemo(() => WEEKDAY_NAMES_EN[new Date().getDay()] || '', []);

  return (
    <section
      className="card-gradient-static card-theme-teal bg-white p-5 sm:p-6 space-y-4"
      aria-label={lang === 'as' ? 'সাপ্তাহিক খাদ্য তালিকা' : 'Weekly Mess Menu'}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#0B1F4A]">
            <Utensils className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
            <h2 className="font-display text-lg sm:text-xl font-bold">
              {lang === 'as' ? 'সাপ্তাহিক মেছ খাদ্য তালিকা' : 'Weekly Mess Menu'}
            </h2>
          </div>
          {(menu.timingsEn || menu.timingsAs) && (
            <p className="text-sm text-slate-600 flex items-center gap-1.5 flex-wrap">
              <Clock className="w-4 h-4 text-[#C9A227] shrink-0" aria-hidden="true" />
              <span>{lang === 'as' ? menu.timingsAs || menu.timingsEn : menu.timingsEn}</span>
            </p>
          )}
        </div>
        {(menu.effectiveNoteEn || menu.effectiveNoteAs) && (
          <p className="text-sm text-slate-500 sm:text-right max-w-xs">
            {lang === 'as'
              ? menu.effectiveNoteAs || menu.effectiveNoteEn
              : menu.effectiveNoteEn}
          </p>
        )}
      </div>

      {menu.days.length === 0 ? (
        <p className="text-sm text-slate-600 py-4 text-center">
          {lang === 'as'
            ? 'খাদ্য তালিকা শীঘ্ৰে প্ৰকাশ কৰা হ’ব।'
            : 'Weekly mess menu will be published shortly.'}
        </p>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F4F7FB] text-[#0B1F4A]">
                  <th className="py-3 px-3 font-bold whitespace-nowrap rounded-tl-lg">
                    {lang === 'as' ? 'বাৰ' : 'Day'}
                  </th>
                  <th className="py-3 px-3 font-bold">
                    {lang === 'as' ? 'জলপান' : 'Breakfast'}
                  </th>
                  <th className="py-3 px-3 font-bold">
                    {lang === 'as' ? 'দুপৰীয়াৰ আহাৰ' : 'Lunch'}
                  </th>
                  <th className="py-3 px-3 font-bold">
                    {lang === 'as' ? 'আবেলিৰ জলপান' : 'Evening Snacks'}
                  </th>
                  <th className="py-3 px-3 font-bold rounded-tr-lg">
                    {lang === 'as' ? 'নিশাৰ আহাৰ' : 'Dinner'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {menu.days.map((d) => {
                  const isToday = d.dayEn.toLowerCase() === todayName.toLowerCase();
                  return (
                    <tr
                      key={d.id}
                      className={isToday ? 'bg-amber-50/80' : 'hover:bg-slate-50/60'}
                    >
                      <td className="py-3 px-3 font-bold text-[#0B1F4A] whitespace-nowrap align-top">
                        <span>{lang === 'as' ? d.dayAs || d.dayEn : d.dayEn}</span>
                        {isToday && (
                          <span className="ml-2 inline-block px-2 py-0.5 rounded bg-[#C9A227] text-[#0B1F4A] text-xs font-bold">
                            {lang === 'as' ? 'আজি' : 'Today'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-700 align-top">{d.breakfast}</td>
                      <td className="py-3 px-3 text-slate-700 align-top">{d.lunch}</td>
                      <td className="py-3 px-3 text-slate-700 align-top">{d.snacks}</td>
                      <td className="py-3 px-3 text-slate-700 align-top">{d.dinner}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="md:hidden space-y-3">
            {menu.days.map((d) => {
              const isToday = d.dayEn.toLowerCase() === todayName.toLowerCase();
              return (
                <article
                  key={d.id}
                  className={`rounded-xl border p-4 space-y-2 text-sm ${
                    isToday
                      ? 'bg-amber-50/80 border-amber-300'
                      : 'bg-[#F9FBFF] border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/70">
                    <h3 className="font-display text-base font-bold text-[#0B1F4A]">
                      {lang === 'as' ? d.dayAs || d.dayEn : d.dayEn}
                    </h3>
                    {isToday && (
                      <span className="px-2 py-0.5 rounded bg-[#C9A227] text-[#0B1F4A] text-xs font-bold">
                        {lang === 'as' ? 'আজি' : 'Today'}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-700">
                    <strong className="text-[#0B1F4A]">
                      {lang === 'as' ? 'জলপান: ' : 'Breakfast: '}
                    </strong>
                    {d.breakfast}
                  </p>
                  <p className="text-slate-700">
                    <strong className="text-[#0B1F4A]">
                      {lang === 'as' ? 'দুপৰীয়া: ' : 'Lunch: '}
                    </strong>
                    {d.lunch}
                  </p>
                  <p className="text-slate-700">
                    <strong className="text-[#0B1F4A]">
                      {lang === 'as' ? 'আবেলি: ' : 'Snacks: '}
                    </strong>
                    {d.snacks}
                  </p>
                  <p className="text-slate-700">
                    <strong className="text-[#0B1F4A]">
                      {lang === 'as' ? 'নিশা: ' : 'Dinner: '}
                    </strong>
                    {d.dinner}
                  </p>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

// ============================================================================
// /hostel — PUBLIC HOSTEL PAGE (ZERO student or warden personal data)
// ============================================================================
export function PublicHostelPage() {
  const { lang, navigate } = useApp();

  const [school, setSchool] = useState<SchoolInfoRecord | null>(null);
  const [hostelInfo, setHostelInfo] = useState<HostelInfoRecord | null>(null);
  const [messMenu, setMessMenu] = useState<MessMenuRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [schoolData, infoData, menuData] = await Promise.all([
        getSchoolInfo(),
        getHostelInfo(),
        getMessMenu(),
      ]);
      setSchool(schoolData);
      setHostelInfo(infoData);
      setMessMenu(menuData);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'এই মুহূৰ্তত হোষ্টেলৰ তথ্য লোড কৰিব পৰা নগ’ল। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।'
            : 'Unable to load hostel information right now. Please try again.'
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
      ? `বিদ্যালয় হোষ্টেল — ${school?.schoolNameAs || school?.schoolNameEn || 'বিদ্যালয় ৱেবছাইট'}`
      : `School Hostel — ${school?.schoolNameEn || 'School Website'}`,
    lang === 'as'
      ? `${school?.schoolNameAs || school?.schoolNameEn || 'বিদ্যালয়'}ৰ ল’ৰা আৰু ছোৱালীৰ হোষ্টেল সুবিধা, সাপ্তাহিক খাদ্য তালিকা, সাক্ষাতৰ সময়, নিয়ম আৰু হেল্পলাইন।`
      : `Boys and girls hostel facilities, weekly mess menu, visiting hours, rules, fee note, and helpline for ${school?.schoolNameEn || 'the school'}.`
  );

  const showSampleBanner = Boolean(
    school?.isSample || hostelInfo?.isSample || messMenu?.isSample
  );

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={lang === 'as' ? 'হোষ্টেল (আৱাসিক সুবিধা)' : 'School Hostel'}
        subtitle={
          lang === 'as'
            ? 'ল’ৰা আৰু ছোৱালীৰ পৃথক আৱাসিক সুবিধা, খাদ্য তালিকা, সাক্ষাতৰ সময় আৰু নিয়মসমূহ।'
            : 'Separate residential facilities for boys and girls, weekly mess menu, visiting hours, and hostel rules.'
        }
        breadcrumbs={[{ label: lang === 'as' ? 'হোষ্টেল' : 'Hostel' }]}
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {loading ? (
          <div className="space-y-6" aria-busy="true" aria-label="Loading hostel information">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-3 animate-pulse">
                <div className="h-6 w-52 bg-slate-200 rounded" />
                <div className="h-4 w-full bg-slate-200 rounded" />
                <div className="h-4 w-4/5 bg-slate-200 rounded" />
                <div className="flex gap-3 pt-2">
                  <div className="h-11 w-40 bg-slate-200 rounded-xl" />
                  <div className="h-11 w-44 bg-slate-200 rounded-xl" />
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 animate-pulse">
                <div className="h-6 w-36 bg-slate-200 rounded" />
                <div className="h-4 w-3/4 bg-slate-200 rounded" />
                <div className="h-4 w-2/3 bg-slate-200 rounded" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 animate-pulse"
                >
                  <div className="h-6 w-44 bg-slate-200 rounded" />
                  <div className="h-4 w-full bg-slate-100 rounded" />
                  <div className="h-4 w-5/6 bg-slate-100 rounded" />
                  <div className="h-4 w-4/6 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 animate-pulse">
              <div className="h-6 w-48 bg-slate-200 rounded" />
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-10 w-full bg-slate-100 rounded" />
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
                {lang === 'as' ? 'হোষ্টেল তথ্য লোড নহ’ল' : 'Could Not Load Hostel Details'}
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold hover:bg-[#132F6B]"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'as' ? 'পুনৰ চেষ্টা কৰক' : 'Retry'}</span>
            </button>
          </div>
        ) : (
          <>
            {showSampleBanner && <SampleBanner lang={lang} />}

            {/* Intro + Helpline */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <section className="lg:col-span-2 card-gradient-static card-theme-navy bg-white p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="inline-flex items-center gap-2 text-sm font-bold text-[#0B1F4A]">
                    <Building2 className="w-5 h-5 text-[#C9A227]" aria-hidden="true" />
                    <span>
                      {lang === 'as'
                        ? `${schoolName} — আৱাসিক হোষ্টেল`
                        : `${schoolName} — Residential Hostel`}
                    </span>
                  </div>
                  <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                    {hostelInfo
                      ? lang === 'as'
                        ? hostelInfo.introAs || hostelInfo.introEn
                        : hostelInfo.introEn
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => navigate('/admission')}
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C9A227] to-[#B08A1A] text-[#0B1F4A] text-sm font-bold hover:brightness-105 shadow-xs transition-all focus:outline-none focus:ring-2 focus:ring-[#0B1F4A]"
                  >
                    <span>
                      {lang === 'as' ? 'আবেদন / অনুসন্ধান কৰক' : 'Apply / Enquire'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/student/hostel')}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#0B1F4A] text-[#0B1F4A] hover:bg-[#0B1F4A] hover:text-white text-sm font-semibold transition-colors"
                  >
                    <span>
                      {lang === 'as' ? 'মোৰ হোষ্টেল (ছাত্ৰ পৰ্টেল)' : 'My Hostel (Student Portal)'}
                    </span>
                  </button>
                </div>
              </section>

              {/* Hostel Helpline (strictly from getSchoolInfo — zero warden personal data) */}
              <aside
                className="card-gradient-static card-theme-teal bg-white p-6 space-y-3"
                aria-label={lang === 'as' ? 'হোষ্টেল হেল্পলাইন' : 'Hostel Helpline'}
              >
                <div className="flex items-center gap-2 text-[#0B1F4A]">
                  <Phone className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
                  <h2 className="font-display text-lg font-bold">
                    {lang === 'as' ? 'হোষ্টেল হেল্পলাইন' : 'Hostel Helpline'}
                  </h2>
                </div>
                <p className="text-sm text-slate-600">
                  {lang === 'as'
                    ? 'হোষ্টেল নামভৰ্তি, আসন বা সাক্ষাতৰ সময় সম্পৰ্কীয় যিকোনো তথ্যৰ বাবে বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক:'
                    : 'For seat availability, admission enquiry, or hostel fee queries, contact the school office:'}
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

            {/* Boys & Girls Facilities */}
            {hostelInfo && hostelInfo.facilities.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {hostelInfo.facilities.map((fac) => {
                  const isGirls = fac.wing === 'Girls';
                  const features = lang === 'as' ? fac.featuresAs : fac.featuresEn;
                  return (
                    <article
                      key={fac.id}
                      className={`card-gradient-static ${
                        isGirls ? 'card-theme-gold' : 'card-theme-navy'
                      } bg-white p-6 space-y-3`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 text-[#0B1F4A]">
                          <BedDouble
                            className={`w-5 h-5 ${
                              isGirls ? 'text-[#C9A227]' : 'text-[#0B1F4A]'
                            }`}
                            aria-hidden="true"
                          />
                          <h2 className="font-display text-lg font-bold">
                            {lang === 'as' ? fac.titleAs || fac.titleEn : fac.titleEn}
                          </h2>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#F4F7FB] border border-[#C9D6F2] text-[#0B1F4A]">
                          {isGirls
                            ? lang === 'as'
                              ? 'ছোৱালী'
                              : 'Girls Wing'
                            : lang === 'as'
                              ? 'ল’ৰা'
                              : 'Boys Wing'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {lang === 'as' ? fac.summaryAs || fac.summaryEn : fac.summaryEn}
                      </p>
                      <ul className="space-y-2 pt-1 text-sm text-slate-700">
                        {features.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2
                              className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Visiting Hours & Fee Information Note */}
            {hostelInfo && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <section className="bg-white rounded-2xl border border-[#C9D6F2] p-6 space-y-2.5 shadow-xs">
                  <div className="flex items-center gap-2 text-[#0B1F4A]">
                    <Clock className="w-5 h-5 text-[#C9A227]" aria-hidden="true" />
                    <h2 className="font-display text-lg font-bold">
                      {lang === 'as' ? 'অভিভাৱক সাক্ষাতৰ সময়' : 'Visiting Hours'}
                    </h2>
                  </div>
                  <p className="text-sm font-bold text-[#0B1F4A]">
                    {lang === 'as'
                      ? hostelInfo.visitingHoursAs || hostelInfo.visitingHoursEn
                      : hostelInfo.visitingHoursEn}
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {lang === 'as'
                      ? hostelInfo.visitingNoteAs || hostelInfo.visitingNoteEn
                      : hostelInfo.visitingNoteEn}
                  </p>
                </section>

                <section className="bg-white rounded-2xl border border-[#C9D6F2] p-6 space-y-2.5 shadow-xs">
                  <div className="flex items-center gap-2 text-[#0B1F4A]">
                    <IndianRupee className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
                    <h2 className="font-display text-lg font-bold">
                      {lang === 'as' ? 'মাচুল সম্পৰ্কীয় তথ্য' : 'Fee Information Note'}
                    </h2>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {lang === 'as'
                      ? hostelInfo.feeInfoNoteAs || hostelInfo.feeInfoNoteEn
                      : hostelInfo.feeInfoNoteEn}
                  </p>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => navigate('/admission')}
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0B1F4A] hover:text-[#0F766E] underline underline-offset-4"
                    >
                      <span>
                        {lang === 'as'
                          ? 'নামভৰ্তি পৃষ্ঠালৈ যাওক'
                          : 'Go to Admission Page to Apply / Enquire'}
                      </span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </section>
              </div>
            )}

            {/* Weekly Mess Menu */}
            {messMenu && <WeeklyMessMenuSection menu={messMenu} lang={lang} />}

            {/* Hostel Rules */}
            {hostelInfo && hostelInfo.rules.length > 0 && (
              <section className="card-gradient-static card-theme-gold bg-white p-6 space-y-4">
                <div className="flex items-center gap-2.5 text-[#0B1F4A]">
                  <ShieldCheck className="w-5 h-5 text-[#C9A227]" aria-hidden="true" />
                  <h2 className="font-display text-lg sm:text-xl font-bold">
                    {lang === 'as'
                      ? 'হোষ্টেলৰ নিয়ম আৰু অনুশাসন'
                      : 'Hostel Rules & Discipline'}
                  </h2>
                </div>
                <ul className="space-y-2.5 text-sm sm:text-[15px] text-slate-700">
                  {hostelInfo.rules.map((rule) => (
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
                    ? 'গোপনীয়তা আৰু সুৰক্ষাৰ বাবে ছাত্ৰ-ছাত্ৰী বা ৱাৰ্ডেনৰ ব্যক্তিগত নাম আৰু ফোন নম্বৰ ৱেবছাইটত প্ৰকাশ কৰা নহয়। সকলো যোগাযোগ বিদ্যালয়ৰ হেল্পলাইনৰ জৰিয়তে কৰক।'
                    : 'For resident safety and staff privacy, student records, warden names, and personal phone numbers are never published online. Please use the official school office helpline above.'}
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
// /student/hostel — PROTECTED STUDENT HOSTEL PAGE
// ============================================================================
export function StudentHostelPage() {
  const { lang, navigate } = useApp();

  const [session, setSession] = useState<StudentSession | null>(() =>
    getCurrentStudentSession()
  );
  const [record, setRecord] = useState<StudentHostelRecord | null>(null);
  const [messMenu, setMessMenu] = useState<MessMenuRecord | null>(null);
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

  // 30-minute idle auto-logout watcher (matches StudentDashboardPage)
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

  const loadHostel = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const [myHostel, menu] = await Promise.all([getMyHostel(), getMessMenu()]);
      setRecord(myHostel);
      setMessMenu(menu);
    } catch (err) {
      if (err instanceof ApiAuthError) {
        await handleLogout(true);
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'আপোনাৰ হোষ্টেলৰ তথ্য লোড কৰিব পৰা নগ’ল। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।'
            : 'Unable to load your hostel details. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [session, handleLogout, lang]);

  useEffect(() => {
    void loadHostel();
  }, [loadHostel]);

  usePageMeta(
    lang === 'as' ? 'মোৰ হোষ্টেল — ছাত্ৰ পৰ্টেল' : 'My Hostel — Student Portal',
    lang === 'as'
      ? 'আপোনাৰ আবণ্টিত হোষ্টেল ভৱন, কোঠা, বিচনা, স্থিতি, সাপ্তাহিক খাদ্য তালিকা আৰু ছুটীৰ তথ্য চাওক।'
      : 'View your assigned hostel building, room, bed, status, weekly mess menu, leave status, and hostel fee due note.'
  );

  if (!session) {
    return null;
  }

  const occupancyBadge = record ? getOccupancyBadge(record.status) : null;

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
                {lang === 'as' ? 'মোৰ হোষ্টেল' : 'My Hostel'}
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
            className="space-y-5"
            aria-busy="true"
            aria-label="Loading student hostel details"
          >
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5 animate-pulse">
              <div className="flex items-center justify-between gap-4">
                <div className="h-7 w-44 bg-slate-200 rounded" />
                <div className="h-7 w-24 bg-slate-200 rounded-full" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-20 bg-slate-100 rounded-xl" />
                ))}
              </div>
              <div className="h-16 bg-emerald-50 rounded-xl" />
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 animate-pulse">
              <div className="h-6 w-40 bg-slate-200 rounded" />
              <div className="h-16 bg-slate-100 rounded-xl" />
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
                {lang === 'as'
                  ? 'হোষ্টেল তথ্য লোড কৰিব পৰা নগ’ল'
                  : 'Unable to Load Hostel Details'}
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadHostel()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold hover:bg-[#132F6B]"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'as' ? 'পুনৰ চেষ্টা কৰক' : 'Retry'}</span>
            </button>
          </div>
        ) : !record ? (
          <div className="bg-white rounded-2xl border border-[#C9D6F2] p-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#F4F7FB] border border-[#C9D6F2] flex items-center justify-center mx-auto">
              <Building2 className="w-7 h-7 text-[#0B1F4A]" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                {lang === 'as' ? 'হোষ্টেল আবণ্টন কৰা হোৱা নাই' : 'Hostel not assigned'}
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                {lang === 'as'
                  ? 'বৰ্তমান আপোনাৰ নামত কোনো হোষ্টেল কোঠা বা বিচনা আবণ্টিত নাই। হোষ্টেলৰ সুবিধাৰ বাবে বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক।'
                  : 'No hostel room or bed is currently assigned to your admission number. Contact the school office to apply for residential accommodation.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('/hostel')}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold hover:bg-[#132F6B]"
              >
                <span>{lang === 'as' ? 'হোষ্টেলৰ তথ্য চাওক' : 'View Hostel Information'}</span>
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
            {(record.isSample || messMenu?.isSample) && <SampleBanner lang={lang} />}

            {/* My Hostel Card */}
            <section className="card-gradient-static card-theme-navy bg-white p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0B1F4A] to-[#C9A227] text-white flex items-center justify-center shrink-0">
                    <Building2 className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                      {lang === 'as' ? 'মোৰ হোষ্টেল তথ্য' : 'My Hostel'}
                    </h2>
                    <p className="text-sm text-slate-600">
                      {lang === 'as'
                        ? 'আবণ্টিত ভৱন, কোঠা, বিচনা আৰু স্থিতি'
                        : 'Assigned building, room, bed, and occupancy status'}
                    </p>
                  </div>
                </div>

                {occupancyBadge && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-sm font-bold ${occupancyBadge.classes}`}
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {lang === 'as' ? occupancyBadge.labelAs : occupancyBadge.labelEn}
                    </span>
                  </span>
                )}
              </div>

              {/* Detail Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl bg-[#F4F7FB] border border-[#C9D6F2] p-4 space-y-1 sm:col-span-2 lg:col-span-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {lang === 'as' ? 'হোষ্টেল ভৱন' : 'Building'}
                  </p>
                  <p className="text-base font-bold text-[#0B1F4A]">{record.building}</p>
                </div>

                <div className="rounded-xl bg-[#F4F7FB] border border-[#C9D6F2] p-4 space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {lang === 'as' ? 'কোঠা নং' : 'Room'}
                  </p>
                  <p className="text-base font-bold font-mono-tabular text-[#0B1F4A]">
                    {record.roomNo}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F4F7FB] border border-[#C9D6F2] p-4 space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <BedDouble className="w-3.5 h-3.5 text-[#C9A227]" aria-hidden="true" />
                    <span>{lang === 'as' ? 'বিচনা' : 'Bed'}</span>
                  </p>
                  <p className="text-base font-bold font-mono-tabular text-[#0B1F4A]">
                    {record.bedNo}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F4F7FB] border border-[#C9D6F2] p-4 space-y-1 sm:col-span-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                    <span>{lang === 'as' ? 'আৰম্ভণিৰ তাৰিখ' : 'From Date'}</span>
                  </p>
                  <p className="text-base font-bold font-mono-tabular text-[#0B1F4A]">
                    {formatReadableDate(record.fromDate)}
                  </p>
                </div>
              </div>

              {/* Hostel Fee Due Note */}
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
                      {lang === 'as' ? 'হোষ্টেল মাচুলৰ স্থিতি' : 'Hostel Fee Due'}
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
            </section>

            {/* Leave Status List */}
            <section
              className="card-gradient-static card-theme-gold bg-white p-5 sm:p-6 space-y-4"
              aria-label={lang === 'as' ? 'ছুটীৰ স্থিতি' : 'Hostel Leave Status'}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 text-[#0B1F4A]">
                  <Calendar className="w-5 h-5 text-[#C9A227]" aria-hidden="true" />
                  <h2 className="font-display text-lg sm:text-xl font-bold">
                    {lang === 'as' ? 'ছুটীৰ স্থিতি' : 'Leave Status'}
                  </h2>
                </div>
                <span className="text-sm text-slate-600">
                  {lang === 'as'
                    ? 'ছুটীৰ আবেদন বিদ্যালয় কাৰ্যালয়ত জমা দিয়ক'
                    : 'Submit leave requests at the school office'}
                </span>
              </div>

              {record.leaves.length === 0 ? (
                <p className="text-sm text-slate-600 py-4 text-center">
                  {lang === 'as'
                    ? 'কোনো ছুটীৰ তথ্য নথিভুক্ত হোৱা নাই।'
                    : 'No hostel leave records found.'}
                </p>
              ) : (
                <ul className="space-y-3">
                  {record.leaves.map((lv) => {
                    const badge = getLeaveBadge(lv.status);
                    return (
                      <li
                        key={lv.id}
                        className="rounded-xl border border-slate-200 bg-[#F9FBFF] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <p className="font-mono-tabular text-sm font-bold text-[#0B1F4A]">
                            {formatReadableDate(lv.fromDate)} –{' '}
                            {formatReadableDate(lv.toDate)}
                          </p>
                          <p className="text-sm text-slate-700">{lv.reason}</p>
                          <p className="text-xs text-slate-500">
                            {lang === 'as' ? 'আবেদন তাৰিখ: ' : 'Applied: '}
                            <span className="font-mono-tabular">
                              {formatReadableDate(lv.appliedOn)}
                            </span>
                            {lv.remark ? ` · ${lv.remark}` : ''}
                          </p>
                        </div>
                        <span
                          className={`self-start shrink-0 px-3 py-1 rounded-full border text-xs font-bold ${badge.classes}`}
                        >
                          {lang === 'as' ? badge.labelAs : badge.labelEn}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Weekly Mess Menu */}
            {messMenu && <WeeklyMessMenuSection menu={messMenu} lang={lang} />}

            {/* Link to public hostel page */}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => navigate('/hostel')}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#0B1F4A] text-[#0B1F4A] hover:bg-[#0B1F4A] hover:text-white text-sm font-semibold transition-colors"
              >
                <span>
                  {lang === 'as'
                    ? 'হোষ্টেলৰ নিয়ম আৰু সাক্ষাতৰ সময় চাওক'
                    : 'View Hostel Rules & Visiting Hours'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
