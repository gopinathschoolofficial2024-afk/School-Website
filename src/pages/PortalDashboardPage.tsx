import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCheck2,
  FileText,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Printer,
  Settings,
  ShieldAlert,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { erpService } from '../services/erp';
import type {
  AttendanceResponse,
  CertificateRequestItem,
  FeesResponse,
  NoticeItem,
  ResultsResponse,
  StudentProfile,
  TimetableResponse,
} from '../types/school';
import { EmptyState, SchoolCrest } from '../components/SchoolCrest';
import { LanguageSwitch } from '../components/Layout';
import {
  SCHOOL_LOGO,
  SCHOOL_LOGO_ALT,
  SCHOOL_LOGO_HEIGHT,
  SCHOOL_LOGO_WIDTH,
} from '../config/branding';
import type { AdmissionReceiptData, FeePaymentReceiptData } from '../types/school';
import {
  AdmissionApplicationReceiptView,
  FeePaymentReceiptView,
} from '../components/AdmissionReceipts';

type PortalTab =
  | 'overview'
  | 'attendance'
  | 'academics'
  | 'fees'
  | 'timetable'
  | 'homework'
  | 'certificates'
  | 'services'
  | 'settings';

function AttendanceRing({ percentage }: { percentage: number | null }) {
  const value = percentage ?? 0;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference;

  return (
    <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={radius} stroke="#E2E8F0" strokeWidth="8" fill="none" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          stroke={percentage === null ? '#CBD5E1' : '#0B1F4A'}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={percentage === null ? circumference : offset}
          fill="none"
        />
      </svg>
      <span className="absolute font-mono-tabular text-lg font-semibold text-[#0B1F4A]">
        {percentage === null ? '—' : `${percentage}%`}
      </span>
    </div>
  );
}

const VALID_PORTAL_TABS: PortalTab[] = [
  'overview',
  'attendance',
  'academics',
  'fees',
  'timetable',
  'homework',
  'certificates',
  'services',
  'settings',
];

