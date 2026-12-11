import React from 'react';
import {
  formatFeeUpdatedDate,
  formatIndianRupees,
  formatStructuredAddress,
  normalizeAdmissionClassName,
  type AdmissionConfig,
  type SubmittedApplication,
} from '../services/api';

function formatReadableDateTime(iso: string): string {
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

function formatDateOnly(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function PrintableAdmissionForm({
  config,
  record,
  showDeclaration = true,
}: {
  config: AdmissionConfig;
  record: SubmittedApplication;
  showDeclaration?: boolean;
}) {
  const letterheadTitle = `${config.schoolNameEn.toUpperCase()}${config.schoolPlaceSuffix.toUpperCase()}`;
  const phoneDisplay = config.helpline.phones?.[0]
    ? ` · ${config.helpline.phones[0]}`
    : '';

  const docLabelMap = new Map(
    config.requiredDocuments.map((doc) => [doc.id, doc.labelEn])
  );

  return (
    <article
      aria-label="Admission Application Form"
      className="receipt-a4-sheet admission-form-a4 bg-white rounded-2xl border border-slate-300 shadow-sm p-5 sm:p-7 print:border-0 print:rounded-none print:shadow-none print:p-0 text-[12px] print:text-[9pt] leading-[1.32] print:leading-[1.28] text-slate-900 space-y-3 print:space-y-2.5"
    >
      {/* Letterhead */}
      <header className="border-b-2 border-[#0B1F4A] pb-2.5 print:pb-2 flex items-center gap-3">
        <img
          src={config.logoUrl}
          alt={config.schoolNameEn}
          className="w-14 h-14 print:w-12 print:h-12 object-contain shrink-0"
        />
        <div className="flex-1 text-center space-y-0.5 min-w-0">
          <h2 className="font-display text-base sm:text-lg print:text-[13pt] font-extrabold text-[#0B1F4A] tracking-tight leading-tight">
            {letterheadTitle}
          </h2>
          <p className="text-[11px] print:text-[9pt] font-semibold text-slate-700 leading-tight">
            {config.schoolNameAs}
          </p>
          <p className="text-[11px] print:text-[9pt] text-slate-600 leading-tight">
            {config.addressEn}
          </p>
          <p className="text-[11px] print:text-[9pt] text-slate-600 font-mono-tabular leading-tight">
            UDISE: {config.udiseCode} · Affiliation: {config.affiliationText}
          </p>
        </div>
        <div className="w-14 print:w-12 shrink-0 hidden sm:block print:block" aria-hidden="true" />
      </header>

      {/* Form Title & Application Metadata Bar */}
      <div className="bg-[#F4F7FB] print:bg-slate-100 border border-[#0B1F4A]/30 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-[#0B1F4A] uppercase tracking-wide text-sm print:text-[10.5pt] leading-tight">
            Admission Application Form
          </p>
          <p className="text-[11px] print:text-[9pt] text-slate-600 mt-0.5">
            Academic Session {record.data.session} · Submitted: {formatReadableDateTime(record.submittedAt)}
          </p>
        </div>
        <div className="text-left sm:text-right print:text-right">
          <p className="text-[11px] print:text-[9pt] text-slate-600">
            Application No. · Status: <strong className="text-[#0B1F4A]">{record.status}</strong>
          </p>
          <p className="font-mono-tabular font-extrabold text-sm sm:text-base print:text-[11pt] text-[#0B1F4A]">
            {record.applicationNo}
          </p>
        </div>
      </div>

      {/* Applied Class + Student Particulars + Passport Photo (normal flex flow) */}
      <div className="flex flex-col sm:flex-row print:flex-row items-start justify-between gap-3">
        <div className="flex-1 w-full border border-slate-300">
          <div className="bg-[#0B1F4A]/8 border-b border-slate-300 px-2.5 py-1 text-[11px] print:text-[9pt] font-bold uppercase tracking-wider text-[#0B1F4A]">
            1. Student &amp; Applied Class Details
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 text-[11.5px] print:text-[9pt]">
            <div className="px-2.5 py-1.5 border-b border-slate-200 sm:border-r print:border-r">
              <span className="text-slate-500 font-semibold">Student Name: </span>
              <strong className="text-[#0B1F4A]">{record.data.studentName}</strong>
            </div>
            <div className="px-2.5 py-1.5 border-b border-slate-200">
              <span className="text-slate-500 font-semibold">Applied Class: </span>
              <strong className="text-[#0B1F4A]">
                {normalizeAdmissionClassName(record.data.className)}
                {record.data.stream ? ` (${record.data.stream})` : ''}
              </strong>
            </div>
            <div className="px-2.5 py-1.5 border-b border-slate-200 sm:border-r print:border-r">
              <span className="text-slate-500 font-semibold">Date of Birth: </span>
              <span className="font-mono-tabular font-medium">{record.data.dob}</span>
            </div>
            <div className="px-2.5 py-1.5 border-b border-slate-200">
              <span className="text-slate-500 font-semibold">Gender: </span>
              <span className="font-medium">{record.data.gender}</span>
            </div>
            <div className="px-2.5 py-1.5 border-b border-slate-200 sm:border-r print:border-r">
              <span className="text-slate-500 font-semibold">Category: </span>
              <span className="font-medium">{record.data.category || '—'}</span>
            </div>
            <div className="px-2.5 py-1.5 border-b border-slate-200">
              <span className="text-slate-500 font-semibold">Blood Group: </span>
              <span className="font-medium">{record.data.bloodGroup || '—'}</span>
            </div>
            <div className="px-2.5 py-1.5 sm:border-r print:border-r border-b sm:border-b-0 print:border-b-0 border-slate-200">
              <span className="text-slate-500 font-semibold">Nationality: </span>
              <span className="font-medium">{record.data.nationality || 'Indian'}</span>
            </div>
            <div className="px-2.5 py-1.5">
              <span className="text-slate-500 font-semibold">Religion: </span>
              <span className="font-medium">{record.data.religion || '—'}</span>
            </div>
          </div>
        </div>

        {/* Passport Photo Box */}
        <div className="shrink-0 text-center space-y-1 self-center sm:self-start print:self-start">
          {record.data.photo?.dataUrl ? (
            <img
              src={record.data.photo.dataUrl}
              alt={record.data.studentName}
              className="w-[92px] h-[114px] print:w-[86px] print:h-[106px] object-cover border border-slate-400 bg-white mx-auto"
            />
          ) : (
            <div className="w-[92px] h-[114px] print:w-[86px] print:h-[106px] border border-slate-400 bg-slate-50 flex items-center justify-center text-[10px] print:text-[9pt] text-slate-400 mx-auto">
              Photo
            </div>
          )}
          <p className="text-[10px] print:text-[9pt] text-slate-500 font-medium">
            Applicant Photo
          </p>
        </div>
      </div>

      {/* 2-Column Grid: Parent/Guardian + Address & Previous School */}
      <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-3 print:gap-2.5">
        {/* Section 2: Parent / Guardian */}
        <div className="border border-slate-300">
          <div className="bg-[#0B1F4A]/8 border-b border-slate-300 px-2.5 py-1 text-[11px] print:text-[9pt] font-bold uppercase tracking-wider text-[#0B1F4A]">
            2. Parent / Guardian Details
          </div>
          <div className="divide-y divide-slate-200 text-[11.5px] print:text-[9pt]">
            <div className="px-2.5 py-1.5">
              <span className="text-slate-500 font-semibold">Father&apos;s Name: </span>
              <span className="font-semibold text-slate-900">{record.data.fatherName}</span>
              {record.data.fatherOccupation ? ` (${record.data.fatherOccupation})` : ''}
            </div>
            <div className="px-2.5 py-1.5">
              <span className="text-slate-500 font-semibold">Mother&apos;s Name: </span>
              <span className="font-semibold text-slate-900">{record.data.motherName}</span>
              {record.data.motherOccupation ? ` (${record.data.motherOccupation})` : ''}
            </div>
            {record.data.guardianName && (
              <div className="px-2.5 py-1.5">
                <span className="text-slate-500 font-semibold">Guardian: </span>
                <span>{record.data.guardianName}</span>
              </div>
            )}
            <div className="px-2.5 py-1.5">
              <span className="text-slate-500 font-semibold">Reg. Mobile: </span>
              <span className="font-mono-tabular font-semibold text-[#0B1F4A]">
                {record.data.fatherMobile}
              </span>
              {record.data.alternateMobile ? (
                <span className="font-mono-tabular text-slate-600">
                  {' '}
                  · Alt: {record.data.alternateMobile}
                </span>
              ) : null}
            </div>
            <div className="px-2.5 py-1.5">
              <span className="text-slate-500 font-semibold">Email: </span>
              <span>{record.data.email || '—'}</span>
            </div>
          </div>
        </div>

        {/* Section 3: Address & Previous School */}
        <div className="border border-slate-300">
          <div className="bg-[#0B1F4A]/8 border-b border-slate-300 px-2.5 py-1 text-[11px] print:text-[9pt] font-bold uppercase tracking-wider text-[#0B1F4A]">
            3. Address &amp; Previous School
          </div>
          <div className="divide-y divide-slate-200 text-[11.5px] print:text-[9pt]">
            <div className="px-2.5 py-1.5">
              <span className="text-slate-500 font-semibold">Current Address: </span>
              <span>
                {formatStructuredAddress(
                  record.data.current_address,
                  record.data.currentAddress
                )}
              </span>
            </div>
            <div className="px-2.5 py-1.5">
              <span className="text-slate-500 font-semibold">Permanent Address: </span>
              <span>
                {formatStructuredAddress(
                  record.data.permanent_address,
                  record.data.permanentAddress
                )}
              </span>
            </div>
            <div className="px-2.5 py-1.5">
              <span className="text-slate-500 font-semibold">Previous School: </span>
              <span>{record.data.previousSchoolName || 'Not specified'}</span>
            </div>
            <div className="px-2.5 py-1.5">
              <span className="text-slate-500 font-semibold">Prev. Class / TC No.: </span>
              <span>
                {record.data.previousClass || '—'}
                {record.data.tcNumber ? ` · TC: ${record.data.tcNumber}` : ''}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Section 4: Uploaded Documents */}
      <div className="border border-slate-300">
        <div className="bg-[#0B1F4A]/8 border-b border-slate-300 px-2.5 py-1 text-[11px] print:text-[9pt] font-bold uppercase tracking-wider text-[#0B1F4A]">
          4. Uploaded Documents ({record.data.documents.length})
        </div>
        <div className="px-2.5 py-1.5 text-[11.5px] print:text-[9pt]">
          {record.data.documents.length === 0 ? (
            <p className="text-slate-600">No additional documents uploaded.</p>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-x-4 gap-y-0.5 list-disc list-inside text-slate-800">
              {record.data.documents.map((doc) => {
                const label = docLabelMap.get(doc.docId);
                return (
                  <li key={doc.id} className="truncate">
                    {label ? `${label}: ` : ''}
                    <span className="font-medium">{doc.fileName}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Section 5: Yearly Fee (when returned by ERP) */}
      {record.yearlyFee && (
        <div className="border border-slate-300">
          <div className="bg-[#0B1F4A]/8 border-b border-slate-300 px-2.5 py-1 text-[11px] print:text-[9pt] font-bold uppercase tracking-wider text-[#0B1F4A]">
            5. Yearly Fee for {normalizeAdmissionClassName(record.data.className)} (Session{' '}
            {record.yearlyFee.session || record.data.session})
          </div>
          {record.yearlyFee.feeSet ? (
            <div className="text-[11.5px] print:text-[9pt]">
              {record.yearlyFee.heads.length > 0 && (
                <div className="divide-y divide-slate-200">
                  {record.yearlyFee.heads.map((h, idx) => (
                    <div
                      key={h.id || `${h.name}-${idx}`}
                      className="px-2.5 py-1.5 flex items-start justify-between gap-4"
                    >
                      <span className="text-slate-700 min-w-0 break-words">{h.name}</span>
                      <span className="shrink-0 text-right font-semibold text-[#0B1F4A] tabular-nums">
                        {formatIndianRupees(h.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="px-2.5 py-1.5 bg-[#FEF9E7] border-t border-[#C9A227]/45 space-y-1">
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
              <div className="px-2.5 py-1 bg-slate-50 border-t border-slate-200 text-[10.5px] print:text-[8.5pt] text-slate-600">
                {(() => {
                  const updated = formatFeeUpdatedDate(record.yearlyFee.updatedAt);
                  return updated
                    ? `Fee as set by the school (updated ${updated})`
                    : 'Fee as set by the school';
                })()}
              </div>
            </div>
          ) : (
            <p className="px-2.5 py-1.5 text-[11.5px] print:text-[9pt] text-slate-700">
              Fee for this class has not been set yet. Please contact the school office.
            </p>
          )}
        </div>
      )}

      {/* Declaration & Signature Lines */}
      {showDeclaration && (
        <div className="border border-slate-300 px-3 py-2.5 space-y-4 print:space-y-3 text-[11.5px] print:text-[9pt]">
          <div>
            <p className="font-bold text-[#0B1F4A] uppercase tracking-wide text-[11px] print:text-[9pt] mb-1">
              Declaration
            </p>
            <p className="text-slate-700 leading-snug">
              I hereby declare that all particulars furnished in this application form are true,
              complete, and correct to the best of my knowledge and belief. I understand that
              submission of this form does not guarantee admission and that original documents
              must be produced at the school office for verification.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-4 print:pt-3 items-end">
            <div>
              <div className="border-b border-slate-400 h-5" />
              <p className="text-[11px] print:text-[9pt] font-semibold text-[#0B1F4A] mt-1">
                Parent / Guardian Signature
              </p>
            </div>
            <div>
              <p className="font-mono-tabular text-[11px] print:text-[9pt] text-slate-700 border-b border-slate-400 pb-0.5">
                {formatDateOnly(record.submittedAt)}
              </p>
              <p className="text-[11px] print:text-[9pt] font-semibold text-[#0B1F4A] mt-1">
                Date
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-300 pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] print:text-[9pt] text-slate-600">
        <span>Computer generated copy</span>
        <span>
          Helpline: {config.helpline.email}
          {phoneDisplay}
        </span>
      </footer>
    </article>
  );
}
