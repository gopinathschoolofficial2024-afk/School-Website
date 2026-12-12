import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  Building2,
  Bus,
  CheckCircle2,
  CreditCard,
  Download,
  FileBadge2,
  FileSpreadsheet,
  IdCard,
  KeyRound,
  LogOut,
  Printer,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  changePassword,
  getAdmissionConfig,
  getAdmitCard,
  getCurrentStudentSession,
  getMarksheet,
  getResult,
  getStudentFees,
  getStudentNotices,
  getStudentProfile,
  isStudentSessionIdleExpired,
  studentLogout,
  submitFeePaymentReference,
  touchStudentSession,
  type AdmissionConfig,
  type AdmitCardData,
  type MarksheetData,
  type StudentFeesData,
  type StudentNoticeItem,
  type StudentProfileData,
  type StudentResultData,
  type StudentSession,
} from '../services/api';

type DashboardSection =
  | 'home'
  | 'profile'
  | 'fees'
  | 'admitCard'
  | 'result'
  | 'marksheet'
  | 'notices'
  | 'changePassword';

function EmptyPublishedState({ lang, title }: { lang: 'en' | 'as'; title: string }) {
  return (
    <div className="rounded-2xl bg-[#F4F7FB] border border-dashed border-slate-300 p-10 text-center space-y-2">
      <p className="font-display text-lg font-bold text-[#0B1F4A]">{title}</p>
      <p className="text-sm text-slate-600">
        {lang === 'as'
          ? 'বিদ্যালয়ে প্ৰকাশ কৰিলে তথ্য ইয়াত উপলব্ধ হ’ব।'
          : 'Data will appear when school publishes.'}
      </p>
    </div>
  );
}

