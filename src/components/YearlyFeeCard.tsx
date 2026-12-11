import React from 'react';
import { RefreshCw } from 'lucide-react';
import {
  formatFeeUpdatedDate,
  formatIndianRupees,
  type AdmissionYearlyFeeResponse,
} from '../services/api';

export interface YearlyFeeCardProps {
  lang: 'en' | 'as';
  classNameEn: string;
  classNameAs?: string;
  session: string;
  status: 'idle' | 'loading' | 'loaded' | 'error';
  fee: AdmissionYearlyFeeResponse | null;
  onRetry?: () => void;
}

export function YearlyFeeCard({
  lang,
  classNameEn,
  classNameAs,
  session,
  status,
  fee,
  onRetry,
}: YearlyFeeCardProps) {
  const effectiveSession = (fee?.session || session || '').trim();
  const displayClassEn = (fee?.className || classNameEn || '').trim();
  const displayClassAs = (classNameAs || displayClassEn).trim();

  const headerTitle =
    lang === 'as'
      ? effectiveSession
        ? `${displayClassAs} ৰ বাৰ্ষিক মাচুল (শিক্ষাবৰ্ষ ${effectiveSession})`
        : `${displayClassAs} ৰ বাৰ্ষিক মাচুল`
      : effectiveSession
        ? `Yearly Fee for ${displayClassEn} (Session ${effectiveSession})`
        : `Yearly Fee for ${displayClassEn}`;

  if (status === 'idle' || status === 'loading') {
    return (
      <div
        className="rounded-2xl border border-[#C9D6F2] bg-white overflow-hidden shadow-xs"
        aria-busy="true"
        aria-label={headerTitle}
      >
        <div className="h-[3px] bg-gradient-to-r from-[#0B1F4A] via-[#1B428A] to-[#C9A227]" />
        <div className="px-4 py-3 bg-[#F8FAFE] border-b border-slate-200">
          <div className="h-5 w-64 max-w-full rounded bg-slate-200 animate-pulse" />
        </div>
        <div className="divide-y divide-slate-100">
          <div className="px-4 py-3 flex items-center justify-between gap-4">
            <div className="h-4 w-36 rounded bg-slate-200 animate-pulse" />
            <div className="h-4 w-20 rounded bg-slate-200 animate-pulse" />
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-4">
            <div className="h-4 w-44 rounded bg-slate-200 animate-pulse" />
            <div className="h-4 w-20 rounded bg-slate-200 animate-pulse" />
          </div>
        </div>
        <div className="px-4 py-3 bg-[#FEF9E7] border-t border-[#C9A227]/45 flex items-center justify-between gap-4">
          <div className="h-4 w-32 rounded bg-[#C9A227]/30 animate-pulse" />
          <div className="h-5 w-24 rounded bg-[#C9A227]/30 animate-pulse" />
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        className="rounded-2xl border border-[#C9D6F2] bg-white overflow-hidden shadow-xs"
        role="status"
      >
        <div className="h-[3px] bg-gradient-to-r from-[#0B1F4A] via-[#1B428A] to-[#C9A227]" />
        <div className="px-4 py-3 bg-[#F8FAFE] border-b border-slate-200">
          <h3 className="text-[15px] sm:text-base font-bold text-[#0B1F4A]">
            {headerTitle}
          </h3>
        </div>
        <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm sm:text-[15px]">
          <p className="text-slate-700 min-w-0">
            {lang === 'as'
              ? 'এই মুহূৰ্তত মাচুলৰ তথ্য লোড কৰিব পৰা নগ’ল'
              : 'Could not load the fee right now'}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0B1F4A]/25 bg-[#F8FAFE] px-3.5 py-1.5 text-sm font-semibold text-[#0B1F4A] hover:bg-[#EDF2FC] transition-colors shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'as' ? 'পুনৰ চেষ্টা কৰক' : 'Retry'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!fee || !fee.feeSet) {
    return (
      <div className="rounded-2xl border border-[#C9D6F2] bg-white overflow-hidden shadow-xs">
        <div className="h-[3px] bg-gradient-to-r from-[#0B1F4A] via-[#1B428A] to-[#C9A227]" />
        <div className="px-4 py-3 bg-[#F8FAFE] border-b border-slate-200">
          <h3 className="text-[15px] sm:text-base font-bold text-[#0B1F4A]">
            {headerTitle}
          </h3>
        </div>
        <div className="px-4 py-3.5 text-sm sm:text-[15px] text-slate-700">
          {lang === 'as'
            ? 'এই শ্ৰেণীৰ বাবে মাচুল এতিয়াও নিৰ্ধাৰণ কৰা হোৱা নাই। অনুগ্ৰহ কৰি বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক।'
            : 'Fee for this class has not been set yet. Please contact the school office.'}
        </div>
      </div>
    );
  }

  const updatedDateText = formatFeeUpdatedDate(fee.updatedAt);

  return (
    <div className="rounded-2xl border border-[#C9D6F2] bg-white overflow-hidden shadow-xs">
      <div className="h-[3px] bg-gradient-to-r from-[#0B1F4A] via-[#1B428A] to-[#C9A227]" />
      <div className="px-4 py-3 bg-[#F8FAFE] border-b border-slate-200">
        <h3 className="text-[15px] sm:text-base font-bold text-[#0B1F4A]">
          {headerTitle}
        </h3>
      </div>

      {fee.heads.length > 0 && (
        <div className="divide-y divide-slate-100 text-sm sm:text-[15px]">
          {fee.heads.map((head, idx) => (
            <div
              key={head.id || `${head.name}-${idx}`}
              className="px-4 py-3 flex items-start justify-between gap-4"
            >
              <span className="text-slate-700 min-w-0 break-words">
                {head.name}
              </span>
              <span className="shrink-0 text-right font-semibold text-[#0B1F4A] tabular-nums">
                {formatIndianRupees(head.amount)}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="px-4 py-3 bg-[#FEF9E7] border-t border-[#C9A227]/45 space-y-2">
        <div className="flex items-start justify-between gap-4">
          <span className="text-sm sm:text-[15px] font-bold text-[#0B1F4A] min-w-0 break-words">
            {lang === 'as' ? 'মুঠ বাৰ্ষিক মাচুল' : 'Total Yearly Fee'}
          </span>
          <span className="shrink-0 text-right text-base sm:text-lg font-extrabold text-[#0B1F4A] tabular-nums">
            {fee.totalYearlyFee !== null ? formatIndianRupees(fee.totalYearlyFee) : '—'}
          </span>
        </div>

        {fee.payableAtAdmission !== null && fee.payableAtAdmission !== undefined && (
          <div className="pt-2 border-t border-[#C9A227]/30 flex items-start justify-between gap-4 text-sm">
            <span className="font-semibold text-[#0B1F4A]/90 min-w-0 break-words">
              {lang === 'as'
                ? 'নামভৰ্তিৰ সময়ত দেয় ধন'
                : 'Amount payable at admission'}
            </span>
            <span className="shrink-0 text-right font-bold text-[#0B1F4A] tabular-nums">
              {formatIndianRupees(fee.payableAtAdmission)}
            </span>
          </div>
        )}
      </div>

      <div className="px-4 py-2.5 bg-slate-50/80 border-t border-slate-100 text-xs text-slate-600">
        {lang === 'as'
          ? updatedDateText
            ? `বিদ্যালয়ে নিৰ্ধাৰণ কৰা মাচুল (আপডেট: ${updatedDateText})`
            : 'বিদ্যালয়ে নিৰ্ধাৰণ কৰা মাচুল'
          : updatedDateText
            ? `Fee as set by the school (updated ${updatedDateText})`
            : 'Fee as set by the school'}
      </div>
    </div>
  );
}
