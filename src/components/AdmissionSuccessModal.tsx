import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Printer, X } from 'lucide-react';
import { SCHOOL_LOGO } from '../config/branding';
import { useApp } from '../context/AppContext';
import {
  normalizeAdmissionClassName,
  type AdmissionConfig,
  type SubmittedApplication,
} from '../services/api';
import { downloadAdmissionApplicationReceiptPdf } from '../utils/admissionReceiptPdf';

interface AdmissionSuccessModalProps {
  isOpen: boolean;
  config: AdmissionConfig;
  record: SubmittedApplication | null;
  onPrintReceipt: (record: SubmittedApplication) => void;
  onClose: () => void;
}

const CONFETTI_PARTICLES: Array<{
  tx: string;
  ty: string;
  rot: string;
  color: string;
  size: number;
}> = [
  { tx: '-34px', ty: '-26px', rot: '25deg', color: '#C9A227', size: 6 },
  { tx: '34px', ty: '-24px', rot: '-35deg', color: '#16A34A', size: 6 },
  { tx: '-40px', ty: '6px', rot: '50deg', color: '#0B1F4A', size: 5 },
  { tx: '40px', ty: '8px', rot: '-45deg', color: '#E2BE4B', size: 5 },
  { tx: '-20px', ty: '-38px', rot: '70deg', color: '#10B981', size: 5 },
  { tx: '22px', ty: '-36px', rot: '-65deg', color: '#1D4ED8', size: 5 },
  { tx: '-26px', ty: '28px', rot: '35deg', color: '#C9A227', size: 5 },
  { tx: '26px', ty: '28px', rot: '-30deg', color: '#16A34A', size: 5 },
];

