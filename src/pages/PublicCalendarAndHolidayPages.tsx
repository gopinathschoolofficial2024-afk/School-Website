import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Grid3X3,
  Info,
  List,
  Printer,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ContentPageHero, usePageMeta } from '../components/PageMetaAndBreadcrumb';
import {
  buildCalendarIcsContent,
  CALENDAR_EVENT_TYPES,
  CALENDAR_SESSIONS,
  computeInclusiveDays,
  getCalendarEvents,
  getSchoolInfo,
  getWeeklyOffSettings,
  isDateWeeklyOff,
  type CalendarEventRecord,
  type CalendarEventType,
  type SchoolInfoRecord,
  type WeeklyOffSettings,
} from '../services/api';

type CalendarViewMode = 'month' | 'year' | 'list';

export const EVENT_TYPE_STYLES: Record<
  CalendarEventType,
  {
    labelEn: string;
    labelAs: string;
    dot: string;
    badge: string;
    cellTint: string;
    borderLeft: string;
  }
> = {
  Holiday: {
    labelEn: 'Holiday',
    labelAs: 'বন্ধৰ দিন',
    dot: 'bg-rose-600',
    badge: 'bg-rose-50 text-rose-900 border-rose-300',
    cellTint: 'bg-rose-50/90 text-rose-950 border-rose-200',
    borderLeft: 'border-l-rose-600',
  },
  Vacation: {
    labelEn: 'Vacation',
    labelAs: 'দীঘলীয়া বন্ধ',
    dot: 'bg-amber-600',
    badge: 'bg-amber-50 text-amber-900 border-amber-300',
    cellTint: 'bg-amber-50/90 text-amber-950 border-amber-200',
    borderLeft: 'border-l-amber-600',
  },
  Exam: {
    labelEn: 'Exam',
    labelAs: 'পৰীক্ষা',
    dot: 'bg-indigo-600',
    badge: 'bg-indigo-50 text-indigo-900 border-indigo-300',
    cellTint: 'bg-indigo-50/90 text-indigo-950 border-indigo-200',
    borderLeft: 'border-l-indigo-600',
  },
  Event: {
    labelEn: 'Event',
    labelAs: 'অনুষ্ঠান',
    dot: 'bg-teal-600',
    badge: 'bg-teal-50 text-teal-900 border-teal-300',
    cellTint: 'bg-teal-50/90 text-teal-950 border-teal-200',
    borderLeft: 'border-l-teal-600',
  },
  PTM: {
    labelEn: 'PTM',
    labelAs: 'অভিভাৱক সভা',
    dot: 'bg-sky-600',
    badge: 'bg-sky-50 text-sky-900 border-sky-300',
    cellTint: 'bg-sky-50/90 text-sky-950 border-sky-200',
    borderLeft: 'border-l-sky-600',
  },
  'Special Working Day': {
    labelEn: 'Special Working Day',
    labelAs: 'বিশেষ কৰ্মদিন',
    dot: 'bg-emerald-600',
    badge: 'bg-emerald-50 text-emerald-900 border-emerald-300',
    cellTint: 'bg-emerald-50/90 text-emerald-950 border-emerald-200',
    borderLeft: 'border-l-emerald-600',
  },
};

const WEEKDAY_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_SHORT_AS = ['দেও', 'সোম', 'মঙল', 'বুধ', 'বৃহ', 'শুক্ৰ', 'শনি'];

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_NAMES_AS = [
  'জানুৱাৰী',
  'ফেব্ৰুৱাৰী',
  'মাৰ্চ',
  'এপ্ৰিল',
  'মে’',
  'জুন',
  'জুলাই',
  'আগষ্ট',
  'ছেপ্টেম্বৰ',
  'অক্টোবৰ',
  'নৱেম্বৰ',
  'ডিচেম্বৰ',
];

