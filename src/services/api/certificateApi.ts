import {
  ApiAuthError,
  ApiValidationError,
  assertMockMode,
  mockDelay,
  readLocalJson,
  sanitizeText,
  writeLocalJson,
} from './client';
import {
  MOCK_ADMISSION_CONFIG,
  MOCK_SAMPLE_STUDENT,
  SAMPLE_CERTIFICATE_REQUESTS,
} from './mockConfig';
import { getCurrentStudentSession } from './studentApi';
import type {
  CertificateApiAdapter,
  CertificateDownloadResult,
  CertificateRequestRecord,
  CertificateType,
  RequestCertificatePayload,
} from './types';

export const CERTIFICATE_TYPES: CertificateType[] = [
  'Transfer Certificate',
  'Bonafide',
  'Character',
  'ID Card duplicate',
];

const DOWNLOADABLE_TYPES = new Set<CertificateType>(['Bonafide', 'Character']);
const STORAGE_KEY = 'gbss_student_certificates_mock_v1';

export function isCertificateDownloadEligible(req: CertificateRequestRecord): boolean {
  return Boolean(
    req.downloadAllowed &&
      req.status === 'Issued' &&
      DOWNLOADABLE_TYPES.has(req.type) &&
      req.certificateNo
  );
}

function normalizeRecord(raw: CertificateRequestRecord): CertificateRequestRecord {
  const safeType: CertificateType = CERTIFICATE_TYPES.includes(raw.type)
    ? raw.type
    : 'Bonafide';
  const canDownload = Boolean(
    raw.downloadAllowed &&
      raw.status === 'Issued' &&
      DOWNLOADABLE_TYPES.has(safeType) &&
      raw.certificateNo
  );
  return {
    id: sanitizeText(raw.id, 60),
    requestNo: sanitizeText(raw.requestNo, 40),
    admissionNo: sanitizeText(raw.admissionNo, 40),
    type: safeType,
    purpose: sanitizeText(raw.purpose, 300),
    copies: Math.min(5, Math.max(1, Math.floor(Number(raw.copies) || 1))),
    requestedAt: sanitizeText(raw.requestedAt, 40),
    updatedAt: sanitizeText(raw.updatedAt, 40),
    status: raw.status,
    rejectReason: raw.rejectReason ? sanitizeText(raw.rejectReason, 300) : undefined,
    certificateNo: raw.certificateNo ? sanitizeText(raw.certificateNo, 60) : undefined,
    downloadAllowed: canDownload,
    officeMessage: sanitizeText(raw.officeMessage || 'Collect from school office', 160),
    isSample: Boolean(raw.isSample),
  };
}

function loadAllRequests(): CertificateRequestRecord[] {
  const stored = readLocalJson<CertificateRequestRecord[] | null>(STORAGE_KEY, null);
  if (Array.isArray(stored)) {
    return stored.map(normalizeRecord);
  }
  const seeded = SAMPLE_CERTIFICATE_REQUESTS.map(normalizeRecord);
  writeLocalJson(STORAGE_KEY, seeded);
  return seeded;
}

function saveAllRequests(records: CertificateRequestRecord[]): void {
  writeLocalJson(STORAGE_KEY, records.map(normalizeRecord));
}

function requireStudentSession() {
  const session = getCurrentStudentSession();
  if (!session) {
    throw new ApiAuthError('Your session has expired. Please log in again.');
  }
  return session;
}

