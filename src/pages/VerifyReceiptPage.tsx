import React, { useEffect, useState } from 'react';
import { CheckCircle2, Search, ShieldCheck, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { erpService } from '../services/erp';
import type { PublicReceiptVerifyResult } from '../types/school';

export function VerifyReceiptPage() {
  const { lang, t, routeSearch } = useApp();
  const initialNo = new URLSearchParams(routeSearch || window.location.search).get('no') || '';

  const [receiptNo, setReceiptNo] = useState(initialNo);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PublicReceiptVerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runVerify = async (noToVerify: string) => {
    const clean = noToVerify.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await erpService.verifyReceiptPublic(clean);
      setResult(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'as'
            ? 'ৰচিদ সত্যাপন কৰিব পৰা নগ’ল।'
            : 'Unable to verify receipt.'
      );
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialNo) {
      setReceiptNo(initialNo);
      runVerify(initialNo);
    }
  }, [initialNo]);

  return (
    <div className="bg-[#F4F7FB] min-h-screen py-12">
      <div className="max-w-xl mx-auto px-4 space-y-6">
        <div className="card-gradient-static card-theme-navy bg-white p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0B1F4A] text-[#E6D399] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-[#0B1F4A]">
                {t.admissionPortal.verifyTitle}
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                {t.admissionPortal.verifySubtitle}
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runVerify(receiptNo);
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              required
              placeholder={
                lang === 'as'
                  ? 'ৰচিদ নং বা আবেদন নং লিখক'
                  : 'Receipt No. or Application No.'
              }
              value={receiptNo}
              onChange={(e) => setReceiptNo(e.target.value.toUpperCase())}
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular"
            />
            <button
              type="submit"
              disabled={loading}
              className="btn-pro btn-pro-gold px-5 py-2.5 text-sm shrink-0 disabled:opacity-60"
            >
              <Search className="w-4 h-4" />
              <span>
                {loading
                  ? lang === 'as'
                    ? 'সত্যাপন চলি আছে...'
                    : 'Verifying...'
                  : lang === 'as'
                    ? 'সত্যাপন কৰক'
                    : 'Verify'}
              </span>
            </button>
          </form>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {result && (
            <div
              className={`rounded-2xl border p-5 space-y-3 ${
                result.valid
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-red-50 border-red-200'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {result.valid ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="w-6 h-6 text-red-600 shrink-0" />
                )}
                <div>
                  <p
                    className={`text-base font-bold ${
                      result.valid ? 'text-emerald-900' : 'text-red-900'
                    }`}
                  >
                    {result.valid
                      ? lang === 'as'
                        ? 'বৈধ আনুষ্ঠানিক নথি'
                        : 'Valid Official Record'
                      : lang === 'as'
                        ? 'অবৈধ / পোৱা নগ’ল'
                        : 'Invalid / Not Found'}
                  </p>
                  {result.message && (
                    <p className="text-xs text-slate-700 mt-0.5">{result.message}</p>
                  )}
                </div>
              </div>

              {result.valid && (
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-emerald-200/70 text-xs">
                  <div>
                    <p className="text-slate-500">
                      {lang === 'as' ? 'নথিৰ প্ৰকাৰ' : 'Record Type'}
                    </p>
                    <p className="font-semibold text-[#0B1F4A] capitalize">
                      {result.receiptType === 'fee'
                        ? lang === 'as'
                          ? 'মাচুল পৰিশোধৰ ৰচিদ'
                          : 'Fee Payment Receipt'
                        : lang === 'as'
                          ? 'আবেদন ৰচিদ'
                          : 'Application Receipt'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">
                      {lang === 'as' ? 'অৱস্থা' : 'Status'}
                    </p>
                    <p className="font-semibold text-emerald-800">{result.status}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">
                      {lang === 'as' ? 'ছাত্ৰৰ নামৰ আদ্যক্ষৰ' : 'Student Initials'}
                    </p>
                    <p className="font-mono-tabular font-bold text-[#0B1F4A]">
                      {result.studentInitials || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">
                      {lang === 'as' ? 'শ্ৰেণী' : 'Class'}
                    </p>
                    <p className="font-semibold text-[#0B1F4A]">{result.className || '—'}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-slate-500">
                      {lang === 'as' ? 'পৰিমাণ' : 'Amount'}
                    </p>
                    <p className="font-mono-tabular font-bold text-[#0B1F4A]">
                      {result.amount !== null && result.amount !== undefined
                        ? `₹${result.amount.toLocaleString('en-IN')}`
                        : lang === 'as'
                          ? 'মাচুল নিৰ্ধাৰণ কৰা হোৱা নাই'
                          : 'Fee not set'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
