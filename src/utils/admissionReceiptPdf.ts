import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { SCHOOL_LOGO } from '../config/branding';
import {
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

async function urlToDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to load image'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadAdmissionApplicationReceiptPdf(
  config: AdmissionConfig,
  record: SubmittedApplication
): Promise<void> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Double institutional border (navy outer, gold inner)
  pdf.setDrawColor(11, 31, 74);
  pdf.setLineWidth(0.7);
  pdf.rect(12, 12, 186, 273);

  pdf.setDrawColor(201, 162, 39);
  pdf.setLineWidth(0.4);
  pdf.rect(14, 14, 182, 269);

  const logoData = await urlToDataUrl(config.logoUrl || SCHOOL_LOGO);
  if (logoData) {
    const fmt = logoData.includes('image/jpeg') || logoData.includes('image/jpg') ? 'JPEG' : 'PNG';
    try {
      pdf.addImage(logoData, fmt, 18, 17, 20, 20);
    } catch {
      // Ignore logo raster error
    }
  }

  pdf.setTextColor(11, 31, 74);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(13.5);
  pdf.text(`${config.schoolNameEn}${config.schoolPlaceSuffix || ''}`, 42, 23, { maxWidth: 146 });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(71, 85, 105);
  const addressLines = pdf.splitTextToSize(config.addressEn, 146);
  pdf.text(addressLines, 42, 28.5);
  const phoneDisplay = config.helpline.phones?.[0] ? ` · Helpline: ${config.helpline.phones[0]}` : '';
  pdf.text(`UDISE Code: ${config.udiseCode} · ${config.affiliationText}${phoneDisplay}`, 42, 37);

  pdf.setDrawColor(201, 162, 39);
  pdf.setLineWidth(0.5);
  pdf.line(18, 42, 192, 42);

  // Banner bar
  pdf.setFillColor(11, 31, 74);
  pdf.rect(18, 46, 174, 9, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text('ONLINE ADMISSION APPLICATION RECEIPT', 105, 52, { align: 'center' });

  // Student photo on top right if present
  if (record.data.photo?.dataUrl) {
    const photoData = await urlToDataUrl(record.data.photo.dataUrl);
    if (photoData) {
      pdf.setDrawColor(148, 163, 184);
      pdf.rect(158, 60, 32, 38);
      const fmt = photoData.includes('image/png') ? 'PNG' : 'JPEG';
      try {
        pdf.addImage(photoData, fmt, 159, 61, 30, 36);
      } catch {
        // Ignore photo format edge case
      }
    }
  }

  const classDisplay = `${normalizeAdmissionClassName(record.data.className)}${
    record.data.stream ? ` (${record.data.stream})` : ''
  }`;
  const currentAddrText = formatStructuredAddress(
    record.data.current_address,
    record.data.currentAddress
  );
  const permanentAddrText = formatStructuredAddress(
    record.data.permanent_address,
    record.data.permanentAddress
  );

  let y = 65;
  const primaryRows: Array<[string, string]> = [
    ['Application No.', record.applicationNo],
    ['Academic Session', record.data.session],
    ['Submitted On', formatReadableDateTime(record.submittedAt)],
    ['Student Name', record.data.studentName],
    ['Applied Class', classDisplay],
    ['Date of Birth', record.data.dob],
    ['Gender', record.data.gender],
    ['Father Name', record.data.fatherName],
    ['Mother Name', record.data.motherName],
    ['Guardian Mobile', record.data.fatherMobile],
  ];

  pdf.setFontSize(9.5);
  for (const [label, value] of primaryRows) {
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(11, 31, 74);
    pdf.text(`${label}:`, 20, y);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(15, 23, 42);
    pdf.text(String(value || '—'), 60, y, { maxWidth: 94 });
    y += 7;
  }

  y += 2;
  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(11, 31, 74);
  pdf.text('Current Address:', 20, y);
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(15, 23, 42);
  const curLines = pdf.splitTextToSize(currentAddrText || '—', 130);
  pdf.text(curLines, 60, y);
  y += Math.max(7, curLines.length * 4.8 + 2);

  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(11, 31, 74);
  pdf.text('Permanent Address:', 20, y);
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(15, 23, 42);
  const permLines = pdf.splitTextToSize(permanentAddrText || '—', 130);
  pdf.text(permLines, 60, y);
  y += Math.max(7, permLines.length * 4.8 + 3);

  // Required documents to bring (if listed in Admission Settings)
  if (Array.isArray(config.requiredDocuments) && config.requiredDocuments.length > 0) {
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(11, 31, 74);
    pdf.text('Original Documents to Bring for Verification:', 20, y);
    y += 5.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(15, 23, 42);
    for (const doc of config.requiredDocuments.slice(0, 8)) {
      pdf.text(`• ${doc.labelEn}`, 24, y, { maxWidth: 164 });
      y += 5;
    }
    y += 2;
  }

  // Note Box
  const noteY = Math.min(Math.max(y + 2, 195), 214);
  pdf.setFillColor(254, 249, 231);
  pdf.setDrawColor(201, 162, 39);
  pdf.rect(20, noteY, 170, 14, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(120, 88, 12);
  pdf.text('Please visit the school with the original documents for verification.', 24, noteY + 6);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.text('Keep this Application No. safely for tracking application status online.', 24, noteY + 11);

  // QR Code at bottom-left
  try {
    const verifyUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/admission/verify-receipt?no=${encodeURIComponent(record.applicationNo)}`
        : `/admission/verify-receipt?no=${encodeURIComponent(record.applicationNo)}`;
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 160,
      margin: 1,
      color: { dark: '#0B1F4A', light: '#FFFFFF' },
    });
    pdf.addImage(qrDataUrl, 'PNG', 20, 235, 28, 28);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(71, 85, 105);
    pdf.text('Scan QR to verify', 20, 267);
  } catch {
    // Ignore QR failure
  }

  // Signature block bottom-right
  pdf.setDrawColor(100, 116, 139);
  pdf.line(134, 258, 188, 258);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(11, 31, 74);
  pdf.text('School Office Signature & Seal', 161, 264, { align: 'center' });

  pdf.save(`${record.applicationNo}-Application-Receipt.pdf`);
}
