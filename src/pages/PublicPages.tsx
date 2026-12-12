import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  Download,
  FileCheck2,
  FileText,
  GraduationCap,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  Search,
  Shield,
  Upload,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { erpService } from '../services/erp';
import { admissionService, type PublicAdmissionSettings } from '../services/admission';
import { normalizeAdmissionClassName } from '../services/api';
import type { NoticeItem } from '../types/school';
import { EmptyState } from '../components/SchoolCrest';
import { SafeRichText } from '../utils/richText';
import {
  CampusLifeSection,
  EventsGallerySection,
  SpecialCelebrationSection,
  VisionMissionGrid,
} from '../components/InstitutionalSections';

function PageHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <section className="bg-[#0B1F4A] text-white border-b border-[#C9A227]/30 relative overflow-hidden">
      <div className="absolute inset-0 bg-school-lattice opacity-65 pointer-events-none" />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="space-y-3 max-w-3xl">
          <div className="h-px w-14 bg-[#C9A227]" />
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
            {title}
          </h1>
          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">{subtitle}</p>
        </div>
      </div>
    </section>
  );
}

export function AboutPage() {
  const { lang, t, siteContent } = useApp();
  const about = siteContent?.about;

  const history = lang === 'as' ? about?.historyAs || about?.historyEn : about?.historyEn;
  const vision = lang === 'as' ? about?.visionAs || about?.visionEn : about?.visionEn;
  const mission = lang === 'as' ? about?.missionAs || about?.missionEn : about?.missionEn;
  const management = about?.management || [];

  return (
    <div>
      <PageHeader title={t.aboutPage.title} subtitle={t.aboutPage.subtitle} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        {/* History */}
        <motion.section
          id="history"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="scroll-mt-16 rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 sm:p-10 space-y-4"
        >
          <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
            {t.aboutPage.historyHeading}
          </h2>
          <div className="h-px w-16 bg-[#C9A227]" />
          {history ? (
            <p className="text-base text-slate-700 leading-relaxed max-w-prose whitespace-pre-line">
              {history}
            </p>
          ) : (
            <p className="text-sm text-slate-500 italic">{t.toBeUpdated}</p>
          )}
        </motion.section>

        {/* Vision & Mission 6-Card Grid */}
        <div id="vision-mission" className="scroll-mt-16">
          <VisionMissionGrid />
        </div>

        {/* Vision & Mission Prose */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 sm:p-8 space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
              {t.aboutPage.visionHeading}
            </h2>
            <div className="h-px w-12 bg-[#C9A227]" />
            {vision ? (
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                {vision}
              </p>
            ) : (
              <p className="text-sm text-slate-500 italic">{t.toBeUpdated}</p>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 sm:p-8 space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
              {t.aboutPage.missionHeading}
            </h2>
            <div className="h-px w-12 bg-[#C9A227]" />
            {mission ? (
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                {mission}
              </p>
            ) : (
              <p className="text-sm text-slate-500 italic">{t.toBeUpdated}</p>
            )}
          </div>
        </section>

        {/* Management */}
        <section className="space-y-5">
          <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
            {t.aboutPage.managementHeading}
          </h2>
          {management.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {management.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-1.5"
                >
                  <p className="font-display text-lg font-semibold text-[#0B1F4A]">{m.name}</p>
                  <p className="text-sm text-slate-600">
                    {lang === 'as' ? m.roleAs || m.roleEn : m.roleEn}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title={t.noDataYet}
              description={t.aboutPage.managementEmpty}
              icon={<Users className="w-5 h-5" />}
            />
          )}
        </section>
      </div>
    </div>
  );
}

export function AdministrationPage() {
  const { lang, t, siteContent } = useApp();
  const principal = siteContent?.principal;
  const management = siteContent?.about.management || [];
  const school = siteContent?.school;
  const contact = siteContent?.contact;

  const affiliationText =
    school?.boardAffiliation?.trim() ||
    (school?.affiliationNoteEn && school.affiliationNoteEn !== '[To be updated by school]'
      ? school.affiliationNoteEn
      : t.toBeUpdated);
  const codeText =
    school?.udiseCode?.trim() || school?.schoolCode?.trim() || t.toBeUpdated;
  const officeHours =
    lang === 'as'
      ? contact?.officeHoursAs || contact?.officeHoursEn
      : contact?.officeHoursEn;

  return (
    <div>
      <PageHeader title={t.nav.administration} subtitle={t.aboutPage.subtitle} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        {/* Institutional Codes & Office Details */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 border-t-[3px] border-t-[#0B1F4A] p-6 space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t.homeLayout.affiliationLabel}
            </p>
            <p className="font-display text-lg font-semibold text-[#0B1F4A]">
              {affiliationText}
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 border-t-[3px] border-t-[#C9A227] p-6 space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t.homeLayout.schoolCodeLabel}
            </p>
            <p className="font-mono-tabular text-lg font-semibold text-[#0B1F4A]">
              {codeText}
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 border-t-[3px] border-t-[#0B1F4A] p-6 space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t.contactSection.hoursLabel}
            </p>
            <p className="text-sm font-medium text-[#0B1F4A]">
              {officeHours || t.toBeUpdated}
            </p>
          </div>
        </section>

        {/* Principal Leadership Card */}
        <section id="principal" className="scroll-mt-16 rounded-2xl bg-white border border-[#0B1F4A]/10 border-t-[3px] border-t-[#0B1F4A] p-6 sm:p-10">
          <div className="flex flex-col md:flex-row gap-8 items-start">
            {principal?.photoUrl ? (
              <img
                src={principal.photoUrl}
                alt={principal.name || 'Principal'}
                referrerPolicy="no-referrer"
                className="w-28 h-28 rounded-full object-cover border-[3px] border-[#C9A227] shrink-0"
              />
            ) : (
              <div className="w-28 h-28 rounded-full bg-[#F4F7FB] border-2 border-dashed border-[#C9A227]/60 flex items-center justify-center text-center p-3 text-[11px] text-slate-500 shrink-0">
                {t.principal.emptyPhoto}
              </div>
            )}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9A7A16]">
                {lang === 'as'
                  ? principal?.designationAs || principal?.designationEn
                  : principal?.designationEn}
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
                {principal?.name || t.toBeUpdated}
              </h2>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                {(lang === 'as'
                  ? principal?.messageAs || principal?.messageEn
                  : principal?.messageEn) || t.principal.emptyMessage}
              </p>
            </div>
          </div>
        </section>

        {/* Governing Body / Management */}
        <section id="management" className="scroll-mt-16 space-y-5">
          <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
            {t.aboutPage.managementHeading}
          </h2>
          {management.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {management.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-1.5"
                >
                  <p className="font-display text-lg font-semibold text-[#0B1F4A]">{m.name}</p>
                  <p className="text-sm text-slate-600">
                    {lang === 'as' ? m.roleAs || m.roleEn : m.roleEn}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title={t.noDataYet}
              description={t.aboutPage.managementEmpty}
              icon={<Users className="w-5 h-5" />}
            />
          )}
        </section>
      </div>
    </div>
  );
}

export function AcademicsPage() {
  const { lang, t, siteContent } = useApp();
  const academics = siteContent?.academics;
  const classes = academics?.classes || [];
  const streamsNote =
    lang === 'as'
      ? academics?.streamsNoteAs || academics?.streamsNoteEn
      : academics?.streamsNoteEn;
  const curriculumNote =
    lang === 'as'
      ? academics?.curriculumNoteAs || academics?.curriculumNoteEn
      : academics?.curriculumNoteEn;
  const calendarEvents = academics?.calendarEvents || [];

  const stages = Array.from(new Set(classes.map((c) => c.stage)));

  return (
    <div>
      <PageHeader title={t.academicsPage.title} subtitle={t.academicsPage.subtitle} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
        {/* Classes Offered */}
        <section id="classes" className="scroll-mt-16 space-y-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
              {t.academicsPage.classesHeading}
            </h2>
            <p className="text-sm text-slate-600">{t.hero.classesRange}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stages.map((stage) => {
              const stageClasses = classes.filter((c) => c.stage === stage);
              return (
                <div
                  key={stage}
                  className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="font-display text-lg font-semibold text-[#0B1F4A]">{stage}</h3>
                    <GraduationCap className="w-4 h-4 text-[#C9A227]" />
                  </div>
                  <ul className="space-y-2">
                    {stageClasses.map((cls) => (
                      <li
                        key={cls.id}
                        className="text-sm text-slate-700 flex items-center justify-between py-1"
                      >
                        <span>{lang === 'as' ? cls.nameAs : cls.nameEn}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* Streams & Curriculum */}
        <section id="curriculum" className="scroll-mt-16 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-2.5 text-[#0B1F4A]">
              <BookOpen className="w-5 h-5 text-[#C9A227]" />
              <h2 className="font-display text-xl font-semibold">
                {t.academicsPage.streamsHeading}
              </h2>
            </div>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
              {streamsNote || t.toBeUpdated}
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-2.5 text-[#0B1F4A]">
              <FileText className="w-5 h-5 text-[#C9A227]" />
              <h2 className="font-display text-xl font-semibold">
                {lang === 'as' ? 'পাঠ্যক্ৰম নিৰ্দেশনা' : 'Curriculum & Medium'}
              </h2>
            </div>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
              {curriculumNote || t.toBeUpdated}
            </p>
          </div>
        </section>

        {/* Academic Calendar */}
        <section id="calendar" className="scroll-mt-16 space-y-5">
          <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
            {t.academicsPage.calendarHeading}
          </h2>
          {calendarEvents.length > 0 ? (
            <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 overflow-hidden">
              <div className="divide-y divide-slate-100">
                {calendarEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0B1F4A]">
                        {lang === 'as' ? ev.titleAs || ev.titleEn : ev.titleEn}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{ev.category}</p>
                    </div>
                    <span className="font-mono-tabular text-xs font-medium text-slate-600">
                      {ev.date}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState
              title={t.noDataYet}
              description={t.academicsPage.calendarEmpty}
              icon={<Calendar className="w-5 h-5" />}
            />
          )}
        </section>
      </div>
    </div>
  );
}

const ADMISSION_TIMELINE_STEPS = [
  {
    number: 1,
    icon: FileCheck2,
    theme: 'from-[#0B1F4A] to-[#1D3E8A]',
    ring: 'border-[#0B1F4A]/20',
    titleEn: 'Apply Online',
    titleAs: 'অনলাইন আবেদন কৰক',
    descEn: 'Fill in student, guardian, and previous school details online.',
    descAs: 'ছাত্ৰ-ছাত্ৰী, অভিভাৱক আৰু পূৰ্বৰ বিদ্যালয়ৰ তথ্য অনলাইনত পূৰণ কৰক।',
  },
  {
    number: 2,
    icon: Upload,
    theme: 'from-[#1D4ED8] to-[#0B1F4A]',
    ring: 'border-[#1D4ED8]/20',
    titleEn: 'Upload Documents',
    titleAs: 'নথিপত্ৰ আপলোড কৰক',
    descEn: 'Attach clear photo, birth certificate, marksheet, and ID copies.',
    descAs: 'ফটো, জন্মৰ প্ৰমাণপত্ৰ, নম্বৰপত্ৰ আৰু পৰিচয়পত্ৰ আপলোড কৰক।',
  },
  {
    number: 3,
    icon: CreditCard,
    theme: 'from-[#C9A227] to-[#9A7A16]',
    ring: 'border-[#C9A227]/35',
    titleEn: 'Pay Admission Fee',
    titleAs: 'নামভৰ্তি মাচুল আদায় দিয়ক',
    descEn: 'Pay the applicable fee online or at the school office counter.',
    descAs: 'প্ৰযোজ্য মাচুল অনলাইনত বা বিদ্যালয়ৰ কাৰ্যালয়ত জমা দিয়ক।',
  },
  {
    number: 4,
    icon: ClipboardCheck,
    theme: 'from-[#0F766E] to-[#115E59]',
    ring: 'border-[#0F766E]/25',
    titleEn: 'School Reviews Application',
    titleAs: 'বিদ্যালয়ে আবেদন পৰীক্ষা কৰে',
    descEn: 'The admission desk verifies your submitted form and documents.',
    descAs: 'নামভৰ্তি বিভাগে আপোনাৰ আবেদন আৰু নথিপত্ৰ সত্যাপন কৰে।',
  },
  {
    number: 5,
    icon: BadgeCheck,
    theme: 'from-[#0B1F4A] to-[#0F766E]',
    ring: 'border-[#0B1F4A]/20',
    titleEn: 'Approval and Admission Number',
    titleAs: 'অনুমোদন আৰু নামভৰ্তি নম্বৰ',
    descEn: 'Approved students receive official confirmation and admission number.',
    descAs: 'অনুমোদিত ছাত্ৰ-ছাত্ৰীয়ে আনুষ্ঠানিক নিশ্চিতি আৰু নামভৰ্তি নম্বৰ লাভ কৰে।',
  },
  {
    number: 6,
    icon: KeyRound,
    theme: 'from-[#B8921C] to-[#0B1F4A]',
    ring: 'border-[#C9A227]/35',
    titleEn: 'Student Portal Activated',
    titleAs: 'ছাত্ৰ পৰ্টেল সক্ৰিয় কৰা হয়',
    descEn: 'Log in to access student profile, attendance, fees, and results.',
    descAs: 'প্ৰ’ফাইল, উপস্থিতি, মাচুল আৰু ফলাফল চাবলৈ লগ-ইন কৰক।',
  },
] as const;

export function AdmissionsPage() {
  const { lang, navigate, siteContent } = useApp();
  const [settings, setSettings] = useState<PublicAdmissionSettings | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(true);

  useEffect(() => {
    let active = true;
    setLoadingSettings(true);
    admissionService
      .getPublicSettings()
      .then((data) => {
        if (active) setSettings(data);
      })
      .catch(() => {
        if (active) setSettings(null);
      })
      .finally(() => {
        if (active) setLoadingSettings(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeSession =
    settings?.activeSession || siteContent?.school.session || '2026-27';

  const heroTitle =
    lang === 'as' ? `নামভৰ্তি ${activeSession}` : `Admission ${activeSession}`;

  const heroIntro =
    lang === 'as'
      ? settings?.introAs ||
        siteContent?.admissions?.statusNoteAs ||
        'শিক্ষাবৰ্ষৰ বাবে অনলাইন নতুন নামভৰ্তিৰ আবেদন প্ৰক্ৰিয়া আৰম্ভ হৈছে।'
      : settings?.introEn ||
        siteContent?.admissions?.statusNoteEn ||
        'Online applications are invited for eligible classes for the upcoming academic session.';

  const requiredDocs = useMemo(() => {
    if (settings && settings.requiredDocuments.length > 0) {
      return settings.requiredDocuments;
    }
    return siteContent?.admissions?.requiredDocuments || [];
  }, [settings, siteContent]);

  const openClasses = settings?.classes || [];

  const emptyUpdateText =
    lang === 'as' ? 'বিদ্যালয়ৰ দ্বাৰা আপডেট কৰা হ’ব' : 'To be updated by school';

  return (
    <div className="bg-[#F4F7FB] min-h-screen">
      {/* Page Hero */}
      <section className="bg-[#0B1F4A] text-white border-b-2 border-[#C9A227]/50 relative overflow-hidden">
        <div className="absolute inset-0 bg-school-lattice opacity-65 pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-3xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-px w-12 bg-[#C9A227]" />
              <span className="text-xs font-bold uppercase tracking-widest text-[#E2BB4B]">
                {lang === 'as' ? `শিক্ষাবৰ্ষ ${activeSession}` : `Session ${activeSession}`}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-white tracking-tight">
              {heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
              {heroIntro}
            </p>
            {settings?.lastDate && (
              <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#F6DF92] pt-0.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>
                  {lang === 'as'
                    ? `আবেদনৰ অন্তিম তাৰিখ: ${settings.lastDate}`
                    : `Last date to apply: ${settings.lastDate}`}
                </span>
              </p>
            )}

            {/* ONLY TWO BUTTONS: Apply Now + Back to Home */}
            <div className="pt-4 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate('/admission/apply')}
                className="btn-pro btn-pro-gold px-7 py-3.5 text-base font-bold shadow-lg"
              >
                <GraduationCap className="w-5 h-5" />
                <span>{lang === 'as' ? 'এতিয়াই আবেদন কৰক' : 'Apply Now'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border-2 border-white/60 text-white hover:bg-white/10 hover:border-[#E2BB4B] text-sm font-semibold transition-all"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{lang === 'as' ? 'মূল পৃষ্ঠালৈ ঘূৰি যাওক' : 'Back to Home'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* 6-Step Animated Admission Process Timeline */}
        <section id="process" className="scroll-mt-16 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-widest text-[#9A7A16]">
                {lang === 'as' ? '৬টা সহজ পদক্ষেপ' : '6 Simple Steps'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4A]">
                {lang === 'as' ? 'নামভৰ্তি প্ৰক্ৰিয়া' : 'Admission Process'}
              </h2>
            </div>
          </div>

          {/* Horizontal timeline on desktop (lg:grid-cols-6 / md:grid-cols-3), vertical on mobile */}
          <div className="relative">
            {/* Desktop horizontal connector line */}
            <div
              className="hidden lg:block absolute top-11 left-[8%] right-[8%] h-0.5 bg-gradient-to-r from-[#0B1F4A]/25 via-[#C9A227]/70 to-[#0B1F4A]/25 pointer-events-none"
              aria-hidden="true"
            />
            {/* Mobile vertical connector line */}
            <div
              className="lg:hidden absolute top-8 bottom-8 left-[27px] w-0.5 bg-gradient-to-b from-[#0B1F4A]/25 via-[#C9A227]/70 to-[#0B1F4A]/25 pointer-events-none"
              aria-hidden="true"
            />

            <ol className="grid grid-cols-1 lg:grid-cols-6 gap-4 lg:gap-3.5 relative">
              {ADMISSION_TIMELINE_STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <motion.li
                    key={step.number}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.35, delay: index * 0.06 }}
                    className="relative flex lg:flex-col items-start lg:items-center lg:text-center gap-4 lg:gap-3 card-gradient-static card-theme-gold bg-white p-4 lg:p-5 hover:-translate-y-0.5 transition-transform"
                  >
                    <div className="relative shrink-0">
                      <div
                        className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${step.theme} text-white flex items-center justify-center shadow-md`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="font-mono-tabular absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#C9A227] text-[#0B1F4A] text-[11px] font-extrabold flex items-center justify-center border-2 border-white shadow-xs">
                        {step.number}
                      </span>
                    </div>
                    <div className="space-y-1 min-w-0">
                      <h3 className="text-sm font-bold text-[#0B1F4A] leading-snug">
                        {lang === 'as' ? step.titleAs : step.titleEn}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {lang === 'as' ? step.descAs : step.descEn}
                      </p>
                    </div>
                  </motion.li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* Required Documents & Classes Open for Admission */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Required Documents Card */}
          <section
            id="documents"
            className="scroll-mt-16 lg:col-span-5 card-gradient-static card-theme-navy bg-white overflow-hidden"
          >
            <div className="bg-gradient-to-r from-[#0B1F4A] to-[#163473] px-6 py-4 flex items-center gap-3 text-white">
              <div className="w-9 h-9 rounded-xl bg-[#C9A227]/20 border border-[#C9A227]/50 text-[#E2BB4B] flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-white leading-tight">
                  {lang === 'as' ? 'প্ৰয়োজনীয় নথিপত্ৰসমূহ' : 'Required Documents'}
                </h2>
                <p className="text-[11px] text-slate-200">
                  {lang === 'as'
                    ? 'আবেদনৰ সময়ত আপলোড কৰিবলগীয়া নথি'
                    : 'Keep clear JPG, PNG, or PDF copies ready (max 5 MB)'}
                </p>
              </div>
            </div>

            <div className="p-6">
              {loadingSettings ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  {lang === 'as' ? 'লোড হৈ আছে...' : 'Loading...'}
                </div>
              ) : requiredDocs.length > 0 ? (
                <ul className="divide-y divide-slate-100">
                  {requiredDocs.map((doc) => (
                    <li
                      key={doc.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="flex items-start gap-2.5 text-slate-700">
                        <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                        <span>{lang === 'as' ? doc.titleAs || doc.titleEn : doc.titleEn}</span>
                      </span>
                      <span
                        className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                          doc.mandatory
                            ? 'bg-[#0B1F4A]/8 text-[#0B1F4A]'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {doc.mandatory
                          ? lang === 'as'
                            ? 'বাধ্যতামূলক'
                            : 'Mandatory'
                          : lang === 'as'
                            ? 'প্ৰযোজ্য হ’লে'
                            : 'If applicable'}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="py-10 px-4 rounded-xl bg-[#F4F7FB] border border-dashed border-slate-300 text-center space-y-1.5">
                  <FileText className="w-7 h-7 text-slate-400 mx-auto" />
                  <p className="text-sm font-semibold text-[#0B1F4A]">{emptyUpdateText}</p>
                </div>
              )}
            </div>
          </section>

          {/* Classes Open for Admission Card */}
          <section
            id="classes"
            className="scroll-mt-16 lg:col-span-7 card-gradient-static card-theme-teal bg-white overflow-hidden"
          >
            <div className="bg-gradient-to-r from-[#0B1F4A] to-[#0F766E] px-6 py-4 flex items-center justify-between gap-3 text-white">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#C9A227]/20 border border-[#C9A227]/50 text-[#E2BB4B] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-white leading-tight">
                    {lang === 'as' ? 'নামভৰ্তিৰ বাবে মুকলি শ্ৰেণীসমূহ' : 'Classes Open for Admission'}
                  </h2>
                  <p className="text-[11px] text-slate-200">
                    {lang === 'as'
                      ? `শিক্ষাবৰ্ষ ${activeSession}`
                      : `Academic Session ${activeSession}`}
                  </p>
                </div>
              </div>
              {openClasses.length > 0 && (
                <span className="font-mono-tabular text-xs font-bold bg-white/15 border border-white/25 px-2.5 py-1 rounded-lg">
                  {openClasses.length} {lang === 'as' ? 'টা শ্ৰেণী' : 'Open'}
                </span>
              )}
            </div>

            <div className="p-6">
              {loadingSettings ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  {lang === 'as' ? 'লোড হৈ আছে...' : 'Loading...'}
                </div>
              ) : openClasses.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {openClasses.map((cls) => (
                    <div
                      key={cls.id}
                      className="rounded-xl border border-[#C9D6F2] bg-[#F8FAFE] hover:border-[#C9A227] hover:bg-white transition-all p-4 flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-[#0B1F4A]">
                            {lang === 'as' ? cls.nameAs || cls.nameEn : normalizeAdmissionClassName(cls.nameEn)}
                          </h3>
                          <p className="text-[11px] text-slate-500">{cls.stage}</p>
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                          {lang === 'as' ? 'মুকলি' : 'Open'}
                        </span>
                      </div>

                      {cls.requiresStream && cls.streams && cls.streams.length > 0 && (
                        <p className="text-[11px] text-slate-600">
                          <span className="font-semibold text-[#0B1F4A]">
                            {lang === 'as' ? 'শাখা: ' : 'Streams: '}
                          </span>
                          {cls.streams.join(' · ')}
                        </p>
                      )}

                      {((cls.feeAmount !== null && cls.feeAmount > 0) || cls.lastDate) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 border-t border-slate-200/70 text-[11px] text-slate-600 font-mono-tabular">
                          {cls.feeAmount !== null && cls.feeAmount > 0 && (
                            <span>
                              {lang === 'as' ? 'মাচুল' : 'Fee'}:{' '}
                              <strong className="text-[#0B1F4A]">
                                Rs {Math.round(cls.feeAmount).toLocaleString('en-IN')}
                              </strong>
                            </span>
                          )}
                          {cls.lastDate && (
                            <span>
                              {lang === 'as' ? 'অন্তিম তাৰিখ' : 'Till'}: {cls.lastDate}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 px-4 rounded-xl bg-[#F4F7FB] border border-dashed border-slate-300 text-center space-y-1.5">
                  <GraduationCap className="w-7 h-7 text-slate-400 mx-auto" />
                  <p className="text-sm font-semibold text-[#0B1F4A]">{emptyUpdateText}</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export function NoticesPage() {
  const { lang, t, siteContent, routeSearch } = useApp();
  const [erpNotices, setErpNotices] = useState<NoticeItem[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string>(() => {
    const cat = new URLSearchParams(window.location.search).get('category');
    return cat || 'All';
  });

  useEffect(() => {
    const cat = new URLSearchParams(routeSearch).get('category');
    setFilter(cat || 'All');
  }, [routeSearch]);

  useEffect(() => {
    erpService
      .getNotices()
      .then((res) => setErpNotices(res.notices || []))
      .catch(() => setErpNotices([]));
  }, []);

  const allNotices = useMemo(() => {
    const local = siteContent?.notices || [];
    return [...erpNotices, ...local];
  }, [erpNotices, siteContent]);

  const filtered = useMemo(() => {
    return allNotices.filter((n) => {
      if (filter !== 'All' && n.category !== filter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        n.titleEn.toLowerCase().includes(q) ||
        n.titleAs.toLowerCase().includes(q) ||
        n.descriptionEn.toLowerCase().includes(q)
      );
    });
  }, [allNotices, filter, search]);

  return (
    <div>
      <PageHeader title={t.noticesPage.title} subtitle={t.noticesPage.subtitle} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-[#0B1F4A]/10 self-start">
            {['All', 'Admission', 'Exam', 'Holiday', 'Result', 'General', 'Notice', 'Event', 'Circular'].map((cat) => {
              const catLabelsAs: Record<string, string> = {
                All: t.noticesPage.all,
                Admission: 'নামভৰ্তি',
                Exam: 'পৰীক্ষা',
                Holiday: 'বন্ধ',
                Result: 'ফলাফল',
                General: 'সাধাৰণ',
                Notice: 'জাননী',
                Event: 'অনুষ্ঠান',
                Circular: 'বিজ্ঞপ্তি',
              };
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    filter === cat
                      ? 'bg-[#0B1F4A] text-white'
                      : 'text-slate-600 hover:text-[#0B1F4A]'
                  }`}
                >
                  {lang === 'as' ? catLabelsAs[cat] || cat : cat === 'All' ? t.noticesPage.all : cat}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.noticesPage.searchPlaceholder}
              className="w-full rounded-xl bg-white border border-[#0B1F4A]/15 pl-9 pr-3.5 py-2 text-sm focus:outline-none focus:border-[#0B1F4A]"
            />
          </div>
        </div>

        {filtered.length > 0 ? (
          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 divide-y divide-slate-100">
            {filtered.map((notice) => {
              const fileHref = notice.attachmentUrl || notice.pdfUrl;
              return (
                <div
                  key={notice.id}
                  className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#0B1F4A]">
                        {lang === 'as'
                          ? (
                              {
                                Admission: 'নামভৰ্তি',
                                Exam: 'পৰীক্ষা',
                                Holiday: 'বন্ধ',
                                Result: 'ফলাফল',
                                General: 'সাধাৰণ',
                                Notice: 'জাননী',
                                Event: 'অনুষ্ঠান',
                                Circular: 'বিজ্ঞপ্তি',
                              } as Record<string, string>
                            )[notice.category] || notice.category
                          : notice.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{notice.date}</span>
                      {notice.pinned && (
                        <span className="px-2 py-0.5 rounded bg-[#FBF6E8] border border-[#C9A227]/40 text-[10px] font-bold text-[#9A7A16] uppercase">
                          {lang === 'as' ? 'পিন কৰা' : 'Pinned'}
                        </span>
                      )}
                      {notice.isNew && (
                        <span className="px-1.5 py-0.5 rounded bg-red-600 text-[10px] font-bold text-white uppercase">
                          {lang === 'as' ? 'নতুন' : 'NEW'}
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-lg font-semibold text-[#0B1F4A]">
                      {lang === 'as' ? notice.titleAs || notice.titleEn : notice.titleEn}
                    </h2>
                    <p className="text-sm text-slate-600 max-w-3xl leading-relaxed whitespace-pre-line">
                      {lang === 'as'
                        ? notice.descriptionAs || notice.descriptionEn
                        : notice.descriptionEn}
                    </p>
                  </div>

                  {fileHref && (
                    <a
                      href={fileHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#0B1F4A]/15 text-xs font-semibold text-[#0B1F4A] hover:bg-[#F6F8FB] whitespace-nowrap shrink-0 self-start sm:self-center"
                    >
                      <Download className="w-4 h-4" />
                      {fileHref.endsWith('.pdf')
                        ? t.noticesPage.downloadPdf
                        : lang === 'as'
                          ? 'সংলগ্ন ফাইল চাওক'
                          : 'View Attachment'}
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState title={t.noDataYet} description={t.noticesPage.empty} />
        )}
      </div>
    </div>
  );
}

export function GalleryPage() {
  const { t } = useApp();

  return (
    <div>
      <PageHeader title={t.nav.gallery} subtitle={t.eventsGallerySection.subtitle} />
      <EventsGallerySection />
      <CampusLifeSection />
      <SpecialCelebrationSection />
    </div>
  );
}

export function FacultyPage() {
  const { lang, t, siteContent } = useApp();
  const faculty = siteContent?.faculty || [];

  return (
    <div>
      <PageHeader title={t.facultyPage.title} subtitle={t.facultyPage.subtitle} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        {faculty.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {faculty.map((member) => (
              <div
                key={member.id}
                className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-2"
              >
                <h2 className="font-display text-lg font-semibold text-[#0B1F4A]">
                  {member.name}
                </h2>
                <p className="text-sm font-medium text-slate-700">
                  {lang === 'as'
                    ? member.designationAs || member.designationEn
                    : member.designationEn}
                </p>
                <p className="text-xs text-slate-500">
                  {member.department} · {member.qualification}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title={t.noDataYet}
            description={t.facultyPage.empty}
            icon={<Users className="w-5 h-5" />}
          />
        )}
      </div>
    </div>
  );
}

export function ContactPage() {
  const { lang, t, siteContent } = useApp();
  const contact = siteContent?.contact;

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentRef, setSentRef] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await erpService.submitEnquiry({
        type: 'contact',
        applicantName: name,
        mobile,
        email,
        message,
      });
      setSentRef(res.referenceId);
      setName('');
      setMobile('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorRetry);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader title={t.contactSection.heading} subtitle={t.schoolName} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#C9A227] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {t.contactSection.addressLabel}
                </p>
                <p className="text-sm font-medium text-[#0B1F4A] mt-0.5">
                  {lang === 'as' ? contact?.addressAs || t.location : contact?.addressEn || t.location}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#C9A227] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {t.contactSection.phoneLabel}
                </p>
                <div className="text-sm font-medium text-[#0B1F4A] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  {(() => {
                    const nums =
                      Array.isArray(contact?.helplinePhones) && contact.helplinePhones.length > 0
                        ? contact.helplinePhones.map((p) => p.trim()).filter(Boolean)
                        : (contact?.phone || '')
                            .split(/[,|/]+/)
                            .map((p) => p.trim())
                            .filter(Boolean);
                    if (nums.length === 0) return <span>{t.toBeUpdated}</span>;
                    return nums.map((num, idx) => (
                      <React.Fragment key={`${num}-${idx}`}>
                        {idx > 0 && <span className="text-slate-300">|</span>}
                        <a
                          href={`tel:${num.replace(/[^\d+]/g, '')}`}
                          className="tabular-nums hover:text-[#9A7A16] hover:underline"
                        >
                          {num}
                        </a>
                      </React.Fragment>
                    ));
                  })()}
                </div>
                {(contact?.helplineNoteEn || contact?.helplineNoteAs) && (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-amber-800">
                    <Clock className="w-3.5 h-3.5 text-[#B08A17] shrink-0" />
                    <span>
                      {lang === 'as'
                        ? contact.helplineNoteAs || contact.helplineNoteEn
                        : contact.helplineNoteEn || contact.helplineNoteAs}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#C9A227] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {t.contactSection.emailLabel}
                </p>
                {contact?.helplineEmail || contact?.email ? (
                  <a
                    href={`mailto:${contact.helplineEmail || contact.email}`}
                    className="inline-block text-sm font-medium text-[#0B1F4A] hover:text-[#9A7A16] hover:underline mt-0.5"
                  >
                    {contact.helplineEmail || contact.email}
                  </a>
                ) : (
                  <p className="text-sm font-medium text-[#0B1F4A] mt-0.5">{t.toBeUpdated}</p>
                )}
              </div>
            </div>
          </div>

          <div id="map" className="scroll-mt-16">
            {contact?.mapEmbedUrl ? (
              <div className="rounded-2xl overflow-hidden border border-[#0B1F4A]/10 aspect-[16/10] bg-white">
                <iframe
                  src={contact.mapEmbedUrl}
                  title="School Location Map"
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            ) : (
              <EmptyState
                compact
                title={
                  lang === 'as'
                    ? contact?.addressAs || t.location
                    : contact?.addressEn || t.location
                }
                description={t.contactSection.mapEmpty}
                icon={<MapPin className="w-5 h-5" />}
              />
            )}
          </div>
        </div>

        <div id="enquiry" className="scroll-mt-16 lg:col-span-6">
          <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
              {t.contactSection.sendEnquiry}
            </h2>

            {sentRef ? (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 space-y-2">
                <p className="text-sm font-semibold text-emerald-900">
                  {t.admissionsPage.submittedTitle}
                </p>
                <p className="font-mono-tabular text-xs text-emerald-800">
                  {lang === 'as' ? 'প্ৰসংগ আইডি:' : 'Reference ID:'} {sentRef}
                </p>
                <button
                  type="button"
                  onClick={() => setSentRef(null)}
                  className="text-xs font-semibold text-emerald-800 underline"
                >
                  {lang === 'as' ? 'আন এটা বাৰ্তা পঠিয়াওক' : 'Send another message'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {lang === 'as' ? 'নাম *' : 'Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0B1F4A]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t.admissionsPage.mobile} *
                    </label>
                    <input
                      type="tel"
                      required
                      pattern="[0-9]{10}"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular focus:outline-none focus:border-[#0B1F4A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {t.admissionsPage.email}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0B1F4A]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {lang === 'as' ? 'বাৰ্তা *' : 'Message *'}
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0B1F4A]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-pro btn-pro-navy w-full py-3 text-sm disabled:opacity-60"
                >
                  {submitting ? t.common.loading : t.common.submit}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LegalPage({ mode }: { mode: 'privacy' | 'terms' | 'refund' }) {
  const { lang, t } = useApp();

  const headerTitle =
    mode === 'privacy'
      ? t.nav.privacy
      : mode === 'terms'
        ? t.nav.terms
        : t.nav.refund;

  return (
    <div>
      <PageHeader title={headerTitle} subtitle={t.schoolName} />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 sm:p-10 space-y-6 text-sm sm:text-base text-slate-700 leading-relaxed">
          {mode === 'privacy' ? (
            lang === 'as' ? (
              <>
                <div className="flex items-center gap-2.5 text-[#0B1F4A] font-semibold">
                  <Shield className="w-5 h-5 text-[#C9A227]" />
                  <h2 className="font-display text-2xl">শিশু তথ্য সুৰক্ষা নীতি</h2>
                </div>
                <p>
                  গোপীনাথ বৰদলৈ ছিনিয়ৰ ছেকেণ্ডাৰী স্কুল, পাগলাহাট (গাঁও- বাহাকাতি, ডাক- পাগলাহাট, থানা- তামাৰহাট, জিলা- ধুবুৰী, অসম ৭৮৩৩৩২)-এ অপ্রাপ্তবয়স্ক ছাত্ৰ-ছাত্ৰীৰ শৈক্ষিক, উপস্থিতি আৰু অভিভাৱকৰ যোগাযোগ তথ্যৰ গোপনীয়তা আৰু সুৰক্ষাৰ বাবে কঠোৰ ব্যৱস্থা গ্ৰহণ কৰে।
                </p>
                <ul className="list-disc pl-5 space-y-2">
                  <li>
                    <strong>প্ৰৱেশৰ পূৰ্বে সত্যাপন:</strong> বিদ্যালয়ৰ আনুষ্ঠানিক ERP তথ্যৰ সৈতে নামভৰ্তি নম্বৰ, জন্ম তাৰিখ আৰু পঞ্জীয়নভুক্ত অভিভাৱকৰ ম’বাইল নম্বৰ মিলিলেহে আৰু OTP সত্যাপনৰ পিছতহে ছাত্ৰ বা অভিভাৱক পৰ্টেল একাউণ্ট খোলা হয়।
                  </li>
                  <li>
                    <strong>কঠোৰ তথ্য সীমাবদ্ধতা:</strong> প্ৰমাণীকৃত ছাত্ৰ-ছাত্ৰী আৰু অভিভাৱকে কেৱল নিজৰ সত্যাপিত নামভৰ্তি নম্বৰৰ তথ্যহে চাব পাৰিব।
                  </li>
                  <li>
                    <strong>প্ৰমাণ-পত্ৰ সুৰক্ষা:</strong> পাছৱৰ্ড কেতিয়াও সাধাৰণ টেক্সট হিচাপে সংৰক্ষণ কৰা নহয়। নিষ্ক্ৰিয় হৈ থাকিলে ১৫ মিনিটৰ ভিতৰত ছেছন স্বয়ংক্ৰিয়ভাৱে বন্ধ হয়।
                  </li>
                  <li>
                    <strong>তৃতীয় পক্ষৰ সৈতে শ্বেয়াৰ নকৰা:</strong> ছাত্ৰ পৰ্টেলৰ কোনো তথ্য বিজ্ঞাপনদাতা বা বাহ্যিক সংস্থাৰ সৈতে কেতিয়াও ভাগ-বতৰা কৰা নহয়।
                  </li>
                </ul>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2.5 text-[#0B1F4A] font-semibold">
                  <Shield className="w-5 h-5 text-[#C9A227]" />
                  <h2 className="font-display text-2xl">Child Data Protection Notice</h2>
                </div>
                <p>
                  Gopinath Bordoloi Senior Secondary School, Paglahat (Vill- Bahakati, P.O-Paglahat, P.S-Tamarhat, Dist-Dhubri (Assam) 783332)
                  maintains strict safeguards for the protection of minor students&apos; academic,
                  attendance, and guardian contact records.
                </p>
                <ul className="list-disc pl-5 space-y-2">
                  <li>
                    <strong>Verification Before Access:</strong> Student and Guardian Portal accounts
                    cannot be registered without matching Admission Number, Date of Birth, and
                    registered Guardian Mobile Number against official school ERP records, followed by
                    OTP verification.
                  </li>
                  <li>
                    <strong>Strict Record Scoping:</strong> Authenticated students and guardians can
                    only view records belonging to their own verified Admission Number(s).
                  </li>
                  <li>
                    <strong>Credential Security:</strong> Passwords are never stored in plain text
                    and are salted and hashed on the server. Sessions automatically time out after 15
                    minutes of inactivity.
                  </li>
                  <li>
                    <strong>Zero Third-Party Tracking:</strong> Student portal data is never shared
                    with advertisers or external analytics brokers.
                  </li>
                </ul>
              </>
            )
          ) : mode === 'terms' ? (
            lang === 'as' ? (
              <>
                <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
                  পৰ্টেল আৰু ৱেবছাইট ব্যৱহাৰৰ চৰ্তাৱলী
                </h2>
                <p>
                  গোপীনাথ বৰদলৈ ছিনিয়ৰ ছেকেণ্ডাৰী স্কুল, পাগলাহাটৰ ছাত্ৰ আৰু অভিভাৱক পৰ্টেল ২০২৬-২৭ আৰু পৰৱৰ্তী শিক্ষাবৰ্ষৰ বাবে কেৱল নামভৰ্তি হোৱা ছাত্ৰ-ছাত্ৰী আৰু তেওঁলোকৰ সত্যাপিত অভিভাৱকসকলৰ বাবেহে প্ৰদান কৰা হৈছে।
                </p>
                <ul className="list-disc pl-5 space-y-2">
                  <li>
                    পৰ্টেল আইডি (যেনে GBSS-26-xxxx) আৰু পাছৱৰ্ড অভিভাৱক বা ছাত্ৰই গোপনে ৰাখিব লাগিব।
                  </li>
                  <li>
                    বিদ্যালয় কাৰ্যালয়ৰ সত্যাপনৰ পিছতহে নম্বৰপত্ৰ, বদলি প্ৰমাণপত্ৰ আৰু মাচুলৰ ৰচিদসমূহ চূড়ান্তভাৱে বৈধ হ’ব।
                  </li>
                  <li>
                    ছাত্ৰৰ সুৰক্ষাৰ বাবে অবাঞ্ছিত বা বাৰে বাৰে ভুল লগইন চেষ্টা কৰিলে পৰ্টেল প্ৰৱেশ স্বয়ংক্ৰিয়ভাৱে লক হ’ব।
                  </li>
                </ul>
              </>
            ) : (
              <>
                <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
                  Terms of Portal & Website Use
                </h2>
                <p>
                  Access to the Student and Guardian Portal of Gopinath Bordoloi Senior Secondary
                  School, Paglahat is provided strictly for enrolled students and their verified legal
                  guardians for academic session 2026-27 and subsequent sessions.
                </p>
                <ul className="list-disc pl-5 space-y-2">
                  <li>
                    Portal IDs (e.g. GBSS-26-xxxx) and passwords must be kept confidential by the
                    guardian or student.
                  </li>
                  <li>
                    Official marks sheets, transfer certificates, and fee receipts bear final
                    validity upon verification by the school office.
                  </li>
                  <li>
                    Misuse or repeated unauthorized sign-in attempts automatically lock portal access
                    for student safety.
                  </li>
                </ul>
              </>
            )
          ) : lang === 'as' ? (
            <>
              <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
                মাচুল পৰিশোধ আৰু ৰিফাণ্ড নীতি
              </h2>
              <p>
                গোপীনাথ বৰদলৈ ছিনিয়ৰ ছেকেণ্ডাৰী স্কুল, পাগলাহাট (গাঁও- বাহাকাতি, ডাক- পাগলাহাট, থানা- তামাৰহাট, জিলা- ধুবুৰী, অসম ৭৮৩৩৩২)-ৰ বাবে আদায় দিয়া মাচুলসমূহ বিদ্যালয় কাৰ্যালয়ৰ প্ৰতিষ্ঠানিক হিচাপ নিয়ম অনুসৰি পৰিচালিত হয়।
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>দ্বৈত বা বিফল অনলাইন লেনদেন:</strong> একেটা ছাত্ৰ নামভৰ্তি নম্বৰ আৰু কিস্তিৰ বিপৰীতে অতিৰিক্ত বা দুবাৰ পৰিশোধ হ’লে কাৰ্যালয়ৰ সত্যাপনৰ পিছত বিদ্যালয়ৰ ERP মাচুল খতিয়ানৰ সৈতে মিলাই সমন্বয় বা ঘূৰাই দিয়া হয়।
                </li>
                <li>
                  <strong>মাচুলৰ ৰচিদ:</strong> মাচুল সম্পৰ্কীয় যিকোনো অনুসন্ধানৰ বাবে অভিভাৱকসকলক পৰ্টেল বা বিদ্যালয়ৰ কাউণ্টাৰৰ পৰা পোৱা আনুষ্ঠানিক ৰচিদ নম্বৰ সংৰক্ষণ কৰিবলৈ পৰামৰ্শ দিয়া হয়।
                </li>
                <li>
                  <strong>কাৰ্যালয়ৰ পৰ্যালোচনা:</strong> ৰিফাণ্ড বা সমন্বয়ৰ অনুৰোধ লেনদেনৰ প্ৰসংগ নম্বৰ আৰু নামভৰ্তি নম্বৰসহ লিখিতভাৱে বিদ্যালয় কাৰ্যালয়ত দাখিল কৰিব লাগিব।
                </li>
              </ul>
            </>
          ) : (
            <>
              <h2 className="font-display text-2xl font-semibold text-[#0B1F4A]">
                Fee Payment & Refund Policy
              </h2>
              <p>
                Fee payments recorded for Gopinath Bordoloi Senior Secondary School, Paglahat
                (Vill- Bahakati, P.O-Paglahat, P.S-Tamarhat, Dist-Dhubri (Assam) 783332) are governed by the institutional accounting norms of the
                school office.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>Duplicate or Failed Online Transactions:</strong> Any excess or duplicate
                  payment detected against the same student Admission Number and installment receipt
                  is reconciled with the school ERP fee ledger and adjusted or refunded after office
                  verification.
                </li>
                <li>
                  <strong>Fee Receipts:</strong> Guardians are advised to retain official receipt
                  numbers from the Portal or School Counter for any fee-related enquiry.
                </li>
                <li>
                  <strong>Office Review:</strong> Refund or adjustment requests must be submitted in
                  writing to the School Office with the transaction reference and Admission Number.
                </li>
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function CustomCmsPageView({ slug }: { slug: string }) {
  const { lang, siteContent, navigate, t } = useApp();
  const page = (siteContent?.customPages || []).find(
    (p) => p.slug.toLowerCase() === slug.toLowerCase()
  );

  if (!page) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0B1F4A]">
          {lang === 'as' ? 'পৃষ্ঠা পোৱা নগ’ল' : 'Page Not Found'}
        </h1>
        <p className="text-sm text-slate-600">
          {lang === 'as'
            ? 'এই প্ৰতিষ্ঠানিক পৃষ্ঠাখন এতিয়াও প্ৰকাশ কৰা হোৱা নাই।'
            : 'This institutional page has not been published yet.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-5 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold"
        >
          {t.common.backHome}
        </button>
      </div>
    );
  }

  const title = lang === 'as' ? page.titleAs || page.titleEn : page.titleEn;
  const subtitle = lang === 'as' ? page.subtitleAs || page.subtitleEn || '' : page.subtitleEn || '';
  const bodyHtml = lang === 'as' ? page.contentAs || page.contentEn : page.contentEn;

  return (
    <div>
      <PageHeader title={title} subtitle={subtitle || t.schoolName} />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 sm:p-10 shadow-xs">
          {bodyHtml ? (
            <SafeRichText html={bodyHtml} />
          ) : (
            <p className="text-sm text-slate-500 italic">{t.toBeUpdated}</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function DownloadsPage() {
  const { lang, t, siteContent, navigate } = useApp();
  const downloads = (siteContent?.downloads || []).filter(
    (d) => d.visible !== false && d.status !== 'draft'
  );

  return (
    <div>
      <PageHeader
        title={lang === 'as' ? 'ডাউনলোডসমূহ' : 'Downloads'}
        subtitle={
          lang === 'as'
            ? 'বিৱৰণ পত্ৰ, পাঠ্যক্ৰম, শৈক্ষিক পঞ্জিকা আৰু প্ৰয়োজনীয় প্ৰপত্ৰসমূহ'
            : 'Prospectus, Academic Calendar, Syllabus, Fee Structure & Official School Forms'
        }
      />

      <div className="w-full px-[10px] sm:px-[12px] lg:px-[16px] py-12 max-w-6xl mx-auto space-y-8">
        {downloads.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-[14px]">
            {downloads.map((doc) => (
              <div
                key={doc.id}
                className="card-gradient-border card-theme-navy overflow-hidden flex flex-col justify-between bg-white"
              >
                <div className="h-[3px] bg-gradient-to-r from-[#0B1F4A] via-[#2563EB] to-[#C9A227]" />
                <div className="p-6 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#0B1F4A]/10 text-[#0B1F4A] flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-lg font-semibold text-[#0B1F4A]">
                        {lang === 'as' ? doc.titleAs || doc.titleEn : doc.titleEn}
                      </h2>
                      <p className="text-xs text-slate-500 mt-1">
                        {doc.category || (lang === 'as' ? 'বিদ্যালয় নথি' : 'Official Document')}
                        {doc.session ? ` · ${doc.session}` : ''}
                      </p>
                    </div>
                  </div>

                  {doc.fileUrl ? (
                    <a
                      href={doc.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-pro btn-pro-navy px-4 py-2 text-xs shrink-0 group"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </a>
                  ) : (
                    <span className="px-3 py-1.5 rounded-lg bg-[#FBF6E8] border border-[#C9A227]/40 text-[11px] font-semibold text-[#9A7A16] shrink-0">
                      {t.toBeUpdated}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            accent="navy"
            title={t.noDataYet}
            description={
              lang === 'as'
                ? 'বিদ্যালয় কাৰ্যালয়ে নথিসমূহ আপলোড কৰাৰ পিছত ইয়াত ডাউনলোড কৰিব পাৰিব।'
                : 'School prospectus, syllabus, and application forms will appear here once uploaded by the school office.'
            }
            icon={<Download className="w-5 h-5" />}
          />
        )}

        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="btn-pro btn-pro-outline px-5 py-2.5 text-xs uppercase tracking-wider group"
          >
            <span>{t.common.backHome}</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </div>
      </div>
    </div>
  );
}

const COMING_SOON_LABELS: Record<string, { en: string; as: string }> = {
  'teacher-login': { en: 'Teacher Portal & Login', as: 'শিক্ষক পৰ্টেল আৰু লগইন' },
  'rules-and-regulations': { en: 'School Rules & Regulations', as: 'বিদ্যালয়ৰ নিয়ম আৰু নীতি-নিৰ্দেশনা' },
  'office-staff': { en: 'Administrative & Office Staff', as: 'কাৰ্যালয় কৰ্মচাৰীবৃন্দ' },
  'fee-structure': { en: 'Class-Wise Fee Structure', as: 'মাচুলৰ বিৱৰণ' },
  'campus-facilities': { en: 'Campus & Facilities', as: 'বিদ্যালয় চৌহদ আৰু সা-সুবিধা' },
  'video-gallery': { en: 'Video Gallery', as: 'ভিডিঅ’ গেলেৰী' },
  transport: { en: 'School Transport Information', as: 'বিদ্যালয় পৰিবহণ সেৱা' },
  'portal-help': { en: 'Help / How to Use the Portal', as: 'সহায় / পৰ্টেল ব্যৱহাৰ বিধি' },
};

export function ComingSoonPage({ featureSlug }: { featureSlug?: string }) {
  const { lang, t, navigate } = useApp();
  const cleanSlug = (featureSlug || '').toLowerCase();
  const mapped = COMING_SOON_LABELS[cleanSlug];
  const featureTitle = mapped
    ? lang === 'as'
      ? mapped.as
      : mapped.en
    : cleanSlug
      ? cleanSlug
          .split('-')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ')
      : lang === 'as'
        ? 'নতুন সুবিধা'
        : 'School Service';

  return (
    <div>
      <PageHeader title={featureTitle} subtitle={t.schoolName} />
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="card-gradient-static card-theme-gold overflow-hidden bg-white">
          <div className="h-[3px] bg-gradient-to-r from-[#0B1F4A] via-[#C9A227] to-[#2563EB]" />
          <div className="p-8 sm:p-10 text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#FEF9E7] to-[#EEF2FF] border border-[#C9A227]/40 text-[#0B1F4A] flex items-center justify-center mx-auto shadow-xs">
              <Clock className="w-7 h-7 text-[#9A7A16]" />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9A7A16]">
                {lang === 'as' ? 'শীঘ্ৰেই উপলব্ধ হ’ব' : 'Coming Soon'}
              </p>
              <h2 className="font-display text-2xl font-bold text-[#0B1F4A]">
                {featureTitle}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
                {lang === 'as'
                  ? 'এই অংশটো বৰ্তমান বিদ্যালয় কাৰ্যালয়ে প্ৰস্তুত কৰি আছে। অতি সোনকালে ইয়াত সম্পূৰ্ণ তথ্য উপলব্ধ হ’ব।'
                  : 'This section is being prepared by the school office for Session 2026-27 and will be published here soon.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="btn-pro btn-pro-navy px-5 py-2.5 text-xs uppercase tracking-wider group"
              >
                <span>{t.common.backHome}</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="btn-pro btn-pro-outline px-5 py-2.5 text-xs uppercase tracking-wider"
              >
                {t.nav.contact}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