export function StudentDashboardPage() {
  const { lang, navigate } = useApp();
  const [session, setSession] = useState<StudentSession | null>(() =>
    getCurrentStudentSession()
  );
  const [section, setSection] = useState<DashboardSection>('home');

  const [config, setConfig] = useState<AdmissionConfig | null>(null);
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [fees, setFees] = useState<StudentFeesData | null>(null);
  const [admitCard, setAdmitCard] = useState<AdmitCardData | null>(null);
  const [result, setResult] = useState<StudentResultData | null>(null);
  const [marksheet, setMarksheet] = useState<MarksheetData | null>(null);
  const [notices, setNotices] = useState<StudentNoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fee UPI / Office reference placeholder form
  const [feeRefMode, setFeeRefMode] = useState<'UPI Reference' | 'School Office'>(
    'UPI Reference'
  );
  const [feeItemId, setFeeItemId] = useState('');
  const [feeRefNo, setFeeRefNo] = useState('');
  const [feeFeedback, setFeeFeedback] = useState<string | null>(null);
  const [feeBusy, setFeeBusy] = useState(false);

  // Change password form
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMessage, setPwMessage] = useState<{ text: string; isError?: boolean } | null>(
    null
  );

  const lastTouchRef = useRef<number>(Date.now());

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

  // 30-minute idle auto-logout watcher + activity touch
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

  // Load dashboard data once authenticated
  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      getAdmissionConfig(),
      getStudentProfile(),
      getStudentFees(),
      getAdmitCard(),
      getResult(),
      getMarksheet(),
      getStudentNotices(),
    ])
      .then(([cfg, prof, feeData, admit, resData, msData, noticeList]) => {
        if (!active) return;
        setConfig(cfg);
        setProfile(prof);
        setFees(feeData);
        setAdmitCard(admit);
        setResult(resData);
        setMarksheet(msData);
        setNotices(noticeList);
      })
      .catch((err) => {
        if (!active) return;
        const code = (err as Error & { code?: string })?.code;
        if (code === 'UNAUTHORIZED') {
          void handleLogout(true);
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : lang === 'as'
              ? 'ছাত্ৰ পৰ্টেল লোড কৰিব পৰা নগ’ল।'
              : 'Unable to load student portal.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session, handleLogout, lang]);

  if (!session) {
    return null;
  }

  const handleSubmitFeeRef = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeeFeedback(null);
    if (!feeRefNo.trim()) {
      setFeeFeedback(
        lang === 'as'
          ? 'অনুগ্ৰহ কৰি এটা শুদ্ধ UPI / ৰচিদ নম্বৰ লিখক।'
          : 'Please enter a valid UPI / receipt reference number.'
      );
      return;
    }
    setFeeBusy(true);
    try {
      const updated = await submitFeePaymentReference({
        feeItemId: feeItemId || 'general',
        mode: feeRefMode,
        referenceNo: feeRefNo.trim(),
      });
      setFees(updated);
      setFeeRefNo('');
      setFeeFeedback(
        lang === 'as'
          ? 'বিদ্যালয় কাৰ্যালয়ৰ সত্যাপনৰ বাবে ৰেফাৰেন্স নথিভুক্ত কৰা হৈছে।'
          : 'Reference recorded for school office verification.'
      );
    } catch (err) {
      setFeeFeedback(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'পৰিশোধ ৰেফাৰেন্স দাখিল কৰিব পৰা নগ’ল।'
            : 'Unable to submit payment reference.'
      );
    } finally {
      setFeeBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMessage(null);
    if (newPw !== confirmPw) {
      setPwMessage({
        text:
          lang === 'as'
            ? 'নতুন পাছৱৰ্ড আৰু নিশ্চিতকৰণ পাছৱৰ্ড একে নহয়।'
            : 'New password and confirmation do not match.',
        isError: true,
      });
      return;
    }
    setPwBusy(true);
    try {
      const res = await changePassword({
        currentPassword: currentPw,
        newPassword: newPw,
      });
      setPwMessage({ text: res.message });
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err) {
      setPwMessage({
        text:
          err instanceof Error
            ? err.message
            : lang === 'as'
              ? 'পাছৱৰ্ড আপডেট কৰিব পৰা নগ’ল।'
              : 'Unable to update password.',
        isError: true,
      });
    } finally {
      setPwBusy(false);
    }
  };

  const letterheadTitle = config
    ? `${config.schoolNameEn.toUpperCase()}${config.schoolPlaceSuffix.toUpperCase()}`
    : '';

  const showAdmitTile = Boolean(admitCard?.published);
  const showResultTile = Boolean(result?.published);
  const showMarksheetTile = Boolean(marksheet?.published);

  const tiles: Array<{
    id: DashboardSection | 'certificates' | 'library' | 'transport' | 'hostel' | 'logout';
    labelEn: string;
    labelAs: string;
    descEn: string;
    descAs: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
    tone: string;
  }> = [
    {
      id: 'profile',
      labelEn: 'My Profile',
      labelAs: 'মোৰ প্ৰ’ফাইল',
      descEn: 'Personal & guardian details',
      descAs: 'ব্যক্তিগত আৰু অভিভাৱকৰ তথ্য',
      icon: User,
      visible: true,
      tone: 'from-[#0B1F4A] to-[#1D3E8A]',
    },
    {
      id: 'fees',
      labelEn: 'Fees',
      labelAs: 'মাচুল',
      descEn: 'Due list & UPI / office reference',
      descAs: 'বকেয়া তালিকা আৰু পৰিশোধ তথ্য',
      icon: CreditCard,
      visible: true,
      tone: 'from-[#C9A227] to-[#9A7A16]',
    },
    {
      id: 'admitCard',
      labelEn: 'Admit Card',
      labelAs: 'প্ৰৱেশ-পত্ৰ',
      descEn: 'Download exam admit card',
      descAs: 'পৰীক্ষাৰ প্ৰৱেশ-পত্ৰ ডাউনলোড',
      icon: IdCard,
      visible: showAdmitTile,
      tone: 'from-[#0F766E] to-[#115E59]',
    },
    {
      id: 'result',
      labelEn: 'Result',
      labelAs: 'ফলাফল',
      descEn: 'View published exam results',
      descAs: 'প্ৰকাশিত পৰীক্ষাৰ ফলাফল চাওক',
      icon: Award,
      visible: showResultTile,
      tone: 'from-[#1D4ED8] to-[#0B1F4A]',
    },
    {
      id: 'marksheet',
      labelEn: 'Marksheet',
      labelAs: 'নম্বৰপত্ৰ',
      descEn: 'Print A4 statement of marks',
      descAs: 'A4 নম্বৰপত্ৰ প্ৰিণ্ট কৰক',
      icon: FileSpreadsheet,
      visible: showMarksheetTile,
      tone: 'from-[#0B1F4A] to-[#0F766E]',
    },
    {
      id: 'certificates',
      labelEn: 'Certificates',
      labelAs: 'প্ৰমাণপত্ৰ',
      descEn: 'Apply for TC, Bonafide, Character & ID Card',
      descAs: 'TC, ব’নাফাইড, চৰিত্ৰ আৰু ডুপ্লিকেট ID Card আবেদন',
      icon: FileBadge2,
      visible: true,
      tone: 'from-[#0F766E] to-[#0B1F4A]',
    },
    {
      id: 'library',
      labelEn: 'Library',
      labelAs: 'পুথিভঁৰাল',
      descEn: 'Issued books, due dates, fines & search',
      descAs: 'ইছ্যু হোৱা কিতাপ, জৰিমনা আৰু অনুসন্ধান',
      icon: BookOpen,
      visible: true,
      tone: 'from-[#1D4ED8] to-[#0F766E]',
    },
    {
      id: 'transport',
      labelEn: 'Transport',
      labelAs: 'পৰিবহণ সেৱা',
      descEn: 'Bus route, stop, timings & fee note',
      descAs: 'বাছ পথ, ষ্টপেজ, সময়সূচী আৰু মাচুল তথ্য',
      icon: Bus,
      visible: true,
      tone: 'from-[#0F766E] to-[#C9A227]',
    },
    {
      id: 'hostel',
      labelEn: 'Hostel',
      labelAs: 'হোষ্টেল',
      descEn: 'Room allotment, mess menu & leave status',
      descAs: 'কোঠা আবণ্টন, খাদ্য তালিকা আৰু ছুটীৰ স্থিতি',
      icon: Building2,
      visible: true,
      tone: 'from-[#0B1F4A] to-[#C9A227]',
    },
    {
      id: 'notices',
      labelEn: 'Notices',
      labelAs: 'জাননী',
      descEn: 'School announcements & updates',
      descAs: 'বিদ্যালয়ৰ জাননী আৰু আপডেট',
      icon: Bell,
      visible: true,
      tone: 'from-[#334155] to-[#0B1F4A]',
    },
    {
      id: 'changePassword',
      labelEn: 'Change Password',
      labelAs: 'পাছৱৰ্ড সলনি কৰক',
      descEn: 'Update portal login password',
      descAs: 'লগইন পাছৱৰ্ড আপডেট কৰক',
      icon: KeyRound,
      visible: true,
      tone: 'from-[#475569] to-[#1E293B]',
    },
    {
      id: 'logout',
      labelEn: 'Logout',
      labelAs: 'লগআউট',
      descEn: 'End your current session',
      descAs: 'সুৰক্ষিতভাৱে বাহিৰ ওলাওক',
      icon: LogOut,
      visible: true,
      tone: 'from-red-700 to-red-900',
    },
  ];

  const hiddenCount = [!showAdmitTile, !showResultTile, !showMarksheetTile].filter(
    Boolean
  ).length;

  return (
    <div className="bg-[#F4F7FB] min-h-screen py-8 sm:py-10 print:bg-white print:py-0 text-[15px]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6 print:max-w-none print:px-0">
        {/* Student Header Bar */}
        <header className="no-print card-gradient-static card-theme-navy bg-[#0B1F4A] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={session.photoUrl}
              alt={session.studentName}
              className="w-16 h-16 rounded-xl object-cover bg-white border-2 border-[#C9A227] shrink-0"
            />
            <div className="min-w-0">
              <p className="font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#E2BB4B]">
                {session.admissionNo} · {lang === 'as' ? 'শিক্ষাবৰ্ষ' : 'Session'} {session.session}
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
                {session.studentName}
              </h1>
              <p className="text-sm text-slate-200">
                {session.className}
                {session.section ? ` (${session.section})` : ''} ·{' '}
                {lang === 'as' ? 'ৰোল নং' : 'Roll No.'}:{' '}
                <strong className="font-mono-tabular text-white">{session.rollNo}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout(false)}
            className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-sm font-semibold text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>{lang === 'as' ? 'লগআউট' : 'Logout'}</span>
          </button>
        </header>

        {error && (
          <div
            className="no-print rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-center gap-2"
            role="alert"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <div className="w-9 h-9 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
            <p className="text-sm text-slate-600">
              {lang === 'as' ? 'ছাত্ৰ পৰ্টেল লোড হৈ আছে...' : 'Loading student portal...'}
            </p>
          </div>
        ) : section === 'home' ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {tiles
                .filter((t) => t.visible)
                .map((tile) => {
                  const Icon = tile.icon;
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() => {
                        if (tile.id === 'logout') {
                          void handleLogout(false);
                        } else if (tile.id === 'certificates') {
                          navigate('/student/certificates');
                        } else if (tile.id === 'library') {
                          navigate('/student/library');
                        } else if (tile.id === 'transport') {
                          navigate('/student/transport');
                        } else if (tile.id === 'hostel') {
                          navigate('/student/hostel');
                        } else {
                          setSection(tile.id);
                        }
                      }}
                      className="text-left bg-white rounded-2xl border border-[#C9D6F2] hover:border-[#C9A227] hover:-translate-y-0.5 shadow-xs hover:shadow-md transition-all p-5 flex flex-col gap-3 focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                    >
                      <span
                        className={`w-12 h-12 rounded-xl bg-gradient-to-br ${tile.tone} text-white flex items-center justify-center shadow-sm`}
                      >
                        <Icon className="w-6 h-6" aria-hidden="true" />
                      </span>
                      <div>
                        <h2 className="text-base font-bold text-[#0B1F4A]">
                          {lang === 'as' ? tile.labelAs : tile.labelEn}
                        </h2>
                        <p className="text-sm text-slate-600 mt-0.5">
                          {lang === 'as' ? tile.descAs : tile.descEn}
                        </p>
                      </div>
                    </button>
                  );
                })}
            </div>

            {hiddenCount > 0 && (
              <div className="rounded-xl bg-white border border-slate-200 px-5 py-4 text-sm text-slate-600">
                {lang === 'as'
                  ? 'প্ৰৱেশ-পত্ৰ, ফলাফল আৰু নম্বৰপত্ৰ বিদ্যালয়ে প্ৰকাশ কৰাৰ লগে লগে ইয়াত স্বয়ংক্ৰিয়ভাৱে দেখা যাব।'
                  : 'Admit Card, Result, and Marksheet tiles are shown only once published by the school. Data will appear when school publishes.'}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <button
              type="button"
              onClick={() => setSection('home')}
              className="no-print inline-flex items-center gap-2 text-sm font-semibold text-[#0B1F4A] hover:underline"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>
                {lang === 'as' ? 'ডেশ্বব’ৰ্ডলৈ উভতি যাওক' : 'Back to Dashboard'}
              </span>
            </button>

            {/* MY PROFILE */}
            {section === 'profile' && (
              <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
                <h2 className="font-display text-2xl font-bold text-[#0B1F4A]">
                  {lang === 'as' ? 'মোৰ প্ৰ’ফাইল' : 'My Profile'}
                </h2>
                {!profile ? (
                  <EmptyPublishedState
                    lang={lang}
                    title={lang === 'as' ? 'প্ৰ’ফাইল' : 'Profile'}
                  />
                ) : (
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    {[
                      [lang === 'as' ? 'নামভৰ্তি নং' : 'Admission No.', profile.admissionNo],
                      [lang === 'as' ? 'ছাত্ৰ-ছাত্ৰীৰ নাম' : 'Student Name', profile.studentName],
                      [
                        lang === 'as' ? 'শ্ৰেণী আৰু শাখা' : 'Class & Section',
                        `${profile.className} (${profile.section})`,
                      ],
                      [lang === 'as' ? 'ৰোল নং' : 'Roll No.', profile.rollNo],
                      [lang === 'as' ? 'শিক্ষাবৰ্ষ' : 'Session', profile.session],
                      [lang === 'as' ? 'জন্ম তাৰিখ' : 'Date of Birth', profile.dob],
                      [lang === 'as' ? 'লিংগ' : 'Gender', profile.gender],
                      [lang === 'as' ? 'ৰক্তৰ গ্ৰুপ' : 'Blood Group', profile.bloodGroup],
                      [lang === 'as' ? 'শ্ৰেণী / বৰ্গ' : 'Category', profile.category],
                      [lang === 'as' ? 'পিতাৰ নাম' : 'Father’s Name', profile.fatherName],
                      [lang === 'as' ? 'মাতাৰ নাম' : 'Mother’s Name', profile.motherName],
                      [lang === 'as' ? 'অভিভাৱকৰ ম’বাইল' : 'Guardian Mobile', profile.guardianMobile],
                      [lang === 'as' ? 'ইমেইল' : 'Email', profile.email || '—'],
                      [lang === 'as' ? 'ঠিকনা' : 'Address', profile.address],
                    ].map(([label, val]) => (
                      <div
                        key={label}
                        className="rounded-xl bg-[#F4F7FB] border border-slate-200 px-4 py-3"
                      >
                        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          {label}
                        </dt>
                        <dd className="font-semibold text-[#0B1F4A] mt-0.5">{val}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </section>
            )}

            {/* FEES */}
            {section === 'fees' && (
              <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#0B1F4A]">
                    {lang === 'as' ? 'মাচুলৰ বিৱৰণ' : 'Fees & Payment Reference'}
                  </h2>
                  {fees && (
                    <p className="text-sm text-slate-600 mt-1">
                      {lang === 'as' ? fees.paymentNoteAs : fees.paymentNoteEn}
                    </p>
                  )}
                </div>

                {!fees || !fees.published || fees.items.length === 0 ? (
                  <EmptyPublishedState
                    lang={lang}
                    title={lang === 'as' ? 'কোনো বকেয়া মাচুল নাই' : 'No Fee Dues Published Yet'}
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm border border-slate-200">
                      <thead className="bg-[#F4F7FB] border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3 font-bold">
                            {lang === 'as' ? 'মাচুলৰ শিতান' : 'Fee Head'}
                          </th>
                          <th className="px-4 py-3 font-bold">
                            {lang === 'as' ? 'অন্তিম তাৰিখ' : 'Due Date'}
                          </th>
                          <th className="px-4 py-3 font-bold text-right">
                            {lang === 'as' ? 'পৰিমাণ' : 'Amount'}
                          </th>
                          <th className="px-4 py-3 font-bold">
                            {lang === 'as' ? 'স্থিতি' : 'Status'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {fees.items.map((item) => (
                          <tr key={item.id}>
                            <td className="px-4 py-3 font-semibold text-[#0B1F4A]">
                              {item.title}
                              <span className="block text-xs font-normal text-slate-500">
                                {item.period}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono-tabular">{item.dueDate}</td>
                            <td className="px-4 py-3 font-mono-tabular text-right font-semibold">
                              ₹{item.amount.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-3">{item.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Pay at School / UPI Reference Submit Placeholder */}
                <form
                  onSubmit={handleSubmitFeeRef}
                  className="rounded-2xl bg-[#F4F7FB] border border-slate-200 p-5 space-y-4"
                >
                  <h3 className="text-base font-bold text-[#0B1F4A]">
                    {lang === 'as'
                      ? 'বিদ্যালয়ত পৰিশোধ / UPI ৰেফাৰেন্স দাখিল'
                      : 'Pay at School / Submit UPI Reference'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="fee-mode"
                        className="block text-sm font-semibold text-[#0B1F4A] mb-1"
                      >
                        {lang === 'as' ? 'পদ্ধতি' : 'Mode'}
                      </label>
                      <select
                        id="fee-mode"
                        value={feeRefMode}
                        onChange={(e) =>
                          setFeeRefMode(
                            e.target.value as 'UPI Reference' | 'School Office'
                          )
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                      >
                        <option value="UPI Reference">
                          {lang === 'as' ? 'UPI ৰেফাৰেন্স' : 'UPI Reference'}
                        </option>
                        <option value="School Office">
                          {lang === 'as' ? 'বিদ্যালয়ৰ কাৰ্যালয়ত পৰিশোধ' : 'Pay at School Office'}
                        </option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="fee-item"
                        className="block text-sm font-semibold text-[#0B1F4A] mb-1"
                      >
                        {lang === 'as' ? 'মাচুলৰ সময় / শিতান' : 'Fee Period / Head'}
                      </label>
                      <input
                        id="fee-item"
                        type="text"
                        value={feeItemId}
                        onChange={(e) => setFeeItemId(e.target.value)}
                        placeholder={lang === 'as' ? 'যেনে: মাহিলী / টাৰ্ম' : 'e.g. Monthly / Term'}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="fee-ref"
                        className="block text-sm font-semibold text-[#0B1F4A] mb-1"
                      >
                        {lang === 'as' ? 'UPI UTR / ৰচিদ নং *' : 'UPI UTR / Receipt Ref *'}
                      </label>
                      <input
                        id="fee-ref"
                        type="text"
                        value={feeRefNo}
                        onChange={(e) => setFeeRefNo(e.target.value)}
                        placeholder={lang === 'as' ? 'ৰেফাৰেন্স নম্বৰ লিখক' : 'Enter reference no.'}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono-tabular"
                      />
                    </div>
                  </div>
                  {feeFeedback && (
                    <p className="text-sm font-medium text-[#0B1F4A]" role="status">
                      {feeFeedback}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={feeBusy}
                    className="btn-pro btn-pro-navy px-5 py-2.5 text-sm disabled:opacity-60"
                  >
                    {feeBusy
                      ? lang === 'as'
                        ? 'দাখিল হৈ আছে...'
                        : 'Submitting...'
                      : lang === 'as'
                        ? 'ৰেফাৰেন্স দাখিল কৰক'
                        : 'Submit Reference'}
                  </button>
                </form>
              </section>
            )}

            {/* ADMIT CARD */}
            {section === 'admitCard' && (
              <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5 print:border-0 print:p-0">
                <div className="no-print flex items-center justify-between gap-3">
                  <h2 className="font-display text-2xl font-bold text-[#0B1F4A]">
                    {lang === 'as' ? 'প্ৰৱেশ-পত্ৰ' : 'Admit Card'}
                  </h2>
                  {admitCard?.published && (
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="btn-pro btn-pro-gold px-4 py-2 text-sm"
                    >
                      <Download className="w-4 h-4" />
                      <span>{lang === 'as' ? 'ডাউনলোড / প্ৰিণ্ট' : 'Download / Print'}</span>
                    </button>
                  )}
                </div>
                {!admitCard?.published ? (
                  <EmptyPublishedState
                    lang={lang}
                    title={lang === 'as' ? 'প্ৰৱেশ-পত্ৰ প্ৰকাশ হোৱা নাই' : 'Admit Card Not Published'}
                  />
                ) : (
                  <div className="receipt-a4-sheet space-y-4 print:text-[10pt]">
                    <div className="border-b-2 border-[#0B1F4A] pb-3 text-center">
                      <h3 className="font-display text-lg font-extrabold text-[#0B1F4A]">
                        {letterheadTitle}
                      </h3>
                      <p className="text-sm font-semibold">{admitCard.examTitle}</p>
                    </div>
                    <p className="text-sm">
                      {lang === 'as' ? 'শিক্ষাৰ্থী:' : 'Student:'}{' '}
                      <strong>{session.studentName}</strong> ·{' '}
                      {lang === 'as' ? 'ৰোল:' : 'Roll:'}{' '}
                      <strong className="font-mono-tabular">{admitCard.rollNo}</strong>
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* RESULT */}
            {section === 'result' && (
              <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
                <h2 className="font-display text-2xl font-bold text-[#0B1F4A]">
                  {lang === 'as' ? 'ফলাফল' : 'Exam Result'}
                </h2>
                {!result?.published ? (
                  <EmptyPublishedState
                    lang={lang}
                    title={lang === 'as' ? 'ফলাফল প্ৰকাশ হোৱা নাই' : 'Result Not Published'}
                  />
                ) : (
                  <div className="space-y-4">
                    <p className="text-sm font-semibold text-[#0B1F4A]">
                      {result.examTitle} · {lang === 'as' ? 'সৰ্বমুঠ:' : 'Overall:'}{' '}
                      {result.percentage}% ({result.overallGrade})
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* MARKSHEET (A4 Print Portrait) */}
            {section === 'marksheet' && (
              <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5 print:border-0 print:p-0">
                <div className="no-print flex items-center justify-between gap-3">
                  <h2 className="font-display text-2xl font-bold text-[#0B1F4A]">
                    {lang === 'as' ? 'নম্বৰপত্ৰ' : 'Marksheet'}
                  </h2>
                  {marksheet?.published && (
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="btn-pro btn-pro-gold px-4 py-2 text-sm"
                    >
                      <Printer className="w-4 h-4" />
                      <span>{lang === 'as' ? 'A4 নম্বৰপত্ৰ প্ৰিণ্ট কৰক' : 'Print A4 Marksheet'}</span>
                    </button>
                  )}
                </div>
                {!marksheet?.published ? (
                  <EmptyPublishedState
                    lang={lang}
                    title={lang === 'as' ? 'নম্বৰপত্ৰ প্ৰকাশ হোৱা নাই' : 'Marksheet Not Published'}
                  />
                ) : (
                  <article className="receipt-a4-sheet space-y-4 print:text-[10pt]">
                    <header className="border-b-2 border-[#0B1F4A] pb-3 text-center">
                      <h3 className="font-display text-lg font-extrabold text-[#0B1F4A]">
                        {letterheadTitle}
                      </h3>
                      <p className="text-xs print:text-[9pt] text-slate-600">
                        {config?.addressEn}
                      </p>
                      <p className="text-sm font-bold mt-1 uppercase">
                        Statement of Marks — {marksheet.examTitle}
                      </p>
                    </header>
                    <table className="w-full border-collapse border border-slate-300 text-xs print:text-[9.5pt]">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-300 px-3 py-2 text-left">
                            Subject
                          </th>
                          <th className="border border-slate-300 px-3 py-2 text-right">
                            Max
                          </th>
                          <th className="border border-slate-300 px-3 py-2 text-right">
                            Obtained
                          </th>
                          <th className="border border-slate-300 px-3 py-2 text-center">
                            Grade
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {(marksheet.subjects || []).map((row) => (
                          <tr key={row.subject}>
                            <td className="border border-slate-300 px-3 py-2">
                              {row.subject}
                            </td>
                            <td className="border border-slate-300 px-3 py-2 text-right font-mono-tabular">
                              {row.maxMarks}
                            </td>
                            <td className="border border-slate-300 px-3 py-2 text-right font-mono-tabular font-semibold">
                              {row.obtainedMarks}
                            </td>
                            <td className="border border-slate-300 px-3 py-2 text-center">
                              {row.grade}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </article>
                )}
              </section>
            )}

            {/* NOTICES */}
            {section === 'notices' && (
              <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
                <h2 className="font-display text-2xl font-bold text-[#0B1F4A]">
                  {lang === 'as' ? 'জাননীসমূহ' : 'Student Notices'}
                </h2>
                {notices.length === 0 ? (
                  <EmptyPublishedState
                    lang={lang}
                    title={lang === 'as' ? 'এতিয়ালৈকে কোনো জাননী নাই' : 'No Notices Yet'}
                  />
                ) : (
                  <ul className="space-y-3">
                    {notices.map((n) => (
                      <li
                        key={n.id}
                        className="rounded-xl border border-slate-200 bg-[#F8FAFE] p-4 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wide text-[#9A7A16]">
                            {n.category}
                          </span>
                          <span className="font-mono-tabular text-xs text-slate-500">
                            {n.date}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#0B1F4A]">
                          {lang === 'as' ? n.titleAs : n.titleEn}
                        </h3>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {lang === 'as' ? n.bodyAs : n.bodyEn}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* CHANGE PASSWORD */}
            {section === 'changePassword' && (
              <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5 max-w-xl">
                <h2 className="font-display text-2xl font-bold text-[#0B1F4A]">
                  {lang === 'as' ? 'পাছৱৰ্ড সলনি কৰক' : 'Change Password'}
                </h2>
                {pwMessage && (
                  <div
                    className={`rounded-xl px-4 py-3 text-sm flex items-center gap-2 border ${
                      pwMessage.isError
                        ? 'bg-red-50 border-red-200 text-red-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                    role="status"
                  >
                    {pwMessage.isError ? (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    )}
                    <span>{pwMessage.text}</span>
                  </div>
                )}
                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div>
                      <label
                        htmlFor="pw-current"
                        className="block text-sm font-semibold text-[#0B1F4A] mb-1"
                      >
                        {lang === 'as' ? 'বৰ্তমানৰ পাছৱৰ্ড *' : 'Current Password *'}
                      </label>
                      <input
                        id="pw-current"
                        type="password"
                        required
                        value={currentPw}
                        onChange={(e) => setCurrentPw(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pw-new"
                        className="block text-sm font-semibold text-[#0B1F4A] mb-1"
                      >
                        {lang === 'as'
                          ? 'নতুন পাছৱৰ্ড (কমপক্ষে ৮ টা আখৰ) *'
                          : 'New Password (min 8 characters) *'}
                      </label>
                      <input
                        id="pw-new"
                        type="password"
                        required
                        minLength={8}
                        value={newPw}
                        onChange={(e) => setNewPw(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pw-confirm"
                        className="block text-sm font-semibold text-[#0B1F4A] mb-1"
                      >
                        {lang === 'as' ? 'নতুন পাছৱৰ্ড নিশ্চিত কৰক *' : 'Confirm New Password *'}
                      </label>
                      <input
                        id="pw-confirm"
                        type="password"
                        required
                        minLength={8}
                        value={confirmPw}
                        onChange={(e) => setConfirmPw(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={pwBusy}
                      className="btn-pro btn-pro-gold px-6 py-2.5 text-sm font-bold disabled:opacity-60"
                    >
                      {pwBusy
                        ? lang === 'as'
                          ? 'আপডেট হৈ আছে...'
                          : 'Updating...'
                        : lang === 'as'
                          ? 'পাছৱৰ্ড আপডেট কৰক'
                          : 'Update Password'}
                    </button>
                </form>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