function toIsoDate(year: number, monthIdx: number, day: number): string {
  return `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function parseIsoToLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function formatDayName(iso: string, lang: 'en' | 'as'): string {
  const dt = parseIsoToLocalDate(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  if (lang === 'as') {
    const names = ['দেওবাৰ', 'সোমবাৰ', 'মঙলবাৰ', 'বুধবাৰ', 'বৃহস্পতিবাৰ', 'শুক্ৰবাৰ', 'শনিবাৰ'];
    return names[dt.getDay()] || '';
  }
  return dt.toLocaleDateString('en-IN', { weekday: 'long' });
}

function formatShortDate(iso: string): string {
  const dt = parseIsoToLocalDate(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateRange(ev: CalendarEventRecord): string {
  if (!ev.endDate || ev.endDate === ev.date) {
    return formatShortDate(ev.date);
  }
  return `${formatShortDate(ev.date)} – ${formatShortDate(ev.endDate)}`;
}

function parseSessionStartYear(session: string): number {
  const match = session.match(/^(\d{4})/);
  return match ? Number(match[1]) : new Date().getFullYear();
}

function buildSessionMonths(session: string): Array<{ year: number; month: number }> {
  const startYear = parseSessionStartYear(session);
  const months: Array<{ year: number; month: number }> = [];
  for (let i = 0; i < 12; i += 1) {
    const m = (3 + i) % 12; // April (3) through March (2)
    const y = m >= 3 ? startYear : startYear + 1;
    months.push({ year: y, month: m });
  }
  return months;
}

function expandEventsByIsoDate(
  events: CalendarEventRecord[]
): Map<string, CalendarEventRecord[]> {
  const map = new Map<string, CalendarEventRecord[]>();
  for (const ev of events) {
    const start = parseIsoToLocalDate(ev.date);
    const end = ev.endDate ? parseIsoToLocalDate(ev.endDate) : start;
    if (Number.isNaN(start.getTime())) continue;
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const limit = Number.isNaN(end.getTime()) || end < start ? start : end;
    let safety = 0;
    while (cursor <= limit && safety < 90) {
      const iso = toIsoDate(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
      const list = map.get(iso) || [];
      list.push(ev);
      map.set(iso, list);
      cursor.setDate(cursor.getDate() + 1);
      safety += 1;
    }
  }
  return map;
}

function buildLetterheadTitle(school: SchoolInfoRecord | null): string {
  if (!school) return '';
  const base = school.schoolNameEn.trim().toUpperCase();
  if (base.includes('PAGLAHAT')) return base;
  return `${base}, PAGLAHAT`;
}

function triggerIcsDownload(
  events: CalendarEventRecord[],
  schoolName: string,
  session: string,
  filePrefix: string
) {
  const ics = buildCalendarIcsContent(events, schoolName, session);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filePrefix}-${session}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SampleBanner({ lang }: { lang: 'en' | 'as' }) {
  return (
    <div
      className="no-print rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-sm text-amber-950 flex items-center gap-2.5"
      role="note"
    >
      <Info className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
      <span>
        {lang === 'as'
          ? 'নমুনা তথ্য: বিদ্যালয়ে প্ৰকাশ কৰা অফিচিয়েল তাৰিখসমূহ শীঘ্ৰেই আপডেট কৰা হ’ব।'
          : 'Sample mock data shown for preview. Official dates will appear once published by the school.'}
      </span>
    </div>
  );
}

function CalendarSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 animate-pulse" aria-busy="true">
      <div className="flex items-center justify-between gap-4">
        <div className="h-7 w-44 rounded bg-slate-200" />
        <div className="flex gap-2">
          <div className="h-9 w-9 rounded-xl bg-slate-200" />
          <div className="h-9 w-20 rounded-xl bg-slate-200" />
          <div className="h-9 w-9 rounded-xl bg-slate-200" />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 35 }).map((_, i) => (
          <div key={i} className="h-16 sm:h-20 rounded-xl bg-slate-100" />
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// /academic-calendar — Month (swipe/arrows), Year & List views
// ============================================================================
export function PublicAcademicCalendarPage() {
  const { lang, navigate } = useApp();
  const todayIso = useMemo(() => getTodayIso(), []);
  const todayDate = useMemo(() => parseIsoToLocalDate(todayIso), [todayIso]);

  const [session, setSession] = useState<string>(CALENDAR_SESSIONS[0]);
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [activeTypeFilter, setActiveTypeFilter] = useState<CalendarEventType | 'All'>('All');

  const [viewYear, setViewYear] = useState<number>(todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(todayDate.getMonth());

  const [school, setSchool] = useState<SchoolInfoRecord | null>(null);
  const [events, setEvents] = useState<CalendarEventRecord[]>([]);
  const [weeklyOff, setWeeklyOff] = useState<WeeklyOffSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedIso, setSelectedIso] = useState<string | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const loadData = useCallback(async (targetSession: string) => {
    setLoading(true);
    setError(null);
    try {
      const [info, rawEvents, offSettings] = await Promise.all([
        getSchoolInfo(),
        getCalendarEvents(targetSession),
        getWeeklyOffSettings(),
      ]);
      setSchool(info);
      // Strictly show only events with showOnWebsite === true
      setEvents(rawEvents.filter((ev) => ev.showOnWebsite));
      setWeeklyOff(offSettings);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'শৈক্ষিক পঞ্জিকা লোড কৰিব পৰা নগ’ল। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।'
            : 'Unable to load the academic calendar. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(session);
  }, [session, loadData]);

  // Keep month inside the selected session range when session changes
  useEffect(() => {
    const startYear = parseSessionStartYear(session);
    const inRange =
      (viewYear === startYear && viewMonth >= 3) ||
      (viewYear === startYear + 1 && viewMonth <= 2);
    if (!inRange) {
      const todayInRange =
        (todayDate.getFullYear() === startYear && todayDate.getMonth() >= 3) ||
        (todayDate.getFullYear() === startYear + 1 && todayDate.getMonth() <= 2);
      if (todayInRange) {
        setViewYear(todayDate.getFullYear());
        setViewMonth(todayDate.getMonth());
      } else {
        setViewYear(startYear);
        setViewMonth(3); // April
      }
    }
    setSelectedIso(null);
  }, [session, todayDate, viewYear, viewMonth]);

  usePageMeta(
    school
      ? lang === 'as'
        ? `শৈক্ষিক পঞ্জিকা — ${school.schoolNameAs || school.schoolNameEn}`
        : `Academic Calendar — ${school.schoolNameEn}`
      : lang === 'as'
        ? 'শৈক্ষিক পঞ্জিকা'
        : 'Academic Calendar',
    lang === 'as'
      ? 'বন্ধ, পৰীক্ষা, অনুষ্ঠান, অভিভাৱক সভা আৰু বিশেষ কৰ্মদিনসমূহৰ মাহিলী, বাৰ্ষিক আৰু তালিকাভিত্তিক শৈক্ষিক পঞ্জিকা।'
      : 'Month, Year, and List academic calendar showing holidays, vacations, exams, events, PTMs, and special working days.'
  );

  const visibleEvents = useMemo(() => {
    if (activeTypeFilter === 'All') return events;
    return events.filter((ev) => ev.type === activeTypeFilter);
  }, [events, activeTypeFilter]);

  const eventsByDate = useMemo(
    () => expandEventsByIsoDate(visibleEvents),
    [visibleEvents]
  );

  const sessionMonths = useMemo(() => buildSessionMonths(session), [session]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToToday = () => {
    setViewYear(todayDate.getFullYear());
    setViewMonth(todayDate.getMonth());
    setSelectedIso(todayIso);
  };

  // Month grid cells (leading nulls + 1..daysInMonth)
  const monthGridCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number; iso: string; dateObj: Date } | null> = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= totalDays; d += 1) {
      cells.push({
        day: d,
        iso: toIsoDate(viewYear, viewMonth, d),
        dateObj: new Date(viewYear, viewMonth, d),
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  // Events grouped by YYYY-MM for List view
  const groupedList = useMemo(() => {
    const groups = new Map<string, CalendarEventRecord[]>();
    for (const ev of visibleEvents) {
      const key = ev.date.slice(0, 7);
      const arr = groups.get(key) || [];
      arr.push(ev);
      groups.set(key, arr);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [visibleEvents]);

  const selectedDateObj = selectedIso ? parseIsoToLocalDate(selectedIso) : null;
  const selectedDayEvents = selectedIso ? eventsByDate.get(selectedIso) || [] : [];
  const selectedIsSpecialWorking = selectedDayEvents.some(
    (e) => e.type === 'Special Working Day'
  );
  const selectedIsWeeklyOff =
    selectedDateObj && !selectedIsSpecialWorking
      ? isDateWeeklyOff(selectedDateObj, weeklyOff)
      : false;

  const weekdayLabels = lang === 'as' ? WEEKDAY_SHORT_AS : WEEKDAY_SHORT_EN;
  const monthNames = lang === 'as' ? MONTH_NAMES_AS : MONTH_NAMES_EN;

  const handleDownloadIcs = () => {
    const schoolLabel = buildLetterheadTitle(school) || 'School Calendar';
    triggerIcsDownload(events, schoolLabel, session, 'academic-calendar');
  };

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={lang === 'as' ? 'শৈক্ষিক পঞ্জিকা' : 'Academic Calendar'}
        subtitle={`${lang === 'as' ? 'শিক্ষাবৰ্ষ' : 'Session'} ${session}`}
        breadcrumbs={[{ label: lang === 'as' ? 'শৈক্ষিক পঞ্জিকা' : 'Academic Calendar' }]}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {(school?.isSample || events.some((e) => e.isSample)) && (
          <SampleBanner lang={lang} />
        )}

        {/* Controls Bar: Session, View Switcher, Download .ics, Holiday List link */}
        <div className="bg-white rounded-2xl border border-[#C9D6F2] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
          <div className="flex flex-wrap items-center gap-3">
            {/* Session Selector */}
            <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B1F4A]">
              <span>{lang === 'as' ? 'শিক্ষাবৰ্ষ:' : 'Session:'}</span>
              <select
                aria-label={lang === 'as' ? 'শিক্ষাবৰ্ষ বাছনি কৰক' : 'Select academic session'}
                value={session}
                onChange={(e) => setSession(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-300 bg-[#F4F7FB] px-3 py-1.5 text-sm font-bold text-[#0B1F4A] focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
              >
                {CALENDAR_SESSIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            {/* View Switcher Tabs */}
            <div
              role="tablist"
              aria-label={lang === 'as' ? 'পঞ্জিকা দৰ্শন ধৰণ' : 'Calendar view mode'}
              className="inline-flex rounded-xl bg-[#F4F7FB] border border-slate-200 p-1"
            >
              {(
                [
                  { id: 'month', icon: CalendarIcon, en: 'Month', as: 'মাহ' },
                  { id: 'year', icon: Grid3X3, en: 'Year', as: 'বছৰ' },
                  { id: 'list', icon: List, en: 'List', as: 'তালিকা' },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setViewMode(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#C9A227] ${
                      active
                        ? 'bg-[#0B1F4A] text-white shadow-xs'
                        : 'text-slate-700 hover:text-[#0B1F4A]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{lang === 'as' ? tab.as : tab.en}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadIcs}
              disabled={loading || events.length === 0}
              className="btn-pro btn-pro-gold px-4 py-2.5 text-sm font-bold disabled:opacity-50"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>
                {lang === 'as' ? 'কেলেন্ডাৰ ডাউনলোড (.ics)' : 'Download calendar (.ics)'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/holiday-list')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#0B1F4A]/25 bg-white hover:bg-[#F4F7FB] text-sm font-semibold text-[#0B1F4A] transition-colors"
            >
              <span>{lang === 'as' ? 'বন্ধৰ তালিকা' : 'Holiday List'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Colour-coded Legend & Filter Chips */}
        <section
          aria-label={lang === 'as' ? 'ৰঙৰ সংকেত' : 'Event colour legend'}
          className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTypeFilter('All')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-semibold transition-colors ${
                activeTypeFilter === 'All'
                  ? 'bg-[#0B1F4A] text-white border-[#0B1F4A]'
                  : 'bg-slate-50 text-slate-700 border-slate-300 hover:border-[#0B1F4A]'
              }`}
            >
              <span>{lang === 'as' ? 'সকলো' : 'All'}</span>
              <span className="font-mono-tabular text-xs opacity-80">({events.length})</span>
            </button>
            {CALENDAR_EVENT_TYPES.map((typeKey) => {
              const st = EVENT_TYPE_STYLES[typeKey];
              const isSelected = activeTypeFilter === typeKey;
              return (
                <button
                  key={typeKey}
                  type="button"
                  onClick={() =>
                    setActiveTypeFilter((prev) => (prev === typeKey ? 'All' : typeKey))
                  }
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm font-semibold transition-all ${
                    isSelected
                      ? `${st.badge} ring-2 ring-[#0B1F4A]/35`
                      : `${st.badge} opacity-85 hover:opacity-100`
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${st.dot}`} aria-hidden="true" />
                  <span>{lang === 'as' ? st.labelAs : st.labelEn}</span>
                </button>
              );
            })}
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-slate-200 bg-slate-100 text-slate-600 text-sm font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" aria-hidden="true" />
              <span>{lang === 'as' ? 'সাপ্তাহিক বন্ধ' : 'Weekly Off'}</span>
            </span>
          </div>
          {weeklyOff && (
            <p className="text-sm text-slate-600">
              {lang === 'as' ? weeklyOff.noteAs : weeklyOff.noteEn}
            </p>
          )}
        </section>

        {/* Error state */}
        {error && (
          <div
            className="rounded-2xl bg-red-50 border border-red-200 p-5 text-sm text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            role="alert"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadData(session)}
              className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-red-300 text-sm font-semibold text-red-900 hover:bg-red-100"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'as' ? 'পুনৰ চেষ্টা' : 'Retry'}</span>
            </button>
          </div>
        )}

        {/* Selected Date Detail Card (inline, clean, dismissible) */}
        {selectedIso && selectedDateObj && (
          <aside
            aria-live="polite"
            className="rounded-2xl bg-white border-2 border-[#C9A227] shadow-md p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#9A7A16] uppercase tracking-wide">
                  {formatDayName(selectedIso, lang)}
                  {selectedIso === todayIso
                    ? lang === 'as'
                      ? ' · আজি'
                      : ' · Today'
                    : ''}
                </p>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B1F4A]">
                  {formatShortDate(selectedIso)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedIso(null)}
                aria-label={lang === 'as' ? 'বন্ধ কৰক' : 'Close date details'}
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#0B1F4A] hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedDayEvents.length === 0 ? (
              <p className="text-sm text-slate-600">
                {selectedIsWeeklyOff
                  ? lang === 'as'
                    ? 'সাপ্তাহিক বন্ধ — এই তাৰিখত কোনো বিশেষ অনুষ্ঠান নাই।'
                    : 'Weekly off — no scheduled school event on this date.'
                  : lang === 'as'
                    ? 'নিয়মীয়া বিদ্যালয়ৰ কৰ্মদিন — কোনো বিশেষ অনুষ্ঠান তালিকাভুক্ত নাই।'
                    : 'Regular school working day — no special event listed.'}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {selectedDayEvents.map((ev) => {
                  const st = EVENT_TYPE_STYLES[ev.type];
                  const days = ev.daysCount || computeInclusiveDays(ev.date, ev.endDate);
                  return (
                    <li
                      key={ev.id}
                      className={`rounded-xl border border-slate-200 border-l-4 ${st.borderLeft} bg-[#F9FBFF] p-3.5 space-y-1`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold ${st.badge}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                          {lang === 'as' ? st.labelAs : st.labelEn}
                        </span>
                        <span className="font-mono-tabular text-sm text-slate-600">
                          {formatDateRange(ev)}
                          {days > 1
                            ? ` (${days} ${lang === 'as' ? 'দিন' : 'days'})`
                            : ''}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#0B1F4A]">{ev.title}</h3>
                      {ev.description && (
                        <p className="text-sm text-slate-600 leading-relaxed">
                          {ev.description}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>
        )}

        {/* Main View Content */}
        {loading ? (
          <CalendarSkeleton />
        ) : events.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-2">
            <CalendarIcon className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
            <p className="font-display text-lg font-bold text-[#0B1F4A]">
              {lang === 'as'
                ? 'এই শিক্ষাবৰ্ষৰ বাবে কোনো তথ্য নাই'
                : `No calendar events published for ${session}`}
            </p>
            <p className="text-sm text-slate-600">
              {lang === 'as'
                ? 'বিদ্যালয়ে প্ৰকাশ কৰিলে শৈক্ষিক পঞ্জিকা ইয়াত দেখা যাব।'
                : 'Academic calendar events will appear here once published by the school.'}
            </p>
          </div>
        ) : viewMode === 'month' ? (
          /* ---------------- MONTH VIEW (with touch swipe + arrows) ---------------- */
          <section
            aria-label={lang === 'as' ? 'মাহিলী পঞ্জিকা' : 'Month view calendar'}
            className="bg-white rounded-2xl border border-[#C9D6F2] overflow-hidden shadow-xs"
            onTouchStart={(e) => {
              touchStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartXRef.current === null) return;
              const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
              const delta = endX - touchStartXRef.current;
              touchStartXRef.current = null;
              if (delta > 50) goPrevMonth();
              else if (delta < -50) goNextMonth();
            }}
          >
            <div className="bg-[#0B1F4A] text-white px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label={lang === 'as' ? 'পূৰ্বৰ মাহ' : 'Previous month'}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div className="text-center">
                <h2 className="font-display text-lg sm:text-2xl font-bold">
                  {monthNames[viewMonth]} {viewYear}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300">
                  {lang === 'as'
                    ? 'মাহ সলাবলৈ ছোৱাইপ বা কাঁড় ব্যৱহাৰ কৰক · বিৱৰণ চাবলৈ তাৰিখত ক্লিক কৰক'
                    : 'Swipe or use arrows to change month · Click any date for details'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={jumpToToday}
                  className="hidden sm:inline-flex px-3 py-1.5 rounded-xl bg-[#C9A227] hover:bg-[#B08A17] text-[#071535] text-sm font-bold transition-colors"
                >
                  {lang === 'as' ? 'আজি' : 'Today'}
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label={lang === 'as' ? 'পৰৱৰ্তী মাহ' : 'Next month'}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 border-b border-slate-200 bg-[#F4F7FB] text-center text-sm font-bold text-[#0B1F4A]">
              {weekdayLabels.map((lbl, idx) => (
                <div
                  key={lbl}
                  className={`py-2.5 ${idx === 0 ? 'text-slate-500' : 'text-[#0B1F4A]'}`}
                >
                  {lbl}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-px bg-slate-200">
              {monthGridCells.map((cell, idx) => {
                if (!cell) {
                  return (
                    <div
                      key={`blank-${idx}`}
                      className="min-h-[68px] sm:min-h-[98px] bg-slate-50/70"
                      aria-hidden="true"
                    />
                  );
                }

                const dayEvents = eventsByDate.get(cell.iso) || [];
                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === selectedIso;
                const hasSpecialWorking = dayEvents.some(
                  (e) => e.type === 'Special Working Day'
                );
                const isOff = !hasSpecialWorking && isDateWeeklyOff(cell.dateObj, weeklyOff);
                const primaryEv = dayEvents[0];

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedIso(cell.iso)}
                    aria-label={`${formatShortDate(cell.iso)}${
                      dayEvents.length > 0
                        ? `, ${dayEvents.map((e) => e.title).join(', ')}`
                        : isOff
                          ? lang === 'as'
                            ? ', সাপ্তাহিক বন্ধ'
                            : ', Weekly Off'
                          : ''
                    }`}
                    className={`min-h-[68px] sm:min-h-[98px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#C9A227] ${
                      isOff && dayEvents.length === 0
                        ? 'bg-slate-100/90 text-slate-400 hover:bg-slate-200/60'
                        : 'bg-white hover:bg-[#F8FAFE]'
                    } ${isSelected ? 'ring-2 ring-inset ring-[#0B1F4A]' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-sm font-mono-tabular font-bold ${
                          isToday
                            ? 'bg-[#0B1F4A] text-[#E2BB4B] ring-2 ring-[#C9A227]'
                            : isOff && dayEvents.length === 0
                              ? 'text-slate-400'
                              : 'text-[#0B1F4A]'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {isOff && dayEvents.length === 0 && (
                        <span className="hidden md:inline text-[11px] font-medium text-slate-400">
                          {lang === 'as' ? 'বন্ধ' : 'Off'}
                        </span>
                      )}
                    </div>

                    {/* Desktop pills / Mobile colour dots */}
                    {dayEvents.length > 0 && (
                      <div className="w-full space-y-1 mt-1">
                        <div className="flex sm:hidden items-center gap-1 flex-wrap">
                          {dayEvents.slice(0, 3).map((ev) => (
                            <span
                              key={ev.id}
                              className={`w-2.5 h-2.5 rounded-full ${EVENT_TYPE_STYLES[ev.type].dot}`}
                            />
                          ))}
                        </div>
                        <div className="hidden sm:flex flex-col gap-1">
                          {dayEvents.slice(0, 2).map((ev) => {
                            const st = EVENT_TYPE_STYLES[ev.type];
                            return (
                              <span
                                key={ev.id}
                                className={`block truncate rounded px-1.5 py-0.5 text-xs font-semibold border ${st.cellTint}`}
                              >
                                {ev.title}
                              </span>
                            );
                          })}
                          {dayEvents.length > 2 && (
                            <span className="text-[11px] font-semibold text-slate-500 px-1">
                              {lang === 'as'
                                ? `+${dayEvents.length - 2} অধিক`
                                : `+${dayEvents.length - 2} more`}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Subtle bottom accent for mobile clarity */}
                    {primaryEv && (
                      <span
                        className={`sm:hidden block h-1 w-full rounded-full mt-1 ${EVENT_TYPE_STYLES[primaryEv.type].dot}`}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Mobile Today jump button */}
            <div className="sm:hidden p-3 border-t border-slate-200 bg-[#F4F7FB] flex justify-center">
              <button
                type="button"
                onClick={jumpToToday}
                className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold"
              >
                {lang === 'as' ? 'আজিলৈ যাওক' : 'Jump to Today'}
              </button>
            </div>
          </section>
        ) : viewMode === 'year' ? (
          /* ---------------- YEAR VIEW (12 academic session months Apr–Mar) ---------------- */
          <section
            aria-label={lang === 'as' ? 'বাৰ্ষিক পঞ্জিকা' : 'Year view calendar'}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
          >
            {sessionMonths.map(({ year, month }) => {
              const firstDay = new Date(year, month, 1).getDay();
              const totalDays = new Date(year, month + 1, 0).getDate();
              const blanks = Array.from({ length: firstDay });
              const days = Array.from({ length: totalDays }, (_, i) => i + 1);

              return (
                <div
                  key={`${year}-${month}`}
                  className="bg-white rounded-2xl border border-[#C9D6F2] p-4 shadow-xs space-y-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setViewYear(year);
                      setViewMonth(month);
                      setViewMode('month');
                    }}
                    className="w-full flex items-center justify-between text-left font-display text-base font-bold text-[#0B1F4A] hover:text-[#9A7A16] transition-colors"
                  >
                    <span>
                      {monthNames[month]} {year}
                    </span>
                    <ChevronRight className="w-4 h-4 opacity-60" aria-hidden="true" />
                  </button>

                  <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500">
                    {weekdayLabels.map((w) => (
                      <span key={w}>{w.slice(0, 2)}</span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center">
                    {blanks.map((_, bi) => (
                      <span key={`b-${bi}`} className="h-7" aria-hidden="true" />
                    ))}
                    {days.map((d) => {
                      const iso = toIsoDate(year, month, d);
                      const dt = new Date(year, month, d);
                      const dayEvs = eventsByDate.get(iso) || [];
                      const isToday = iso === todayIso;
                      const special = dayEvs.some((e) => e.type === 'Special Working Day');
                      const off = !special && isDateWeeklyOff(dt, weeklyOff);
                      const primary = dayEvs[0];
                      const tint = primary
                        ? `${EVENT_TYPE_STYLES[primary.type].dot} text-white font-bold`
                        : off
                          ? 'bg-slate-100 text-slate-400'
                          : 'text-slate-700 hover:bg-slate-100';

                      return (
                        <button
                          key={iso}
                          type="button"
                          onClick={() => setSelectedIso(iso)}
                          title={
                            dayEvs.length > 0
                              ? dayEvs
                                  .map(
                                    (e) =>
                                      `${lang === 'as' ? EVENT_TYPE_STYLES[e.type].labelAs : e.type}: ${e.title}`
                                  )
                                  .join(' | ')
                              : off
                                ? lang === 'as'
                                  ? 'সাপ্তাহিক বন্ধ'
                                  : 'Weekly Off'
                                : undefined
                          }
                          className={`h-7 w-full rounded-md text-xs font-mono-tabular flex items-center justify-center transition-transform hover:scale-105 ${tint} ${
                            isToday ? 'ring-2 ring-[#C9A227] ring-offset-1 font-extrabold' : ''
                          }`}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>
        ) : (
          /* ---------------- LIST VIEW ---------------- */
          <section aria-label={lang === 'as' ? 'তালিকাভিত্তিক পঞ্জিকা' : 'List view calendar'} className="space-y-5">
            {groupedList.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-600">
                {lang === 'as'
                  ? 'এই ফিল্টাৰত কোনো অনুষ্ঠান পোৱা নগ’ল।'
                  : 'No events match the selected category filter.'}
              </div>
            ) : (
              groupedList.map(([ym, list]) => {
                const [yStr, mStr] = ym.split('-');
                const mIdx = Math.max(0, Math.min(11, Number(mStr) - 1));
                return (
                  <div
                    key={ym}
                    className="bg-white rounded-2xl border border-[#C9D6F2] overflow-hidden shadow-xs"
                  >
                    <div className="bg-[#0B1F4A] text-white px-5 py-3 font-display text-base font-bold">
                      {monthNames[mIdx]} {yStr}
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {list.map((ev) => {
                        const st = EVENT_TYPE_STYLES[ev.type];
                        const days = ev.daysCount || computeInclusiveDays(ev.date, ev.endDate);
                        return (
                          <li key={ev.id}>
                            <button
                              type="button"
                              onClick={() => setSelectedIso(ev.date)}
                              className={`w-full text-left p-4 sm:p-5 border-l-4 ${st.borderLeft} hover:bg-[#F8FAFE] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                            >
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold ${st.badge}`}
                                  >
                                    <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                                    {lang === 'as' ? st.labelAs : st.labelEn}
                                  </span>
                                  <span className="font-mono-tabular text-sm font-semibold text-slate-600">
                                    {formatDateRange(ev)}
                                  </span>
                                  {days > 1 && (
                                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold">
                                      {days} {lang === 'as' ? 'দিন' : 'days'}
                                    </span>
                                  )}
                                </div>
                                <h3 className="text-base font-bold text-[#0B1F4A]">
                                  {ev.title}
                                </h3>
                                {ev.description && (
                                  <p className="text-sm text-slate-600">{ev.description}</p>
                                )}
                              </div>
                              <span className="text-sm font-medium text-slate-500 shrink-0">
                                {formatDayName(ev.date, lang)}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })
            )}
          </section>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// /holiday-list — Filterable table, Next Holiday highlight card, clean A4 print
// ============================================================================
export function PublicHolidayListPage() {
  const { lang, navigate } = useApp();
  const todayIso = useMemo(() => getTodayIso(), []);

  const [session, setSession] = useState<string>(CALENDAR_SESSIONS[0]);
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'All' | 'Holiday' | 'Vacation'>('All');
  const [scope, setScope] = useState<'all' | 'upcoming'>('all');

  const [school, setSchool] = useState<SchoolInfoRecord | null>(null);
  const [allSessionEvents, setAllSessionEvents] = useState<CalendarEventRecord[]>([]);
  const [weeklyOff, setWeeklyOff] = useState<WeeklyOffSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (targetSession: string) => {
    setLoading(true);
    setError(null);
    try {
      const [info, rawEvents, offSettings] = await Promise.all([
        getSchoolInfo(),
        getCalendarEvents(targetSession),
        getWeeklyOffSettings(),
      ]);
      setSchool(info);
      setAllSessionEvents(rawEvents.filter((ev) => ev.showOnWebsite));
      setWeeklyOff(offSettings);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'বন্ধৰ তালিকা লোড কৰিব পৰা নগ’ল। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।'
            : 'Unable to load the holiday list. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadData(session);
  }, [session, loadData]);

  usePageMeta(
    school
      ? lang === 'as'
        ? `বন্ধৰ তালিকা — ${school.schoolNameAs || school.schoolNameEn}`
        : `Holiday List — ${school.schoolNameEn}`
      : lang === 'as'
        ? 'বন্ধৰ তালিকা'
        : 'Holiday List',
    lang === 'as'
      ? 'বিদ্যালয়ৰ আনুষ্ঠানিক বন্ধৰ দিন আৰু দীঘলীয়া বন্ধৰ তালিকা।'
      : 'Official list of school holidays and vacations with month/type filter, next holiday highlight, .ics download, and A4 print view.'
  );

  const holidaysOnly = useMemo(
    () =>
      allSessionEvents.filter((ev) => ev.type === 'Holiday' || ev.type === 'Vacation'),
    [allSessionEvents]
  );

  const nextHoliday = useMemo(() => {
    return (
      holidaysOnly.find((ev) => (ev.endDate || ev.date) >= todayIso) || null
    );
  }, [holidaysOnly, todayIso]);

  const daysUntilNext = useMemo(() => {
    if (!nextHoliday) return null;
    if (nextHoliday.date <= todayIso && (nextHoliday.endDate || nextHoliday.date) >= todayIso) {
      return 0;
    }
    const todayDt = parseIsoToLocalDate(todayIso);
    const startDt = parseIsoToLocalDate(nextHoliday.date);
    return Math.max(0, Math.round((startDt.getTime() - todayDt.getTime()) / 86_400_000));
  }, [nextHoliday, todayIso]);

  const filteredHolidays = useMemo(() => {
    return holidaysOnly.filter((ev) => {
      if (scope === 'upcoming' && (ev.endDate || ev.date) < todayIso) {
        return false;
      }
      if (typeFilter !== 'All' && ev.type !== typeFilter) {
        return false;
      }
      if (monthFilter !== 'all') {
        const m = ev.date.slice(5, 7);
        if (m !== monthFilter) return false;
      }
      return true;
    });
  }, [holidaysOnly, scope, typeFilter, monthFilter, todayIso]);

  const totalHolidayDays = useMemo(
    () =>
      filteredHolidays.reduce(
        (sum, ev) => sum + (ev.daysCount || computeInclusiveDays(ev.date, ev.endDate)),
        0
      ),
    [filteredHolidays]
  );

  const monthNames = lang === 'as' ? MONTH_NAMES_AS : MONTH_NAMES_EN;
  const letterheadTitle = buildLetterheadTitle(school);

  const handleDownloadIcs = () => {
    const label = letterheadTitle || 'School Calendar';
    triggerIcsDownload(holidaysOnly, label, session, 'holiday-list');
  };

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px] print:bg-white print:min-h-0">
      <div className="no-print">
        <ContentPageHero
          title={lang === 'as' ? 'বন্ধৰ তালিকা' : 'Holiday List'}
          subtitle={`${lang === 'as' ? 'শিক্ষাবৰ্ষ' : 'Session'} ${session}`}
          breadcrumbs={[{ label: lang === 'as' ? 'বন্ধৰ তালিকা' : 'Holiday List' }]}
        />
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 print:max-w-none print:px-0 print:py-0 print:space-y-2">
        {(school?.isSample || holidaysOnly.some((h) => h.isSample)) && (
          <SampleBanner lang={lang} />
        )}

        {/* Next Holiday Highlight Card (screen only) */}
        {!loading && nextHoliday && (
          <section
            aria-label={lang === 'as' ? 'পৰৱৰ্তী বন্ধ' : 'Next holiday highlight'}
            className="no-print rounded-2xl bg-gradient-to-r from-[#0B1F4A] via-[#13326E] to-[#0B1F4A] text-white p-5 sm:p-6 shadow-md border border-[#C9A227]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-[#E2BB4B]">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'as' ? 'পৰৱৰ্তী বন্ধ' : 'Next Holiday'}</span>
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                {nextHoliday.title}
              </h2>
              <p className="text-sm text-slate-200">
                <span className="font-mono-tabular font-semibold text-white">
                  {formatDateRange(nextHoliday)}
                </span>
                {' · '}
                {formatDayName(nextHoliday.date, lang)}
                {(nextHoliday.daysCount || 1) > 1
                  ? ` · ${nextHoliday.daysCount} ${lang === 'as' ? 'দিন' : 'days'}`
                  : ''}
              </p>
            </div>
            <div className="self-start sm:self-center rounded-xl bg-white/10 border border-[#E2BB4B]/50 px-5 py-3 text-center shrink-0">
              {daysUntilNext === 0 ? (
                <p className="font-display text-lg font-extrabold text-[#E2BB4B]">
                  {lang === 'as' ? 'বৰ্তমান চলি আছে' : 'Ongoing / Today'}
                </p>
              ) : (
                <>
                  <p className="font-mono-tabular text-2xl font-extrabold text-[#E2BB4B] leading-none">
                    {daysUntilNext}
                  </p>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-200 mt-1">
                    {daysUntilNext === 1
                      ? lang === 'as'
                        ? 'দিন বাকী'
                        : 'day away'
                      : lang === 'as'
                        ? 'দিন বাকী'
                        : 'days away'}
                  </p>
                </>
              )}
            </div>
          </section>
        )}

        {/* Filters & Actions Bar (screen only) */}
        <div className="no-print bg-white rounded-2xl border border-[#C9D6F2] p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#0B1F4A]">
              <Filter className="w-4 h-4 text-[#9A7A16]" aria-hidden="true" />
              <span>{lang === 'as' ? 'ফিল্টাৰ আৰু বিকল্প' : 'Filter & Export'}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadIcs}
                disabled={loading || holidaysOnly.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#0B1F4A]/25 bg-white hover:bg-[#F4F7FB] text-sm font-semibold text-[#0B1F4A] transition-colors disabled:opacity-50"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'as' ? 'ডাউনলোড (.ics)' : 'Download (.ics)'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                disabled={loading || filteredHolidays.length === 0}
                className="btn-pro btn-pro-gold px-4 py-2 text-sm font-bold disabled:opacity-50"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'as' ? 'প্ৰিণ্ট কৰক (A4)' : 'Print (A4)'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/academic-calendar')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4A] hover:bg-[#071535] text-white text-sm font-semibold transition-colors"
              >
                <CalendarIcon className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'as' ? 'শৈক্ষিক পঞ্জিকা' : 'Calendar View'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Session */}
            <label className="space-y-1 text-sm">
              <span className="block font-semibold text-slate-700">
                {lang === 'as' ? 'শিক্ষাবৰ্ষ' : 'Session'}
              </span>
              <select
                value={session}
                onChange={(e) => setSession(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-[#F4F7FB] px-3 py-2 text-sm font-semibold text-[#0B1F4A] focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
              >
                {CALENDAR_SESSIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            {/* Scope */}
            <label className="space-y-1 text-sm">
              <span className="block font-semibold text-slate-700">
                {lang === 'as' ? 'দেখুৱাওক' : 'Show'}
              </span>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as 'all' | 'upcoming')}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B1F4A] focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
              >
                <option value="all">
                  {lang === 'as' ? 'সকলো বন্ধ' : 'All Holidays'}
                </option>
                <option value="upcoming">
                  {lang === 'as' ? 'আগন্তুক বন্ধ' : 'Upcoming Only'}
                </option>
              </select>
            </label>

            {/* Month */}
            <label className="space-y-1 text-sm">
              <span className="block font-semibold text-slate-700">
                {lang === 'as' ? 'মাহ' : 'Month'}
              </span>
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B1F4A] focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
              >
                <option value="all">
                  {lang === 'as' ? 'সকলো মাহ' : 'All Months'}
                </option>
                {monthNames.map((mName, idx) => (
                  <option key={mName} value={String(idx + 1).padStart(2, '0')}>
                    {mName}
                  </option>
                ))}
              </select>
            </label>

            {/* Type */}
            <label className="space-y-1 text-sm">
              <span className="block font-semibold text-slate-700">
                {lang === 'as' ? 'প্ৰকাৰ' : 'Type'}
              </span>
              <select
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as 'All' | 'Holiday' | 'Vacation')
                }
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B1F4A] focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
              >
                <option value="All">{lang === 'as' ? 'সকলো প্ৰকাৰ' : 'All Types'}</option>
                <option value="Holiday">
                  {lang === 'as' ? 'বন্ধৰ দিন' : 'Holiday'}
                </option>
                <option value="Vacation">
                  {lang === 'as' ? 'দীঘলীয়া বন্ধ' : 'Vacation'}
                </option>
              </select>
            </label>
          </div>
        </div>

        {/* Error state */}
        {error && (
          <div
            className="no-print rounded-2xl bg-red-50 border border-red-200 p-5 text-sm text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            role="alert"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadData(session)}
              className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-red-300 text-sm font-semibold text-red-900 hover:bg-red-100"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'as' ? 'পুনৰ চেষ্টা' : 'Retry'}</span>
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 animate-pulse">
            {[1, 2, 3, 4, 5, 6].map((r) => (
              <div key={r} className="h-11 w-full rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : filteredHolidays.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-2">
            <CalendarIcon className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
            <p className="font-display text-lg font-bold text-[#0B1F4A]">
              {lang === 'as'
                ? 'কোনো বন্ধৰ তথ্য পোৱা নগ’ল'
                : 'No holidays match your filter'}
            </p>
            <p className="text-sm text-slate-600">
              {lang === 'as'
                ? 'অনুগ্ৰহ কৰি মাহ বা প্ৰকাৰ ফিল্টাৰ সলনি কৰি চাওক।'
                : 'Try changing the session, month, type, or upcoming filter.'}
            </p>
          </div>
        ) : (
          /* Printable A4 Normal-Flow Sheet (single clean page on print, zero overlap) */
          <article className="bg-white rounded-2xl border border-[#C9D6F2] overflow-hidden shadow-xs print:rounded-none print:border-0 print:shadow-none print:p-4">
            {/* Print-Only Official School Letterhead */}
            <header className="hidden print:flex items-center gap-3 border-b-2 border-[#0B1F4A] pb-2.5 mb-3">
              {school?.logoUrl && (
                <img
                  src={school.logoUrl}
                  alt={letterheadTitle || 'School crest'}
                  className="w-14 h-14 object-contain shrink-0"
                />
              )}
              <div className="flex-1 text-center space-y-0.5">
                <h1 className="font-display text-lg font-extrabold tracking-wide text-[#0B1F4A] leading-tight">
                  {letterheadTitle}
                </h1>
                {school?.addressEn && (
                  <p className="text-[11px] text-slate-700">{school.addressEn}</p>
                )}
                <p className="text-[10px] text-slate-600">
                  {school?.udiseCode ? `UDISE: ${school.udiseCode}` : ''}
                  {school?.udiseCode && school?.boardAffiliation ? ' · ' : ''}
                  {school?.boardAffiliation || ''}
                </p>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F4A] pt-1">
                  Holiday &amp; Vacation List — Academic Session {session}
                </p>
              </div>
            </header>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm print:text-[11px] border-collapse">
                <thead className="bg-[#0B1F4A] text-white print:bg-slate-100 print:text-[#0B1F4A] print:border-y print:border-[#0B1F4A]">
                  <tr>
                    <th className="px-4 py-3 print:py-1.5 print:px-2 font-semibold w-10">#</th>
                    <th className="px-4 py-3 print:py-1.5 print:px-2 font-semibold">
                      {lang === 'as' ? 'তাৰিখ' : 'Date'}
                    </th>
                    <th className="px-4 py-3 print:py-1.5 print:px-2 font-semibold">
                      {lang === 'as' ? 'বাৰ' : 'Day'}
                    </th>
                    <th className="px-4 py-3 print:py-1.5 print:px-2 font-semibold">
                      {lang === 'as' ? 'উপলক্ষ' : 'Title'}
                    </th>
                    <th className="px-4 py-3 print:py-1.5 print:px-2 font-semibold">
                      {lang === 'as' ? 'প্ৰকাৰ' : 'Type'}
                    </th>
                    <th className="px-4 py-3 print:py-1.5 print:px-2 font-semibold text-right">
                      {lang === 'as' ? 'দিন' : 'Days'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 print:divide-slate-300">
                  {filteredHolidays.map((ev, idx) => {
                    const st = EVENT_TYPE_STYLES[ev.type];
                    const days = ev.daysCount || computeInclusiveDays(ev.date, ev.endDate);
                    const isNext = nextHoliday?.id === ev.id;
                    const isPast = (ev.endDate || ev.date) < todayIso;

                    return (
                      <tr
                        key={ev.id}
                        className={`${
                          isNext
                            ? 'bg-amber-50/70 print:bg-transparent'
                            : isPast
                              ? 'text-slate-500'
                              : 'hover:bg-[#F8FAFE]'
                        }`}
                      >
                        <td className="px-4 py-3 print:py-1 print:px-2 font-mono-tabular text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-3 print:py-1 print:px-2 font-mono-tabular font-semibold text-[#0B1F4A] whitespace-nowrap">
                          {formatDateRange(ev)}
                        </td>
                        <td className="px-4 py-3 print:py-1 print:px-2 text-slate-700 whitespace-nowrap">
                          {ev.endDate && ev.endDate !== ev.date
                            ? `${formatDayName(ev.date, lang).slice(0, 3)} – ${formatDayName(ev.endDate, lang).slice(0, 3)}`
                            : formatDayName(ev.date, lang)}
                        </td>
                        <td className="px-4 py-3 print:py-1 print:px-2 font-semibold text-slate-900">
                          <span>{ev.title}</span>
                          {isNext && (
                            <span className="no-print ml-2 px-2 py-0.5 rounded bg-[#C9A227] text-[#071535] text-xs font-bold">
                              {lang === 'as' ? 'পৰৱৰ্তী' : 'Next'}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 print:py-1 print:px-2 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold print:border-0 print:bg-transparent print:p-0 print:text-[11px] ${st.badge}`}
                          >
                            <span
                              className={`no-print w-2 h-2 rounded-full ${st.dot}`}
                              aria-hidden="true"
                            />
                            {lang === 'as' ? st.labelAs : st.labelEn}
                          </span>
                        </td>
                        <td className="px-4 py-3 print:py-1 print:px-2 font-mono-tabular font-semibold text-right text-[#0B1F4A] whitespace-nowrap">
                          {days} {days === 1 ? (lang === 'as' ? 'দিন' : 'day') : lang === 'as' ? 'দিন' : 'days'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-[#F4F7FB] print:bg-slate-50 border-t border-slate-200 print:border-[#0B1F4A] font-semibold text-[#0B1F4A]">
                  <tr>
                    <td colSpan={5} className="px-4 py-3 print:py-1.5 print:px-2 text-right">
                      {lang === 'as'
                        ? `মুঠ তালিকাভুক্ত বন্ধ (${filteredHolidays.length} টা):`
                        : `Total listed (${filteredHolidays.length} entries):`}
                    </td>
                    <td className="px-4 py-3 print:py-1.5 print:px-2 text-right font-mono-tabular whitespace-nowrap">
                      {totalHolidayDays} {lang === 'as' ? 'দিন' : 'days'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {weeklyOff && (
              <div className="px-4 py-3 print:px-2 print:py-2 border-t border-slate-200 bg-slate-50 text-sm print:text-[10px] text-slate-600">
                <strong className="text-[#0B1F4A]">
                  {lang === 'as' ? 'সাপ্তাহিক বন্ধ: ' : 'Weekly Off: '}
                </strong>
                {lang === 'as' ? weeklyOff.noteAs : weeklyOff.noteEn}
              </div>
            )}

            {/* Print-Only Normal-Flow Footer */}
            <footer className="hidden print:flex items-end justify-between pt-6 px-2 text-[10px] text-slate-700">
              <p>
                Note: Dates are subject to modification as per official Govt. / ASSEB / District
                circulars. Printed on {formatShortDate(todayIso)}.
              </p>
              <div className="text-right pt-4 border-t border-slate-400 min-w-[140px]">
                <p className="font-bold text-[#0B1F4A]">Principal / Head of Institution</p>
              </div>
            </footer>
          </article>
        )}
      </div>
    </div>
  );
}
