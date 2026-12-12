import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  FileBadge2,
  FileCheck2,
  Info,
  LogOut,
  Printer,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePageMeta } from '../components/PageMetaAndBreadcrumb';
import {
  CERTIFICATE_TYPES,
  getAdmissionConfig,
  getCertificateDownload,
  getCurrentStudentSession,
  getStudentProfile,
  isCertificateDownloadEligible,
  isStudentSessionIdleExpired,
  listMyCertificateRequests,
  requestCertificate,
  studentLogout,
  touchStudentSession,
  type AdmissionConfig,
  type CertificateRequestRecord,
  type CertificateRequestStatus,
  type CertificateType,
  type StudentProfileData,
  type StudentSession,
} from '../services/api';

const TYPE_LABELS_AS: Record<CertificateType, string> = {
  'Transfer Certificate': 'বদলি প্ৰমাণপত্ৰ',
  Bonafide: 'ব’নাফাইড প্ৰমাণপত্ৰ',
  Character: 'চৰিত্ৰ প্ৰমাণপত্ৰ',
  'ID Card duplicate': 'ডুপ্লিকেট পৰিচয়-পত্ৰ',
};

const STATUS_BADGE_STYLES: Record<
  CertificateRequestStatus,
  { bg: string; text: string; border: string; labelAs: string; icon: React.ComponentType<{ className?: string }> }
> = {
  Pending: {
    bg: 'bg-amber-50',
    text: 'text-amber-900',
    border: 'border-amber-300',
    labelAs: 'বিচাৰাধীন',
    icon: Clock,
  },
  Approved: {
    bg: 'bg-blue-50',
    text: 'text-blue-900',
    border: 'border-blue-300',
    labelAs: 'অনুমোদিত',
    icon: CheckCircle2,
  },
  Rejected: {
    bg: 'bg-red-50',
    text: 'text-red-900',
    border: 'border-red-300',
    labelAs: 'নাকচ',
    icon: XCircle,
  },
  Issued: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-900',
    border: 'border-emerald-300',
    labelAs: 'জাৰি কৰা হৈছে',
    icon: FileCheck2,
  },
};

function formatReadableDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso || '—';
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function buildLetterheadTitle(config: AdmissionConfig | null): string {
  if (!config) return '';
  const base = config.schoolNameEn.trim();
  const suffix = (config.schoolPlaceSuffix || ', PAGLAHAT').trim();
  if (base.toUpperCase().includes('PAGLAHAT')) {
    return base.toUpperCase();
  }
  return `${base.toUpperCase()}${suffix.startsWith(',') ? suffix.toUpperCase() : `, ${suffix.toUpperCase()}`}`;
}

function RequestListSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading certificate requests">
      {[1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-slate-200 bg-[#F4F7FB] p-5 space-y-3 animate-pulse"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="h-5 w-48 rounded bg-slate-200" />
            <div className="h-6 w-24 rounded-full bg-slate-200" />
          </div>
          <div className="h-4 w-3/4 rounded bg-slate-200" />
          <div className="flex gap-3 pt-1">
            <div className="h-9 w-40 rounded-xl bg-slate-200" />
            <div className="h-9 w-32 rounded-xl bg-slate-200" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function StudentCertificatesPage() {
  const { lang, navigate } = useApp();
  const [session, setSession] = useState<StudentSession | null>(() =>
    getCurrentStudentSession()
  );

  const [config, setConfig] = useState<AdmissionConfig | null>(null);
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [requests, setRequests] = useState<CertificateRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Apply form state
  const [certType, setCertType] = useState<CertificateType>('Bonafide');
  const [purpose, setPurpose] = useState('');
  const [copies, setCopies] = useState<number>(1);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<CertificateRequestRecord | null>(null);

  // Download state
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // Print acknowledgement preview state
  const [printRecord, setPrintRecord] = useState<CertificateRequestRecord | null>(null);

  const lastTouchRef = useRef<number>(Date.now());

  usePageMeta(
    lang === 'as'
      ? config
        ? `প্ৰমাণপত্ৰ — ছাত্ৰ পৰ্টেল | ${config.schoolNameAs || config.schoolNameEn}`
        : 'প্ৰমাণপত্ৰ — ছাত্ৰ পৰ্টেল'
      : config
        ? `Certificates — Student Portal | ${config.schoolNameEn}`
        : 'Certificates — Student Portal',
    lang === 'as'
      ? 'ছাত্ৰ পৰ্টেলত বিদ্যালয়ৰ প্ৰমাণপত্ৰৰ বাবে আবেদন কৰক আৰু আবেদনৰ স্থিতি চাওক।'
      : 'Apply for school certificates (Transfer Certificate, Bonafide, Character, ID Card duplicate) and track request status in the Student Portal.'
  );

  const handleLogout = useCallback(
    async (idle = false) => {
      try {
        await studentLogout();
      } catch {
        // Ignore logout errors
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

  // 30-minute idle auto-logout watcher + activity touch (unchanged behaviour)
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
    setLoadError(null);
    try {
      const [cfg, prof, list] = await Promise.all([
        getAdmissionConfig(),
        getStudentProfile(),
        listMyCertificateRequests(),
      ]);
      setConfig(cfg);
      setProfile(prof);
      setRequests(list);
    } catch (err) {
      const code = (err as Error & { code?: string })?.code;
      if (code === 'UNAUTHORIZED') {
        void handleLogout(true);
        return;
      }
      setLoadError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'এই মুহূৰ্তত প্ৰমাণপত্ৰৰ আবেদনসমূহ লোড কৰিব পৰা নগ’ল। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।'
            : 'Unable to load certificate requests right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [handleLogout, lang]);

  useEffect(() => {
    if (!session) return;
    void loadData();
  }, [session, loadData]);

  // Close print preview modal on Escape
  useEffect(() => {
    if (!printRecord) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPrintRecord(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [printRecord]);

  const pendingByType = useMemo(() => {
    const map = new Map<CertificateType, CertificateRequestRecord>();
    for (const r of requests) {
      if (r.status === 'Pending') {
        map.set(r.type, r);
      }
    }
    return map;
  }, [requests]);

  const activePendingForSelected = pendingByType.get(certType) || null;

  if (!session) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmittedRecord(null);

    if (activePendingForSelected) {
      setFormError(
        lang === 'as'
          ? `আপোনাৰ ${TYPE_LABELS_AS[certType]} ৰ বাবে ইতিমধ্যে এটা বিচাৰাধীন আবেদন (${activePendingForSelected.requestNo}) আছে।`
          : `You already have a pending request (${activePendingForSelected.requestNo}) for ${certType}. Duplicate pending requests of the same type are not allowed.`
      );
      return;
    }

    if (purpose.trim().length < 3) {
      setFormError(
        lang === 'as'
          ? 'অনুগ্ৰহ কৰি প্ৰমাণপত্ৰৰ উদ্দেশ্য লিখক (কমপক্ষে ৩ টা আখৰ)।'
          : 'Please enter the purpose for this certificate (at least 3 characters).'
      );
      return;
    }

    if (!confirmed) {
      setFormError(
        lang === 'as'
          ? 'আবেদন দাখিল কৰাৰ আগতে নিশ্চিতকৰণ বাকচত টিক দিয়ক।'
          : 'Please tick the confirmation checkbox before submitting.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await requestCertificate({
        type: certType,
        purpose: purpose.trim(),
        copies,
        confirmed,
      });
      setRequests((prev) => [created, ...prev]);
      setSubmittedRecord(created);
      setPurpose('');
      setCopies(1);
      setConfirmed(false);
    } catch (err) {
      const code = (err as Error & { code?: string })?.code;
      if (code === 'UNAUTHORIZED') {
        void handleLogout(true);
        return;
      }
      setFormError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'প্ৰমাণপত্ৰৰ আবেদন দাখিল কৰিব পৰা নগ’ল।'
            : 'Unable to submit certificate request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async (req: CertificateRequestRecord) => {
    setDownloadError(null);
    setDownloadingId(req.id);
    try {
      const result = await getCertificateDownload(req.id);
      const anchor = document.createElement('a');
      anchor.href = result.dataUrl;
      anchor.download = result.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch (err) {
      const code = (err as Error & { code?: string })?.code;
      if (code === 'UNAUTHORIZED') {
        void handleLogout(true);
        return;
      }
      setDownloadError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'প্ৰমাণপত্ৰ PDF ডাউনলোড কৰিব পৰা নগ’ল।'
            : 'Unable to download certificate PDF.'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const letterheadTitle = buildLetterheadTitle(config);

  return (
    <div className="bg-[#F4F7FB] min-h-screen py-8 sm:py-10 print:bg-white print:py-0 text-[15px]">
      {/* Screen-only Portal Workspace */}
      <div
        className={`max-w-6xl mx-auto px-4 sm:px-6 space-y-6 ${
          printRecord ? 'no-print' : ''
        }`}
      >
        {/* Breadcrumb / Back Navigation */}
        <nav
          aria-label="Breadcrumb"
          className="no-print flex flex-wrap items-center justify-between gap-3 text-sm"
        >
          <button
            type="button"
            onClick={() => navigate('/student/dashboard')}
            className="inline-flex items-center gap-2 font-semibold text-[#0B1F4A] hover:underline focus:outline-none focus:ring-2 focus:ring-[#C9A227] rounded-lg px-1 py-0.5"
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
              {lang === 'as' ? 'প্ৰমাণপত্ৰ' : 'Certificates'}
            </li>
          </ol>
        </nav>

        {/* Student Header Bar */}
        <header className="no-print card-gradient-static card-theme-navy bg-[#0B1F4A] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src={session.photoUrl}
              alt={session.studentName}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover bg-white border-2 border-[#C9A227] shrink-0"
            />
            <div className="min-w-0">
              <p className="font-mono-tabular text-sm font-bold uppercase tracking-wider text-[#E2BB4B] truncate">
                {session.admissionNo} · {lang === 'as' ? 'শিক্ষাবৰ্ষ' : 'Session'} {session.session}
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
                <FileBadge2 className="w-6 h-6 text-[#E2BB4B] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {lang === 'as' ? 'প্ৰমাণপত্ৰ আবেদন আৰু তালিকা' : 'Certificates'}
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

        {loadError && (
          <div
            className="no-print rounded-2xl bg-red-50 border border-red-200 p-4 sm:p-5 text-sm text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            role="alert"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-red-300 text-sm font-semibold text-red-900 hover:bg-red-100 transition-colors"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'as' ? 'পুনৰ চেষ্টা কৰক' : 'Retry'}</span>
            </button>
          </div>
        )}

        {/* Main 2-column responsive layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Apply for Certificate Form */}
          <section
            aria-labelledby="apply-cert-heading"
            className="lg:col-span-5 bg-white rounded-2xl border border-[#C9D6F2] shadow-xs overflow-hidden"
          >
            <div className="h-[3px] bg-gradient-to-r from-[#0B1F4A] via-[#C9A227] to-[#0F766E]" />
            <div className="p-5 sm:p-6 space-y-5">
              <div>
                <h2
                  id="apply-cert-heading"
                  className="font-display text-xl font-bold text-[#0B1F4A]"
                >
                  {lang === 'as' ? 'প্ৰমাণপত্ৰৰ বাবে আবেদন কৰক' : 'Apply for Certificate'}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  {lang === 'as'
                    ? 'তলৰ প্ৰপত্ৰ পূৰণ কৰি অনলাইন অনুৰোধ দাখিল কৰক।'
                    : 'Submit a new certificate request for school office verification.'}
                </p>
              </div>

              {/* Mandatory Office Collection & TC Fee Clearance Note */}
              <div
                className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3.5 flex items-start gap-3 text-sm text-amber-950"
                role="note"
              >
                <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  {lang === 'as'
                    ? 'অনুমোদনৰ পাছত বিদ্যালয়ৰ কাৰ্যালয়ৰ পৰা প্ৰিণ্ট কৰা প্ৰমাণপত্ৰ সংগ্ৰহ কৰিব লাগিব; বদলি প্ৰমাণপত্ৰ (TC) ৰ বাবে মাচুল পৰিশোধৰ ক্লিয়াৰেন্স প্ৰয়োজন।'
                    : 'Collect the printed certificate from school office after approval; TC needs fee clearance.'}
                </p>
              </div>

              {submittedRecord && (
                <div
                  className="rounded-xl bg-emerald-50 border border-emerald-300 p-4 text-sm text-emerald-950 space-y-3"
                  role="status"
                  aria-live="polite"
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="space-y-1">
                      <p className="font-bold">
                        {lang === 'as'
                          ? 'আবেদন সফলতাৰে দাখিল কৰা হৈছে!'
                          : 'Certificate request submitted!'}
                      </p>
                      <p>
                        {lang === 'as' ? 'আবেদন নম্বৰ: ' : 'Request No.: '}
                        <strong className="font-mono-tabular">{submittedRecord.requestNo}</strong>
                        {' · '}
                        <span>{lang === 'as' ? 'অৱস্থা: বিচাৰাধীন' : 'Status: Pending'}</span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrintRecord(submittedRecord)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors"
                  >
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {lang === 'as'
                        ? 'স্বীকাৰপত্ৰ প্ৰিণ্ট কৰক (A4)'
                        : 'Print Acknowledgement (A4)'}
                    </span>
                  </button>
                </div>
              )}

              {formError && (
                <div
                  className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-900 flex items-start gap-2.5"
                  role="alert"
                >
                  <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
                {/* Certificate Type */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="cert-type"
                    className="block text-sm font-semibold text-[#0B1F4A]"
                  >
                    {lang === 'as' ? 'প্ৰমাণপত্ৰৰ প্ৰকাৰ' : 'Certificate Type'}{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="cert-type"
                    value={certType}
                    onChange={(e) => {
                      setCertType(e.target.value as CertificateType);
                      setFormError(null);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F4A] font-medium focus:outline-none focus:ring-2 focus:ring-[#C9A227] focus:border-[#C9A227]"
                  >
                    {CERTIFICATE_TYPES.map((typeOption) => {
                      const hasPending = pendingByType.has(typeOption);
                      const label = lang === 'as' ? TYPE_LABELS_AS[typeOption] : typeOption;
                      return (
                        <option key={typeOption} value={typeOption}>
                          {label}
                          {hasPending
                            ? lang === 'as'
                              ? ' — (বিচাৰাধীন আছে)'
                              : ' — (Pending request exists)'
                            : ''}
                        </option>
                      );
                    })}
                  </select>

                  {activePendingForSelected && (
                    <p
                      className="mt-1.5 rounded-lg bg-amber-50 border border-amber-300 px-3 py-2 text-sm text-amber-950 flex items-start gap-2"
                      role="status"
                    >
                      <AlertTriangle
                        className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>
                        {lang === 'as'
                          ? `এই প্ৰকাৰৰ বাবে এটা আবেদন (${activePendingForSelected.requestNo}) ইতিমধ্যে বিচাৰাধীন আছে। একে প্ৰকাৰৰ দুটা বিচাৰাধীন আবেদন কৰিব নোৱাৰি।`
                          : `A pending request (${activePendingForSelected.requestNo}) for ${certType} is already open. Wait for it to be processed before applying again.`}
                      </span>
                    </p>
                  )}

                  {certType === 'Transfer Certificate' && (
                    <p className="text-sm text-slate-600">
                      {lang === 'as'
                        ? 'টোকা: TC কেৱল বিদ্যালয়ৰ কাৰ্যালয়ৰ পৰাহে সংগ্ৰহ কৰিব পাৰি (মাচুল ক্লিয়াৰেন্স প্ৰয়োজন)।'
                        : 'Note: Transfer Certificate requires fee clearance and is issued only at the school office.'}
                    </p>
                  )}
                  {certType === 'ID Card duplicate' && (
                    <p className="text-sm text-slate-600">
                      {lang === 'as'
                        ? 'টোকা: ডুপ্লিকেট পৰিচয়-পত্ৰ বিদ্যালয়ৰ কাৰ্যালয়ৰ পৰা সংগ্ৰহ কৰিব লাগিব।'
                        : 'Note: Duplicate ID Cards are printed and handed over at the school office.'}
                    </p>
                  )}
                </div>

                {/* Purpose */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="cert-purpose"
                      className="block text-sm font-semibold text-[#0B1F4A]"
                    >
                      {lang === 'as' ? 'উদ্দেশ্য' : 'Purpose'}{' '}
                      <span className="text-red-600">*</span>
                    </label>
                    <span className="text-sm text-slate-500 font-mono-tabular">
                      {purpose.length}/300
                    </span>
                  </div>
                  <textarea
                    id="cert-purpose"
                    rows={3}
                    maxLength={300}
                    required
                    value={purpose}
                    onChange={(e) => {
                      setPurpose(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder={
                      lang === 'as'
                        ? 'যেনে: বৃত্তি আবেদন, বেংক একাউণ্ট খোলা, নতুন বিদ্যালয়ত নামভৰ্তি...'
                        : 'e.g., Scholarship application, bank account opening, transfer to another school...'
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F4A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C9A227] focus:border-[#C9A227]"
                  />
                </div>

                {/* Number of Copies */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="cert-copies"
                    className="block text-sm font-semibold text-[#0B1F4A]"
                  >
                    {lang === 'as' ? 'প্ৰতিলিপিৰ সংখ্যা' : 'Number of Copies'}{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="cert-copies"
                    value={copies}
                    onChange={(e) => setCopies(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F4A] font-medium focus:outline-none focus:ring-2 focus:ring-[#C9A227] focus:border-[#C9A227]"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}{' '}
                        {n === 1
                          ? lang === 'as'
                            ? 'প্ৰতিলিপি'
                            : 'Copy'
                          : lang === 'as'
                            ? 'প্ৰতিলিপি'
                            : 'Copies'}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Confirmation Checkbox */}
                <label className="flex items-start gap-3 rounded-xl bg-[#F4F7FB] border border-slate-200 p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => {
                      setConfirmed(e.target.checked);
                      if (formError) setFormError(null);
                    }}
                    className="mt-1 h-4 w-4 rounded border-slate-400 text-[#0B1F4A] focus:ring-[#C9A227] shrink-0"
                  />
                  <span className="text-sm text-slate-700 leading-snug">
                    {lang === 'as'
                      ? 'মই নিশ্চিত কৰিছোঁ যে ওপৰোক্ত তথ্য শুদ্ধ, আৰু অনুমোদনৰ পাছত বিদ্যালয়ৰ কাৰ্যালয়ৰ পৰা প্ৰমাণপত্ৰ সংগ্ৰহ কৰিম (TC ৰ বাবে মাচুল ক্লিয়াৰেন্সসহ)।'
                      : 'I confirm that the details above are correct and I understand I must collect the printed certificate from the school office after approval (TC requires fee clearance).'}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting || loading || Boolean(activePendingForSelected)}
                  className="btn-pro btn-pro-gold w-full min-h-[46px] py-3 px-5 text-sm font-bold disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <FileBadge2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? lang === 'as'
                        ? 'দাখিল কৰা হৈছে...'
                        : 'Submitting...'
                      : lang === 'as'
                        ? 'আবেদন দাখিল কৰক'
                        : 'Submit Certificate Request'}
                  </span>
                </button>
              </form>
            </div>
          </section>

          {/* RIGHT: My Requests List */}
          <section
            aria-labelledby="my-requests-heading"
            className="lg:col-span-7 bg-white rounded-2xl border border-[#C9D6F2] shadow-xs overflow-hidden"
          >
            <div className="h-[3px] bg-gradient-to-r from-[#C9A227] via-[#0B1F4A] to-[#2563EB]" />
            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2
                    id="my-requests-heading"
                    className="font-display text-xl font-bold text-[#0B1F4A]"
                  >
                    {lang === 'as' ? 'মোৰ আবেদনসমূহ' : 'My Requests'}
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    {loading
                      ? lang === 'as'
                        ? 'তালিকা লোড হৈ আছে...'
                        : 'Loading your requests...'
                      : lang === 'as'
                        ? `মুঠ ${requests.length} টা আবেদন`
                        : `${requests.length} request${requests.length === 1 ? '' : 's'} found`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void loadData()}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0B1F4A] transition-colors disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{lang === 'as' ? 'ৰিফ্ৰেছ' : 'Refresh'}</span>
                </button>
              </div>

              {downloadError && (
                <div
                  className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-900 flex items-start justify-between gap-3"
                  role="alert"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle
                      className="w-5 h-5 text-red-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{downloadError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDownloadError(null)}
                    aria-label={lang === 'as' ? 'ত্ৰুটি বাৰ্তা বন্ধ কৰক' : 'Dismiss error'}
                    className="text-red-700 hover:text-red-900"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {loading ? (
                <RequestListSkeleton />
              ) : requests.length === 0 ? (
                <div className="rounded-2xl bg-[#F4F7FB] border border-dashed border-slate-300 p-10 text-center space-y-2">
                  <FileBadge2
                    className="w-10 h-10 text-slate-400 mx-auto"
                    aria-hidden="true"
                  />
                  <p className="font-display text-lg font-bold text-[#0B1F4A]">
                    {lang === 'as'
                      ? 'কোনো প্ৰমাণপত্ৰৰ আবেদন নাই'
                      : 'No certificate requests yet'}
                  </p>
                  <p className="text-sm text-slate-600 max-w-md mx-auto">
                    {lang === 'as'
                      ? 'বাওঁফালৰ প্ৰপত্ৰ ব্যৱহাৰ কৰি TC, ব’নাফাইড, চৰিত্ৰ বা ডুপ্লিকেট পৰিচয়-পত্ৰৰ বাবে আবেদন কৰক।'
                      : 'Use the Apply for Certificate form to request a Transfer Certificate, Bonafide, Character certificate, or duplicate ID Card.'}
                  </p>
                </div>
              ) : (
                <ul className="space-y-4">
                  {requests.map((req) => {
                    const statusStyle = STATUS_BADGE_STYLES[req.status];
                    const StatusIcon = statusStyle.icon;
                    const canDownload = isCertificateDownloadEligible(req);
                    const isDownloading = downloadingId === req.id;

                    return (
                      <li
                        key={req.id}
                        className="rounded-2xl border border-slate-200 hover:border-[#C9A227]/70 bg-[#F9FBFF] p-5 space-y-3.5 transition-colors"
                      >
                        {/* Header row: Type + Status badge */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-base sm:text-lg font-bold text-[#0B1F4A]">
                                {lang === 'as' ? TYPE_LABELS_AS[req.type] : req.type}
                              </h3>
                              {req.isSample && (
                                <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-xs font-semibold">
                                  {lang === 'as' ? 'নমুনা' : 'Sample'}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-slate-600 font-mono-tabular">
                              {req.requestNo} · {formatReadableDate(req.requestedAt)} ·{' '}
                              {req.copies}{' '}
                              {req.copies === 1
                                ? lang === 'as'
                                  ? 'প্ৰতিলিপি'
                                  : 'copy'
                                : lang === 'as'
                                  ? 'প্ৰতিলিপি'
                                  : 'copies'}
                            </p>
                          </div>

                          <span
                            className={`self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-sm font-bold shrink-0 ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                          >
                            <StatusIcon className="w-4 h-4" aria-hidden="true" />
                            <span>{lang === 'as' ? statusStyle.labelAs : req.status}</span>
                          </span>
                        </div>

                        {/* Purpose */}
                        <p className="text-sm text-slate-700 leading-relaxed">
                          <span className="font-semibold text-[#0B1F4A]">
                            {lang === 'as' ? 'উদ্দেশ্য: ' : 'Purpose: '}
                          </span>
                          {req.purpose}
                        </p>

                        {/* Issued Certificate Number */}
                        {req.status === 'Issued' && req.certificateNo && (
                          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-950 flex flex-wrap items-center justify-between gap-2">
                            <span>
                              {lang === 'as' ? 'প্ৰমাণপত্ৰ নম্বৰ: ' : 'Certificate No.: '}
                              <strong className="font-mono-tabular">{req.certificateNo}</strong>
                            </span>
                            <span className="text-emerald-800">
                              {lang === 'as' ? 'জাৰি তাৰিখ: ' : 'Issued: '}
                              {formatReadableDate(req.updatedAt)}
                            </span>
                          </div>
                        )}

                        {/* Reject Reason */}
                        {req.status === 'Rejected' && req.rejectReason && (
                          <div
                            className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-900"
                            role="note"
                          >
                            <strong className="font-semibold">
                              {lang === 'as' ? 'নাকচ হোৱাৰ কাৰণ: ' : 'Reject reason: '}
                            </strong>
                            {req.rejectReason}
                          </div>
                        )}

                        {/* Collect from school office message */}
                        {req.status !== 'Rejected' && (
                          <p className="text-sm text-slate-600 flex items-center gap-2">
                            <Info
                              className="w-4 h-4 text-[#0B1F4A] shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              {lang === 'as'
                                ? 'বিদ্যালয়ৰ কাৰ্যালয়ৰ পৰা সংগ্ৰহ কৰক'
                                : req.officeMessage || 'Collect from school office'}
                              {req.type === 'Transfer Certificate'
                                ? lang === 'as'
                                  ? ' (মাচুল ক্লিয়াৰেন্স প্ৰয়োজন)'
                                  : ' (fee clearance required)'
                                : ''}
                            </span>
                          </p>
                        )}

                        {/* Action Buttons */}
                        <div className="pt-1 flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setPrintRecord(req)}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#0B1F4A]/25 bg-white hover:bg-[#F4F7FB] text-sm font-semibold text-[#0B1F4A] transition-colors focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                          >
                            <Printer className="w-4 h-4" aria-hidden="true" />
                            <span>
                              {lang === 'as'
                                ? 'স্বীকাৰপত্ৰ প্ৰিণ্ট'
                                : 'Print Acknowledgement'}
                            </span>
                          </button>

                          {canDownload && (
                            <button
                              type="button"
                              onClick={() => void handleDownloadPdf(req)}
                              disabled={isDownloading}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B1F4A] hover:bg-[#071535] text-white text-sm font-semibold transition-colors disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                            >
                              <Download className="w-4 h-4" aria-hidden="true" />
                              <span>
                                {isDownloading
                                  ? lang === 'as'
                                    ? 'ডাউনলোড হৈ আছে...'
                                    : 'Preparing PDF...'
                                  : lang === 'as'
                                    ? 'PDF ডাউনলোড কৰক'
                                    : 'Download PDF'}
                              </span>
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* A4 Request Acknowledgement Print Preview / Print Sheet */}
      {printRecord && (
        <div
          className="fixed inset-0 z-50 bg-black/70 overflow-y-auto p-3 sm:p-6 print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ack-dialog-title"
        >
          <div className="max-w-[210mm] mx-auto space-y-4 print:max-w-none print:space-y-0">
            {/* Screen-only toolbar */}
            <div className="no-print bg-[#0B1F4A] text-white rounded-2xl px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xl">
              <h2 id="ack-dialog-title" className="font-display text-base sm:text-lg font-bold">
                {lang === 'as'
                  ? 'আবেদন স্বীকাৰপত্ৰ (A4 প্ৰিণ্ট ভিউ)'
                  : 'Request Acknowledgement (A4 Print View)'}
              </h2>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#B08A17] text-[#071535] text-sm font-bold transition-colors"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'as' ? 'প্ৰিণ্ট কৰক' : 'Print A4'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintRecord(null)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'as' ? 'বন্ধ কৰক' : 'Close'}</span>
                </button>
              </div>
            </div>

            {/* A4 Normal-Flow Letterhead Sheet (zero absolute overlap) */}
            <article className="bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 p-6 sm:p-10 print:rounded-none print:shadow-none print:border-0 print:p-6 space-y-6">
              {/* Official Letterhead */}
              <header className="border-b-2 border-[#0B1F4A] pb-4 flex items-center gap-4">
                {config?.logoUrl && (
                  <img
                    src={config.logoUrl}
                    alt={letterheadTitle || 'School crest'}
                    className="w-16 h-16 sm:w-20 sm:h-20 object-contain shrink-0"
                  />
                )}
                <div className="flex-1 text-center space-y-1 min-w-0">
                  <h1 className="font-display text-lg sm:text-2xl font-extrabold tracking-wide text-[#0B1F4A] leading-tight">
                    {letterheadTitle}
                  </h1>
                  {config?.addressEn && (
                    <p className="text-sm text-slate-700">{config.addressEn}</p>
                  )}
                  <p className="text-sm text-slate-600">
                    {config?.udiseCode ? `UDISE: ${config.udiseCode}` : ''}
                    {config?.udiseCode && config?.affiliationText ? ' · ' : ''}
                    {config?.affiliationText || ''}
                  </p>
                  {(config?.helpline.email || config?.helpline.phones?.[0]) && (
                    <p className="text-sm text-slate-600">
                      {config.helpline.email ? `Email: ${config.helpline.email}` : ''}
                      {config.helpline.email && config.helpline.phones?.[0] ? ' · ' : ''}
                      {config.helpline.phones?.[0]
                        ? `Phone: ${config.helpline.phones.join(', ')}`
                        : ''}
                    </p>
                  )}
                </div>
              </header>

              {/* Document Title & Reference Strip */}
              <div className="border-y border-[#C9A227] bg-[#F4F7FB] print:bg-slate-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="font-display text-base sm:text-lg font-bold uppercase tracking-wide text-[#0B1F4A]">
                  Certificate Request Acknowledgement
                </p>
                <p className="font-mono-tabular text-sm font-bold text-[#0B1F4A]">
                  Ref: {printRecord.requestNo}
                </p>
              </div>

              {/* Student Particulars Table */}
              <section className="space-y-2">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#0B1F4A] border-b border-slate-300 pb-1">
                  1. Student Particulars
                </h3>
                <table className="w-full border-collapse text-sm">
                  <tbody>
                    <tr className="border-b border-slate-200">
                      <th className="text-left font-semibold text-slate-600 py-2 pr-4 w-2/5">
                        Student Name
                      </th>
                      <td className="py-2 font-semibold text-[#0B1F4A]">
                        {profile?.studentName || session.studentName}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <th className="text-left font-semibold text-slate-600 py-2 pr-4">
                        Admission No.
                      </th>
                      <td className="py-2 font-mono-tabular font-semibold text-[#0B1F4A]">
                        {profile?.admissionNo || session.admissionNo}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <th className="text-left font-semibold text-slate-600 py-2 pr-4">
                        Class / Section / Roll No.
                      </th>
                      <td className="py-2 text-slate-800">
                        {profile?.className || session.className}
                        {(profile?.section || session.section)
                          ? ` (${profile?.section || session.section})`
                          : ''}{' '}
                        · Roll No. {profile?.rollNo || session.rollNo}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <th className="text-left font-semibold text-slate-600 py-2 pr-4">
                        Academic Session
                      </th>
                      <td className="py-2 text-slate-800">
                        {profile?.session || session.session}
                      </td>
                    </tr>
                    {profile?.fatherName && (
                      <tr className="border-b border-slate-200">
                        <th className="text-left font-semibold text-slate-600 py-2 pr-4">
                          Father’s / Guardian’s Name
                        </th>
                        <td className="py-2 text-slate-800">{profile.fatherName}</td>
                      </tr>
                    )}
                    {profile?.motherName && (
                      <tr className="border-b border-slate-200">
                        <th className="text-left font-semibold text-slate-600 py-2 pr-4">
                          Mother’s Name
                        </th>
                        <td className="py-2 text-slate-800">{profile.motherName}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </section>

              {/* Request Details Table */}
              <section className="space-y-2">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#0B1F4A] border-b border-slate-300 pb-1">
                  2. Certificate Request Details
                </h3>
                <table className="w-full border-collapse text-sm">
                  <tbody>
                    <tr className="border-b border-slate-200">
                      <th className="text-left font-semibold text-slate-600 py-2 pr-4 w-2/5">
                        Request Number
                      </th>
                      <td className="py-2 font-mono-tabular font-semibold text-[#0B1F4A]">
                        {printRecord.requestNo}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <th className="text-left font-semibold text-slate-600 py-2 pr-4">
                        Certificate Type
                      </th>
                      <td className="py-2 font-semibold text-[#0B1F4A]">{printRecord.type}</td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <th className="text-left font-semibold text-slate-600 py-2 pr-4">
                        Date of Request
                      </th>
                      <td className="py-2 text-slate-800">
                        {formatReadableDate(printRecord.requestedAt)}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <th className="text-left font-semibold text-slate-600 py-2 pr-4">
                        Number of Copies
                      </th>
                      <td className="py-2 text-slate-800">{printRecord.copies}</td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <th className="text-left font-semibold text-slate-600 py-2 pr-4">
                        Current Status
                      </th>
                      <td className="py-2 font-bold text-[#0B1F4A]">{printRecord.status}</td>
                    </tr>
                    {printRecord.certificateNo && (
                      <tr className="border-b border-slate-200">
                        <th className="text-left font-semibold text-slate-600 py-2 pr-4">
                          Issued Certificate No.
                        </th>
                        <td className="py-2 font-mono-tabular font-semibold text-[#0B1F4A]">
                          {printRecord.certificateNo}
                        </td>
                      </tr>
                    )}
                    <tr className="border-b border-slate-200">
                      <th className="text-left font-semibold text-slate-600 py-2 pr-4 align-top">
                        Stated Purpose
                      </th>
                      <td className="py-2 text-slate-800 whitespace-pre-line">
                        {printRecord.purpose}
                      </td>
                    </tr>
                    {printRecord.rejectReason && (
                      <tr className="border-b border-slate-200">
                        <th className="text-left font-semibold text-slate-600 py-2 pr-4 align-top">
                          Office Remarks
                        </th>
                        <td className="py-2 text-red-800">{printRecord.rejectReason}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </section>

              {/* Important Instructions */}
              <section className="rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm text-slate-800 space-y-1.5">
                <p className="font-bold text-[#0B1F4A]">Important Office Note:</p>
                <p>
                  Collect the printed certificate from school office after approval; TC needs fee
                  clearance. Please bring this acknowledgement slip and a valid student/guardian ID
                  during collection.
                </p>
              </section>

              {/* Normal-flow Signature Row (no overlap) */}
              <footer className="pt-10 grid grid-cols-2 gap-8 text-sm text-slate-700">
                <div className="space-y-2">
                  <div className="border-t border-slate-400 pt-2">
                    <p className="font-semibold text-[#0B1F4A]">
                      Signature of Student / Guardian
                    </p>
                    <p className="text-slate-600">Date: __________________</p>
                  </div>
                </div>
                <div className="space-y-2 text-right">
                  <div className="border-t border-slate-400 pt-2">
                    <p className="font-semibold text-[#0B1F4A]">
                      School Office Seal &amp; Signature
                    </p>
                    <p className="text-slate-600">Printed on {formatReadableDate(new Date().toISOString())}</p>
                  </div>
                </div>
              </footer>
            </article>
          </div>
        </div>
      )}
    </div>
  );
}
