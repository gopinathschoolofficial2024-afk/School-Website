import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { CheckCircle2, Clock, Download, Printer } from 'lucide-react';
import type { AdmissionReceiptData, FeePaymentReceiptData } from '../types/school';
import { SCHOOL_LOGO, SCHOOL_LOGO_ALT } from '../config/branding';
import { useApp } from '../context/AppContext';
import { formatIndianRupees } from '../services/api';

const DOC_TYPE_LABELS: Record<string, string> = {
  photo: 'Passport Photograph',
  birth_certificate: 'Birth Certificate',
  marksheet_tc: 'Previous Marksheet / Transfer Certificate',
  other: 'Supporting Document',
};

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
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

async function imageUrlToDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read image'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function AdmissionApplicationReceiptView({
  receipt,
}: {
  receipt: AdmissionReceiptData;
}) {
  const { t } = useApp();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  const fullVerifyUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${receipt.verifyUrl}`
      : receipt.verifyUrl;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(fullVerifyUrl, {
      width: 180,
      margin: 1,
      color: { dark: '#0B1F4A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [fullVerifyUrl]);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const logoData = await imageUrlToDataUrl(receipt.logoUrl || SCHOOL_LOGO);

      pdf.setDrawColor(11, 31, 74);
      pdf.setLineWidth(0.7);
      pdf.rect(12, 12, 186, 273);

      pdf.setDrawColor(201, 162, 39);
      pdf.setLineWidth(0.4);
      pdf.rect(14, 14, 182, 269);

      if (logoData) {
        pdf.addImage(logoData, 'PNG', 18, 18, 22, 20);
      }

      pdf.setTextColor(11, 31, 74);
      pdf.setFont('times', 'bold');
      pdf.setFontSize(15);
      pdf.text(receipt.schoolNameEn, 44, 24);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.setTextColor(71, 85, 105);
      pdf.text(receipt.addressEn, 44, 30);
      pdf.text(
        `UDISE Code: ${receipt.udiseCode}${receipt.helplinePhone ? ` · Helpline: ${receipt.helplinePhone}` : ''}`,
        44,
        35
      );

      pdf.setDrawColor(201, 162, 39);
      pdf.line(18, 42, 192, 42);

      pdf.setFillColor(11, 31, 74);
      pdf.rect(18, 46, 174, 9, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.text('ADMISSION APPLICATION RECEIPT', 105, 52, { align: 'center' });

      if (receipt.photoUrl) {
        const photoData = await imageUrlToDataUrl(receipt.photoUrl);
        if (photoData) {
          pdf.setDrawColor(148, 163, 184);
          pdf.rect(158, 60, 32, 38);
          const format = photoData.includes('image/png') ? 'PNG' : 'JPEG';
          pdf.addImage(photoData, format, 159, 61, 30, 36);
        }
      }

      pdf.setTextColor(15, 23, 42);
      pdf.setFontSize(10);
      let y = 65;
      const rows: Array<[string, string]> = [
        ['Application No.', receipt.applicationNo],
        ['Academic Session', receipt.session],
        ['Date & Time', formatDateTime(receipt.submittedAt)],
        ['Student Name', receipt.studentName],
        ['Date of Birth', receipt.dob],
        ['Class Applied', `${receipt.className}${receipt.stream ? ` (${receipt.stream})` : ''}`],
        ['Guardian Name', receipt.guardianName],
        ['Guardian Mobile', receipt.guardianMobile],
      ];

      for (const [label, val] of rows) {
        pdf.setFont('helvetica', 'bold');
        pdf.text(`${label}:`, 20, y);
        pdf.setFont('helvetica', 'normal');
        pdf.text(String(val || '—'), 65, y);
        y += 8;
      }

      y += 4;
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(11, 31, 74);
      pdf.text('Documents Submitted:', 20, y);
      y += 6;
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(15, 23, 42);
      if (receipt.documents.length === 0) {
        pdf.text('No documents attached.', 24, y);
        y += 6;
      } else {
        for (const doc of receipt.documents) {
          const label = DOC_TYPE_LABELS[doc.docType] || doc.docType;
          pdf.text(`• ${label} (${doc.originalName})`, 24, y);
          y += 6;
        }
      }

      y += 6;
      pdf.setFillColor(254, 249, 231);
      pdf.setDrawColor(201, 162, 39);
      pdf.rect(20, y, 170, 12, 'FD');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.setTextColor(120, 88, 12);
      pdf.text(`Note: ${receipt.note}`, 24, y + 7.5);

      if (qrDataUrl) {
        pdf.addImage(qrDataUrl, 'PNG', 20, 222, 32, 32);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(71, 85, 105);
        pdf.text('Scan QR to verify application', 20, 258);
      }

      pdf.setDrawColor(100, 116, 139);
      pdf.line(135, 246, 188, 246);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9);
      pdf.setTextColor(11, 31, 74);
      pdf.text('School Office Signature & Stamp', 161.5, 252, { align: 'center' });

      pdf.save(`${receipt.applicationNo}-Application-Receipt.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="btn-pro btn-pro-navy px-4 py-2 text-xs"
        >
          <Printer className="w-4 h-4" />
          <span>{t.admissionPortal.printReceipt}</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={downloading}
          className="btn-pro btn-pro-gold px-4 py-2 text-xs disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          <span>{downloading ? 'Generating PDF...' : t.admissionPortal.downloadPdf}</span>
        </button>
      </div>

      <div className="receipt-a4-sheet relative bg-white rounded-2xl border-2 border-[#0B1F4A] p-6 sm:p-8 shadow-sm overflow-hidden max-w-3xl mx-auto">
        {/* Faint centered logo watermark */}
        <img
          src={receipt.logoUrl || SCHOOL_LOGO}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 m-auto w-72 h-auto object-contain opacity-[0.07]"
        />

        <div className="relative z-10 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 border-b-2 border-[#C9A227] pb-4">
            <img
              src={receipt.logoUrl || SCHOOL_LOGO}
              alt={SCHOOL_LOGO_ALT}
              className="h-16 w-auto object-contain shrink-0"
            />
            <div className="text-center sm:text-left flex-1">
              <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                {receipt.schoolNameEn}
              </h2>
              <p className="font-['Noto_Sans_Assamese',sans-serif] text-sm font-semibold text-[#9A7A16]">
                {receipt.schoolNameAs}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                {receipt.addressEn} · UDISE Code: <span className="font-mono-tabular font-semibold">{receipt.udiseCode}</span>
                {receipt.helplinePhone ? (
                  <>
                    {' · '}Helpline: <span className="font-mono-tabular font-semibold">{receipt.helplinePhone}</span>
                  </>
                ) : null}
              </p>
            </div>
          </div>

          <div className="bg-[#0B1F4A] text-white text-center py-2 px-4 rounded-lg font-display text-sm font-bold uppercase tracking-widest">
            Application Receipt
          </div>

          {/* Main Details + Applicant Photo */}
          <div className="flex flex-col-reverse sm:flex-row gap-6 justify-between items-start">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm flex-1 w-full">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Application No.</p>
                <p className="font-mono-tabular font-bold text-[#0B1F4A]">{receipt.applicationNo}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Date &amp; Time</p>
                <p className="font-mono-tabular text-slate-800">{formatDateTime(receipt.submittedAt)}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Student Name</p>
                <p className="font-semibold text-[#0B1F4A]">{receipt.studentName}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Class Applied</p>
                <p className="font-semibold text-[#0B1F4A]">
                  {receipt.className}
                  {receipt.stream ? ` (${receipt.stream})` : ''}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Academic Session</p>
                <p className="text-slate-800">{receipt.session}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Guardian Name</p>
                <p className="text-slate-800">{receipt.guardianName}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Guardian Mobile</p>
                <p className="font-mono-tabular text-slate-800">{receipt.guardianMobile}</p>
              </div>
            </div>

            {receipt.photoUrl && (
              <div className="shrink-0 mx-auto sm:mx-0">
                <img
                  src={receipt.photoUrl}
                  alt={receipt.studentName}
                  className="w-28 h-32 object-cover rounded-lg border-2 border-[#0B1F4A]/25"
                />
              </div>
            )}
          </div>

          {/* Documents Submitted */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F4A]">
              Documents Submitted
            </p>
            {receipt.documents.length > 0 ? (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-700">
                {receipt.documents.map((d) => (
                  <li key={d.docId} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">
                      {DOC_TYPE_LABELS[d.docType] || d.docType} — {d.originalName}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">No supporting documents attached.</p>
            )}
          </div>

          {/* Disclaimer Note */}
          <div className="rounded-xl bg-[#FEF9E7] border border-[#C9A227]/50 px-4 py-2.5 text-xs font-semibold text-[#7A5B0B]">
            Note: {receipt.note}
          </div>

          {/* QR Verification & Office Signature Box */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center sm:items-end justify-between gap-6">
            <div className="flex items-center gap-3">
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="Application verification QR code"
                  className="w-24 h-24 rounded-lg border border-slate-200 p-1 bg-white"
                />
              )}
              <div className="text-[11px] text-slate-600 space-y-0.5 max-w-[210px]">
                <p className="font-semibold text-[#0B1F4A]">Scan to Verify Receipt</p>
                <p className="break-all font-mono-tabular text-[10px]">{receipt.verifyUrl}</p>
              </div>
            </div>

            <div className="text-center w-56 pt-8">
              <div className="border-t border-slate-400 pt-1.5 text-xs font-semibold text-[#0B1F4A]">
                School Office Signature &amp; Stamp
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FeePaymentReceiptView({
  receipt,
}: {
  receipt: FeePaymentReceiptData;
}) {
  const { t } = useApp();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  const isPaid = receipt.paymentStatus === 'Paid' && Boolean(receipt.receiptNo);
  const fullVerifyUrl =
    receipt.verifyUrl && typeof window !== 'undefined'
      ? `${window.location.origin}${receipt.verifyUrl}`
      : receipt.verifyUrl || '';

  useEffect(() => {
    if (!fullVerifyUrl) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(fullVerifyUrl, {
      width: 180,
      margin: 1,
      color: { dark: '#0B1F4A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [fullVerifyUrl]);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const logoData = await imageUrlToDataUrl(receipt.logoUrl || SCHOOL_LOGO);

      pdf.setDrawColor(11, 31, 74);
      pdf.setLineWidth(0.7);
      pdf.rect(12, 12, 186, 273);

      pdf.setDrawColor(201, 162, 39);
      pdf.setLineWidth(0.4);
      pdf.rect(14, 14, 182, 269);

      if (logoData) {
        pdf.addImage(logoData, 'PNG', 18, 18, 22, 20);
      }

      pdf.setTextColor(11, 31, 74);
      pdf.setFont('times', 'bold');
      pdf.setFontSize(15);
      pdf.text(receipt.schoolNameEn, 44, 24);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.setTextColor(71, 85, 105);
      pdf.text(receipt.addressEn, 44, 30);
      pdf.text(
        `UDISE Code: ${receipt.udiseCode}${receipt.helplinePhone ? ` · Helpline: ${receipt.helplinePhone}` : ''}`,
        44,
        35
      );

      pdf.setFillColor(11, 31, 74);
      pdf.rect(18, 46, 174, 9, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.text('YEARLY FEE PAYMENT RECEIPT', 105, 52, { align: 'center' });

      pdf.setTextColor(15, 23, 42);
      pdf.setFontSize(10);
      let y = 65;
      const metaRows: Array<[string, string]> = [
        ['Receipt No.', isPaid && receipt.receiptNo ? receipt.receiptNo : 'Payment Pending (Not Issued)'],
        ['Payment Status', isPaid ? 'PAID' : receipt.paymentStatus.toUpperCase()],
        ['Date & Time', formatDateTime(receipt.paidAt)],
        ['Application No.', receipt.applicationNo],
        ['Student Name', receipt.studentName],
        ['Class', `${receipt.className}${receipt.stream ? ` (${receipt.stream})` : ''} · ${receipt.session}`],
        ['Payment Mode', receipt.paymentMode],
        ['Transaction / Ref ID', receipt.transactionRef],
      ];

      for (const [label, val] of metaRows) {
        pdf.setFont('helvetica', 'bold');
        pdf.text(`${label}:`, 20, y);
        pdf.setFont('helvetica', 'normal');
        pdf.text(String(val || '—'), 65, y);
        y += 8;
      }

      y += 4;
      pdf.setFillColor(244, 247, 251);
      pdf.rect(20, y, 170, 8, 'F');
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(11, 31, 74);
      pdf.text('Fee Head', 24, y + 5.5);
      pdf.text('Amount (INR)', 186, y + 5.5, { align: 'right' });
      y += 12;

      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(15, 23, 42);
      const heads =
        receipt.heads.length > 0
          ? receipt.heads
          : receipt.totalAmount !== null
            ? [{ name: 'Yearly Fee', amount: receipt.totalAmount }]
            : [];
      for (const h of heads) {
        pdf.text(h.name, 24, y);
        pdf.text(
          `INR ${h.amount.toLocaleString('en-IN')}`,
          186,
          y,
          { align: 'right' }
        );
        y += 7;
      }

      pdf.setDrawColor(11, 31, 74);
      pdf.line(20, y, 190, y);
      y += 7;
      pdf.setFont('helvetica', 'bold');
      pdf.text('Total Yearly Fee', 24, y);
      pdf.text(
        receipt.totalAmount !== null ? `INR ${receipt.totalAmount.toLocaleString('en-IN')}` : 'Fee not set',
        186,
        y,
        { align: 'right' }
      );
      if (receipt.payableAtAdmission !== null && receipt.payableAtAdmission !== undefined) {
        y += 7;
        pdf.setFont('helvetica', 'normal');
        pdf.text('Amount payable at admission', 24, y);
        pdf.text(
          `INR ${receipt.payableAtAdmission.toLocaleString('en-IN')}`,
          186,
          y,
          { align: 'right' }
        );
      }
      y += 8;
      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(9.5);
      pdf.text(`Amount in Words: ${receipt.amountInWords}`, 24, y);

      if (qrDataUrl) {
        pdf.addImage(qrDataUrl, 'PNG', 20, 222, 32, 32);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(71, 85, 105);
        pdf.text('Scan QR to verify fee receipt', 20, 258);
      }

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.text('This is a computer-generated receipt.', 20, 268);

      pdf.setDrawColor(100, 116, 139);
      pdf.line(135, 246, 188, 246);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9);
      pdf.setTextColor(11, 31, 74);
      pdf.text('School Office Signature & Stamp', 161.5, 252, { align: 'center' });

      const fileLabel = receipt.receiptNo || receipt.applicationNo;
      pdf.save(`${fileLabel}-Fee-Receipt.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="btn-pro btn-pro-navy px-4 py-2 text-xs"
        >
          <Printer className="w-4 h-4" />
          <span>{t.admissionPortal.printReceipt}</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={downloading}
          className="btn-pro btn-pro-gold px-4 py-2 text-xs disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          <span>{downloading ? 'Generating PDF...' : t.admissionPortal.downloadPdf}</span>
        </button>
      </div>

      <div className="receipt-a4-sheet relative bg-white rounded-2xl border-2 border-[#0B1F4A] p-6 sm:p-8 shadow-sm overflow-hidden max-w-3xl mx-auto">
        {/* Faint centered logo watermark (~7% opacity) */}
        <img
          src={receipt.logoUrl || SCHOOL_LOGO}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 m-auto w-72 h-auto object-contain opacity-[0.07]"
        />

        <div className="relative z-10 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 border-b-2 border-[#C9A227] pb-4">
            <img
              src={receipt.logoUrl || SCHOOL_LOGO}
              alt={SCHOOL_LOGO_ALT}
              className="h-16 w-auto object-contain shrink-0"
            />
            <div className="text-center sm:text-left flex-1">
              <h2 className="font-display text-xl font-bold text-[#0B1F4A]">
                {receipt.schoolNameEn}
              </h2>
              <p className="font-['Noto_Sans_Assamese',sans-serif] text-sm font-semibold text-[#9A7A16]">
                {receipt.schoolNameAs}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                {receipt.addressEn} · UDISE Code: <span className="font-mono-tabular font-semibold">{receipt.udiseCode}</span>
                {receipt.helplinePhone ? (
                  <>
                    {' · '}Helpline: <span className="font-mono-tabular font-semibold">{receipt.helplinePhone}</span>
                  </>
                ) : null}
              </p>
            </div>
            <div className="shrink-0">
              {isPaid ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-emerald-600 text-white text-xs font-bold uppercase tracking-wider">
                  <CheckCircle2 className="w-4 h-4" />
                  PAID
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold uppercase tracking-wider">
                  <Clock className="w-4 h-4" />
                  Payment Pending
                </span>
              )}
            </div>
          </div>

          <div className="bg-[#0B1F4A] text-white text-center py-2 px-4 rounded-lg font-display text-sm font-bold uppercase tracking-widest">
            Fee Payment Receipt
          </div>

          {!isPaid && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs font-semibold text-amber-900">
              Payment Pending — Official Receipt Number will be issued only after server payment confirmation.
            </div>
          )}

          {/* Meta Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Receipt No.</p>
              <p className="font-mono-tabular font-bold text-[#0B1F4A]">
                {isPaid && receipt.receiptNo ? receipt.receiptNo : 'Payment Pending'}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Date &amp; Time</p>
              <p className="font-mono-tabular text-slate-800">{formatDateTime(receipt.paidAt)}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Application No.</p>
              <p className="font-mono-tabular font-semibold text-[#0B1F4A]">{receipt.applicationNo}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Student Name</p>
              <p className="font-semibold text-[#0B1F4A]">{receipt.studentName}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Class &amp; Session</p>
              <p className="text-slate-800">
                {receipt.className}
                {receipt.stream ? ` (${receipt.stream})` : ''} · {receipt.session}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Payment Mode &amp; Ref ID</p>
              <p className="font-mono-tabular text-slate-800">
                {receipt.paymentMode} · {receipt.transactionRef}
              </p>
            </div>
          </div>

          {/* Fee Table */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-bold text-[#0B1F4A]">
                <tr>
                  <th className="px-4 py-2.5 text-left">Fee Head</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {receipt.heads.length > 0 ? (
                  receipt.heads.map((h, i) => (
                    <tr key={`${h.name}-${i}`}>
                      <td className="px-4 py-2.5 text-slate-700">{h.name}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-[#0B1F4A] tabular-nums">
                        {formatIndianRupees(h.amount)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-4 py-2.5 text-slate-700">Yearly Fee</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-[#0B1F4A] tabular-nums">
                      {receipt.totalAmount !== null
                        ? formatIndianRupees(receipt.totalAmount)
                        : 'Fee for this class has not been set yet. Please contact the school office.'}
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="bg-[#FEF9E7] border-t-2 border-[#C9A227]/50">
                <tr>
                  <td className="px-4 py-3 font-bold text-[#0B1F4A]">Total Yearly Fee</td>
                  <td className="px-4 py-3 text-right text-base font-bold text-[#0B1F4A] tabular-nums">
                    {receipt.totalAmount !== null
                      ? formatIndianRupees(receipt.totalAmount)
                      : 'Fee not set'}
                  </td>
                </tr>
                {receipt.payableAtAdmission !== null &&
                  receipt.payableAtAdmission !== undefined && (
                    <tr className="border-t border-[#C9A227]/30 text-xs">
                      <td className="px-4 py-2 font-semibold text-[#0B1F4A]">
                        Amount payable at admission
                      </td>
                      <td className="px-4 py-2 text-right font-bold text-[#0B1F4A] tabular-nums">
                        {formatIndianRupees(receipt.payableAtAdmission)}
                      </td>
                    </tr>
                  )}
              </tfoot>
            </table>
          </div>

          <p className="text-xs font-semibold text-slate-700">
            Amount in Words: <span className="text-[#0B1F4A]">{receipt.amountInWords}</span>
          </p>

          {/* Footer: QR + Computer generated notice + Stamp */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center sm:items-end justify-between gap-6">
            <div className="flex items-center gap-3">
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="Fee receipt verification QR code"
                  className="w-24 h-24 rounded-lg border border-slate-200 p-1 bg-white"
                />
              )}
              <div className="text-[11px] text-slate-600 space-y-1">
                <p className="font-semibold text-[#0B1F4A]">This is a computer-generated receipt.</p>
                {receipt.verifyUrl && (
                  <p className="font-mono-tabular text-[10px] break-all max-w-[220px]">
                    Verify: {receipt.verifyUrl}
                  </p>
                )}
              </div>
            </div>

            <div className="text-center w-56 pt-8">
              <div className="border-t border-slate-400 pt-1.5 text-xs font-semibold text-[#0B1F4A]">
                School Office Signature &amp; Stamp
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
