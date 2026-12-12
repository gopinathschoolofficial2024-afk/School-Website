import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CaptchaBox } from '../components/CaptchaBox';
import { AboutSchoolView } from '../components/AboutSchoolView';
import { ManagingCommitteeSection } from '../components/ManagingCommitteeSection';
import {
  ContentPageHero,
  usePageMeta,
} from '../components/PageMetaAndBreadcrumb';
import {
  getCalendarEvents,
  getDownloads,
  getFacultyList,
  getHolidays,
  getPublishedExamRoutine,
  getSchoolInfo,
  isSafeHref,
  submitEnquiry,
  type CalendarEventRecord,
  type DownloadCategory,
  type DownloadFileRecord,
  type ExamRoutineRecord,
  type FacultyCardRecord,
  type HolidayRecord,
  type SchoolInfoRecord,
} from '../services/api';

function useSchoolInfo() {
  const [school, setSchool] = useState<SchoolInfoRecord | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    getSchoolInfo()
      .then((info) => {
        if (active) setSchool(info);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  return { school, loading };
}

function SampleNoticeTag({ lang }: { lang: 'en' | 'as' }) {
  return (
    <div className="rounded-xl bg-[#FEF9E7] border border-[#C9A227]/45 px-4 py-2.5 text-xs sm:text-sm text-[#0B1F4A]">
      <strong>{lang === 'as' ? 'নমুনা তথ্য: ' : 'Sample Data: '}</strong>
      {lang === 'as'
        ? 'বৰ্তমান মক ম’ড সক্ৰিয় আছে। বিদ্যালয়ৰ দ্বাৰা প্ৰকৃত তথ্য আপডেট কৰিলে ইয়াত দেখা যাব।'
        : 'Previewing sample content in mock mode. Live school records will appear when updated via backend.'}
    </div>
  );
}

// ============================================================================
// /about
// ============================================================================
export function PublicAboutPage() {
  return <AboutSchoolView />;
}

// ============================================================================
// /administration — Principal Message & Managing Committee
// ============================================================================
export function PublicAdministrationPage() {
  const { lang } = useApp();
  const { school, loading } = useSchoolInfo();
  const name =
    lang === 'as'
      ? school?.schoolNameAs || school?.schoolNameEn || 'বিদ্যালয় ৱেবছাইট'
      : school?.schoolNameEn || 'School Website';

  usePageMeta(
    lang === 'as' ? `প্ৰশাসন — ${name}` : `Administration — ${name}`,
    lang === 'as'
      ? `${name}-ৰ অধ্যক্ষৰ বাৰ্তা আৰু বিদ্যালয় পৰিচালনা সমিতিৰ বিৱৰণ।`
      : `Principal's message and Managing Committee details of ${name}.`
  );

  useEffect(() => {
    if (loading || typeof window === 'undefined') return;
    const hash = window.location.hash.replace(/^#/, '');
    if (hash === 'management' || hash === 'principal') {
      const el = document.getElementById(hash);
      if (el) {
        const reduced =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.setTimeout(() => {
          el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        }, 60);
      }
    }
  }, [loading]);

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px] overflow-x-clip">
      <ContentPageHero
        title={lang === 'as' ? 'প্ৰশাসন' : 'Administration'}
        subtitle={
          lang === 'as'
            ? 'অধ্যক্ষৰ বাৰ্তা আৰু বিদ্যালয় পৰিচালনা সমিতি।'
            : 'Message from the Principal and Managing Committee overview.'
        }
        breadcrumbs={[{ label: lang === 'as' ? 'প্ৰশাসন' : 'Administration' }]}
      />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {loading || !school ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <div className="w-9 h-9 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
          </div>
        ) : (
          <>
            {school.isSample && <SampleNoticeTag lang={lang} />}
            <section
              id="principal"
              className="scroll-mt-20 card-gradient-static card-theme-gold bg-white p-6 sm:p-8 flex flex-col md:flex-row items-start gap-6"
            >
              <img
                src={school.principal.photoUrl}
                alt={school.principal.name}
                loading="lazy"
                className="w-36 h-44 rounded-2xl object-cover object-top border-2 border-[#C9A227]/60 shrink-0 bg-slate-100"
              />
              <div className="space-y-3 flex-1">
                <p className="text-xs font-bold uppercase tracking-widest text-[#9A7A16]">
                  {lang === 'as' ? 'অধ্যক্ষৰ বাৰ্তা' : 'From the Principal’s Desk'}
                </p>
                <h2 className="font-display text-2xl font-bold text-[#0B1F4A]">
                  {school.principal.name}
                </h2>
                <p
                  {...(lang === 'as' ? { lang: 'as' as const } : {})}
                  className={`text-sm font-medium text-slate-600 ${
                    lang === 'as' ? 'font-assamese' : ''
                  }`}
                >
                  {lang === 'as'
                    ? school.principal.designationAs ||
                      school.principal.designation ||
                      school.principal.qualification
                    : school.principal.designation || school.principal.qualification}
                </p>
                <p
                  {...(lang === 'as' ? { lang: 'as' as const } : {})}
                  className={`text-slate-700 leading-relaxed pt-1 ${
                    lang === 'as' ? 'font-assamese leading-[1.7]' : ''
                  }`}
                >
                  {lang === 'as'
                    ? school.principal.messageAs || school.principal.message
                    : school.principal.message}
                </p>
              </div>
            </section>

            <ManagingCommitteeSection
              members={school.committee || []}
              lang={lang}
            />
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// /faculty — STRICT: photo, name, designation, qualification ONLY (NO phone/personal data)
// ============================================================================
export function PublicFacultyPage() {
  const { lang } = useApp();
  const { school } = useSchoolInfo();
  const [faculty, setFaculty] = useState<FacultyCardRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getFacultyList()
      .then((list) => {
        if (active) setFaculty(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const name =
    lang === 'as'
      ? school?.schoolNameAs || school?.schoolNameEn || 'বিদ্যালয় ৱেবছাইট'
      : school?.schoolNameEn || 'School Website';
  usePageMeta(
    lang === 'as' ? `শিক্ষক-শিক্ষয়িত্ৰী — ${name}` : `Faculty & Staff — ${name}`,
    lang === 'as'
      ? `${name}-ৰ শিক্ষকসকলৰ পদবী আৰু শৈক্ষিক অৰ্হতাৰ তালিকা।`
      : `Meet the teaching faculty of ${name} with designations and academic qualifications.`
  );

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={lang === 'as' ? 'শিক্ষক-শিক্ষয়িত্ৰী' : 'Faculty & Staff'}
        subtitle={
          lang === 'as'
            ? 'আমাৰ বিদ্যালয়ৰ শিক্ষকসকলৰ নাম, পদবী আৰু শৈক্ষিক অৰ্হতা।'
            : 'Teaching staff directory showing name, designation, and qualification.'
        }
        breadcrumbs={[{ label: lang === 'as' ? 'শিক্ষকসকল' : 'Faculty' }]}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        {school?.isSample && <SampleNoticeTag lang={lang} />}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <div className="w-9 h-9 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
          </div>
        ) : faculty.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-14 text-center space-y-2">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-semibold text-[#0B1F4A]">
              {lang === 'as' ? 'শিক্ষকৰ তালিকা আপডেট কৰা হ’ব' : 'Faculty list will appear when published.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {faculty.map((member) => (
              <article
                key={member.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-xs"
              >
                <img
                  src={member.photoUrl}
                  alt={member.name}
                  loading="lazy"
                  className="w-20 h-24 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100"
                />
                <div className="min-w-0 space-y-1">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#0B1F4A] leading-snug">
                    {member.name}
                  </h2>
                  <p className="text-sm font-semibold text-[#9A7A16]">
                    {member.designation}
                  </p>
                  <p className="text-sm text-slate-600">{member.qualification}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// /academic-calendar and /holiday-list are implemented in PublicCalendarAndHolidayPages.tsx
export {
  PublicAcademicCalendarPage,
  PublicHolidayListPage,
} from './PublicCalendarAndHolidayPages';

// ============================================================================
// /exam-routine — Class-wise published timetable
// ============================================================================
export function PublicExamRoutinePage() {
  const { lang } = useApp();
  const { school } = useSchoolInfo();
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [classes, setClasses] = useState<string[]>([]);
  const [routine, setRoutine] = useState<ExamRoutineRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getPublishedExamRoutine(selectedClass || undefined)
      .then((res) => {
        if (!active) return;
        setClasses(res.availableClasses);
        setRoutine(res.routine);
        if (!selectedClass && res.routine) {
          setSelectedClass(res.routine.className);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedClass]);

  const name =
    lang === 'as'
      ? school?.schoolNameAs || school?.schoolNameEn || 'বিদ্যালয় ৱেবছাইট'
      : school?.schoolNameEn || 'School Website';
  usePageMeta(
    lang === 'as' ? `পৰীক্ষাৰ সূচী — ${name}` : `Exam Routine — ${name}`,
    lang === 'as'
      ? `${name}-ৰ প্ৰকাশিত শ্ৰেণী অনুসৰি পৰীক্ষাৰ সময়সূচী।`
      : `Class-wise published examination routines and timetables for ${name}.`
  );

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={lang === 'as' ? 'পৰীক্ষাৰ সূচী' : 'Exam Routine'}
        subtitle={
          lang === 'as'
            ? 'প্ৰকাশিত শ্ৰেণী অনুসৰি পৰীক্ষাৰ সময়সূচী।'
            : 'View published class-wise examination timetables.'
        }
        breadcrumbs={[{ label: lang === 'as' ? 'পৰীক্ষাৰ সূচী' : 'Exam Routine' }]}
      />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        {school?.isSample && <SampleNoticeTag lang={lang} />}

        {classes.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
            <label
              htmlFor="exam-class-select"
              className="text-sm font-bold text-[#0B1F4A]"
            >
              {lang === 'as' ? 'শ্ৰেণী বাছনি কৰক:' : 'Select Class:'}
            </label>
            <select
              id="exam-class-select"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#0B1F4A] focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
            >
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <div className="w-9 h-9 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
          </div>
        ) : !routine ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center text-sm text-slate-600">
            {lang === 'as'
              ? 'কোনো পৰীক্ষাৰ সূচী এতিয়াও প্ৰকাশ হোৱা নাই।'
              : 'No exam routine published yet.'}
          </div>
        ) : (
          <section className="card-gradient-static card-theme-navy bg-white overflow-hidden">
            <div className="bg-[#0B1F4A] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">{routine.examTitle}</h2>
              <span className="text-xs font-bold uppercase tracking-wider bg-[#C9A227] text-[#0B1F4A] px-2.5 py-1 rounded">
                {routine.className}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F4F7FB] border-b border-slate-200 text-slate-700">
                  <tr>
                    <th className="px-5 py-3.5 font-bold">
                      {lang === 'as' ? 'তাৰিখ' : 'Date'}
                    </th>
                    <th className="px-5 py-3.5 font-bold">
                      {lang === 'as' ? 'বাৰ' : 'Day'}
                    </th>
                    <th className="px-5 py-3.5 font-bold">
                      {lang === 'as' ? 'সময়' : 'Time'}
                    </th>
                    <th className="px-5 py-3.5 font-bold">
                      {lang === 'as' ? 'বিষয়' : 'Subject'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {routine.rows.map((r, i) => (
                    <tr key={`${r.date}-${i}`} className="hover:bg-[#F8FAFE]">
                      <td className="px-5 py-3.5 font-mono-tabular font-semibold text-[#0B1F4A] whitespace-nowrap">
                        {r.date}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">
                        {r.day}
                      </td>
                      <td className="px-5 py-3.5 font-mono-tabular text-slate-700 whitespace-nowrap">
                        {r.time}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {r.subject}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// /downloads — Prospectus, Syllabus, Forms
// ============================================================================
export function PublicDownloadsPage() {
  const { lang } = useApp();
  const { school } = useSchoolInfo();
  const [category, setCategory] = useState<DownloadCategory | 'All'>('All');
  const [items, setItems] = useState<DownloadFileRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getDownloads(category)
      .then((list) => {
        if (active) setItems(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category]);

  const name =
    lang === 'as'
      ? school?.schoolNameAs || school?.schoolNameEn || 'বিদ্যালয় ৱেবছাইট'
      : school?.schoolNameEn || 'School Website';
  usePageMeta(
    lang === 'as' ? `ডাউনলোডসমূহ — ${name}` : `Downloads — ${name}`,
    lang === 'as'
      ? `${name}-ৰ প্ৰস্পেক্টাছ, পাঠ্যক্ৰম আৰু প্ৰ-পত্ৰসমূহ ডাউনলোড কৰক।`
      : `Download prospectus, syllabus, and official school forms from ${name}.`
  );

  const downloadCatLabel = (cat: DownloadCategory | 'All') => {
    if (lang !== 'as') return cat;
    const map: Record<DownloadCategory | 'All', string> = {
      All: 'সকলো',
      Prospectus: 'প্ৰস্পেক্টাছ',
      Syllabus: 'পাঠ্যক্ৰম',
      Forms: 'প্ৰপত্ৰ',
    };
    return map[cat] || cat;
  };

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={lang === 'as' ? 'ডাউনলোডসমূহ' : 'Downloads'}
        subtitle={
          lang === 'as'
            ? 'প্ৰস্পেক্টাছ, পাঠ্যক্ৰম আৰু প্ৰয়োজনীয় প্ৰ-পত্ৰসমূহ।'
            : 'Prospectus, syllabus copies, and printable school forms.'
        }
        breadcrumbs={[{ label: lang === 'as' ? 'ডাউনলোড' : 'Downloads' }]}
      />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        {school?.isSample && <SampleNoticeTag lang={lang} />}

        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={lang === 'as' ? 'ডাউনলোড শ্ৰেণী' : 'Download category'}
        >
          {(['All', 'Prospectus', 'Syllabus', 'Forms'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              aria-pressed={category === cat}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                category === cat
                  ? 'bg-[#0B1F4A] text-white border-[#0B1F4A]'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-[#0B1F4A]'
              }`}
            >
              {downloadCatLabel(cat)}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <div className="w-9 h-9 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center text-sm text-slate-600">
            {lang === 'as' ? 'কোনো ফাইল উপলব্ধ নহয়।' : 'No downloadable files published yet.'}
          </div>
        ) : (
          <div className="space-y-3.5">
            {items.map((item) => {
              const hasLink = Boolean(item.downloadUrl && isSafeHref(item.downloadUrl));
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-[#0B1F4A]/10 text-[#0B1F4A] flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-bold text-[#0B1F4A]">
                          {item.title}
                        </h2>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {downloadCatLabel(item.category)}
                        </span>
                      </div>
                      {item.description && (
                        <p className="text-sm text-slate-600">{item.description}</p>
                      )}
                      <p className="text-xs font-mono-tabular text-slate-500">
                        {item.sizeLabel} · {lang === 'as' ? `আপডেট ${item.updatedAt}` : `Updated ${item.updatedAt}`}
                      </p>
                    </div>
                  </div>
                  {hasLink ? (
                    <a
                      href={item.downloadUrl}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-pro btn-pro-navy px-4 py-2.5 text-sm shrink-0 self-start sm:self-center"
                    >
                      <Download className="w-4 h-4" />
                      <span>{lang === 'as' ? 'ডাউনলোড' : 'Download'}</span>
                    </a>
                  ) : (
                    <span className="text-xs font-semibold px-3.5 py-2 rounded-xl bg-slate-100 text-slate-500 border border-slate-200 shrink-0 self-start sm:self-center">
                      {lang === 'as' ? 'শীঘ্ৰেই উপলব্ধ হ’ব' : 'File pending upload'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// /rules
// ============================================================================
export function PublicRulesPage() {
  const { lang } = useApp();
  const { school, loading } = useSchoolInfo();
  const name =
    lang === 'as'
      ? school?.schoolNameAs || school?.schoolNameEn || 'বিদ্যালয় ৱেবছাইট'
      : school?.schoolNameEn || 'School Website';

  usePageMeta(
    lang === 'as' ? `নিয়মাৱলী আৰু শৃংখলা — ${name}` : `Rules & Regulations — ${name}`,
    lang === 'as'
      ? `${name}-ৰ আচৰণ বিধি, উপস্থিতি, ইউনিফৰ্ম আৰু শৃংখলাজনিত নিৰ্দেশনা।`
      : `Code of conduct, attendance, uniform, and discipline guidelines of ${name}.`
  );

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={lang === 'as' ? 'নিয়মাৱলী আৰু শৃংখলা' : 'Rules & Regulations'}
        subtitle={
          lang === 'as'
            ? 'ছাত্ৰ-ছাত্ৰী আৰু অভিভাৱকৰ বাবে সাধাৰণ আচৰণ বিধি।'
            : 'General code of conduct, uniform, and attendance expectations.'
        }
        breadcrumbs={[{ label: lang === 'as' ? 'নিয়মাৱলী' : 'Rules' }]}
      />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-5">
        {loading || !school ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <div className="w-9 h-9 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
          </div>
        ) : (
          <>
            {school.isSample && <SampleNoticeTag lang={lang} />}
            <div className="space-y-4">
              {school.rules.map((rule, i) => (
                <section
                  key={rule.id}
                  className="bg-white rounded-2xl border border-slate-200 p-6 flex items-start gap-4"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#0B1F4A] text-[#E2BB4B] font-mono-tabular font-bold text-sm flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <div className="space-y-1">
                    <h2 className="font-display text-lg font-bold text-[#0B1F4A] flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#9A7A16]" />
                      <span>{rule.title}</span>
                    </h2>
                    <p className="text-slate-700 leading-relaxed">{rule.detail}</p>
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// /transport (implemented in TransportPages.tsx)
// ============================================================================
export { PublicTransportPage } from './TransportPages';

// ============================================================================
// /activities
// ============================================================================
export function PublicActivitiesPage() {
  const { lang } = useApp();
  const { school, loading } = useSchoolInfo();
  const name =
    lang === 'as'
      ? school?.schoolNameAs || school?.schoolNameEn || 'বিদ্যালয় ৱেবছাইট'
      : school?.schoolNameEn || 'School Website';

  usePageMeta(
    lang === 'as' ? `সহ-পাঠ্যক্ৰমিক কাৰ্যসূচী — ${name}` : `Co-Curricular Activities — ${name}`,
    lang === 'as'
      ? `${name}-ৰ ক্লাব, ক্ৰীড়া, বিজ্ঞান প্ৰদৰ্শনী আৰু সাংস্কৃতিক কাৰ্যসূচী।`
      : `Clubs, sports, science exhibitions, and cultural programmes at ${name}.`
  );

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={lang === 'as' ? 'সহ-পাঠ্যক্ৰমিক কাৰ্যসূচী' : 'Co-Curricular Activities'}
        subtitle={
          lang === 'as'
            ? 'ক্ৰীড়া, সাহিত্য, বিজ্ঞান আৰু সাংস্কৃতিক বিকাশৰ কাৰ্যসূচী।'
            : 'Holistic student clubs, sports, science, and cultural initiatives.'
        }
        breadcrumbs={[{ label: lang === 'as' ? 'কাৰ্যসূচী' : 'Activities' }]}
      />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        {loading || !school ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <div className="w-9 h-9 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
          </div>
        ) : (
          <>
            {school.isSample && <SampleNoticeTag lang={lang} />}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {school.activities.map((act) => (
                <article
                  key={act.id}
                  className="card-gradient-static card-theme-gold bg-white p-6 space-y-2.5"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#9A7A16]">
                    <Sparkles className="w-3.5 h-3.5" />
                    {act.category}
                  </span>
                  <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                    {act.title}
                  </h2>
                  <p className="text-slate-700 leading-relaxed">{act.description}</p>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// /contact — Address, phone, email, map link, enquiry form with CaptchaBox
// ============================================================================
export function PublicContactPage() {
  const { lang } = useApp();
  const { school } = useSchoolInfo();
  const [nameInput, setNameInput] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successRef, setSuccessRef] = useState<string | null>(null);

  const schoolName =
    lang === 'as'
      ? school?.schoolNameAs || school?.schoolNameEn || 'বিদ্যালয় ৱেবছাইট'
      : school?.schoolNameEn || 'School Website';
  usePageMeta(
    lang === 'as' ? `যোগাযোগ কৰক — ${schoolName}` : `Contact Us — ${schoolName}`,
    lang === 'as'
      ? `${schoolName}-ৰ ঠিকনা, হেল্পলাইন নম্বৰ, ইমেইল, মানচিত্ৰ আৰু অনুসন্ধান প্ৰ-পত্ৰ।`
      : `Contact address, helpline numbers, email, map location, and enquiry form for ${schoolName}.`
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!captchaToken) {
      setError(
        lang === 'as'
          ? 'অনুগ্ৰহ কৰি সত্যাপন সম্পূৰ্ণ কৰক।'
          : 'Please complete the human verification checkbox.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitEnquiry({
        name: nameInput,
        mobile,
        email,
        subject,
        message,
        captchaToken,
      });
      setSuccessRef(res.referenceId);
      setNameInput('');
      setMobile('');
      setEmail('');
      setSubject('');
      setMessage('');
      setCaptchaToken(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'অনুসন্ধান দাখিল কৰিব পৰা নগ’ল।'
            : 'Unable to submit enquiry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      <ContentPageHero
        title={lang === 'as' ? 'যোগাযোগ কৰক' : 'Contact Us'}
        subtitle={
          lang === 'as'
            ? 'বিদ্যালয়ৰ ঠিকনা, হেল্পলাইন আৰু অনুসন্ধান প্ৰ-পত্ৰ।'
            : 'Reach the school office or send us an enquiry using the form below.'
        }
        breadcrumbs={[{ label: lang === 'as' ? 'যোগাযোগ' : 'Contact' }]}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* School Info */}
        <section className="lg:col-span-5 card-gradient-static card-theme-navy bg-white p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-2xl font-bold text-[#0B1F4A]">
            {lang === 'as' ? 'বিদ্যালয়ৰ কাৰ্যালয়' : 'School Office'}
          </h2>
          {school && (
            <div className="space-y-4 text-sm text-slate-700">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#9A7A16] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#0B1F4A]">
                    {lang === 'as' ? school.schoolNameAs : school.schoolNameEn}
                  </p>
                  <p>{lang === 'as' ? school.addressAs : school.addressEn}</p>
                </div>
              </div>

              {school.phones.length > 0 && (
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-[#9A7A16] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    {school.phones.map((p) => (
                      <a
                        key={p}
                        href={`tel:${p.replace(/[^+\d]/g, '')}`}
                        className="block font-mono-tabular font-semibold text-[#0B1F4A] hover:underline"
                      >
                        {p}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {school.email && (
                <div className="flex items-center gap-3">
                  <Mail className="w-5 h-5 text-[#9A7A16] shrink-0" />
                  <a
                    href={`mailto:${school.email}`}
                    className="font-semibold text-[#0B1F4A] hover:underline break-all"
                  >
                    {school.email}
                  </a>
                </div>
              )}

              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-[#9A7A16] shrink-0 mt-0.5" />
                <span>
                  {lang === 'as' ? school.officeHoursAs : school.officeHoursEn}
                </span>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <BookOpen className="w-5 h-5 text-[#9A7A16] shrink-0" />
                <span className="font-mono-tabular text-xs">
                  UDISE: {school.udiseCode} · {school.boardAffiliation}
                </span>
              </div>

              {isSafeHref(school.mapLink) && (
                <div className="pt-2">
                  <a
                    href={school.mapLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-pro btn-pro-navy px-5 py-2.5 text-sm"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>
                      {lang === 'as' ? 'মানচিত্ৰত চাওক' : 'Open Location in Google Maps'}
                    </span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Contact / Enquiry Form */}
        <section className="lg:col-span-7 card-gradient-static card-theme-gold bg-white p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#0B1F4A]">
              {lang === 'as' ? 'অনুসন্ধান / বাৰ্তা পঠিয়াওক' : 'Send an Enquiry'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {lang === 'as'
                ? 'আপোনাৰ প্ৰশ্ন লিখক; বিদ্যালয়ৰ কাৰ্যালয়ে শীঘ্ৰেই যোগাযোগ কৰিব।'
                : 'Have a question? Fill out the form and the school office will get back to you.'}
            </p>
          </div>

          {successRef ? (
            <div
              className="rounded-2xl bg-emerald-50 border border-emerald-200 p-6 space-y-3"
              role="status"
            >
              <div className="flex items-center gap-2 text-emerald-800 font-bold">
                <CheckCircle2 className="w-5 h-5" />
                <span>
                  {lang === 'as'
                    ? 'আপোনাৰ বাৰ্তা সফলতাৰে দাখিল হৈছে'
                    : 'Enquiry Submitted Successfully'}
                </span>
              </div>
              <p className="text-sm text-emerald-900">
                {lang === 'as' ? 'প্ৰসংগ আইডি:' : 'Reference ID:'}{' '}
                <strong className="font-mono-tabular">{successRef}</strong>
              </p>
              <button
                type="button"
                onClick={() => setSuccessRef(null)}
                className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800"
              >
                {lang === 'as' ? 'আন এটা বাৰ্তা পঠিয়াওক' : 'Submit Another Enquiry'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error && (
                <div
                  className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-start gap-2"
                  role="alert"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="enq-name"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1"
                  >
                    {lang === 'as' ? 'আপোনাৰ নাম *' : 'Your Name *'}
                  </label>
                  <input
                    id="enq-name"
                    type="text"
                    required
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="enq-mobile"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1"
                  >
                    {lang === 'as' ? 'ম’বাইল নম্বৰ (১০টা সংখ্যা) *' : 'Mobile (10 digits) *'}
                  </label>
                  <input
                    id="enq-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={mobile}
                    onChange={(e) =>
                      setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))
                    }
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="enq-email"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1"
                  >
                    {lang === 'as' ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'}
                  </label>
                  <input
                    id="enq-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="enq-subject"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1"
                  >
                    {lang === 'as' ? 'বিষয় *' : 'Subject *'}
                  </label>
                  <input
                    id="enq-subject"
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="enq-message"
                  className="block text-sm font-semibold text-[#0B1F4A] mb-1"
                >
                  {lang === 'as' ? 'বাৰ্তা *' : 'Message *'}
                </label>
                <textarea
                  id="enq-message"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                />
              </div>

              <CaptchaBox
                verified={Boolean(captchaToken)}
                onVerifyChange={setCaptchaToken}
                lang={lang}
              />

              <button
                type="submit"
                disabled={submitting}
                className="btn-pro btn-pro-gold px-6 py-3 text-sm sm:text-base font-bold disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submitting
                    ? lang === 'as'
                      ? 'পঠিওৱা হৈ আছে...'
                      : 'Submitting...'
                    : lang === 'as'
                      ? 'অনুসন্ধান দাখিল কৰক'
                      : 'Submit Enquiry'}
                </span>
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