function escapePdfText(value: string): string {
  return value
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Generates a lightweight, valid single-page A4 PDF (base64 data URL) for mock downloads
 * of Issued Bonafide / Character certificates. Reads school and student metadata strictly
 * from mock config/session (no hardcoded values).
 */
function buildSampleCertificatePdfDataUrl(req: CertificateRequestRecord): string {
  const schoolLine = `${MOCK_ADMISSION_CONFIG.schoolNameEn.toUpperCase()}${MOCK_ADMISSION_CONFIG.schoolPlaceSuffix.toUpperCase()}`;
  const addressLine = MOCK_ADMISSION_CONFIG.addressEn;
  const affiliationLine = `UDISE: ${MOCK_ADMISSION_CONFIG.udiseCode} | ${MOCK_ADMISSION_CONFIG.affiliationText}`;
  const profile = MOCK_SAMPLE_STUDENT.profile;
  const issuedDate = req.updatedAt.slice(0, 10);

  const lines: Array<{ text: string; size: number; y: number; bold?: boolean }> = [
    { text: schoolLine, size: 15, y: 780, bold: true },
    { text: addressLine, size: 10, y: 762 },
    { text: affiliationLine, size: 9, y: 748 },
    {
      text: `${req.type.toUpperCase()} CERTIFICATE (SAMPLE MOCK PDF)`,
      size: 14,
      y: 700,
      bold: true,
    },
    { text: `Certificate No.: ${req.certificateNo || 'PENDING'}`, size: 10, y: 668, bold: true },
    { text: `Request No.: ${req.requestNo}    |    Issue Date: ${issuedDate}`, size: 10, y: 650 },
    { text: 'To Whom It May Concern,', size: 11, y: 608, bold: true },
    {
      text: `This is to certify that ${profile.studentName} (Admission No.: ${profile.admissionNo}),`,
      size: 11,
      y: 582,
    },
    {
      text: `son/daughter of ${profile.fatherName} and ${profile.motherName},`,
      size: 11,
      y: 564,
    },
    {
      text: `is a bonafide student of ${profile.className} (Section ${profile.section}, Roll No. ${profile.rollNo})`,
      size: 11,
      y: 546,
    },
    {
      text: `during the academic session ${profile.session}.`,
      size: 11,
      y: 528,
    },
    {
      text:
        req.type === 'Character'
          ? 'To the best of our knowledge, the student bears a good moral character.'
          : 'Date of Birth as per school admission register: ' + profile.dob + '.',
      size: 11,
      y: 498,
    },
    {
      text: `Stated Purpose: ${req.purpose}`,
      size: 10,
      y: 468,
    },
    {
      text: 'NOTE: This is a sample mock-mode PDF preview. Collect the official stamped',
      size: 9,
      y: 418,
    },
    {
      text: 'and signed certificate from the school office.',
      size: 9,
      y: 404,
    },
    { text: 'Authorized Signatory / Principal', size: 10, y: 310, bold: true },
    { text: schoolLine, size: 9, y: 295 },
  ];

  const streamParts = ['0.043 0.122 0.290 rg'];
  streamParts.push('45 734 m 550 734 l 1.2 w 0.788 0.635 0.153 RG S');
  streamParts.push('0 0 0 rg');

  for (const item of lines) {
    const font = item.bold ? 'F2' : 'F1';
    streamParts.push(
      `BT /${font} ${item.size} Tf 50 ${item.y} Td (${escapePdfText(item.text)}) Tj ET`
    );
  }

  const contentStream = streamParts.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj',
    `4 0 obj << /Length ${contentStream.length} >> stream\n${contentStream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += `${obj}\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const encoded =
    typeof window !== 'undefined' && typeof window.btoa === 'function'
      ? window.btoa(pdf)
      : '';
  return `data:application/pdf;base64,${encoded}`;
}

const mockCertificateAdapter: CertificateApiAdapter = {
  async listMyCertificateRequests(): Promise<CertificateRequestRecord[]> {
    await mockDelay(220);
    const session = requireStudentSession();
    const all = loadAllRequests();
    return all
      .filter((r) => r.admissionNo.toUpperCase() === session.admissionNo.toUpperCase())
      .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  },

  async requestCertificate(
    payload: RequestCertificatePayload
  ): Promise<CertificateRequestRecord> {
    await mockDelay(280);
    const session = requireStudentSession();

    if (!CERTIFICATE_TYPES.includes(payload.type)) {
      throw new ApiValidationError('Please select a valid certificate type.');
    }

    const purpose = sanitizeText(payload.purpose, 300);
    if (purpose.length < 3) {
      throw new ApiValidationError('Please enter the purpose for this certificate (at least 3 characters).');
    }

    const copies = Math.floor(Number(payload.copies));
    if (!Number.isFinite(copies) || copies < 1 || copies > 5) {
      throw new ApiValidationError('Number of copies must be between 1 and 5.');
    }

    if (!payload.confirmed) {
      throw new ApiValidationError(
        'Please tick the confirmation checkbox before submitting your request.'
      );
    }

    const all = loadAllRequests();
    const duplicatePending = all.find(
      (r) =>
        r.admissionNo.toUpperCase() === session.admissionNo.toUpperCase() &&
        r.type === payload.type &&
        r.status === 'Pending'
    );

    if (duplicatePending) {
      throw new ApiValidationError(
        `You already have a pending request (${duplicatePending.requestNo}) for ${payload.type}. Please wait until the school office processes it.`
      );
    }

    const now = new Date();
    const year = now.getFullYear();
    const nextSeq = all.length + 1;
    const requestNo = `CERT-${year}-${String(nextSeq).padStart(4, '0')}`;
    const iso = now.toISOString();

    const created: CertificateRequestRecord = {
      id: `cert-${now.getTime()}-${nextSeq}`,
      requestNo,
      admissionNo: session.admissionNo,
      type: payload.type,
      purpose,
      copies,
      requestedAt: iso,
      updatedAt: iso,
      status: 'Pending',
      downloadAllowed: false,
      officeMessage: 'Collect from school office',
      isSample: false,
    };

    saveAllRequests([created, ...all]);
    return created;
  },

  async getCertificateDownload(requestId: string): Promise<CertificateDownloadResult> {
    await mockDelay(240);
    const session = requireStudentSession();
    const cleanId = sanitizeText(requestId, 60);
    const all = loadAllRequests();
    const found = all.find(
      (r) =>
        r.id === cleanId &&
        r.admissionNo.toUpperCase() === session.admissionNo.toUpperCase()
    );

    if (!found) {
      throw new ApiValidationError('Certificate request not found.');
    }

    if (!isCertificateDownloadEligible(found)) {
      throw new ApiValidationError(
        'PDF download is not enabled for this certificate. Please collect the printed certificate from the school office.'
      );
    }

    const safeTypeSlug = found.type.toLowerCase().replace(/\s+/g, '-');
    return {
      requestId: found.id,
      requestNo: found.requestNo,
      certificateNo: found.certificateNo || found.requestNo,
      type: found.type as 'Bonafide' | 'Character',
      fileName: `${safeTypeSlug}-${found.certificateNo || found.requestNo}.pdf`,
      mimeType: 'application/pdf',
      dataUrl: buildSampleCertificatePdfDataUrl(found),
    };
  },
};

export async function requestCertificate(
  payload: RequestCertificatePayload
): Promise<CertificateRequestRecord> {
  assertMockMode('requestCertificate');
  return mockCertificateAdapter.requestCertificate(payload);
}

export async function listMyCertificateRequests(): Promise<CertificateRequestRecord[]> {
  assertMockMode('listMyCertificateRequests');
  return mockCertificateAdapter.listMyCertificateRequests();
}

export async function getCertificateDownload(
  requestId: string
): Promise<CertificateDownloadResult> {
  assertMockMode('getCertificateDownload');
  return mockCertificateAdapter.getCertificateDownload(requestId);
}
