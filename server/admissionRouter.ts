import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type AdmissionApplicationStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Documents Required'
  | 'Approved'
  | 'Rejected'
  | 'Waitlisted';

export type AdmissionPaymentStatus = 'Pending' | 'Paid' | 'Failed' | 'Refunded';
export type AdmissionDocumentType = 'photo' | 'birth_certificate' | 'marksheet_tc' | 'other';

export interface AdmissionFeeHead {
  name: string;
  amount: number;
}

export interface StoredAdmissionDoc {
  docId: string;
  docType: AdmissionDocumentType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storedFilename: string;
  uploadedAt: string;
}

export interface EncryptedAadhaar {
  iv: string;
  tag: string;
  cipher: string;
}

export interface StoredAdmissionApplication {
  applicationNo: string;
  session: string;
  classId: string;
  className: string;
  stream?: string;
  studentName: string;
  dob: string;
  gender: string;
  bloodGroup?: string;
  religionOrCategory?: string;
  nationality: string;
  aadhaarEncrypted?: EncryptedAadhaar;
  aadhaarMasked?: string;
  presentAddress: string;
  permanentAddress: string;
  previousSchool?: string;
  previousClass?: string;
  previousMarks?: string;
  fatherName: string;
  motherName: string;
  guardianName: string;
  guardianOccupation?: string;
  guardianMobile: string;
  guardianEmail?: string;
  guardianRelation: string;
  documents: StoredAdmissionDoc[];
  status: AdmissionApplicationStatus;
  remarks?: string;
  paymentStatus: AdmissionPaymentStatus;
  feeHeads: AdmissionFeeHead[];
  feeAmount: number | null;
  paymentMode?: 'Online' | 'School Office' | null;
  gatewayOrderId?: string | null;
  transactionRef?: string | null;
  receiptNo?: string | null;
  paidAt?: string | null;
  syncedToErp: boolean;
  consentAcceptedAt: string;
  createdAt: string;
  updatedAt: string;
}

interface AdmissionStore {
  appSequence: number;
  receiptSequence: number;
  officeRefSequence: number;
  pendingDocs: StoredAdmissionDoc[];
  applications: StoredAdmissionApplication[];
}

interface CaptchaChallenge {
  id: string;
  answer: string;
  expiresAt: number;
}

interface OtpChallenge {
  id: string;
  mobile: string;
  purpose: 'apply' | 'track';
  applicationNo?: string;
  otpHash: string;
  expiresAt: number;
  attempts: number;
}

export interface AdmissionDeps {
  dataDir: string;
  signingSecret: string;
  readSiteContent: () => Record<string, unknown>;
  callErp: <T>(
    endpoint: string,
    init?: RequestInit
  ) => Promise<{ connected: boolean; ok: boolean; status: number; data: T | null }>;
  isErpConnected: () => boolean;
  dispatchSmsOtp: (mobile: string, otp: string) => Promise<{ configured: boolean; sent: boolean }>;
}

const MAX_DOC_BYTES = 5 * 1024 * 1024;
const VALID_DOC_TYPES = new Set<AdmissionDocumentType>([
  'photo',
  'birth_certificate',
  'marksheet_tc',
  'other',
]);

const captchaMap = new Map<string, CaptchaChallenge>();
const otpMap = new Map<string, OtpChallenge>();
const rateWindows = new Map<string, number[]>();

function hitRateLimit(key: string, maxRequests: number, windowMs: number): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const arr = (rateWindows.get(key) || []).filter((ts) => ts > cutoff);
  if (arr.length >= maxRequests) {
    const oldest = arr[0] || now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateWindows.set(key, arr);
    return { allowed: false, retryAfterSeconds };
  }
  arr.push(now);
  rateWindows.set(key, arr);
  return { allowed: true };
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function sanitizeText(val: unknown, maxLen = 200): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeMobile(mobile: unknown): string {
  if (typeof mobile !== 'string') return '';
  const digits = mobile.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/\s+/g, ' ').trim();
}

function maskAadhaar(digits: string): string {
  const clean = digits.replace(/\D/g, '');
  if (clean.length !== 12) return '';
  return `XXXX-XXXX-${clean.slice(-4)}`;
}

function getEncryptionKey(signingSecret: string): Buffer {
  const raw = (process.env.ADMISSION_DATA_ENCRYPTION_KEY || '').trim() || signingSecret;
  return crypto.createHash('sha256').update(raw).digest();
}

function encryptSensitive(plain: string, signingSecret: string): EncryptedAadhaar {
  const key = getEncryptionKey(signingSecret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    cipher: encrypted.toString('base64'),
  };
}