export function PortalDashboardPage() {
  const {
    lang,
    t,
    routeSearch,
    siteContent,
    portalToken,
    portalUser,
    setPortalAuth,
    setActiveAdmissionNo,
    logoutPortal,
    inactivityWarningSeconds,
    extendPortalSession,
  } = useApp();

  const [tab, setTab] = useState<PortalTab>(() => {
    const requested = new URLSearchParams(window.location.search).get('tab') as PortalTab | null;
    return requested && VALID_PORTAL_TABS.includes(requested) ? requested : 'overview';
  });

  useEffect(() => {
    const requested = new URLSearchParams(routeSearch).get('tab') as PortalTab | null;
    if (requested && VALID_PORTAL_TABS.includes(requested)) {
      setTab(requested);
    }
  }, [routeSearch]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [payHookOpen, setPayHookOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [attendanceMonth, setAttendanceMonth] = useState<string>(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [attendance, setAttendance] = useState<AttendanceResponse | null>(null);
  const [results, setResults] = useState<ResultsResponse | null>(null);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [fees, setFees] = useState<FeesResponse | null>(null);
  const [timetable, setTimetable] = useState<TimetableResponse | null>(null);
  const [certificates, setCertificates] = useState<CertificateRequestItem[]>([]);
  const [erpNotices, setErpNotices] = useState<NoticeItem[]>([]);

  // Certificate Request Form
  const [certType, setCertType] = useState<'TC' | 'Bonafide'>('Bonafide');
  const [certReason, setCertReason] = useState('');
  const [certSubmitting, setCertSubmitting] = useState(false);
  const [certMessage, setCertMessage] = useState<string | null>(null);

  // Link Child Modal (Guardian)
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkAdmNo, setLinkAdmNo] = useState('');
  const [linkDob, setLinkDob] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkLoading, setLinkLoading] = useState(false);

  // Change Password
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);

  // Admission Receipts inside Portal
  const [admReceiptKind, setAdmReceiptKind] = useState<'application' | 'fee' | null>(null);
  const [admAppReceipt, setAdmAppReceipt] = useState<AdmissionReceiptData | null>(null);
  const [admFeeReceipt, setAdmFeeReceipt] = useState<FeePaymentReceiptData | null>(null);
  const [admReceiptLoading, setAdmReceiptLoading] = useState(false);

  const activeAdmissionNo = portalUser?.activeAdmissionNo || '';
  const activeSummary = portalUser?.linkedStudents.find(
    (s) => s.admissionNo === activeAdmissionNo
  );

  const loadStudentData = useCallback(async () => {
    if (!portalToken || !activeAdmissionNo) return;
    setLoading(true);
    setError(null);
    try {
      const [profRes, attRes, resData, feesData, ttData, certData, noticeData] =
        await Promise.all([
          erpService.getProfile(activeAdmissionNo, portalToken),
          erpService.getAttendance(activeAdmissionNo, attendanceMonth, portalToken),
          erpService.getResults(activeAdmissionNo, portalToken),
          erpService.getFees(activeAdmissionNo, portalToken),
          erpService.getTimetable(activeAdmissionNo, portalToken),
          erpService.getCertificates(activeAdmissionNo, portalToken),
          erpService.getNotices(),
        ]);

      setProfile(profRes.profile);
      setAttendance(attRes);
      setResults(resData);
      if (resData.exams.length > 0 && !selectedExamId) {
        setSelectedExamId(resData.exams[0].examId);
      }
      setFees(feesData);
      setTimetable(ttData);
      setCertificates(certData.items || []);
      setErpNotices(noticeData.notices || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorRetry);
    } finally {
      setLoading(false);
    }
  }, [portalToken, activeAdmissionNo, attendanceMonth, selectedExamId, t.common.errorRetry]);

  useEffect(() => {
    loadStudentData();
  }, [loadStudentData]);

  const combinedNotices = useMemo(() => {
    return [...erpNotices, ...(siteContent?.notices || [])];
  }, [erpNotices, siteContent]);

  const activeExam = useMemo(() => {
    if (!results?.exams.length) return null;
    return results.exams.find((e) => e.examId === selectedExamId) || results.exams[0];
  }, [results, selectedExamId]);

  const calendarCells = useMemo(() => {
    const [yrStr, moStr] = attendanceMonth.split('-');
    const year = Number(yrStr);
    const monthIndex = Number(moStr) - 1;
    if (!year || monthIndex < 0) return [];
    const firstWeekday = new Date(year, monthIndex, 1).getDay();
    const totalDays = new Date(year, monthIndex + 1, 0).getDate();
    const dayMap = new Map((attendance?.days || []).map((d) => [d.date, d]));

    const cells: Array<{ day: number | null; status?: 'P' | 'A' | 'L' | 'H'; dateStr?: string }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null });
    }
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${attendanceMonth}-${String(d).padStart(2, '0')}`;
      const match = dayMap.get(dateStr);
      cells.push({ day: d, status: match?.status, dateStr });
    }
    return cells;
  }, [attendanceMonth, attendance]);

  const handleCertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portalToken || !activeAdmissionNo) return;
    setCertSubmitting(true);
    setCertMessage(null);
    try {
      const res = await erpService.requestCertificate(
        activeAdmissionNo,
        certType,
        certReason,
        portalToken
      );
      setCertificates((prev) => [res.item, ...prev]);
      setCertReason('');
      setCertMessage(
        lang === 'as'
          ? `প্ৰমাণপত্ৰৰ আবেদন ${res.item.id} নথিভুক্ত কৰা হৈছে।`
          : `Certificate request ${res.item.id} recorded.`
      );
    } catch (err) {
      setCertMessage(err instanceof Error ? err.message : t.common.errorRetry);
    } finally {
      setCertSubmitting(false);
    }
  };

  const handleLinkChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portalToken) return;
    setLinkError(null);
    setLinkLoading(true);
    try {
      const res = await fetch('/api/portal/link-child', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${portalToken}`,
        },
        body: JSON.stringify({ admissionNo: linkAdmNo, dob: linkDob }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLinkError(
          data.error ||
            (lang === 'as' ? 'শিক্ষাৰ্থী সংযোগ কৰিব পৰা নগ’ল।' : 'Unable to link student.')
        );
        return;
      }
      if (portalUser) {
        setPortalAuth(portalToken, {
          ...portalUser,
          linkedStudents: data.linkedStudents,
        });
      }
      setLinkAdmNo('');
      setLinkDob('');
      setLinkModalOpen(false);
    } catch {
      setLinkError(t.common.errorRetry);
    } finally {
      setLinkLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portalToken) return;
    setPwMsg(null);
    try {
      const res = await fetch('/api/portal/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${portalToken}`,
        },
        body: JSON.stringify({ currentPassword: curPw, newPassword: newPw }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwMsg(
          data.error ||
            (lang === 'as' ? 'পাছৱৰ্ড আপডেট কৰিব পৰা নগ’ল।' : 'Unable to update password.')
        );
        return;
      }
      setCurPw('');
      setNewPw('');
      setPwMsg(
        lang === 'as' ? 'পাছৱৰ্ড সফলতাৰে আপডেট কৰা হৈছে।' : 'Password updated successfully.'
      );
    } catch {
      setPwMsg(t.common.errorRetry);
    }
  };

  if (!portalUser || !portalToken) return null;

  const navItems: Array<{ id: PortalTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: t.portal.tabs.overview, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'attendance', label: t.portal.tabs.attendance, icon: <Calendar className="w-4 h-4" /> },
    { id: 'academics', label: t.portal.tabs.academics, icon: <Award className="w-4 h-4" /> },
    { id: 'fees', label: t.portal.tabs.fees, icon: <CreditCard className="w-4 h-4" /> },
    { id: 'timetable', label: t.portal.tabs.timetable, icon: <Clock className="w-4 h-4" /> },
    { id: 'homework', label: t.portal.tabs.homework, icon: <BookOpen className="w-4 h-4" /> },
    { id: 'certificates', label: t.portal.tabs.certificates, icon: <FileCheck2 className="w-4 h-4" /> },
    { id: 'services', label: t.portal.tabs.services, icon: <Building2 className="w-4 h-4" /> },
    { id: 'settings', label: t.portal.tabs.settings, icon: <Settings className="w-4 h-4" /> },
  ];

  const displayStudentName = profile?.name || activeSummary?.name || portalUser.displayName;
  const displayClass = profile?.className || activeSummary?.className || '—';

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex">
      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:static inset-y-0 left-0 z-40 w-68 bg-[#071535] text-white flex flex-col border-r border-[#C9A227]/20 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <SchoolCrest
              logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
              schoolName={SCHOOL_LOGO_ALT}
              size="sm"
              lightOnDark
            />
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold text-white truncate">
                {t.schoolShort}
              </p>
              <p className="font-mono-tabular text-xs text-[#E6D399] truncate">
                {portalUser.portalId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors text-left ${
                tab === item.id
                  ? 'bg-[#C9A227] text-[#071535] font-semibold'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10">
          <button
            type="button"
            onClick={logoutPortal}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-medium text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
            {t.portal.logout}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Workspace Bar */}
        <header className="no-print sticky top-0 z-30 bg-white border-b border-[#0B1F4A]/10 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label={lang === 'as' ? 'মেনু খোলক' : 'Open menu'}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-[#0B1F4A]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <SchoolCrest
              logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
              schoolName={SCHOOL_LOGO_ALT}
              size="sm"
              className="lg:hidden h-9 w-auto shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs text-slate-500 truncate">
                {t.portal.loginTitle} · {t.sessionBadge}
              </p>
              <p className="text-sm font-semibold text-[#0B1F4A] truncate">
                {navItems.find((i) => i.id === tab)?.label}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Guardian Multi-Child Switcher */}
            {portalUser.role === 'guardian' && (
              <div className="hidden sm:flex items-center gap-2">
                <select
                  aria-label={t.portal.switchChild}
                  value={activeAdmissionNo}
                  onChange={(e) => setActiveAdmissionNo(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-[#F6F8FB] px-3 py-1.5 text-xs font-semibold text-[#0B1F4A]"
                >
                  {portalUser.linkedStudents.map((s) => (
                    <option key={s.admissionNo} value={s.admissionNo}>
                      {s.name} ({s.className})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setLinkModalOpen(true)}
                  title={t.portal.linkSibling}
                  className="p-2 rounded-xl border border-slate-200 text-[#0B1F4A] hover:bg-slate-50"
                >
                  <UserPlus className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={lang === 'as' ? 'জাননীসমূহ' : 'Notifications'}
                className="p-2 rounded-xl border border-slate-200 text-[#0B1F4A] hover:bg-slate-50 relative"
              >
                <Bell className="w-4 h-4" />
                {combinedNotices.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#C9A227] text-[#071535] text-[10px] font-bold flex items-center justify-center">
                    {combinedNotices.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white border border-slate-200 shadow-lg p-4 z-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#0B1F4A]">
                      {lang === 'as' ? 'বিদ্যালয়ৰ জাননী আৰু সতৰ্কবাণী' : 'School Circulars & Alerts'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {combinedNotices.length > 0 ? (
                    <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                      {combinedNotices.slice(0, 5).map((n) => (
                        <div key={n.id} className="py-2 text-xs">
                          <p className="font-semibold text-[#0B1F4A]">
                            {lang === 'as' ? n.titleAs || n.titleEn : n.titleEn}
                          </p>
                          <p className="text-slate-500 mt-0.5">{n.date}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">{t.noDataYet}</p>
                  )}
                </div>
              )}
            </div>

            <LanguageSwitch compact />
          </div>
        </header>

        {/* Centered Faint Watermark on Printed Documents (~7% opacity) */}
        <img
          src={siteContent?.school.logoUrl || SCHOOL_LOGO}
          alt=""
          aria-hidden="true"
          width={SCHOOL_LOGO_WIDTH}
          height={SCHOOL_LOGO_HEIGHT}
          className="hidden print-only pointer-events-none fixed inset-0 m-auto h-80 w-auto object-contain opacity-[0.07] z-0"
        />

        {/* Official Print Header (Report Card, Fee Receipt, Certificate Slip, Admit Card) */}
        <div className="hidden print-only relative z-10 p-6 border-b-2 border-[#0B1F4A] mb-4 flex items-center gap-4">
          <SchoolCrest
            logoUrl={siteContent?.school.logoUrl || SCHOOL_LOGO}
            schoolName={SCHOOL_LOGO_ALT}
            size="md"
            className="h-16 w-auto shrink-0"
          />
          <div>
            <h1 className="font-display text-xl font-bold text-[#0B1F4A]">
              {siteContent?.school.nameEn || t.schoolName}
            </h1>
            <p className="text-xs text-slate-700 mt-0.5">
              {siteContent?.contact.addressEn || t.location} · {t.sessionBadge}
              {siteContent?.contact.phone ? ` · Helpline: ${siteContent.contact.phone}` : ''}
            </p>
            <p className="text-xs font-semibold text-black mt-1">
              Student: {displayStudentName} · Class: {displayClass} · Adm. No. {activeAdmissionNo}
            </p>
          </div>
        </div>

        {/* Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {error && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-center justify-between gap-4 text-sm text-red-700">
              <span>{error}</span>
              <button
                type="button"
                onClick={loadStudentData}
                className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold"
              >
                {lang === 'as' ? 'পুনৰ চেষ্টা' : 'Retry'}
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse p-5"
                />
              ))}
            </div>
          ) : (
            <>
              {/* OVERVIEW */}
              {tab === 'overview' && (
                <div className="space-y-6">
                  {/* Profile Banner Card */}
                  <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                      {profile?.photoUrl ? (
                        <img
                          src={profile.photoUrl}
                          alt={displayStudentName}
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-2xl object-cover border border-slate-200"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-2xl bg-[#0B1F4A] text-[#E6D399] flex items-center justify-center font-display text-2xl font-semibold">
                          {displayStudentName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
                          {displayStudentName}
                        </h2>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mt-1">
                          <span>
                            {lang === 'as' ? 'শ্ৰেণী:' : 'Class:'} {displayClass}
                          </span>
                          {profile?.section && (
                            <>
                              <span>·</span>
                              <span>
                                {lang === 'as' ? 'শাখা' : 'Section'} {profile.section}
                              </span>
                            </>
                          )}
                          <span>·</span>
                          <span className="font-mono-tabular">
                            {lang === 'as' ? 'ৰোল নং:' : 'Roll No:'}{' '}
                            {profile?.rollNo || activeSummary?.rollNo || '—'}
                          </span>
                          <span>·</span>
                          <span className="font-mono-tabular">
                            {lang === 'as' ? 'নামভৰ্তি নং:' : 'Adm No:'} {activeAdmissionNo}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#0B1F4A] hover:bg-slate-50"
                      >
                        <Printer className="w-4 h-4" />
                        {t.portal.printReport}
                      </button>
                    </div>
                  </div>

                  {/* 4 KPI Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-5">
                      <p className="text-xs font-medium text-slate-500">
                        {lang === 'as' ? 'উপস্থিতি' : 'Attendance'} ({attendanceMonth})
                      </p>
                      <p className="font-mono-tabular text-2xl font-semibold text-[#0B1F4A] mt-2">
                        {attendance?.percentage !== null && attendance?.percentage !== undefined
                          ? `${attendance.percentage}%`
                          : '—'}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-5">
                      <p className="text-xs font-medium text-slate-500">
                        {lang === 'as' ? 'বকেয়া মাচুল' : 'Pending Fees'}
                      </p>
                      <p className="font-mono-tabular text-2xl font-semibold text-[#0B1F4A] mt-2">
                        {fees?.totalDue !== null && fees?.totalDue !== undefined
                          ? `₹${fees.totalDue.toLocaleString('en-IN')}`
                          : '—'}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-5">
                      <p className="text-xs font-medium text-slate-500">
                        {lang === 'as' ? 'শেহতীয়া পৰীক্ষা' : 'Latest Exam'}
                      </p>
                      <p className="font-mono-tabular text-2xl font-semibold text-[#0B1F4A] mt-2">
                        {activeExam ? `${activeExam.percentage}%` : '—'}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-5">
                      <p className="text-xs font-medium text-slate-500">
                        {lang === 'as' ? 'প্ৰমাণপত্ৰৰ আবেদন' : 'Certificate Requests'}
                      </p>
                      <p className="font-mono-tabular text-2xl font-semibold text-[#0B1F4A] mt-2">
                        {certificates.length}
                      </p>
                    </div>
                  </div>

                  {!profile && (
                    <EmptyState
                      title={t.noDataYet}
                      description={t.erpPendingNote}
                      icon={<GraduationCap className="w-5 h-5" />}
                    />
                  )}
                </div>
              )}

              {/* ATTENDANCE */}
              {tab === 'attendance' && (
                <div className="space-y-6">
                  <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                    <div className="flex items-center gap-6">
                      <AttendanceRing percentage={attendance?.percentage ?? null} />
                      <div className="space-y-1">
                        <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
                          {t.portal.tabs.attendance}
                        </h2>
                        <div className="flex flex-wrap gap-3 text-xs text-slate-600 font-mono-tabular">
                          <span>
                            {lang === 'as' ? 'কৰ্মদিন:' : 'Working:'} {attendance?.totalWorkingDays || 0}
                          </span>
                          <span>·</span>
                          <span>
                            {lang === 'as' ? 'উপস্থিত:' : 'Present:'} {attendance?.presentDays || 0}
                          </span>
                          <span>·</span>
                          <span>
                            {lang === 'as' ? 'অনুপস্থিত:' : 'Absent:'} {attendance?.absentDays || 0}
                          </span>
                          <span>·</span>
                          <span>
                            {lang === 'as' ? 'ছুটী:' : 'Leave:'} {attendance?.leaveDays || 0}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <input
                        type="month"
                        value={attendanceMonth}
                        onChange={(e) => setAttendanceMonth(e.target.value)}
                        className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono-tabular"
                      />
                    </div>
                  </div>

                  {attendance && attendance.days.length > 0 ? (
                    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
                      <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-500">
                        {(lang === 'as'
                          ? ['দেও', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্ৰ', 'শনি']
                          : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                        ).map((d) => (
                          <div key={d}>{d}</div>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 gap-2">
                        {calendarCells.map((cell, idx) =>
                          cell.day === null ? (
                            <div key={`empty-${idx}`} className="h-12" />
                          ) : (
                            <div
                              key={cell.dateStr}
                              className={`h-12 rounded-xl border flex flex-col items-center justify-center text-xs font-mono-tabular ${
                                cell.status === 'P'
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : cell.status === 'A'
                                  ? 'bg-red-50 border-red-200 text-red-800'
                                  : cell.status === 'L'
                                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                                  : cell.status === 'H'
                                  ? 'bg-slate-100 border-slate-200 text-slate-600'
                                  : 'bg-[#F6F8FB] border-slate-200 text-slate-500'
                              }`}
                            >
                              <span className="font-semibold">{cell.day}</span>
                              <span className="text-[10px]">{cell.status || '—'}</span>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  ) : (
                    <EmptyState title={t.noDataYet} description={t.erpPendingNote} />
                  )}
                </div>
              )}

              {/* ACADEMICS & RESULTS */}
              {tab === 'academics' && (
                <div className="space-y-6">
                  {results && results.exams.length > 0 && activeExam ? (
                    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-6 print-surface">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
                            {activeExam.examName}
                          </h2>
                          <p className="text-xs text-slate-500 font-mono-tabular mt-0.5">
                            {lang === 'as' ? 'প্ৰকাশ:' : 'Published:'} {activeExam.publishedDate} ·{' '}
                            {lang === 'as' ? 'মুঠ:' : 'Total:'} {activeExam.totalObtained}/
                            {activeExam.totalMax} ({activeExam.percentage}%)
                          </p>
                        </div>

                        <div className="no-print flex items-center gap-3">
                          <select
                            value={activeExam.examId}
                            onChange={(e) => setSelectedExamId(e.target.value)}
                            className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                          >
                            {results.exams.map((ex) => (
                              <option key={ex.examId} value={ex.examId}>
                                {ex.examName}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold"
                          >
                            <Printer className="w-4 h-4" />
                            {t.portal.printReport}
                          </button>
                        </div>
                      </div>

                      {/* Subject Bars */}
                      <div className="space-y-3">
                        {activeExam.subjects.map((sub) => {
                          const pct = Math.round((sub.obtainedMarks / Math.max(1, sub.maxMarks)) * 100);
                          return (
                            <div key={sub.subject} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-slate-800">{sub.subject}</span>
                                <span className="font-mono-tabular font-semibold text-[#0B1F4A]">
                                  {sub.obtainedMarks} / {sub.maxMarks} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full bg-[#0B1F4A] rounded-full"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <EmptyState
                      title={t.noDataYet}
                      description={t.erpPendingNote}
                      icon={<Award className="w-5 h-5" />}
                    />
                  )}
                </div>
              )}

              {/* FEES & RECEIPTS */}
              {tab === 'fees' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-5">
                      <p className="text-xs text-slate-500">
                        {lang === 'as' ? 'মুঠ পৰিশোধিত' : 'Total Paid'}
                      </p>
                      <p className="font-mono-tabular text-2xl font-semibold text-emerald-700 mt-1">
                        {fees?.totalPaid !== null && fees?.totalPaid !== undefined
                          ? `₹${fees.totalPaid.toLocaleString('en-IN')}`
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-5">
                      <p className="text-xs text-slate-500">
                        {lang === 'as' ? 'বকেয়া পৰিমাণ' : 'Due Amount'}
                      </p>
                      <p className="font-mono-tabular text-2xl font-semibold text-[#0B1F4A] mt-1">
                        {fees?.totalDue !== null && fees?.totalDue !== undefined
                          ? `₹${fees.totalDue.toLocaleString('en-IN')}`
                          : '—'}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-5 flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-500">
                          {lang === 'as' ? 'সময় উকলা বকেয়া' : 'Overdue'}
                        </p>
                        <p className="font-mono-tabular text-2xl font-semibold text-red-700 mt-1">
                          {fees?.totalOverdue !== null && fees?.totalOverdue !== undefined
                            ? `₹${fees.totalOverdue.toLocaleString('en-IN')}`
                            : '—'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPayHookOpen(true)}
                        className="px-3.5 py-2 rounded-xl bg-[#C9A227] text-[#071535] text-xs font-semibold"
                      >
                        {t.portal.payOnline}
                      </button>
                    </div>
                  </div>

                  {fees && (fees.installments.length > 0 || fees.receipts.length > 0) ? (
                    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 overflow-hidden print-surface">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-[#F6F8FB] border-b border-slate-200 text-xs text-slate-600">
                          <tr>
                            <th className="px-5 py-3">
                              {lang === 'as' ? 'ৰচিদ / মাচুল' : 'Receipt / Fee'}
                            </th>
                            <th className="px-5 py-3">{lang === 'as' ? 'তাৰিখ' : 'Date'}</th>
                            <th className="px-5 py-3 text-right">
                              {lang === 'as' ? 'পৰিমাণ' : 'Amount'}
                            </th>
                            <th className="px-5 py-3 text-right">
                              {lang === 'as' ? 'কাৰ্য' : 'Action'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono-tabular">
                          {fees.receipts.map((r) => (
                            <tr key={r.receiptNo}>
                              <td className="px-5 py-3 font-sans font-medium text-[#0B1F4A]">
                                {r.receiptNo} · {r.description}
                              </td>
                              <td className="px-5 py-3 text-xs text-slate-600">{r.date}</td>
                              <td className="px-5 py-3 text-right">₹{r.amount.toLocaleString('en-IN')}</td>
                              <td className="px-5 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => window.print()}
                                  className="text-xs font-sans font-semibold text-[#0B1F4A] hover:underline"
                                >
                                  {lang === 'as' ? 'ৰচিদ প্ৰিণ্ট' : 'Print Receipt'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyState title={t.noDataYet} description={t.erpPendingNote} />
                  )}

                  {profile?.applicationNo && (
                    <div className="no-print rounded-2xl bg-white border border-[#0B1F4A]/10 p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F4A]">
                            {lang === 'as'
                              ? 'নামভৰ্তি আবেদন আৰু মাচুল ৰচিদ'
                              : 'Admission Application & Fee Receipts'}
                          </p>
                          <p className="text-xs text-slate-500 font-mono-tabular mt-0.5">
                            {lang === 'as' ? 'সংযুক্ত আবেদন নং:' : 'Linked Application No:'}{' '}
                            {profile.applicationNo}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={admReceiptLoading}
                            onClick={async () => {
                              if (!portalToken || !activeAdmissionNo) return;
                              setAdmReceiptLoading(true);
                              try {
                                const r = await erpService.getPortalAdmissionReceipt(
                                  activeAdmissionNo,
                                  'application',
                                  portalToken
                                );
                                if (r.receipt) {
                                  setAdmAppReceipt(r.receipt as AdmissionReceiptData);
                                  setAdmReceiptKind('application');
                                }
                              } finally {
                                setAdmReceiptLoading(false);
                              }
                            }}
                            className="px-3.5 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold"
                          >
                            {lang === 'as' ? 'আবেদন ৰচিদ' : 'Application Receipt'}
                          </button>
                          <button
                            type="button"
                            disabled={admReceiptLoading}
                            onClick={async () => {
                              if (!portalToken || !activeAdmissionNo) return;
                              setAdmReceiptLoading(true);
                              try {
                                const r = await erpService.getPortalAdmissionReceipt(
                                  activeAdmissionNo,
                                  'fee',
                                  portalToken
                                );
                                if (r.receipt) {
                                  setAdmFeeReceipt(r.receipt as FeePaymentReceiptData);
                                  setAdmReceiptKind('fee');
                                }
                              } finally {
                                setAdmReceiptLoading(false);
                              }
                            }}
                            className="px-3.5 py-2 rounded-xl bg-[#C9A227] text-[#071535] text-xs font-semibold"
                          >
                            {lang === 'as' ? 'নামভৰ্তি মাচুল ৰচিদ' : 'Admission Fee Receipt'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {admReceiptKind === 'application' && admAppReceipt && (
                    <AdmissionApplicationReceiptView receipt={admAppReceipt} />
                  )}
                  {admReceiptKind === 'fee' && admFeeReceipt && (
                    <FeePaymentReceiptView receipt={admFeeReceipt} />
                  )}
                </div>
              )}

              {/* TIMETABLE, EXAM ROUTINE & ADMIT CARD */}
              {tab === 'timetable' && (
                <div className="space-y-6">
                  {timetable && (timetable.periods.length > 0 || timetable.examRoutine.length > 0) ? (
                    <div className="space-y-6">
                      {timetable.periods.length > 0 && (
                        <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-6">
                          <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
                            {lang === 'as' ? 'শ্ৰেণীৰ সময়সূচী' : 'Class Timetable'}
                          </h2>
                          <div className="divide-y divide-slate-100">
                            {timetable.periods.map((p, idx) => (
                              <div key={idx} className="py-3 flex items-center justify-between text-sm">
                                <span className="font-semibold text-[#0B1F4A]">
                                  {p.day} · {p.period}
                                </span>
                                <span className="text-slate-700">{p.subject}</span>
                                <span className="font-mono-tabular text-xs text-slate-500">{p.time}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {timetable.examRoutine.length > 0 && (
                        <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4 print-surface">
                          <div className="flex items-center justify-between gap-4">
                            <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
                              {lang === 'as'
                                ? 'পৰীক্ষাৰ সূচী আৰু প্ৰৱেশ-পত্ৰ'
                                : 'Examination Routine & Admit Card'}
                            </h2>
                            <button
                              type="button"
                              onClick={() => window.print()}
                              className="no-print inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold"
                            >
                              <Printer className="w-4 h-4" />
                              {lang === 'as' ? 'প্ৰৱেশ-পত্ৰ প্ৰিণ্ট কৰক' : 'Print Admit Card'}
                            </button>
                          </div>
                          <div className="divide-y divide-slate-100">
                            {timetable.examRoutine.map((ex, idx) => (
                              <div key={idx} className="py-3 flex items-center justify-between text-sm">
                                <span className="font-semibold text-[#0B1F4A]">{ex.subject}</span>
                                <span className="font-mono-tabular text-xs text-slate-600">
                                  {ex.date} · {ex.time}{' '}
                                  {ex.room
                                    ? `· ${lang === 'as' ? 'কোঠা' : 'Room'} ${ex.room}`
                                    : ''}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <EmptyState
                      title={t.noDataYet}
                      description={t.erpPendingNote}
                      icon={<Clock className="w-5 h-5" />}
                    />
                  )}
                </div>
              )}

              {/* HOMEWORK & CIRCULARS */}
              {tab === 'homework' && (
                <div className="space-y-6">
                  <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
                    {t.portal.tabs.homework}
                  </h2>
                  {timetable?.homework.length || combinedNotices.length ? (
                    <div className="space-y-4">
                      {timetable?.homework.map((hw) => (
                        <div
                          key={hw.id}
                          className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-5 space-y-1.5"
                        >
                          <p className="text-xs font-mono-tabular text-slate-500">
                            {hw.subject} · {hw.date}
                          </p>
                          <p className="font-semibold text-[#0B1F4A]">{hw.title}</p>
                          <p className="text-sm text-slate-600">{hw.description}</p>
                        </div>
                      ))}
                      {combinedNotices.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-5 space-y-1.5"
                        >
                          <p className="text-xs font-mono-tabular text-slate-500">
                            {n.category} · {n.date}
                          </p>
                          <p className="font-semibold text-[#0B1F4A]">
                            {lang === 'as' ? n.titleAs || n.titleEn : n.titleEn}
                          </p>
                          <p className="text-sm text-slate-600">
                            {lang === 'as' ? n.descriptionAs || n.descriptionEn : n.descriptionEn}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      title={t.noDataYet}
                      description={t.erpPendingNote}
                      icon={<FileText className="w-5 h-5" />}
                    />
                  )}
                </div>
              )}

              {/* CERTIFICATES */}
              {tab === 'certificates' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
                    <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
                      {t.portal.requestCertificate}
                    </h2>
                    {certMessage && (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
                        {certMessage}
                      </div>
                    )}
                    <form onSubmit={handleCertSubmit} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          {lang === 'as' ? 'প্ৰমাণপত্ৰৰ প্ৰকাৰ' : 'Certificate Type'}
                        </label>
                        <select
                          value={certType}
                          onChange={(e) => setCertType(e.target.value as 'TC' | 'Bonafide')}
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
                        >
                          <option value="Bonafide">
                            {lang === 'as' ? 'ব’নাফাইড প্ৰমাণপত্ৰ' : 'Bonafide Certificate'}
                          </option>
                          <option value="TC">
                            {lang === 'as' ? 'বদলি প্ৰমাণপত্ৰ (TC)' : 'Transfer Certificate (TC)'}
                          </option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          {lang === 'as' ? 'কাৰণ / উদ্দেশ্য *' : 'Reason / Purpose *'}
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={certReason}
                          onChange={(e) => setCertReason(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={certSubmitting}
                        className="w-full py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold"
                      >
                        {certSubmitting ? t.common.loading : t.common.submit}
                      </button>
                    </form>
                  </div>

                  <div className="lg:col-span-7 space-y-4">
                    <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
                      {lang === 'as' ? 'আবেদনৰ স্থিতি' : 'Request Status Tracker'}
                    </h2>
                    {certificates.length > 0 ? (
                      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 divide-y divide-slate-100 print-surface">
                        {certificates.map((c) => (
                          <div key={c.id} className="p-5 flex items-center justify-between gap-4">
                            <div>
                              <p className="text-sm font-semibold text-[#0B1F4A]">
                                {lang === 'as'
                                  ? `${c.type === 'TC' ? 'বদলি প্ৰমাণপত্ৰ' : 'ব’নাফাইড প্ৰমাণপত্ৰ'} · `
                                  : `${c.type} Certificate · `}
                                <span className="font-mono-tabular text-xs">{c.id}</span>
                              </p>
                              <p className="text-xs text-slate-600 mt-1">{c.reason}</p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-xs font-semibold text-[#0B1F4A]">
                                {c.status}
                              </span>
                              <button
                                type="button"
                                onClick={() => window.print()}
                                className="no-print inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#0B1F4A] hover:bg-slate-50"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                {lang === 'as' ? 'শ্লিপ প্ৰিণ্ট' : 'Print Slip'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyState
                        compact
                        title={t.noDataYet}
                        description={
                          lang === 'as'
                            ? 'এতিয়ালৈকে কোনো প্ৰমাণপত্ৰৰ আবেদন দাখিল কৰা হোৱা নাই।'
                            : 'No certificate requests submitted yet.'
                        }
                      />
                    )}
                  </div>
                </div>
              )}

              {/* CAMPUS SERVICES (Transport / Hostel / Library) */}
              {tab === 'services' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-2">
                    <h3 className="font-display text-lg font-semibold text-[#0B1F4A]">
                      {lang === 'as' ? 'পৰিবহণ' : 'Transport'}
                    </h3>
                    <p className="text-sm text-slate-600">
                      {profile?.transportEnabled
                        ? profile.transportRoute || (lang === 'as' ? 'সক্ৰিয়' : 'Active')
                        : t.noDataYet}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-2">
                    <h3 className="font-display text-lg font-semibold text-[#0B1F4A]">
                      {lang === 'as' ? 'হোষ্টেল' : 'Hostel'}
                    </h3>
                    <p className="text-sm text-slate-600">
                      {profile?.hostelEnabled
                        ? profile.hostelRoom || (lang === 'as' ? 'সক্ৰিয়' : 'Active')
                        : t.noDataYet}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-2">
                    <h3 className="font-display text-lg font-semibold text-[#0B1F4A]">
                      {lang === 'as' ? 'পুথিভঁৰাল' : 'Library'}
                    </h3>
                    <p className="text-sm text-slate-600">
                      {profile?.libraryEnabled
                        ? `${lang === 'as' ? 'ইছ্যু হোৱা কিতাপ:' : 'Books Issued:'} ${profile.libraryBooksIssued ?? 0}`
                        : t.noDataYet}
                    </p>
                  </div>
                </div>
              )}

              {/* PROFILE & SECURITY */}
              {tab === 'settings' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
                    <h2 className="font-display text-xl font-semibold text-[#0B1F4A]">
                      {lang === 'as' ? 'সংযুক্ত শিক্ষাৰ্থী একাউণ্ট' : 'Linked Student Accounts'}
                    </h2>
                    <div className="divide-y divide-slate-100">
                      {portalUser.linkedStudents.map((s) => (
                        <div key={s.admissionNo} className="py-3 flex items-center justify-between">
                          <div>
                            <p className="text-sm font-semibold text-[#0B1F4A]">{s.name}</p>
                            <p className="text-xs text-slate-500 font-mono-tabular">
                              {s.className} · {lang === 'as' ? 'নামভৰ্তি নং' : 'Adm. No.'} {s.admissionNo}
                            </p>
                          </div>
                          {s.admissionNo === activeAdmissionNo ? (
                            <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" />{' '}
                              {lang === 'as' ? 'সক্ৰিয়' : 'Active'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setActiveAdmissionNo(s.admissionNo)}
                              className="text-xs font-semibold text-[#0B1F4A] hover:underline"
                            >
                              {lang === 'as' ? 'সলনি কৰক' : 'Switch'}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {portalUser.role === 'guardian' && (
                      <button
                        type="button"
                        onClick={() => setLinkModalOpen(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold"
                      >
                        <UserPlus className="w-4 h-4" />
                        {t.portal.linkSibling}
                      </button>
                    )}
                  </div>

                  <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 space-y-4">
                    <div className="flex items-center gap-2 text-[#0B1F4A]">
                      <KeyRound className="w-5 h-5 text-[#C9A227]" />
                      <h2 className="font-display text-xl font-semibold">
                        {lang === 'as' ? 'পাছৱৰ্ড সলনি কৰক' : 'Change Password'}
                      </h2>
                    </div>
                    {pwMsg && (
                      <p className="text-xs font-medium text-[#0B1F4A] bg-[#F6F8FB] p-3 rounded-xl">
                        {pwMsg}
                      </p>
                    )}
                    <form onSubmit={handleChangePassword} className="space-y-3">
                      <input
                        type="password"
                        required
                        placeholder={lang === 'as' ? 'বৰ্তমানৰ পাছৱৰ্ড' : 'Current Password'}
                        value={curPw}
                        onChange={(e) => setCurPw(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                      <input
                        type="password"
                        required
                        placeholder={lang === 'as' ? 'নতুন শক্তিশালী পাছৱৰ্ড' : 'New Strong Password'}
                        value={newPw}
                        onChange={(e) => setNewPw(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold"
                      >
                        {lang === 'as' ? 'পাছৱৰ্ড আপডেট কৰক' : 'Update Password'}
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Pay Online Gateway Hook Modal */}
      {payHookOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-xl font-semibold text-[#0B1F4A]">
              {lang === 'as' ? 'অনলাইন মাচুল পৰিশোধ ব্যৱস্থা' : 'Online Fee Payment Hook'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {lang === 'as'
                ? 'এই বুটামটো বিদ্যালয়ৰ পেমেণ্ট গেটৱেৰ (Razorpay / BillDesk / SBI Collect) বাবে সংৰক্ষিত। লাইভ লেনদেনৰ বাবে বিদ্যালয়ৰ ERP পেমেণ্ট এণ্ডপইণ্ট সংযোগ কৰক।'
                : 'This button is the dedicated placeholder hook for the school’s merchant payment gateway (Razorpay / BillDesk / SBI Collect). Connect the school ERP payment order endpoint to enable live transactions.'}
            </p>
            <button
              type="button"
              onClick={() => setPayHookOpen(false)}
              className="w-full py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold"
            >
              {t.common.close}
            </button>
          </div>
        </div>
      )}

      {/* Link Child Modal */}
      {linkModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-[#0B1F4A]">
                {t.portal.linkSibling}
              </h3>
              <button type="button" onClick={() => setLinkModalOpen(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            {linkError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-xl">
                {linkError}
              </p>
            )}
            <form onSubmit={handleLinkChild} className="space-y-3">
              <input
                type="text"
                required
                placeholder={lang === 'as' ? 'শিক্ষাৰ্থীৰ নামভৰ্তি নং' : 'Student Admission No.'}
                value={linkAdmNo}
                onChange={(e) => setLinkAdmNo(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular"
              />
              <input
                type="date"
                required
                value={linkDob}
                onChange={(e) => setLinkDob(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular"
              />
              <button
                type="submit"
                disabled={linkLoading}
                className="w-full py-2.5 rounded-xl bg-[#0B1F4A] text-white text-sm font-semibold"
              >
                {linkLoading
                  ? t.common.loading
                  : lang === 'as'
                    ? 'সত্যাপন কৰি সংযোগ কৰক'
                    : 'Verify & Link Child'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Inactivity Auto-Logout Warning Modal */}
      {inactivityWarningSeconds !== null && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl bg-white p-6 space-y-4 shadow-xl text-center">
            <ShieldAlert className="w-8 h-8 text-amber-600 mx-auto" />
            <p className="text-sm font-medium text-slate-800">
              {t.portal.inactivityWarning}{' '}
              <span className="font-mono-tabular font-bold text-[#0B1F4A]">
                {inactivityWarningSeconds}s
              </span>
              .
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={logoutPortal}
                className="flex-1 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                {t.portal.logout}
              </button>
              <button
                type="button"
                onClick={extendPortalSession}
                className="flex-1 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold"
              >
                {t.portal.staySignedIn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
