import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  FileText,
  Printer,
  Search,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { erpService } from '../services/erp';
import type {
  AdmissionApplicationRecord,
  AdmissionDocumentType,
  AdmissionReceiptData,
  FeePaymentReceiptData,
} from '../types/school';
import {
  AdmissionApplicationReceiptView,
  FeePaymentReceiptView,
} from '../components/AdmissionReceipts';

const STATUS_STYLE: Record<string, string> = {
  Submitted: 'bg-blue-50 text-blue-800 border-blue-200',
  'Under Review': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'Documents Required': 'bg-amber-50 text-amber-900 border-amber-300',
  Approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Rejected: 'bg-red-50 text-red-800 border-red-200',
  Waitlisted: 'bg-slate-100 text-slate-800 border-slate-300',
};

export function AdmissionTrackPage() {
  const { lang, t, navigate } = useApp();

  const [applicationNo, setApplicationNo] = useState('');
  const [mobile, setMobile] = useState('');
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [record, setRecord] = useState<AdmissionApplicationRecord | null>(null);
  const [appReceipt, setAppReceipt] = useState<AdmissionReceiptData | null>(null);
  const [feeReceipt, setFeeReceipt] = useState<FeePaymentReceiptData | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<'application' | 'fee' | null>(null);

  const [reuploadType, setReuploadType] = useState<AdmissionDocumentType>('marksheet_tc');
  const [reuploading, setReuploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const cleanApp = applicationNo.trim().toUpperCase();
    const cleanMob = mobile.replace(/\D/g, '');
    if (!cleanApp || cleanMob.length !== 10) {
      setError('Please enter your Application No. and 10-digit Guardian Mobile.');
      return;
    }

    setSendingOtp(true);
    try {
      const res = await erpService.sendAdmissionOtp(cleanMob, 'track', cleanApp);
      setChallengeId(res.challengeId);
      setOtp('');
      setMessage(`OTP sent to ${res.maskedMobile}. Valid for 5 minutes.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyAndFetch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challengeId || otp.trim().length !== 6) {
      setError('Please enter the 6-digit verification OTP.');
      return;
    }
    setError(null);
    setVerifying(true);
    try {
      const verified = await erpService.verifyAdmissionOtp(challengeId, otp.trim());
      const cleanApp = applicationNo.trim().toUpperCase();
      const cleanMob = mobile.replace(/\D/g, '');
      const statusRes = await erpService.getApplicationStatus(
        cleanApp,
        cleanMob,
        verified.otpToken
      );
      setAccessToken(statusRes.accessToken);
      setRecord(statusRes.application);

      const [aRes, fRes] = await Promise.all([
        erpService.getReceipt(cleanApp, 'application', statusRes.accessToken),
        erpService.getReceipt(cleanApp, 'fee', statusRes.accessToken),
      ]);
      setAppReceipt(aRes.receipt as AdmissionReceiptData);
      setFeeReceipt(fRes.receipt as FeePaymentReceiptData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const handleReupload = async (file: File | null) => {
    if (!file || !record || !accessToken) return;
    setError(null);
    setMessage(null);
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
      setError('Only JPG, PNG, and PDF files are accepted.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('File size must be under 5 MB.');
      return;
    }

    setReuploading(true);
    try {
      const res = await erpService.uploadDocument(file, file.name, file.type, reuploadType, {
        applicationNo: record.applicationNo,
        accessToken,
      });
      setRecord((prev) =>
        prev
          ? {
              ...prev,
              documents: [
                ...prev.documents.filter((d) => d.docType !== reuploadType || reuploadType === 'other'),
                res.document,
              ],
            }
          : prev
      );
      setMessage(`Document "${res.document.originalName}" uploaded successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document re-upload failed.');
    } finally {
      setReuploading(false);
    }
  };

  return (
    <div className="bg-[#F4F7FB] min-h-screen py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="no-print card-gradient-static card-theme-navy bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F4A]">
              {t.admissionPortal.trackTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {t.admissionPortal.trackSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/admission/apply')}
            className="btn-pro btn-pro-gold px-4 py-2 text-xs shrink-0"
          >
            <span>{lang === 'as' ? 'নতুন আবেদন' : 'New Admission'}</span>
          </button>
        </div>

        {error && (
          <div className="no-print rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="no-print rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {!record ? (
          <div className="no-print card-gradient-static card-theme-gold bg-white p-6 sm:p-8 space-y-5">
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Application Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. GBSS-APP-2026-0001"
                    value={applicationNo}
                    onChange={(e) => setApplicationNo(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Registered Guardian Mobile *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    placeholder="10-digit mobile number"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={sendingOtp}
                className="btn-pro btn-pro-navy px-5 py-2.5 text-sm disabled:opacity-60"
              >
                <Search className="w-4 h-4" />
                <span>{sendingOtp ? 'Sending OTP...' : 'Send Verification OTP'}</span>
              </button>
            </form>

            {challengeId && (
              <form
                onSubmit={handleVerifyAndFetch}
                className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-end gap-3"
              >
                <div className="flex-1 max-w-xs">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Enter 6-digit OTP *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular tracking-widest"
                  />
                </div>
                <button
                  type="submit"
                  disabled={verifying}
                  className="btn-pro btn-pro-gold px-5 py-2.5 text-sm disabled:opacity-60"
                >
                  <span>{verifying ? 'Checking Status...' : 'Verify & View Application'}</span>
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="no-print card-gradient-static card-theme-teal bg-white p-6 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <p className="font-mono-tabular text-xs font-bold text-[#9A7A16]">
                    {record.applicationNo} · {record.session}
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#0B1F4A] mt-0.5">
                    {record.studentName}
                  </h2>
                  <p className="text-xs text-slate-600">
                    Applying for: <strong>{record.className}</strong>
                    {record.stream ? ` (${record.stream})` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${
                      STATUS_STYLE[record.status] || 'bg-slate-100 text-slate-800 border-slate-200'
                    }`}
                  >
                    Status: {record.status}
                  </span>
                  <span
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      record.paymentStatus === 'Paid'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    Fee: {record.paymentStatus}
                  </span>
                </div>
              </div>

              {record.remarks && (
                <div className="rounded-xl bg-[#F4F7FB] border border-[#0B1F4A]/15 p-4 text-xs text-slate-700">
                  <strong className="text-[#0B1F4A]">School Office Remarks:</strong> {record.remarks}
                </div>
              )}

              {/* Re-upload Documents when Documents Required */}
              {record.status === 'Documents Required' && (
                <div className="rounded-2xl bg-amber-50 border border-amber-300 p-5 space-y-3">
                  <p className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                    Action Required: Re-upload Requested Document
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      value={reuploadType}
                      onChange={(e) => setReuploadType(e.target.value as AdmissionDocumentType)}
                      className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="photo">Passport Photo</option>
                      <option value="birth_certificate">Birth Certificate</option>
                      <option value="marksheet_tc">Previous Marksheet / TC</option>
                      <option value="other">Other Document</option>
                    </select>
                    <label className="btn-pro btn-pro-navy px-4 py-2 text-xs cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{reuploading ? 'Uploading...' : 'Select & Upload File'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,application/pdf"
                        disabled={reuploading}
                        onChange={(e) => {
                          handleReupload(e.target.files?.[0] || null);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveReceipt('application')}
                  className="btn-pro btn-pro-navy px-4 py-2 text-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Application Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveReceipt('fee')}
                  className="btn-pro btn-pro-gold px-4 py-2 text-xs"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Fee Payment Receipt</span>
                </button>
              </div>
            </div>

            {activeReceipt === 'application' && appReceipt && (
              <AdmissionApplicationReceiptView receipt={appReceipt} />
            )}
            {activeReceipt === 'fee' && feeReceipt && (
              <FeePaymentReceiptView receipt={feeReceipt} />
            )}

            {!activeReceipt && record.documents.length > 0 && (
              <div className="no-print bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F4A]">
                  Submitted Documents
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {record.documents.map((d) => (
                    <a
                      key={d.docId}
                      href={d.accessUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:border-[#C9A227] text-xs"
                    >
                      <FileText className="w-4 h-4 text-[#0B1F4A] shrink-0" />
                      <span className="truncate font-medium text-slate-800">{d.originalName}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