function hashOtp(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifyOtpHash(plain: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(plain, salt, 32);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function timingSafeStr(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function signToken(payload: Record<string, unknown>, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken<T extends { exp?: number }>(token: string, secret: string): T | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  if (!timingSafeStr(sig, expected)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T;
    if (!decoded.exp || Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

function hasValidMagicBytes(mimeType: string, buf: Buffer): boolean {
  if (mimeType === 'image/png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (mimeType === 'image/jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'application/pdf') {
    return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  return false;
}

function toInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '—';
  return parts.map((p) => `${p.charAt(0).toUpperCase()}.`).join(' ');
}

function numberToWordsIndian(num: number | null): string {
  if (num === null || Number.isNaN(num) || num < 0) return 'Amount Not Set';
  const rounded = Math.round(num);
  if (rounded === 0) return 'Rupees Zero Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (n: number): string => {
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ''}`.trim();
  };

  const segments: string[] = [];
  let rem = rounded;

  const crore = Math.floor(rem / 10000000);
  rem %= 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  rem %= 1000;
  const hundred = Math.floor(rem / 100);
  rem %= 100;

  if (crore > 0) segments.push(`${twoDigits(crore)} Crore`);
  if (lakh > 0) segments.push(`${twoDigits(lakh)} Lakh`);
  if (thousand > 0) segments.push(`${twoDigits(thousand)} Thousand`);
  if (hundred > 0) segments.push(`${ones[hundred]} Hundred`);
  if (rem > 0) segments.push(twoDigits(rem));

  return `Rupees ${segments.join(' ')} Only`;
}

async function dispatchAdmissionNotification(opts: {
  mobile: string;
  email?: string;
  subject: string;
  smsMessage: string;
  emailMessage: string;
}): Promise<void> {
  const smsUrl = (process.env.SMS_GATEWAY_URL || '').trim();
  const smsKey = (process.env.SMS_GATEWAY_KEY || '').trim();
  if (smsUrl && opts.mobile) {
    try {
      const parsed = new URL(smsUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        await fetch(smsUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(smsKey ? { Authorization: `Bearer ${smsKey}`, 'X-API-Key': smsKey } : {}),
          },
          body: JSON.stringify({ to: opts.mobile, message: opts.smsMessage }),
          signal: AbortSignal.timeout(6000),
        });
      }
    } catch {
      // Gateway call failure should not block admission state persistence
    }
  }

  const emailUrl = (process.env.EMAIL_OTP_GATEWAY_URL || '').trim();
  const emailKey = (process.env.EMAIL_OTP_GATEWAY_KEY || '').trim();
  if (emailUrl && opts.email) {
    try {
      const parsed = new URL(emailUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        await fetch(emailUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(emailKey ? { Authorization: `Bearer ${emailKey}`, 'X-API-Key': emailKey } : {}),
          },
          body: JSON.stringify({
            to: opts.email,
            subject: opts.subject,
            message: opts.emailMessage,
          }),
          signal: AbortSignal.timeout(6000),
        });
      }
    } catch {
      // Ignore email gateway failure
    }
  }
}

export function createAdmissionRouter(deps: AdmissionDeps) {
  const router = express.Router();
  const STORE_PATH = path.resolve(deps.dataDir, 'admissionStore.json');
  const DOCS_DIR = path.resolve(deps.dataDir, 'admission-docs');
  fs.mkdirSync(DOCS_DIR, { recursive: true });

  setInterval(() => {
    const now = Date.now();
    for (const [k, c] of captchaMap.entries()) {
      if (now > c.expiresAt) captchaMap.delete(k);
    }
    for (const [k, o] of otpMap.entries()) {
      if (now > o.expiresAt + 5 * 60 * 1000) otpMap.delete(k);
    }
  }, 60_000);

  function readStore(): AdmissionStore {
    if (!fs.existsSync(STORE_PATH)) {
      const init: AdmissionStore = {
        appSequence: 0,
        receiptSequence: 0,
        officeRefSequence: 0,
        pendingDocs: [],
        applications: [],
      };
      fs.writeFileSync(STORE_PATH, JSON.stringify(init, null, 2), 'utf8');
      return init;
    }
    const raw = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<AdmissionStore>;
    return {
      appSequence: raw.appSequence || 0,
      receiptSequence: raw.receiptSequence || 0,
      officeRefSequence: raw.officeRefSequence || 0,
      pendingDocs: Array.isArray(raw.pendingDocs) ? raw.pendingDocs : [],
      applications: Array.isArray(raw.applications) ? raw.applications : [],
    };
  }

  function saveStore(store: AdmissionStore): void {
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  }

  function makeSignedDocUrl(docId: string): string {
    const token = signToken(
      { kind: 'doc', docId, exp: Date.now() + 24 * 60 * 60 * 1000 },
      deps.signingSecret
    );
    return `/api/admission/documents/${encodeURIComponent(docId)}?token=${encodeURIComponent(token)}`;
  }

  function toPublicDoc(d: StoredAdmissionDoc) {
    return {
      docId: d.docId,
      docType: d.docType,
      originalName: d.originalName,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      uploadedAt: d.uploadedAt,
      accessUrl: makeSignedDocUrl(d.docId),
    };
  }

  function toPublicApplication(app: StoredAdmissionApplication) {
    return {
      applicationNo: app.applicationNo,
      session: app.session,
      classId: app.classId,
      className: app.className,
      stream: app.stream,
      studentName: app.studentName,
      dob: app.dob,
      gender: app.gender,
      bloodGroup: app.bloodGroup,
      religionOrCategory: app.religionOrCategory,
      nationality: app.nationality,
      aadhaarMasked: app.aadhaarMasked,
      presentAddress: app.presentAddress,
      permanentAddress: app.permanentAddress,
      previousSchool: app.previousSchool,
      previousClass: app.previousClass,
      previousMarks: app.previousMarks,
      fatherName: app.fatherName,
      motherName: app.motherName,
      guardianName: app.guardianName,
      guardianOccupation: app.guardianOccupation,
      guardianMobile: app.guardianMobile,
      guardianEmail: app.guardianEmail,
      guardianRelation: app.guardianRelation,
      documents: (app.documents || []).map(toPublicDoc),
      status: app.status,
      remarks: app.remarks,
      paymentStatus: app.paymentStatus,
      feeHeads: app.feeHeads || [],
      feeAmount: app.feeAmount,
      paymentMode: app.paymentMode ?? null,
      transactionRef: app.transactionRef ?? null,
      receiptNo: app.paymentStatus === 'Paid' ? (app.receiptNo ?? null) : null,
      paidAt: app.paidAt ?? null,
      syncedToErp: app.syncedToErp,
      createdAt: app.createdAt,
      updatedAt: app.updatedAt,
    };
  }

  function buildReceiptPayload(
    app: StoredAdmissionApplication,
    receiptType: 'application' | 'fee'
  ) {
    const content = deps.readSiteContent() as {
      school?: {
        nameEn?: string;
        nameAs?: string;
        locationEn?: string;
        udiseCode?: string;
        schoolCode?: string;
        logoUrl?: string | null;
      };
      contact?: {
        addressEn?: string;
        phone?: string;
        helplinePhones?: string[];
      };
    };
    const schoolNameEn =
      content.school?.nameEn || 'Gopinath Bordoloi Sr. Sec. School, Paglahat';
    const schoolNameAs =
      content.school?.nameAs || 'গোপীনাথ বৰদলৈ ছিনিয়ৰ ছেকেণ্ডাৰী স্কুল, পাগলাহাট';
    const addressEn =
      content.contact?.addressEn ||
      content.school?.locationEn ||
      'Bahakati, Paglahat, Dhubri (Assam) 783332';
    const helplinePhonesList = Array.isArray(content.contact?.helplinePhones)
      ? content.contact.helplinePhones.map((p) => String(p).trim()).filter(Boolean)
      : [];
    const helplinePhone =
      helplinePhonesList.length > 0
        ? helplinePhonesList.join(' | ')
        : (content.contact?.phone || '').trim();
    const udiseCode =
      content.school?.udiseCode || content.school?.schoolCode || '18020200403';
    const logoUrl = content.school?.logoUrl || '/logo.png';

    if (receiptType === 'fee') {
      const isPaid = app.paymentStatus === 'Paid' && Boolean(app.receiptNo);
      return {
        receiptType: 'fee' as const,
        schoolNameEn,
        schoolNameAs,
        addressEn,
        helplinePhone,
        udiseCode,
        logoUrl,
        receiptNo: isPaid ? app.receiptNo || null : null,
        paymentStatus: app.paymentStatus,
        paidAt: isPaid ? app.paidAt || app.updatedAt : null,
        applicationNo: app.applicationNo,
        session: app.session,
        studentName: app.studentName,
        className: app.className,
        stream: app.stream,
        guardianName: app.guardianName,
        heads: app.feeHeads || [],
        totalAmount: app.feeAmount,
        amountInWords: numberToWordsIndian(app.feeAmount),
        paymentMode: app.paymentMode || 'School Office',
        transactionRef: app.transactionRef || 'Pending',
        verifyUrl:
          isPaid && app.receiptNo
            ? `/admission/verify-receipt?no=${encodeURIComponent(app.receiptNo)}`
            : `/admission/verify-receipt?no=${encodeURIComponent(app.applicationNo)}`,
      };
    }

    const photoDoc = (app.documents || []).find(
      (d) => d.docType === 'photo' && d.mimeType.startsWith('image/')
    );

    return {
      receiptType: 'application' as const,
      schoolNameEn,
      schoolNameAs,
      addressEn,
      helplinePhone,
      udiseCode,
      logoUrl,
      applicationNo: app.applicationNo,
      session: app.session,
      submittedAt: app.createdAt,
      studentName: app.studentName,
      dob: app.dob,
      className: app.className,
      stream: app.stream,
      guardianName: app.guardianName,
      guardianMobile: app.guardianMobile,
      documents: (app.documents || []).map((d) => ({
        docId: d.docId,
        docType: d.docType,
        originalName: d.originalName,
      })),
      photoUrl: photoDoc ? makeSignedDocUrl(photoDoc.docId) : null,
      verifyUrl: `/admission/verify-receipt?no=${encodeURIComponent(app.applicationNo)}`,
      note: 'Admission is subject to approval by the school.',
    };
  }

  function makeAppAccessToken(applicationNo: string): string {
    return signToken(
      { kind: 'app_access', applicationNo, exp: Date.now() + 2 * 60 * 60 * 1000 },
      deps.signingSecret
    );
  }

  function verifyAppAccessToken(token: string, expectedAppNo: string): boolean {
    const decoded = verifyToken<{ kind?: string; applicationNo?: string; exp?: number }>(
      token,
      deps.signingSecret
    );
    return Boolean(
      decoded &&
        decoded.kind === 'app_access' &&
        decoded.applicationNo === expectedAppNo
    );
  }

  // ---------------- CAPTCHA CHALLENGE ----------------
  router.get('/api/admission/captcha', (req, res) => {
    const rl = hitRateLimit(`adm_cap:${getClientIp(req)}`, 30, 5 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many CAPTCHA requests. Please wait a moment.' });
      return;
    }

    const useAdd = crypto.randomInt(0, 2) === 0;
    const a = crypto.randomInt(10, 40);
    const b = crypto.randomInt(2, 9);
    const question = useAdd ? `${a} + ${b} = ?` : `${a} - ${b} = ?`;
    const answer = String(useAdd ? a + b : a - b);
    const captchaId = crypto.randomBytes(16).toString('hex');

    captchaMap.set(captchaId, {
      id: captchaId,
      answer,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    const noiseY1 = crypto.randomInt(10, 38);
    const noiseY2 = crypto.randomInt(10, 38);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="176" height="48" viewBox="0 0 176 48">
      <rect width="176" height="48" rx="8" fill="#0B1F4A"/>
      <line x1="6" y1="${noiseY1}" x2="170" y2="${noiseY2}" stroke="#C9A227" stroke-opacity="0.45" stroke-width="1.5"/>
      <line x1="12" y1="${46 - noiseY1}" x2="164" y2="${46 - noiseY2}" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="1"/>
      <text x="88" y="31" text-anchor="middle" font-family="monospace" font-size="21" font-weight="bold" letter-spacing="2" fill="#E6D399">${question}</text>
    </svg>`;

    const svgDataUri = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;

    res.json({
      captchaId,
      svgDataUri,
      accessiblePrompt: `Solve: ${question}`,
    });
  });

  // ---------------- GUARDIAN MOBILE OTP ----------------
  router.post('/api/admission/send-otp', async (req, res) => {
    const ip = getClientIp(req);
    const mobile = normalizeMobile(req.body?.mobile);
    const purpose = req.body?.purpose === 'track' ? 'track' : 'apply';
    const applicationNo = sanitizeText(req.body?.applicationNo, 40).toUpperCase();

    const rl = hitRateLimit(`adm_otp_send:${ip}:${mobile}`, 5, 10 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Too many OTP requests. Please try again in ${rl.retryAfterSeconds} seconds.`,
      });
      return;
    }

    if (!/^\d{10}$/.test(mobile)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit guardian mobile number.' });
      return;
    }

    if (purpose === 'track') {
      if (!applicationNo) {
        res.status(400).json({ error: 'Please enter your Application Number.' });
        return;
      }
      const store = readStore();
      const localMatch = store.applications.find(
        (a) => a.applicationNo.toUpperCase() === applicationNo && a.guardianMobile === mobile
      );
      if (!localMatch && deps.isErpConnected()) {
        const erpCheck = await deps.callErp<{ found?: boolean }>(
          `/admissions/applications/${encodeURIComponent(applicationNo)}/verify-mobile`,
          {
            method: 'POST',
            body: JSON.stringify({ mobile }),
          }
        );
        if (!erpCheck.ok || !erpCheck.data?.found) {
          res.status(404).json({
            error: 'No matching application found for this Application Number and Guardian Mobile.',
          });
          return;
        }
      } else if (!localMatch) {
        res.status(404).json({
          error: 'No matching application found for this Application Number and Guardian Mobile.',
        });
        return;
      }
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const smsResult = await deps.dispatchSmsOtp(mobile, otp);
    if (!smsResult.configured) {
      res.status(503).json({
        error: 'SMS OTP gateway is not configured on the server yet. Please contact the school office.',
        code: 'SMS_NOT_CONFIGURED',
      });
      return;
    }
    if (!smsResult.sent) {
      res.status(502).json({ error: 'Unable to deliver OTP via SMS gateway. Please try again.' });
      return;
    }

    const challengeId = crypto.randomBytes(20).toString('hex');
    otpMap.set(challengeId, {
      id: challengeId,
      mobile,
      purpose,
      applicationNo: purpose === 'track' ? applicationNo : undefined,
      otpHash: hashOtp(otp),
      expiresAt: Date.now() + 5 * 60 * 1000,
      attempts: 0,
    });

    res.json({
      sent: true,
      challengeId,
      maskedMobile: `${'*'.repeat(6)}${mobile.slice(-4)}`,
      expiresInSeconds: 300,
    });
  });

  router.post('/api/admission/verify-otp', (req, res) => {
    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
    const challenge = otpMap.get(challengeId);

    if (!challenge) {
      res.status(400).json({ error: 'OTP session expired or invalid. Please request a new OTP.' });
      return;
    }
    if (Date.now() > challenge.expiresAt) {
      otpMap.delete(challengeId);
      res.status(400).json({ error: 'OTP has expired. Please request a new OTP.' });
      return;
    }
    if (challenge.attempts >= 5) {
      otpMap.delete(challengeId);
      res.status(429).json({ error: 'Maximum OTP attempts exceeded. Please request a new OTP.' });
      return;
    }

    challenge.attempts += 1;
    if (!/^\d{6}$/.test(otp) || !verifyOtpHash(otp, challenge.otpHash)) {
      res.status(400).json({ error: 'Incorrect OTP code. Please verify and try again.' });
      return;
    }

    otpMap.delete(challengeId);
    const otpToken = signToken(
      {
        kind: 'adm_otp',
        mobile: challenge.mobile,
        purpose: challenge.purpose,
        applicationNo: challenge.applicationNo || '',
        exp: Date.now() + 30 * 60 * 1000,
      },
      deps.signingSecret
    );

    res.json({ verified: true, otpToken });
  });

  // ---------------- PRIVATE DOCUMENT FETCH (SIGNED URL ONLY) ----------------
  router.get('/api/admission/documents/:docId', (req, res) => {
    const docId = sanitizeText(req.params.docId, 64);
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const decoded = verifyToken<{ kind?: string; docId?: string; exp?: number }>(
      token,
      deps.signingSecret
    );
    if (!decoded || decoded.kind !== 'doc' || decoded.docId !== docId) {
      res.status(403).json({ error: 'Invalid or expired document access token.' });
      return;
    }

    const store = readStore();
    let docRecord = store.pendingDocs.find((d) => d.docId === docId);
    if (!docRecord) {
      for (const app of store.applications) {
        const hit = app.documents.find((d) => d.docId === docId);
        if (hit) {
          docRecord = hit;
          break;
        }
      }
    }

    if (!docRecord) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const resolved = path.resolve(DOCS_DIR, docRecord.storedFilename);
    if (!resolved.startsWith(DOCS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Document file missing.' });
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', docRecord.mimeType);
    res.sendFile(resolved);
  });

  // ---------------- ERP OPEN CLASSES & FEE STRUCTURE ----------------
  router.get('/api/erp/admissions/open-classes', async (_req, res) => {
    const erpRes = await deps.callErp<{
      activeSession?: string;
      classes?: Array<{
        id: string;
        nameEn: string;
        nameAs?: string;
        stage?: string;
        requiresStream?: boolean;
        streams?: string[];
        seatsAvailable?: number | null;
      }>;
      message?: string;
    }>('/admissions/open-classes');

    if (!erpRes.connected || !erpRes.ok || !erpRes.data) {
      res.json({
        connected: erpRes.connected,
        activeSession: '',
        classes: [],
        message: erpRes.connected
          ? 'Unable to fetch open admission classes from School ERP.'
          : 'School ERP is not connected yet.',
      });
      return;
    }

    res.json({
      connected: true,
      activeSession: erpRes.data.activeSession || '',
      classes: Array.isArray(erpRes.data.classes) ? erpRes.data.classes : [],
      message: erpRes.data.message,
    });
  });

  router.get('/api/erp/admissions/fee-structure', async (req, res) => {
    const session = sanitizeText(req.query.session, 40);
    const className = sanitizeText(req.query.className, 80);
    const stream = sanitizeText(req.query.stream, 40);

    if (!session || !className) {
      res.status(400).json({ error: 'session and className are required.' });
      return;
    }

    const params = new URLSearchParams({ session, className });
    if (stream) params.set('stream', stream);

    const erpRes = await deps.callErp<{
      configured?: boolean;
      currency?: string;
      heads?: AdmissionFeeHead[];
      totalAmount?: number | null;
      message?: string;
    }>(`/admissions/fee-structure?${params.toString()}`);

    if (
      !erpRes.connected ||
      !erpRes.ok ||
      !erpRes.data ||
      erpRes.data.totalAmount === null ||
      erpRes.data.totalAmount === undefined
    ) {
      res.json({
        connected: erpRes.connected,
        configured: false,
        currency: 'INR',
        session,
        className,
        stream: stream || undefined,
        heads: [],
        totalAmount: null,
        message: 'Fee not set. Contact school office',
      });
      return;
    }

    const heads = Array.isArray(erpRes.data.heads)
      ? erpRes.data.heads.filter(
          (h) => typeof h?.name === 'string' && typeof h?.amount === 'number' && h.amount >= 0
        )
      : [];

    res.json({
      connected: true,
      configured: true,
      currency: erpRes.data.currency || 'INR',
      session,
      className,
      stream: stream || undefined,
      heads,
      totalAmount: Number(erpRes.data.totalAmount),
      message: erpRes.data.message,
    });
  });

  // ---------------- DOCUMENT UPLOAD ----------------
  router.post('/api/erp/admissions/documents', async (req, res) => {
    const rl = hitRateLimit(`adm_upload:${getClientIp(req)}`, 20, 10 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many document uploads. Please wait before trying again.' });
      return;
    }

    const docType = req.body?.docType as AdmissionDocumentType;
    const originalName = sanitizeText(req.body?.originalName, 120) || 'document';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : '';
    const dataBase64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64 : '';

    if (!VALID_DOC_TYPES.has(docType)) {
      res.status(400).json({ error: 'Invalid document category.' });
      return;
    }

    const extMap: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'application/pdf': 'pdf',
    };
    const ext = extMap[mimeType];
    if (!ext) {
      res.status(400).json({ error: 'Only JPG, PNG, and PDF files are accepted.' });
      return;
    }

    const cleanB64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
    const buf = Buffer.from(cleanB64, 'base64');
    if (buf.length === 0 || buf.length > MAX_DOC_BYTES) {
      res.status(400).json({ error: 'Document size must be between 1 byte and 5 MB.' });
      return;
    }

    if (!hasValidMagicBytes(mimeType, buf)) {
      res.status(400).json({ error: 'File contents do not match the declared file type.' });
      return;
    }

    const docId = `DOC-${crypto.randomBytes(12).toString('hex')}`;
    const storedFilename = `${docId}.${ext}`;
    const targetPath = path.resolve(DOCS_DIR, storedFilename);
    if (!targetPath.startsWith(DOCS_DIR + path.sep)) {
      res.status(403).json({ error: 'Invalid storage path.' });
      return;
    }

    fs.writeFileSync(targetPath, buf);

    const docRecord: StoredAdmissionDoc = {
      docId,
      docType,
      originalName,
      mimeType,
      sizeBytes: buf.length,
      storedFilename,
      uploadedAt: new Date().toISOString(),
    };

    const store = readStore();

    // Support secure re-upload when application status is "Documents Required"
    const reuploadAppNo = sanitizeText(req.body?.applicationNo, 40).toUpperCase();
    const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken : '';
    if (reuploadAppNo) {
      if (!verifyAppAccessToken(accessToken, reuploadAppNo)) {
        fs.unlinkSync(targetPath);
        res.status(403).json({ error: 'Tracking session expired. Please verify OTP again.' });
        return;
      }
      const existingApp = store.applications.find((a) => a.applicationNo === reuploadAppNo);
      if (!existingApp) {
        fs.unlinkSync(targetPath);
        res.status(404).json({ error: 'Application not found.' });
        return;
      }
      if (existingApp.status !== 'Documents Required') {
        fs.unlinkSync(targetPath);
        res.status(400).json({ error: 'Document re-upload is only enabled when status is Documents Required.' });
        return;
      }
      existingApp.documents = [
        ...existingApp.documents.filter((d) => d.docType !== docType || docType === 'other'),
        docRecord,
      ];
      existingApp.updatedAt = new Date().toISOString();
      saveStore(store);

      await deps.callErp(`/admissions/applications/${encodeURIComponent(reuploadAppNo)}/documents`, {
        method: 'POST',
        body: JSON.stringify({ document: toPublicDoc(docRecord) }),
      });

      res.status(201).json({ document: toPublicDoc(docRecord) });
      return;
    }

    store.pendingDocs.push(docRecord);
    // Prune stale unclaimed pending docs older than 24h
    const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;
    store.pendingDocs = store.pendingDocs.filter(
      (d) => new Date(d.uploadedAt).getTime() >= cutoffMs
    );
    saveStore(store);

    res.status(201).json({ document: toPublicDoc(docRecord) });
  });

  // ---------------- SUBMIT APPLICATION ----------------
  router.post('/api/erp/admissions/applications', async (req, res) => {
    const rl = hitRateLimit(`adm_submit:${getClientIp(req)}`, 8, 15 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Too many submission attempts. Please try again in ${rl.retryAfterSeconds} seconds.`,
      });
      return;
    }

    const body = req.body || {};

    // 1. CAPTCHA check
    const captchaId = typeof body.captchaId === 'string' ? body.captchaId : '';
    const captchaAnswer = typeof body.captchaAnswer === 'string' ? body.captchaAnswer.trim() : '';
    const challenge = captchaMap.get(captchaId);
    if (!challenge || Date.now() > challenge.expiresAt) {
      res.status(400).json({ error: 'CAPTCHA expired. Please refresh the verification challenge.' });
      return;
    }
    if (!timingSafeStr(captchaAnswer, challenge.answer)) {
      res.status(400).json({ error: 'Incorrect CAPTCHA answer. Please try again.' });
      return;
    }

    // 2. Consent check
    if (body.consentAccepted !== true) {
      res.status(400).json({ error: 'Parent/Guardian privacy declaration & consent is required.' });
      return;
    }

    // 3. Guardian Mobile + OTP verification check
    const guardianMobile = normalizeMobile(body.guardianMobile);
    if (!/^\d{10}$/.test(guardianMobile)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit guardian mobile number.' });
      return;
    }
    const otpToken = typeof body.otpToken === 'string' ? body.otpToken : '';
    const otpDecoded = verifyToken<{
      kind?: string;
      mobile?: string;
      purpose?: string;
      exp?: number;
    }>(otpToken, deps.signingSecret);

    if (
      !otpDecoded ||
      otpDecoded.kind !== 'adm_otp' ||
      otpDecoded.purpose !== 'apply' ||
      otpDecoded.mobile !== guardianMobile
    ) {
      res.status(403).json({ error: 'Guardian mobile OTP verification is required before submitting.' });
      return;
    }

    // 4. Sanitize & validate fields
    const session = sanitizeText(body.session, 30);
    const classId = sanitizeText(body.classId, 40);
    const className = sanitizeText(body.className, 80);
    const stream = sanitizeText(body.stream, 40);
    const studentName = sanitizeText(body.studentName, 120);
    const dob = sanitizeText(body.dob, 20);
    const gender = sanitizeText(body.gender, 20);
    const bloodGroup = sanitizeText(body.bloodGroup, 10);
    const religionOrCategory = sanitizeText(body.religionOrCategory, 40);
    const nationality = sanitizeText(body.nationality, 60) || 'Indian';
    const aadhaarDigits = typeof body.aadhaar === 'string' ? body.aadhaar.replace(/\D/g, '') : '';
    const presentAddress = sanitizeText(body.presentAddress, 300);
    const permanentAddress = sanitizeText(body.permanentAddress, 300);
    const previousSchool = sanitizeText(body.previousSchool, 150);
    const previousClass = sanitizeText(body.previousClass, 60);
    const previousMarks = sanitizeText(body.previousMarks, 40);
    const fatherName = sanitizeText(body.fatherName, 120);
    const motherName = sanitizeText(body.motherName, 120);
    const guardianName = sanitizeText(body.guardianName, 120);
    const guardianOccupation = sanitizeText(body.guardianOccupation, 80);
    const guardianEmail = sanitizeText(body.guardianEmail, 120);
    const guardianRelation = sanitizeText(body.guardianRelation, 40);

    if (!session || !classId || !className) {
      res.status(400).json({ error: 'Session and class selection are required.' });
      return;
    }
    if (studentName.length < 2) {
      res.status(400).json({ error: 'Please enter the student full name.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || new Date(dob).getTime() > Date.now()) {
      res.status(400).json({ error: 'Please enter a valid Date of Birth.' });
      return;
    }
    if (!['Male', 'Female', 'Other'].includes(gender)) {
      res.status(400).json({ error: 'Please select a valid gender.' });
      return;
    }
    if (aadhaarDigits && !/^\d{12}$/.test(aadhaarDigits)) {
      res.status(400).json({ error: 'Aadhaar number must be 12 digits if provided.' });
      return;
    }
    if (presentAddress.length < 5 || permanentAddress.length < 5) {
      res.status(400).json({ error: 'Present and permanent addresses are required.' });
      return;
    }
    if (fatherName.length < 2 || motherName.length < 2 || guardianName.length < 2 || !guardianRelation) {
      res.status(400).json({ error: 'Parent and guardian details are required.' });
      return;
    }
    if (guardianEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail)) {
      res.status(400).json({ error: 'Please enter a valid guardian email address.' });
      return;
    }

    // 5. Verify ERP open class if ERP is connected
    const erpOpen = await deps.callErp<{
      activeSession?: string;
      classes?: Array<{ id: string; nameEn: string; requiresStream?: boolean; streams?: string[] }>;
    }>('/admissions/open-classes');
    if (!erpOpen.connected) {
      res.status(503).json({
        error: 'School ERP is not connected yet. Online applications can only be accepted once admission classes are opened in ERP.',
      });
      return;
    }
    const matchingClass = (erpOpen.data?.classes || []).find(
      (c) => c.id === classId || c.nameEn.toLowerCase() === className.toLowerCase()
    );
    if (!matchingClass) {
      res.status(400).json({ error: 'Admissions are not currently open for the selected class.' });
      return;
    }
    if (matchingClass.requiresStream && !stream) {
      res.status(400).json({ error: 'Please select an academic stream for Higher Secondary admission.' });
      return;
    }

    // 6. Verify documents from server pending store
    const submittedDocList = Array.isArray(body.documents) ? body.documents : [];
    const store = readStore();
    const verifiedDocs: StoredAdmissionDoc[] = [];
    for (const item of submittedDocList) {
      const dId = typeof item?.docId === 'string' ? item.docId : '';
      const found = store.pendingDocs.find((p) => p.docId === dId);
      if (found) verifiedDocs.push(found);
    }
    if (!verifiedDocs.some((d) => d.docType === 'photo')) {
      res.status(400).json({ error: 'Passport photograph upload is required.' });
      return;
    }

    // 7. Duplicate submission guard (same student name + DOB + guardian mobile + session)
    const normalizedStudent = normalizeName(studentName);
    const duplicate = store.applications.find(
      (a) =>
        normalizeName(a.studentName) === normalizedStudent &&
        a.dob === dob &&
        a.guardianMobile === guardianMobile &&
        a.session === session
    );
    if (duplicate) {
      res.status(409).json({
        error: `An application (${duplicate.applicationNo}) already exists for this student and guardian mobile in ${session}. Use Track Application to view status.`,
      });
      return;
    }

    // Consume CAPTCHA only after validations succeed
    captchaMap.delete(captchaId);

    // 8. Fetch authoritative fee structure from ERP
    const feeParams = new URLSearchParams({ session, className });
    if (stream) feeParams.set('stream', stream);
    const feeRes = await deps.callErp<{
      heads?: AdmissionFeeHead[];
      totalAmount?: number | null;
    }>(`/admissions/fee-structure?${feeParams.toString()}`);

    const feeHeads =
      feeRes.connected && feeRes.ok && Array.isArray(feeRes.data?.heads)
        ? feeRes.data.heads
        : [];
    const feeAmount =
      feeRes.connected &&
      feeRes.ok &&
      feeRes.data?.totalAmount !== null &&
      feeRes.data?.totalAmount !== undefined
        ? Number(feeRes.data.totalAmount)
        : null;

    store.appSequence += 1;
    const yearMatch = session.match(/\d{4}/);
    const yearPrefix = yearMatch ? yearMatch[0] : String(new Date().getFullYear());
    const applicationNo = `GBSS-APP-${yearPrefix}-${String(store.appSequence).padStart(4, '0')}`;
    const nowIso = new Date().toISOString();

    const newApp: StoredAdmissionApplication = {
      applicationNo,
      session,
      classId,
      className,
      stream: stream || undefined,
      studentName,
      dob,
      gender,
      bloodGroup: bloodGroup || undefined,
      religionOrCategory: religionOrCategory || undefined,
      nationality,
      aadhaarEncrypted: aadhaarDigits
        ? encryptSensitive(aadhaarDigits, deps.signingSecret)
        : undefined,
      aadhaarMasked: aadhaarDigits ? maskAadhaar(aadhaarDigits) : undefined,
      presentAddress,
      permanentAddress,
      previousSchool: previousSchool || undefined,
      previousClass: previousClass || undefined,
      previousMarks: previousMarks || undefined,
      fatherName,
      motherName,
      guardianName,
      guardianOccupation: guardianOccupation || undefined,
      guardianMobile,
      guardianEmail: guardianEmail || undefined,
      guardianRelation,
      documents: verifiedDocs,
      status: 'Submitted',
      paymentStatus: 'Pending',
      feeHeads,
      feeAmount,
      paymentMode: null,
      transactionRef: null,
      receiptNo: null,
      paidAt: null,
      syncedToErp: false,
      consentAcceptedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const erpCreate = await deps.callErp<{ applicationNo?: string }>('/admissions/applications', {
      method: 'POST',
      body: JSON.stringify({
        applicationNo,
        session,
        classId,
        className,
        stream: stream || undefined,
        studentName,
        dob,
        gender,
        bloodGroup: bloodGroup || undefined,
        religionOrCategory: religionOrCategory || undefined,
        nationality,
        aadhaarMasked: newApp.aadhaarMasked,
        presentAddress,
        permanentAddress,
        previousSchool: previousSchool || undefined,
        previousClass: previousClass || undefined,
        previousMarks: previousMarks || undefined,
        fatherName,
        motherName,
        guardianName,
        guardianOccupation: guardianOccupation || undefined,
        guardianMobile,
        guardianEmail: guardianEmail || undefined,
        guardianRelation,
        documents: verifiedDocs.map(toPublicDoc),
        createdAt: nowIso,
      }),
    });

    if (erpCreate.status === 409) {
      res.status(409).json({
        error: 'Duplicate application detected in School ERP records for this session.',
      });
      return;
    }

    newApp.syncedToErp = Boolean(erpCreate.connected && erpCreate.ok);

    // Move claimed docs out of pendingDocs
    const claimedIds = new Set(verifiedDocs.map((d) => d.docId));
    store.pendingDocs = store.pendingDocs.filter((d) => !claimedIds.has(d.docId));
    store.applications.unshift(newApp);
    saveStore(store);

    const siteContent = deps.readSiteContent() as {
      school?: { nameEn?: string };
      contact?: { phone?: string; helplinePhones?: string[] };
    };
    const siteSchoolName = siteContent.school?.nameEn || 'Gopinath Bordoloi Sr. Sec. School, Paglahat';
    const siteHelpline = Array.isArray(siteContent.contact?.helplinePhones) && siteContent.contact.helplinePhones.length > 0
      ? siteContent.contact.helplinePhones[0]
      : (siteContent.contact?.phone || '').split(/[,|/]+/)[0]?.trim() || '';
    const helplineSuffix = siteHelpline ? ` Helpline: ${siteHelpline}.` : '';

    await dispatchAdmissionNotification({
      mobile: guardianMobile,
      email: guardianEmail || undefined,
      subject: `Admission Application Received (${applicationNo}) - ${siteSchoolName}`,
      smsMessage: `${siteSchoolName}: Admission application ${applicationNo} for ${studentName} (${className}) received. Track status on the school website.${helplineSuffix}`,
      emailMessage: `Dear ${guardianName}, your admission application (${applicationNo}) for ${studentName} applying to ${className} (${session}) has been submitted successfully.${helplineSuffix}`,
    });

    res.status(201).json({
      success: true,
      applicationNo,
      accessToken: makeAppAccessToken(applicationNo),
      syncedToErp: newApp.syncedToErp,
      application: toPublicApplication(newApp),
    });
  });

  // ---------------- PAYMENT CREATE & VERIFY ----------------
  router.post('/api/erp/admissions/payments/create', async (req, res) => {
    const applicationNo = sanitizeText(req.body?.applicationNo, 40).toUpperCase();
    const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken : '';
    const mode = req.body?.mode === 'Online' ? 'Online' : 'School Office';

    if (!verifyAppAccessToken(accessToken, applicationNo)) {
      res.status(403).json({ error: 'Authorization token invalid or expired. Verify via Track Application.' });
      return;
    }

    const store = readStore();
    const app = store.applications.find((a) => a.applicationNo === applicationNo);
    if (!app) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    if (app.paymentStatus === 'Paid' && app.receiptNo) {
      res.json({
        connected: true,
        mode: app.paymentMode || 'Online',
        paymentStatus: 'Paid',
        gatewayConfigured: true,
        message: 'Admission fee is already paid.',
        application: toPublicApplication(app),
      });
      return;
    }

    if (mode === 'School Office') {
      store.officeRefSequence += 1;
      const yearPrefix = (app.session.match(/\d{4}/) || [String(new Date().getFullYear())])[0];
      const officeRef = `PAY-REF-${yearPrefix}-${String(store.officeRefSequence).padStart(5, '0')}`;
      app.paymentStatus = 'Pending';
      app.paymentMode = 'School Office';
      app.transactionRef = officeRef;
      app.receiptNo = null;
      app.updatedAt = new Date().toISOString();
      saveStore(store);

      await deps.callErp('/admissions/payments/create', {
        method: 'POST',
        body: JSON.stringify({
          applicationNo: app.applicationNo,
          mode: 'School Office',
          paymentStatus: 'Pending',
          officeReference: officeRef,
        }),
      });

      res.json({
        connected: deps.isErpConnected(),
        mode: 'School Office',
        paymentStatus: 'Pending',
        gatewayConfigured: false,
        officeReference: officeRef,
        message: 'Office payment reference generated. Complete fee payment at the school office counter.',
        application: toPublicApplication(app),
      });
      return;
    }

    // Online payment path — amount must come strictly from server/ERP fee structure
    if (app.feeAmount === null || app.feeAmount <= 0) {
      res.status(400).json({
        error: 'Fee not set. Contact school office',
      });
      return;
    }

    const provider = (process.env.PAYMENT_GATEWAY_PROVIDER || '').trim().toLowerCase();
    const keyId = (process.env.PAYMENT_GATEWAY_KEY_ID || '').trim();
    const keySecret = (process.env.PAYMENT_GATEWAY_KEY_SECRET || '').trim();

    if (!provider || !keyId || !keySecret) {
      res.status(503).json({
        error: 'Online payment gateway is not configured on the server yet. Please choose Pay at School Office or contact the school office.',
        code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
      });
      return;
    }

    const amountPaise = Math.round(app.feeAmount * 100);

    if (provider === 'razorpay') {
      try {
        const authBasic = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const gwRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Basic ${authBasic}`,
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            receipt: app.applicationNo,
            notes: {
              applicationNo: app.applicationNo,
              className: app.className,
              session: app.session,
            },
          }),
          signal: AbortSignal.timeout(8000),
        });
        const gwData = (await gwRes.json().catch(() => ({}))) as { id?: string; error?: { description?: string } };
        if (!gwRes.ok || !gwData.id) {
          res.status(502).json({
            error: gwData?.error?.description || 'Unable to create payment order with gateway.',
          });
          return;
        }
        app.gatewayOrderId = gwData.id;
        app.paymentMode = 'Online';
        app.updatedAt = new Date().toISOString();
        saveStore(store);

        res.json({
          connected: true,
          mode: 'Online',
          paymentStatus: app.paymentStatus,
          provider,
          gatewayConfigured: true,
          keyId,
          orderId: gwData.id,
          amountPaise,
          currency: 'INR',
          message: 'Payment order initialized.',
          application: toPublicApplication(app),
        });
        return;
      } catch {
        res.status(502).json({ error: 'Unable to connect to payment gateway. Please try again.' });
        return;
      }
    }

    // Generic ERP-managed payment order hook
    const erpOrder = await deps.callErp<{ orderId?: string; keyId?: string }>(
      '/admissions/payments/create',
      {
        method: 'POST',
        body: JSON.stringify({
          applicationNo: app.applicationNo,
          mode: 'Online',
          amountPaise,
          currency: 'INR',
        }),
      }
    );

    if (!erpOrder.connected || !erpOrder.ok || !erpOrder.data?.orderId) {
      res.status(502).json({ error: 'Unable to initialize online payment order via School ERP.' });
      return;
    }

    app.gatewayOrderId = erpOrder.data.orderId;
    app.paymentMode = 'Online';
    app.updatedAt = new Date().toISOString();
    saveStore(store);

    res.json({
      connected: true,
      mode: 'Online',
      paymentStatus: app.paymentStatus,
      provider,
      gatewayConfigured: true,
      keyId: erpOrder.data.keyId || keyId,
      orderId: erpOrder.data.orderId,
      amountPaise,
      currency: 'INR',
      message: 'Payment order initialized.',
      application: toPublicApplication(app),
    });
  });

  router.post('/api/erp/admissions/payments/verify', async (req, res) => {
    const applicationNo = sanitizeText(req.body?.applicationNo, 40).toUpperCase();
    const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken : '';
    const gatewayOrderId = sanitizeText(req.body?.gatewayOrderId, 120);
    const gatewayPaymentId = sanitizeText(req.body?.gatewayPaymentId, 120);
    const gatewaySignature = sanitizeText(req.body?.gatewaySignature, 200);

    if (!verifyAppAccessToken(accessToken, applicationNo)) {
      res.status(403).json({ error: 'Authorization token invalid or expired.' });
      return;
    }

    const store = readStore();
    const app = store.applications.find((a) => a.applicationNo === applicationNo);
    if (!app) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    if (!gatewayOrderId || !gatewayPaymentId || !gatewaySignature) {
      res.status(400).json({ error: 'Gateway verification parameters are required.' });
      return;
    }

    const keySecret = (process.env.PAYMENT_GATEWAY_KEY_SECRET || '').trim();
    const provider = (process.env.PAYMENT_GATEWAY_PROVIDER || '').trim().toLowerCase();

    let verified = false;
    if (provider === 'razorpay' && keySecret && app.gatewayOrderId === gatewayOrderId) {
      const expectedSig = crypto
        .createHmac('sha256', keySecret)
        .update(`${gatewayOrderId}|${gatewayPaymentId}`)
        .digest('hex');
      verified = timingSafeStr(gatewaySignature, expectedSig);
    } else if (deps.isErpConnected()) {
      const erpVerify = await deps.callErp<{ verified?: boolean; paid?: boolean }>(
        '/admissions/payments/verify',
        {
          method: 'POST',
          body: JSON.stringify({
            applicationNo,
            gatewayOrderId,
            gatewayPaymentId,
            gatewaySignature,
          }),
        }
      );
      verified = Boolean(erpVerify.ok && erpVerify.data?.verified);
    }

    if (!verified) {
      app.paymentStatus = 'Failed';
      app.updatedAt = new Date().toISOString();
      saveStore(store);
      res.status(400).json({ error: 'Payment signature verification failed.' });
      return;
    }

    if (!app.receiptNo) {
      store.receiptSequence += 1;
      const yearPrefix = (app.session.match(/\d{4}/) || [String(new Date().getFullYear())])[0];
      app.receiptNo = `GBSS-FEE-${yearPrefix}-${String(store.receiptSequence).padStart(5, '0')}`;
    }

    app.paymentStatus = 'Paid';
    app.paymentMode = 'Online';
    app.transactionRef = gatewayPaymentId;
    app.paidAt = new Date().toISOString();
    app.updatedAt = app.paidAt;
    saveStore(store);

    await deps.callErp('/admissions/payments/verify', {
      method: 'POST',
      body: JSON.stringify({
        applicationNo: app.applicationNo,
        receiptNo: app.receiptNo,
        transactionRef: gatewayPaymentId,
        amount: app.feeAmount,
        paidAt: app.paidAt,
      }),
    });

    const siteContent = deps.readSiteContent() as {
      school?: { nameEn?: string };
      contact?: { phone?: string; helplinePhones?: string[] };
    };
    const siteSchoolName = siteContent.school?.nameEn || 'Gopinath Bordoloi Sr. Sec. School, Paglahat';
    const siteHelpline = Array.isArray(siteContent.contact?.helplinePhones) && siteContent.contact.helplinePhones.length > 0
      ? siteContent.contact.helplinePhones[0]
      : (siteContent.contact?.phone || '').split(/[,|/]+/)[0]?.trim() || '';
    const helplineSuffix = siteHelpline ? ` Helpline: ${siteHelpline}.` : '';

    await dispatchAdmissionNotification({
      mobile: app.guardianMobile,
      email: app.guardianEmail,
      subject: `Admission Fee Receipt (${app.receiptNo}) - ${siteSchoolName}`,
      smsMessage: `${siteSchoolName}: Payment received for ${app.applicationNo}. Receipt No: ${app.receiptNo}.${helplineSuffix}`,
      emailMessage: `Dear ${app.guardianName}, admission fee payment of INR ${app.feeAmount ?? 0} for ${app.studentName} (${app.applicationNo}) is confirmed. Receipt No: ${app.receiptNo}.${helplineSuffix}`,
    });

    res.json({
      verified: true,
      paymentStatus: app.paymentStatus,
      receiptNo: app.receiptNo,
      message: 'Payment verified and official receipt issued.',
      application: toPublicApplication(app),
    });
  });

  // Payment Webhook with HMAC verification
  router.post('/api/admission/payment-webhook', (req, res) => {
    const webhookSecret = (process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret) {
      res.status(503).json({ error: 'Webhook secret not configured.' });
      return;
    }
    const sigHeader = String(
      req.headers['x-razorpay-signature'] || req.headers['x-webhook-signature'] || ''
    );
    const rawBody = JSON.stringify(req.body || {});
    const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
    if (!sigHeader || !timingSafeStr(sigHeader, expected)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const payload = req.body?.payload?.payment?.entity || req.body || {};
    const orderId = sanitizeText(payload.order_id || payload.orderId, 120);
    const paymentId = sanitizeText(payload.id || payload.paymentId, 120);
    const event = sanitizeText(req.body?.event, 60);

    if (orderId) {
      const store = readStore();
      const app = store.applications.find((a) => a.gatewayOrderId === orderId);
      if (app && (event === 'payment.captured' || payload.status === 'captured')) {
        if (!app.receiptNo) {
          store.receiptSequence += 1;
          const yearPrefix = (app.session.match(/\d{4}/) || [String(new Date().getFullYear())])[0];
          app.receiptNo = `GBSS-FEE-${yearPrefix}-${String(store.receiptSequence).padStart(5, '0')}`;
        }
        app.paymentStatus = 'Paid';
        app.paymentMode = 'Online';
        app.transactionRef = paymentId || app.transactionRef;
        app.paidAt = new Date().toISOString();
        app.updatedAt = app.paidAt;
        saveStore(store);
      }
    }

    res.json({ received: true });
  });

  // ---------------- TRACK APPLICATION ----------------
  router.post('/api/erp/admissions/status', async (req, res) => {
    const rl = hitRateLimit(`adm_track:${getClientIp(req)}`, 15, 10 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Too many tracking attempts. Please try again in ${rl.retryAfterSeconds} seconds.`,
      });
      return;
    }

    const applicationNo = sanitizeText(req.body?.applicationNo, 40).toUpperCase();
    const mobile = normalizeMobile(req.body?.mobile);
    const otpToken = typeof req.body?.otpToken === 'string' ? req.body.otpToken : '';

    const decoded = verifyToken<{
      kind?: string;
      mobile?: string;
      purpose?: string;
      applicationNo?: string;
      exp?: number;
    }>(otpToken, deps.signingSecret);

    if (
      !decoded ||
      decoded.kind !== 'adm_otp' ||
      decoded.purpose !== 'track' ||
      decoded.mobile !== mobile ||
      decoded.applicationNo !== applicationNo
    ) {
      res.status(403).json({ error: 'Mobile OTP verification is required to view application status.' });
      return;
    }

    const store = readStore();
    const app = store.applications.find(
      (a) => a.applicationNo.toUpperCase() === applicationNo && a.guardianMobile === mobile
    );

    if (!app) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    // Refresh latest status/remarks/payment status from ERP if connected
    const erpStatus = await deps.callErp<{
      status?: AdmissionApplicationStatus;
      remarks?: string;
      paymentStatus?: AdmissionPaymentStatus;
      receiptNo?: string;
      paidAt?: string;
      transactionRef?: string;
    }>(`/admissions/applications/${encodeURIComponent(applicationNo)}`);

    if (erpStatus.connected && erpStatus.ok && erpStatus.data) {
      let dirty = false;
      if (erpStatus.data.status && erpStatus.data.status !== app.status) {
        app.status = erpStatus.data.status;
        dirty = true;
      }
      if (typeof erpStatus.data.remarks === 'string' && erpStatus.data.remarks !== app.remarks) {
        app.remarks = erpStatus.data.remarks;
        dirty = true;
      }
      if (erpStatus.data.paymentStatus === 'Paid' && app.paymentStatus !== 'Paid') {
        app.paymentStatus = 'Paid';
        app.receiptNo = erpStatus.data.receiptNo || app.receiptNo;
        app.paidAt = erpStatus.data.paidAt || new Date().toISOString();
        app.transactionRef = erpStatus.data.transactionRef || app.transactionRef;
        dirty = true;
      }
      if (dirty) {
        app.updatedAt = new Date().toISOString();
        saveStore(store);
      }
    }

    res.json({
      connected: deps.isErpConnected(),
      accessToken: makeAppAccessToken(app.applicationNo),
      application: toPublicApplication(app),
    });
  });

  // ---------------- RECEIPTS & PUBLIC VERIFICATION ----------------
  router.get('/api/erp/admissions/receipt', (req, res) => {
    const applicationNo = sanitizeText(req.query.applicationNo, 40).toUpperCase();
    const receiptType = req.query.type === 'fee' ? 'fee' : 'application';
    const auth = req.headers.authorization;
    const token = auth && auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';

    if (!applicationNo || !verifyAppAccessToken(token, applicationNo)) {
      res.status(403).json({ error: 'Authorization token invalid or expired.' });
      return;
    }

    const store = readStore();
    const app = store.applications.find((a) => a.applicationNo === applicationNo);
    if (!app) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    res.json({ receipt: buildReceiptPayload(app, receiptType) });
  });

  router.get('/api/admission/verify-receipt', async (req, res) => {
    const rl = hitRateLimit(`adm_verify:${getClientIp(req)}`, 30, 5 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many verification requests. Please wait a moment.' });
      return;
    }

    const receiptNo = sanitizeText(req.query.no, 60).toUpperCase();
    if (!receiptNo) {
      res.status(400).json({ valid: false, message: 'Please provide a receipt or application number.' });
      return;
    }

    const store = readStore();
    const feeHit = store.applications.find(
      (a) => a.paymentStatus === 'Paid' && a.receiptNo && a.receiptNo.toUpperCase() === receiptNo
    );
    if (feeHit) {
      res.json({
        valid: true,
        receiptType: 'fee',
        status: 'Paid',
        studentInitials: toInitials(feeHit.studentName),
        className: feeHit.className,
        amount: feeHit.feeAmount,
        issuedAt: feeHit.paidAt || feeHit.updatedAt,
      });
      return;
    }

    const appHit = store.applications.find((a) => a.applicationNo.toUpperCase() === receiptNo);
    if (appHit) {
      res.json({
        valid: true,
        receiptType: 'application',
        status: appHit.status,
        studentInitials: toInitials(appHit.studentName),
        className: appHit.className,
        amount: appHit.feeAmount,
        issuedAt: appHit.createdAt,
      });
      return;
    }

    if (deps.isErpConnected()) {
      const erpVerify = await deps.callErp<{
        valid?: boolean;
        receiptType?: 'application' | 'fee';
        status?: string;
        studentInitials?: string;
        className?: string;
        amount?: number | null;
        issuedAt?: string;
      }>(`/admissions/verify-receipt?no=${encodeURIComponent(receiptNo)}`);
      if (erpVerify.connected && erpVerify.ok && erpVerify.data?.valid) {
        res.json({
          valid: true,
          receiptType: erpVerify.data.receiptType,
          status: erpVerify.data.status,
          studentInitials: erpVerify.data.studentInitials || '—',
          className: erpVerify.data.className,
          amount: erpVerify.data.amount ?? null,
          issuedAt: erpVerify.data.issuedAt,
        });
        return;
      }
    }

    res.json({
      valid: false,
      message: 'No valid official receipt or application found matching this number.',
    });
  });

  function getPortalStudentAdmissionReceipt(
    applicationNo: string,
    receiptType: 'application' | 'fee'
  ) {
    const store = readStore();
    const app = store.applications.find(
      (a) => a.applicationNo.toUpperCase() === applicationNo.toUpperCase()
    );
    if (!app) return null;
    return buildReceiptPayload(app, receiptType);
  }

  return {
    router,
    getPortalStudentAdmissionReceipt,
  };
}
