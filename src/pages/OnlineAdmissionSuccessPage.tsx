import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Printer,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PrintableAdmissionForm } from '../components/PrintableAdmissionForm';
import {
  formatFeeUpdatedDate,
  formatIndianRupees,
  formatStructuredAddress,
  getAdmissionConfig,
  getSubmittedAcknowledgement,
  normalizeAdmissionClassName,
  type AdmissionConfig,
  type SubmittedApplication,
} from '../services/api';

function formatReadableDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function OnlineAdmissionSuccessPage() {
  const { lang, navigate, routeSearch } = useApp();
  const [config, setConfig] = useState<AdmissionConfig | null>(null);
  const [record, setRecord] = useState<SubmittedApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [printView, setPrintView] = useState<'acknowledgement' | 'form'>('acknowledgement');
  const [pendingPrint, setPendingPrint] = useState(false);

  useEffect(() => {
    if (!pendingPrint) return;
    setPendingPrint(false);
    const id = window.setTimeout(() => window.print(), 80);
    return () => window.clearTimeout(id);
  }, [pendingPrint, printView]);

  const appNo = new URLSearchParams(
    routeSearch || (typeof window !== 'undefined' ? window.location.search : '')
  ).get('appNo');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      getAdmissionConfig(),
      appNo ? getSubmittedAcknowledgement(appNo) : Promise.resolve(null),
    ])
      .then(([cfg, ack]) => {
        if (!active) return;
        setConfig(cfg);
        setRecord(ack);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : lang === 'as'
                ? 'স্বীকাৰপত্ৰ লোড কৰিব পৰা নগ’ল।'
                : 'Unable to load acknowledgement.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [appNo]);

  useEffect(() => {
    if (!record || !config) return;
    try {
      const autoPrintAppNo = window.sessionStorage.getItem('gbss_autoprint_receipt');
      if (autoPrintAppNo === record.applicationNo) {
        window.sessionStorage.removeItem('gbss_autoprint_receipt');
        setPrintView('acknowledgement');
        setPendingPrint(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [record, config]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-10 h-10 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto" />
        <p className="text-sm text-slate-600">
          {lang === 'as' ? 'স্বীকাৰপত্ৰ লোড হৈ আছে...' : 'Loading acknowledgement...'}
        </p>
      </div>
    );
  }

  if (error || !record || !config) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-amber-600 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#0B1F4A]">
            {lang === 'as' ? 'স্বীকাৰপত্ৰ পোৱা নগ’ল' : 'Acknowledgement Not Found'}
          </h1>
          <p className="text-sm text-slate-600">
            {error ||
              (lang === 'as'
                ? 'অনুগ্ৰহ কৰি আবেদন নম্বৰ আৰু ম’বাইল নম্বৰ ব্যৱহাৰ কৰি আপোনাৰ আবেদন ট্ৰেক কৰক।'
                : 'No submitted application matched that reference in this browser. Use Track Application to check status.')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/admission/track')}
              className="btn-pro btn-pro-gold px-5 py-2.5 text-sm"
            >
              <Search className="w-4 h-4" />
              <span>{lang === 'as' ? 'আবেদন ট্ৰেক কৰক' : 'Track Application'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/admission')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-[#0B1F4A]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{lang === 'as' ? 'নামভৰ্তি পৃষ্ঠা' : 'Admission Page'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const letterheadTitle = `${config.schoolNameEn.toUpperCase()}${config.schoolPlaceSuffix.toUpperCase()}`;

  return (
    <div className="bg-[#F4F7FB] min-h-screen py-8 sm:py-10 print:bg-white print:py-0 text-[15px]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6 print:max-w-none print:px-0 print:space-y-0">
        {/* Screen-only Success Controls */}
        <div className="no-print card-gradient-static card-theme-teal bg-white p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4A]">
                  {lang === 'as'
                    ? 'আবেদন সফলতাৰে দাখিল কৰা হৈছে!'
                    : 'Application Submitted Successfully!'}
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  {lang === 'as' ? 'দাখিলৰ তাৰিখ: ' : 'Submitted on: '}
                  <strong>{formatReadableDate(record.submittedAt)}</strong>
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-[#0B1F4A] text-white px-4 py-3 text-left sm:text-right shrink-0">
              <p className="text-[11px] uppercase tracking-wider text-[#E2BB4B] font-bold">
                {lang === 'as' ? 'আবেদন নম্বৰ' : 'Application No.'}
              </p>
              <p className="font-mono-tabular text-xl font-extrabold tracking-wide mt-0.5">
                {record.applicationNo}
              </p>
            </div>
          </div>

          {/* Save Warning */}
          <div
            className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3.5 flex items-start gap-3 text-sm text-amber-950"
            role="status"
          >
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <p>
              <strong>
                {lang === 'as' ? 'গুৰুত্বপূৰ্ণ: ' : 'Important: '}
              </strong>
              {lang === 'as'
                ? `আপোনাৰ আবেদন নম্বৰ (${record.applicationNo}) আৰু পঞ্জীয়নভুক্ত ম’বাইল নম্বৰ (${record.data.fatherMobile}) সুৰক্ষিতভাৱে সংৰক্ষণ কৰক। আবেদনৰ অৱস্থা চাবলৈ এই দুয়োটাৰ প্ৰয়োজন হ’ব।`
                : `Please save your Application No. (${record.applicationNo}) and registered Mobile No. (${record.data.fatherMobile}). You will need both to track your application status.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setPrintView('acknowledgement');
                setPendingPrint(true);
              }}
              className="btn-pro btn-pro-gold px-6 py-3 text-sm sm:text-base font-bold"
            >
              <Printer className="w-4 h-4" />
              <span>
                {lang === 'as' ? 'স্বীকাৰপত্ৰ প্ৰিণ্ট কৰক' : 'Print Acknowledgement'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPrintView('form');
                setPendingPrint(true);
              }}
              className="btn-pro btn-pro-navy px-5 py-3 text-sm sm:text-base font-bold"
            >
              <Printer className="w-4 h-4" />
              <span>
                {lang === 'as' ? 'নামভৰ্তি ফৰ্ম প্ৰিণ্ট কৰক' : 'Print Admission Form'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/admission/track')}
              className="btn-pro btn-pro-outline px-5 py-3 text-sm sm:text-base"
            >
              <Search className="w-4 h-4" />
              <span>{lang === 'as' ? 'আবেদন ট্ৰেক কৰক' : 'Track Application'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/admission')}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#0B1F4A] hover:bg-slate-50"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{lang === 'as' ? 'নামভৰ্তি পৃষ্ঠা' : 'Back to Admission'}</span>
            </button>
          </div>
        </div>

        {printView === 'form' ? (
          <PrintableAdmissionForm config={config} record={record} />
        ) : (
        /* A4 Portrait Printable Acknowledgement Sheet (normal document flow, no overlap, min 9pt) */
        <article
          aria-label="Admission Application Acknowledgement"
          className="receipt-a4-sheet bg-white rounded-2xl border border-slate-300 shadow-sm p-6 sm:p-10 print:border-0 print:rounded-none print:shadow-none print:p-0 text-[13px] print:text-[10pt] leading-[1.45] text-slate-900 space-y-5"
        >
          {/* Letterhead */}
          <header className="border-b-2 border-[#0B1F4A] pb-4 flex items-center gap-4">
            <img
              src={config.logoUrl}
              alt={config.schoolNameEn}
              className="w-16 h-16 object-contain shrink-0"
            />
            <div className="flex-1 text-center space-y-0.5">
              <h2 className="font-display text-lg sm:text-xl print:text-[14pt] font-extrabold text-[#0B1F4A] tracking-tight leading-snug">
                {letterheadTitle}
              </h2>
              <p className="text-xs print:text-[9.5pt] font-medium text-slate-700">
                {config.schoolNameAs}
              </p>
              <p className="text-xs print:text-[9pt] text-slate-600">
                {config.addressEn}
              </p>
              <p className="text-xs print:text-[9pt] text-slate-600 font-mono-tabular">
                UDISE: {config.udiseCode} · Affiliation: {config.affiliationText}
              </p>
            </div>
            <div className="w-16 shrink-0 hidden sm:block print:block" aria-hidden="true" />
          </header>

          {/* Document Title Bar */}
          <div className="bg-[#F4F7FB] print:bg-slate-100 border border-[#0B1F4A]/25 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-[#0B1F4A] uppercase tracking-wide text-sm print:text-[11pt]">
                Online Admission Application Acknowledgement
              </p>
              <p className="text-xs print:text-[9pt] text-slate-600">
                Academic Session {record.data.session}
              </p>
            </div>
            <div className="text-left sm:text-right print:text-right">
              <p className="text-xs print:text-[9pt] text-slate-600">Application No.</p>
              <p className="font-mono-tabular font-extrabold text-base print:text-[12pt] text-[#0B1F4A]">
                {record.applicationNo}
              </p>
            </div>
          </div>

          {/* Summary Header with Passport Photo (normal flex flow, no overlap) */}
          <div className="flex flex-col sm:flex-row print:flex-row items-start justify-between gap-5">
            <table className="flex-1 w-full border-collapse border border-slate-300 text-xs print:text-[9.5pt]">
              <tbody>
                <tr className="border-b border-slate-200">
                  <th className="w-40 text-left bg-slate-50 px-3 py-2 font-semibold text-[#0B1F4A]">
                    Submitted Date
                  </th>
                  <td className="px-3 py-2">{formatReadableDate(record.submittedAt)}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="text-left bg-slate-50 px-3 py-2 font-semibold text-[#0B1F4A]">
                    Applied Class
                  </th>
                  <td className="px-3 py-2 font-bold">
                    {normalizeAdmissionClassName(record.data.className)}
                    {record.data.stream ? ` (${record.data.stream})` : ''}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="text-left bg-slate-50 px-3 py-2 font-semibold text-[#0B1F4A]">
                    Student Name
                  </th>
                  <td className="px-3 py-2 font-bold">{record.data.studentName}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="text-left bg-slate-50 px-3 py-2 font-semibold text-[#0B1F4A]">
                    Date of Birth
                  </th>
                  <td className="px-3 py-2 font-mono-tabular">{record.data.dob}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="text-left bg-slate-50 px-3 py-2 font-semibold text-[#0B1F4A]">
                    Gender / Category
                  </th>
                  <td className="px-3 py-2">
                    {record.data.gender}
                    {record.data.category ? ` · ${record.data.category}` : ''}
                    {record.data.bloodGroup ? ` · Blood: ${record.data.bloodGroup}` : ''}
                  </td>
                </tr>
                <tr>
                  <th className="text-left bg-slate-50 px-3 py-2 font-semibold text-[#0B1F4A]">
                    Current Status
                  </th>
                  <td className="px-3 py-2 font-semibold">{record.status}</td>
                </tr>
              </tbody>
            </table>

            {record.data.photo?.dataUrl && (
              <div className="shrink-0 text-center space-y-1">
                <img
                  src={record.data.photo.dataUrl}
                  alt={record.data.studentName}
                  className="w-[110px] h-[136px] object-cover border border-slate-400 bg-white"
                />
                <p className="text-[10px] print:text-[9pt] text-slate-500">
                  Applicant Photo
                </p>
              </div>
            )}
          </div>

          {/* Parents & Address Summary */}
          <table className="w-full border-collapse border border-slate-300 text-xs print:text-[9.5pt]">
            <tbody>
              <tr className="border-b border-slate-200">
                <th className="w-40 text-left bg-slate-50 px-3 py-2 font-semibold text-[#0B1F4A]">
                  Father&apos;s Name
                </th>
                <td className="px-3 py-2">
                  {record.data.fatherName}
                  {record.data.fatherOccupation
                    ? ` (${record.data.fatherOccupation})`
                    : ''}
                </td>
                <th className="w-36 text-left bg-slate-50 px-3 py-2 font-semibold text-[#0B1F4A]">
                  Reg. Mobile
                </th>
                <td className="px-3 py-2 font-mono-tabular font-semibold">
                  {record.data.fatherMobile}
                </td>
              </tr>
              <tr className="border-b border-slate-200">
                <th className="text-left bg-slate-50 px-3 py-2 font-semibold text-[#0B1F4A]">
                  Mother&apos;s Name
                </th>
                <td className="px-3 py-2">
                  {record.data.motherName}
                  {record.data.motherOccupation
                    ? ` (${record.data.motherOccupation})`
                    : ''}
                </td>
                <th className="text-left bg-slate-50 px-3 py-2 font-semibold text-[#0B1F4A]">
                  Alt. Mobile
                </th>
                <td className="px-3 py-2 font-mono-tabular">
                  {record.data.alternateMobile || '—'}
                </td>
              </tr>
              <tr className="border-b border-slate-200">
                <th className="text-left bg-slate-50 px-3 py-2 font-semibold text-[#0B1F4A]">
                  Current Address
                </th>
                <td colSpan={3} className="px-3 py-2">
                  {formatStructuredAddress(
                    record.data.current_address,
                    record.data.currentAddress
                  )}
                </td>
              </tr>
              <tr className="border-b border-slate-200">
                <th className="text-left bg-slate-50 px-3 py-2 font-semibold text-[#0B1F4A]">
                  Permanent Address
                </th>
                <td colSpan={3} className="px-3 py-2">
                  {formatStructuredAddress(
                    record.data.permanent_address,
                    record.data.permanentAddress
                  )}
                </td>
              </tr>
              <tr>
                <th className="text-left bg-slate-50 px-3 py-2 font-semibold text-[#0B1F4A]">
                  Previous School
                </th>
                <td colSpan={3} className="px-3 py-2">
                  {record.data.previousSchoolName || 'Not specified'}
                  {record.data.previousClass
                    ? ` · Class: ${record.data.previousClass}`
                    : ''}
                  {record.data.tcNumber ? ` · TC No.: ${record.data.tcNumber}` : ''}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Attached Documents */}
          <div className="border border-slate-300 p-3 space-y-1.5 text-xs print:text-[9.5pt]">
            <p className="font-bold text-[#0B1F4A]">
              Documents Attached ({record.data.documents.length})
            </p>
            {record.data.documents.length === 0 ? (
              <p className="text-slate-600">No additional documents uploaded.</p>
            ) : (
              <ul className="list-disc list-inside space-y-0.5 text-slate-700">
                {record.data.documents.map((d) => (
                  <li key={d.id}>{d.fileName}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Yearly Fee Summary (when returned by ERP) */}
          {record.yearlyFee && (
            <div className="border border-slate-300 overflow-hidden text-xs print:text-[9.5pt]">
              <div className="bg-slate-50 border-b border-slate-200 px-3 py-2 font-bold text-[#0B1F4A]">
                Yearly Fee for {normalizeAdmissionClassName(record.data.className)} (Session{' '}
                {record.yearlyFee.session || record.data.session})
              </div>
              {record.yearlyFee.feeSet ? (
                <div>
                  {record.yearlyFee.heads.length > 0 && (
                    <div className="divide-y divide-slate-100">
                      {record.yearlyFee.heads.map((h, idx) => (
                        <div
                          key={h.id || `${h.name}-${idx}`}
                          className="px-3 py-2 flex items-start justify-between gap-4"
                        >
                          <span className="text-slate-700 min-w-0 break-words">{h.name}</span>
                          <span className="shrink-0 text-right font-semibold text-[#0B1F4A] tabular-nums">
                            {formatIndianRupees(h.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="px-3 py-2 bg-[#FEF9E7] border-t border-[#C9A227]/45 space-y-1">
                    <div className="flex items-center justify-between gap-4 font-bold text-[#0B1F4A]">
                      <span>Total Yearly Fee</span>
                      <span className="tabular-nums">
                        {record.yearlyFee.totalYearlyFee !== null
                          ? formatIndianRupees(record.yearlyFee.totalYearlyFee)
                          : '—'}
                      </span>
                    </div>
                    {record.yearlyFee.payableAtAdmission !== null &&
                      record.yearlyFee.payableAtAdmission !== undefined && (
                        <div className="flex items-center justify-between gap-4 text-slate-800">
                          <span>Amount payable at admission</span>
                          <span className="font-semibold tabular-nums">
                            {formatIndianRupees(record.yearlyFee.payableAtAdmission)}
                          </span>
                        </div>
                      )}
                  </div>
                  <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-[11px] print:text-[9pt] text-slate-600">
                    {(() => {
                      const updated = formatFeeUpdatedDate(record.yearlyFee.updatedAt);
                      return updated
                        ? `Fee as set by the school (updated ${updated})`
                        : 'Fee as set by the school';
                    })()}
                  </div>
                </div>
              ) : (
                <p className="px-3 py-2.5 text-slate-700">
                  Fee for this class has not been set yet. Please contact the school office.
                </p>
              )}
            </div>
          )}

          {/* Keep Application No. Instructions */}
          <div className="border-t border-slate-300 pt-3 text-xs print:text-[9pt] text-slate-700 space-y-1.5">
            <p className="font-bold text-[#0B1F4A]">Instructions for Applicant:</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Please keep your Application No. (
                <strong className="font-mono-tabular">{record.applicationNo}</strong>)
                and registered Mobile No. safely for tracking application status.
              </li>
              <li>
                This acknowledgement confirms online submission only and does not
                guarantee admission.
              </li>
              <li>
                Bring original copies of all uploaded documents to the school office when
                called for verification.
              </li>
            </ol>
            <div className="pt-4 flex flex-wrap items-center justify-between gap-2 text-slate-500">
              <span>Helpline: {config.helpline.email}</span>
              <span>Computer-generated acknowledgement · No signature required</span>
            </div>
          </div>
        </article>
        )}
      </div>
    </div>
  );
}