export function AdmissionSuccessModal({
  isOpen,
  config,
  record,
  onPrintReceipt,
  onClose,
}: AdmissionSuccessModalProps) {
  const { t } = useApp();
  const copy = t.admissionSuccessPopup;

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const initialFocusRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Move focus into the popup on open, keep focus trapped inside, prevent Esc close, restore focus on close
  useEffect(() => {
    if (!isOpen || !record) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const frameId = window.requestAnimationFrame(() => {
      if (initialFocusRef.current) {
        initialFocusRef.current.focus();
      } else {
        dialogRef.current?.focus();
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      if (e.key !== 'Tab' || !dialogRef.current) return;

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);

      if (focusable.length === 0) {
        e.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (e.shiftKey) {
        if (active === first || !dialogRef.current.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialogRef.current.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.cancelAnimationFrame(frameId);
      document.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = prevOverflow;
      if (previousFocusRef.current && document.contains(previousFocusRef.current)) {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen, record]);

  if (!isOpen || !record || !record.applicationNo) {
    return null;
  }

  const handleCopyAppNo = async () => {
    try {
      await navigator.clipboard.writeText(record.applicationNo);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback selection copy if clipboard API blocked
      const input = document.createElement('input');
      input.value = record.applicationNo;
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        // Ignore
      } finally {
        document.body.removeChild(input);
      }
    }
  };

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await downloadAdmissionApplicationReceiptPdf(config, record);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const classDisplay = `${normalizeAdmissionClassName(record.data.className)}${
    record.data.stream ? ` (${record.data.stream})` : ''
  }`;
  const requiredDocs = Array.isArray(config.requiredDocuments)
    ? config.requiredDocuments.filter((d) => Boolean(d.labelEn || d.labelAs))
    : [];

  return (
    <div
      className="admission-success-backdrop fixed inset-0 z-50 bg-[#0B1F4A]/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      aria-hidden="false"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={copy.dialogAriaLabel}
        aria-labelledby="admission-success-title-en admission-success-title-as"
        tabIndex={-1}
        className="admission-success-card w-full max-w-[520px] max-h-[92dvh] overflow-y-auto custom-gold-scroll bg-white p-5 sm:p-7 space-y-5 outline-none"
      >
        {/* Top School Logo & Animated Green Check */}
        <div className="flex flex-col items-center text-center space-y-3">
          <img
            src={config.logoUrl || SCHOOL_LOGO}
            alt={config.schoolNameEn}
            referrerPolicy="no-referrer"
            className="h-10 w-10 object-contain"
          />

          <div className="relative inline-flex items-center justify-center w-16 h-16">
            {CONFETTI_PARTICLES.map((p, idx) => (
              <span
                key={idx}
                aria-hidden="true"
                className="admission-confetti-spark rounded-xs"
                style={
                  {
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    marginLeft: `-${p.size / 2}px`,
                    marginTop: `-${p.size / 2}px`,
                    backgroundColor: p.color,
                    '--tx': p.tx,
                    '--ty': p.ty,
                    '--rot': p.rot,
                  } as React.CSSProperties
                }
              />
            ))}
            <div className="admission-check-wrap w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center">
              <svg
                className="w-14 h-14"
                viewBox="0 0 52 52"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  className="admission-check-circle"
                  cx="26"
                  cy="26"
                  r="24"
                  stroke="#16A34A"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  className="admission-check-tick"
                  d="M15.5 26.8 L22.5 33.8 L36.8 19.2"
                  stroke="#16A34A"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Bilingual Messages: English + Thin Gold Divider + Assamese */}
        <div className="text-center space-y-3.5">
          <div className="space-y-1">
            <h2
              id="admission-success-title-en"
              className="font-display text-[22px] leading-[1.3] font-bold text-[#0B1F4A] text-balance"
            >
              {copy.titleEn}
            </h2>
            <p className="text-[16px] leading-[1.55] text-slate-700">
              {copy.textEn}
            </p>
          </div>

          <div
            aria-hidden="true"
            className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#C9A227] to-transparent"
          />

          <div
            lang="as"
            className="space-y-1 font-['Noto_Sans_Assamese',sans-serif]"
          >
            <h2
              id="admission-success-title-as"
              className="text-[22px] leading-[1.4] font-bold text-[#0B1F4A] text-balance"
            >
              {copy.titleAs}
            </h2>
            <p className="text-[16px] leading-[1.6] text-slate-700">
              {copy.textAs}
            </p>
          </div>
        </div>

        {/* Summary Box from Server Response */}
        <div className="rounded-2xl bg-[#F8FAFE] border border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
            <div>
              <p className="text-xs font-semibold text-slate-600">
                {copy.applicationNoLabel}
              </p>
              <p className="font-mono-tabular text-xl font-extrabold text-[#0B1F4A] tracking-wide mt-0.5">
                {record.applicationNo}
              </p>
            </div>
            <button
              ref={initialFocusRef}
              type="button"
              onClick={() => void handleCopyAppNo()}
              aria-label={`${copy.copyBtn} ${record.applicationNo}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0B1F4A] hover:border-[#C9A227] hover:bg-[#FEF9E7] transition-colors shrink-0"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#0B1F4A]" aria-hidden="true" />
              )}
              <span>{copied ? copy.copiedBtn : copy.copyBtn}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                {copy.studentNameLabel}
              </p>
              <p className="font-bold text-[#0B1F4A] mt-0.5 break-words">
                {record.data.studentName}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">
                {copy.classLabel}
              </p>
              <p className="font-bold text-[#0B1F4A] mt-0.5">
                {classDisplay} · {record.data.session}
              </p>
            </div>
          </div>
        </div>

        {/* Required Documents (shown ONLY when listed in Admission Settings) */}
        {requiredDocs.length > 0 && (
          <div className="rounded-2xl bg-[#FEF9E7]/70 border border-[#C9A227]/40 p-4 space-y-2">
            <p className="text-xs font-bold text-[#0B1F4A]">
              {copy.documentsToBringHeading}
            </p>
            <ul className="list-disc list-inside space-y-1 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
              {requiredDocs.map((doc) => (
                <li key={doc.id}>
                  <span className="font-medium text-slate-800">{doc.labelEn}</span>
                  {doc.labelAs && doc.labelAs !== doc.labelEn ? (
                    <span
                      lang="as"
                      className="font-['Noto_Sans_Assamese',sans-serif] text-slate-600"
                    >
                      {' '}
                      / {doc.labelAs}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onPrintReceipt(record)}
            className="btn-pro btn-pro-gold w-full py-3 px-4 text-sm font-bold whitespace-nowrap"
          >
            <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.printReceiptBtn}</span>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() => void handleDownloadPdf()}
              className="btn-pro btn-pro-navy w-full py-2.5 px-4 text-xs sm:text-sm font-bold whitespace-nowrap disabled:opacity-60"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{downloadingPdf ? copy.downloadingPdfBtn : copy.downloadPdfBtn}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="btn-pro btn-pro-outline w-full py-2.5 px-4 text-xs sm:text-sm font-bold whitespace-nowrap"
            >
              <X className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.closeBtn}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
