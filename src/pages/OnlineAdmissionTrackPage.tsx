import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileCheck2,
  PauseCircle,
  Printer,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PrintableAdmissionForm } from '../components/PrintableAdmissionForm';
import {
  getAdmissionConfig,
  getApplicationForPrint,
  normalizeAdmissionClassName,
  trackApplication,
  type AdmissionConfig,
  type SubmittedApplication,
  type TrackApplicationResult,
} from '../services/api';

function formatDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function OnlineAdmissionTrackPage() {
  const { lang, navigate, routeSearch } = useApp();
  const [applicationNo, setApplicationNo] = useState(() => {
    if (typeof window === 'undefined') return '';
    return (
      new URLSearchParams(window.location.search).get('appNo')?.trim().toUpperCase() || ''
    );
  });
  const [mobile, setMobile] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackApplicationResult | null>(null);
  const [verifiedLookup, setVerifiedLookup] = useState<{
    applicationNo: string;
    mobile: string;
  } | null>(null);

  const [printingLoading, setPrintingLoading] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);
  const [printRecord, setPrintRecord] = useState<SubmittedApplication | null>(null);
  const [printConfig, setPrintConfig] = useState<AdmissionConfig | null>(null);
  const [pendingPrint, setPendingPrint] = useState(false);

  useEffect(() => {
    const rawSearch =
      routeSearch || (typeof window !== 'undefined' ? window.location.search : '');
    const prefill = new URLSearchParams(rawSearch).get('appNo')?.trim().toUpperCase();
    if (prefill) {
      setApplicationNo(prefill);
    }
  }, [routeSearch]);

  useEffect(() => {
    if (!pendingPrint || !printRecord || !printConfig) return;
    setPendingPrint(false);
    const id = window.setTimeout(() => window.print(), 80);
    return () => window.clearTimeout(id);
  }, [pendingPrint, printRecord, printConfig]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setVerifiedLookup(null);
    setPrintRecord(null);
    setPrintError(null);

    const cleanApp = applicationNo.trim().toUpperCase();
    const cleanMob = mobile.replace(/\D/g, '').slice(0, 10);

    if (!cleanApp) {
      setError(
        lang === 'as'
          ? 'অনুগ্ৰহ কৰি আবেদন নম্বৰ লিখক।'
          : 'Please enter your Application No.'
      );
      return;
    }
    if (cleanMob.length !== 10) {
      setError(
        lang === 'as'
          ? 'অনুগ্ৰহ কৰি পঞ্জীয়নভুক্ত ১০টা সংখ্যাৰ ম’বাইল নম্বৰ লিখক।'
          : 'Please enter a valid 10-digit registered mobile number.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await trackApplication({
        applicationNo: cleanApp,
        mobile: cleanMob,
      });
      setResult(res);
      if (res.found) {
        setVerifiedLookup({ applicationNo: cleanApp, mobile: cleanMob });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'আবেদনৰ অৱস্থা পৰীক্ষা কৰিব পৰা নগ’ল।'
            : 'Unable to check application status.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePrintAdmissionForm = async () => {
    if (!verifiedLookup || !result?.found || result.status === 'Rejected') return;
    setPrintError(null);

    if (
      printRecord &&
      printConfig &&
      printRecord.applicationNo.toUpperCase() === verifiedLookup.applicationNo.toUpperCase()
    ) {
      window.print();
      return;
    }

    setPrintingLoading(true);
    try {
      const [printRes, cfg] = await Promise.all([
        getApplicationForPrint({
          applicationNo: verifiedLookup.applicationNo,
          mobile: verifiedLookup.mobile,
        }),
        printConfig ? Promise.resolve(printConfig) : getAdmissionConfig(),
      ]);

      if (!printRes.found || !printRes.application) {
        setPrintError(
          printRes.message ||
            (lang === 'as' ? 'কোনো আবেদন পোৱা নগ’ল।' : 'No application found')
        );
        return;
      }

      if (printRes.application.status === 'Rejected') {
        setPrintError(
          lang === 'as'
            ? 'প্ৰত্যাখ্যান হোৱা আবেদনৰ বাবে ফৰ্ম প্ৰিণ্ট উপলব্ধ নহয়।'
            : 'Admission form printing is unavailable for rejected applications.'
        );
        return;
      }

      setPrintConfig(cfg);
      setPrintRecord(printRes.application);
      setPendingPrint(true);
    } catch (err) {
      setPrintError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'প্ৰিণ্টৰ বাবে নামভৰ্তি ফৰ্ম লোড কৰিব পৰা নগ’ল।'
            : 'Unable to load admission form for printing.'
      );
    } finally {
      setPrintingLoading(false);
    }
  };

  const canPrintForm = Boolean(result && result.found && result.status !== 'Rejected');

  return (
    <div className="bg-[#F4F7FB] min-h-screen py-10 sm:py-14 print:bg-white print:py-0 text-[15px]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6 print:max-w-none print:px-0 print:space-y-0">
        {/* Lookup + Status Wrapper hidden during A4 Form Print when printable sheet is active */}
        <div className={`${printRecord && printConfig ? 'no-print ' : ''}max-w-3xl mx-auto space-y-6`}>
          <div className="no-print flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate('/admission')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B1F4A] hover:underline"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{lang === 'as' ? 'নামভৰ্তি পৃষ্ঠালৈ উভতি যাওক' : 'Back to Admission'}</span>
            </button>
          </div>

          {/* Lookup Card */}
          <section className="card-gradient-static card-theme-navy bg-white p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4A]">
                {lang === 'as' ? 'আবেদনৰ অৱস্থা চাওক' : 'Track Admission Application'}
              </h1>
              <p className="text-sm text-slate-600">
                {lang === 'as'
                  ? 'আপোনাৰ আবেদন নম্বৰ আৰু পঞ্জীয়নভুক্ত ম’বাইল নম্বৰ লিখক।'
                  : 'Enter your Application No. and registered 10-digit mobile number to check your status.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="track-app-no"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'আবেদন নম্বৰ *' : 'Application No. *'}
                  </label>
                  <input
                    id="track-app-no"
                    type="text"
                    required
                    value={applicationNo}
                    onChange={(e) => setApplicationNo(e.target.value.toUpperCase())}
                    placeholder={lang === 'as' ? 'যেনে: OA-2026-0001' : 'e.g. OA-2026-0001'}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base font-mono-tabular uppercase focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="track-mobile"
                    className="block text-sm font-semibold text-[#0B1F4A] mb-1.5"
                  >
                    {lang === 'as' ? 'পঞ্জীয়নভুক্ত ম’বাইল *' : 'Registered Mobile *'}
                  </label>
                  <input
                    id="track-mobile"
                    type="tel"
                    inputMode="numeric"
                    required
                    maxLength={10}
                    value={mobile}
                    onChange={(e) =>
                      setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))
                    }
                    placeholder={lang === 'as' ? '১০টা সংখ্যাৰ ম’বাইল' : '10-digit mobile'}
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm sm:text-base font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
                  />
                </div>
              </div>

              {error && (
                <div
                  className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-start gap-2"
                  role="alert"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-pro btn-pro-gold px-6 py-3 text-sm sm:text-base font-bold disabled:opacity-60"
              >
                <Search className="w-4 h-4" />
                <span>
                  {loading
                    ? lang === 'as'
                      ? 'সন্ধান কৰা হৈছে...'
                      : 'Checking Status...'
                    : lang === 'as'
                      ? 'অৱস্থা চাওক'
                      : 'Check Status'}
                </span>
              </button>
            </form>
          </section>

          {/* Generic Not Found State */}
          {result && !result.found && (
            <div
              className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-center space-y-2"
              role="status"
            >
              <AlertCircle className="w-8 h-8 text-slate-400 mx-auto" />
              <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
                {lang === 'as' ? 'কোনো আবেদন পোৱা নগ’ল' : 'No application found'}
              </h2>
              <p className="text-sm text-slate-600">
                {lang === 'as'
                  ? 'অনুগ্ৰহ কৰি আবেদন নম্বৰ আৰু ম’বাইল নম্বৰ পুনৰ পৰীক্ষা কৰক।'
                  : 'Please verify your Application No. and registered mobile number and try again.'}
              </p>
            </div>
          )}

          {/* Found Result */}
          {result && result.found && (
            <section
              className="card-gradient-static card-theme-gold bg-white p-6 sm:p-8 space-y-6"
              aria-live="polite"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="space-y-1">
                  <p className="font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#9A7A16]">
                    {result.applicationNo}
                    {result.session
                      ? ` · ${lang === 'as' ? 'শিক্ষাবৰ্ষ' : 'Session'} ${result.session}`
                      : ''}
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F4A]">
                    {result.studentName}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {lang === 'as' ? 'আবেদন কৰা শ্ৰেণী: ' : 'Applied Class: '}
                    <strong className="text-[#0B1F4A]">
                      {normalizeAdmissionClassName(result.appliedClass)}
                      {result.stream ? ` (${result.stream})` : ''}
                    </strong>
                  </p>
                </div>
                <span
                  className={`self-start sm:self-center px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide border ${
                    result.status === 'Approved'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : result.status === 'Rejected'
                        ? 'bg-red-100 text-red-800 border-red-300'
                        : result.status === 'On Hold'
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : result.status === 'Under Review'
                            ? 'bg-blue-100 text-blue-800 border-blue-300'
                            : 'bg-slate-100 text-slate-800 border-slate-300'
                  }`}
                >
                  {lang === 'as'
                    ? result.status === 'Approved'
                      ? 'অনুমোদিত'
                      : result.status === 'Rejected'
                        ? 'প্ৰত্যাখ্যান'
                        : result.status === 'On Hold'
                          ? 'স্থগিত'
                          : result.status === 'Under Review'
                            ? 'পৰ্যালোচনাধীন'
                            : 'দাখিল কৰা হৈছে'
                    : result.status}
                </span>
              </div>

              {/* Status Timeline */}
              {result.timeline && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#0B1F4A]">
                    {lang === 'as' ? 'আবেদনৰ অগ্ৰগতি' : 'Application Timeline'}
                  </h3>
                  <ol className="space-y-3">
                    {result.timeline.map((step) => {
                      const isReject = step.outcome === 'Rejected';
                      const isHold = step.outcome === 'On Hold';
                      const isApproved = step.outcome === 'Approved';
                      return (
                        <li
                          key={step.key}
                          className={`rounded-xl border p-4 flex items-center justify-between gap-3 ${
                            isReject
                              ? 'bg-red-50 border-red-200'
                              : isHold
                                ? 'bg-amber-50 border-amber-200'
                                : isApproved || step.completed
                                  ? 'bg-emerald-50/70 border-emerald-200'
                                  : step.active
                                    ? 'bg-blue-50/70 border-blue-200'
                                    : 'bg-slate-50 border-slate-200 text-slate-500'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            {isReject ? (
                              <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                            ) : isHold ? (
                              <PauseCircle className="w-5 h-5 text-amber-700 shrink-0" />
                            ) : isApproved || step.completed ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                            ) : step.active ? (
                              <Clock className="w-5 h-5 text-blue-700 shrink-0" />
                            ) : (
                              <FileCheck2 className="w-5 h-5 text-slate-400 shrink-0" />
                            )}
                            <span className="text-sm font-semibold text-[#0B1F4A]">
                              {lang === 'as' ? step.labelAs : step.labelEn}
                            </span>
                          </div>
                          {step.date && (
                            <span className="font-mono-tabular text-xs text-slate-600">
                              {formatDate(step.date)}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {/* Approved Details */}
              {result.status === 'Approved' && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-4 space-y-1.5 text-sm text-emerald-950">
                  <p className="font-bold">
                    {lang === 'as' ? 'নামভৰ্তি অনুমোদিত হৈছে' : 'Admission Approved'}
                  </p>
                  <p>
                    {lang === 'as' ? 'শ্ৰেণী: ' : 'Class: '}
                    <strong>{normalizeAdmissionClassName(result.approvedClass || result.appliedClass)}</strong>
                    {result.approvedSection
                      ? ` · ${lang === 'as' ? 'শাখা' : 'Section'}: ${result.approvedSection}`
                      : ''}
                  </p>
                  {result.approvedAdmissionNo && (
                    <p>
                      {lang === 'as' ? 'নামভৰ্তি নম্বৰ: ' : 'Admission No.: '}
                      <strong className="font-mono-tabular">
                        {result.approvedAdmissionNo}
                      </strong>
                    </p>
                  )}
                </div>
              )}

              {/* Rejection Reason (Print button is hidden for Rejected status) */}
              {result.status === 'Rejected' && result.rejectReason && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-900">
                  <p className="font-bold">
                    {lang === 'as' ? 'প্ৰত্যাখ্যানৰ কাৰণ:' : 'Reason for Rejection:'}
                  </p>
                  <p className="mt-1">{result.rejectReason}</p>
                </div>
              )}

              {/* On Hold Note */}
              {result.status === 'On Hold' && result.holdNote && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
                  <p className="font-bold">{lang === 'as' ? 'টোকা:' : 'School Note:'}</p>
                  <p className="mt-1">{result.holdNote}</p>
                </div>
              )}

              {/* Print Admission Form Button (Only when status is NOT Rejected) */}
              {canPrintForm && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={printingLoading}
                    onClick={handlePrintAdmissionForm}
                    className="btn-pro btn-pro-navy px-5 py-2.5 text-sm sm:text-base font-bold disabled:opacity-60"
                  >
                    <Printer className="w-4 h-4" />
                    <span>
                      {printingLoading
                        ? lang === 'as'
                          ? 'ফৰ্ম সাজু কৰা হৈছে...'
                          : 'Preparing Form...'
                        : lang === 'as'
                          ? 'নামভৰ্তি ফৰ্ম প্ৰিণ্ট কৰক'
                          : 'Print Admission Form'}
                    </span>
                  </button>
                </div>
              )}

              {printError && (
                <div
                  className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-start gap-2"
                  role="alert"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{printError}</span>
                </div>
              )}

              {/* Next Step Banner */}
              <div className="rounded-xl bg-[#F4F7FB] border border-[#C9D6F2] px-4 py-3.5 text-sm font-medium text-[#0B1F4A]">
                {lang === 'as'
                  ? 'মূল নথিপত্ৰসহ বিদ্যালয়ৰ কাৰ্যালয়ত উপস্থিত হওক।'
                  : 'Visit school with original documents.'}
              </div>
            </section>
          )}
        </div>

        {/* Printable A4 Portrait Admission Application Form (appears only after valid non-rejected match & Print click) */}
        {canPrintForm && printRecord && printConfig && (
          <div className="space-y-3 print:space-y-0">
            <div className="no-print flex items-center justify-between gap-3 bg-white rounded-xl border border-slate-200 px-4 py-2.5">
              <p className="text-xs sm:text-sm font-semibold text-[#0B1F4A]">
                {lang === 'as'
                  ? 'এ-৪ প্ৰিণ্ট পৃষ্ঠাৰ পূৰ্বদৰ্শন'
                  : 'A4 Print Preview — Admission Application Form'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F4A] text-white px-3 py-1.5 text-xs font-bold hover:bg-[#163473]"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === 'as' ? 'প্ৰিণ্ট' : 'Print'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintRecord(null)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  aria-label={lang === 'as' ? 'প্ৰিণ্ট পূৰ্বদৰ্শন বন্ধ কৰক' : 'Close print preview'}
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{lang === 'as' ? 'বন্ধ কৰক' : 'Close'}</span>
                </button>
              </div>
            </div>

            <PrintableAdmissionForm config={printConfig} record={printRecord} />
          </div>
        )}
      </div>
    </div>
  );
}
