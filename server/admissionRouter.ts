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

export interface StructuredAddressRecord {
  village: string;
  post_office: string;
  police_station: string;
  district: string;
  state: string;
  pin_code: string | null;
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
  current_address?: StructuredAddressRecord;
  permanent_address?: StructuredAddressRecord;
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
  linkedTwinApplicationNo?: string;
  twinNote?: string;
  paymentStatus: AdmissionPaymentStatus;
  feeHeads: AdmissionFeeHead[];
  feeAmount: number | null;
  payableAtAdmission?: number | null;
  feeUpdatedAt?: string | null;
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

export interface DuplicateAttemptLogRecord {
  id: string;
  attemptedAt: string;
  studentName: string;
  dob: string;
  guardianMobile: string;
  maskedMobile: string;
  session: string;
  matchedApplicationNo: string;
  source: 'parents_step' | 'review_step' | 'submit';
  ipAddress?: string;
}

export interface TwinOverrideRecord {
  id: string;
  studentNameNormalized: string;
  studentName: string;
  dob: string;
  guardianMobile: string;
  maskedMobile: string;
  session: string;
  primaryApplicationNo: string;
  note: string;
  createdAt: string;
  createdBy: string;
  usedApplicationNo?: string;
}

interface AdmissionStore {
  appSequence: number;
  receiptSequence: number;
  officeRefSequence: number;
  pendingDocs: StoredAdmissionDoc[];
  applications: StoredAdmissionApplication[];
  duplicateAttempts: DuplicateAttemptLogRecord[];
  twinOverrides: TwinOverrideRecord[];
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

export interface AdmissionClassSetting {
  id: string;
  nameEn: string;
  nameAs: string;
  stage: string;
  isOpen: boolean;
  seats: number | null;
  feeAmount: number | null;
  requiresStream?: boolean;
  streams?: string[];
  lastDate?: string;
}

export interface AdmissionRequiredDocSetting {
  id: string;
  titleEn: string;
  titleAs: string;
  mandatory: boolean;
}

export interface AdmissionSettingsStore {
  activeSession: string;
  lastDate: string;
  introEn: string;
  introAs: string;
  classes: AdmissionClassSetting[];
  requiredDocuments: AdmissionRequiredDocSetting[];
  districtSuggestions: string[];
  updatedAt: string;
}

export type StaffRoleGuard = (
  allowedRoles?: Array<'super_admin' | 'content_editor' | 'notice_writer'>
) => express.RequestHandler;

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
  requireStaffRole: StaffRoleGuard;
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

const DEFAULT_DISTRICT_SUGGESTIONS = [
  'Dhubri',
  'South Salmara-Mankachar',
  'Kokrajhar',
  'Chirang',
  'Bongaigaon',
  'Goalpara',
  'Barpeta',
  'Bajali',
  'Baksa',
  'Nalbari',
  'Tamulpur',
  'Kamrup',
  'Kamrup Metro',
  'Darrang',
  'Udalguri',
  'Morigaon',
  'Nagaon',
  'Hojai',
  'Sonitpur',
  'Biswanath',
  'Lakhimpur',
  'Dhemaji',
  'Golaghat',
  'Jorhat',
  'Majuli',
  'Sivasagar',
  'Charaideo',
  'Dibrugarh',
  'Tinsukia',
  'Karbi Anglong',
  'West Karbi Anglong',
  'Dima Hasao',
  'Cachar',
  'Hailakandi',
  'Sribhumi (Karimganj)',
  'Cooch Behar',
  'Alipurduar',
];

const ADDRESS_FIELD_MAX_LENGTH = 80;
const ADDRESS_ALLOWED_REGEX = /^[\p{L}\p{M}\d\s.,\-\/()'&]+$/u;

function sanitizeAddressField(val: unknown): string {
  return sanitizeText(val, ADDRESS_FIELD_MAX_LENGTH);
}

function parseStructuredAddress(
  raw: unknown,
  sectionLabel: string
): { value?: StructuredAddressRecord; error?: string } {
  if (!raw || typeof raw !== 'object') {
    return { error: `${sectionLabel} details are required.` };
  }
  const obj = raw as Record<string, unknown>;
  const village = sanitizeAddressField(obj.village);
  const post_office = sanitizeAddressField(obj.post_office);
  const police_station = sanitizeAddressField(obj.police_station);
  const district = sanitizeAddressField(obj.district);
  const state = sanitizeAddressField(obj.state) || 'Assam';
  const rawPin = typeof obj.pin_code === 'string' ? obj.pin_code.trim() : '';

  const checks: Array<[string, string]> = [
    ['Village / Town / Ward', village],
    ['Post Office', post_office],
    ['Police Station', police_station],
    ['District', district],
    ['State', state],
  ];
  for (const [label, val] of checks) {
    if (!val) {
      return { error: `${label} is required in ${sectionLabel}.` };
    }
    if (val.length > ADDRESS_FIELD_MAX_LENGTH) {
      return { error: `${label} must be at most ${ADDRESS_FIELD_MAX_LENGTH} characters.` };
    }
    if (!ADDRESS_ALLOWED_REGEX.test(val)) {
      return { error: `${label} contains unsupported special characters.` };
    }
  }

  let pin_code: string | null = null;
  if (rawPin.length > 0) {
    if (!/^\d{6}$/.test(rawPin)) {
      return { error: 'PIN Code must be 6 digits' };
    }
    pin_code = rawPin;
  }

  return {
    value: {
      village,
      post_office,
      police_station,
      district,
      state,
      pin_code,
    },
  };
}

function formatStructuredAddressRecord(addr: StructuredAddressRecord): string {
  const parts = [
    `Vill: ${addr.village}`,
    `P.O.: ${addr.post_office}`,
    `P.S.: ${addr.police_station}`,
    `Dist.: ${addr.district}`,
    `State: ${addr.state}`,
  ];
  if (addr.pin_code) {
    parts.push(`PIN: ${addr.pin_code}`);
  }
  return parts.join(', ');
}

function normalizeMobile(mobile: unknown): string {
  if (typeof mobile !== 'string') return '';
  const digits = mobile.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function maskMobileNumber(mobile: string): string {
  const clean = normalizeMobile(mobile);
  if (clean.length < 4) return '******';
  return `${'*'.repeat(Math.max(0, clean.length - 4))}${clean.slice(-4)}`;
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
        duplicateAttempts: [],
        twinOverrides: [],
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
      duplicateAttempts: Array.isArray(raw.duplicateAttempts) ? raw.duplicateAttempts : [],
      twinOverrides: Array.isArray(raw.twinOverrides) ? raw.twinOverrides : [],
    };
  }

  function appendDuplicateAttemptLog(
    store: AdmissionStore,
    entry: Omit<DuplicateAttemptLogRecord, 'id' | 'attemptedAt'>
  ) {
    store.duplicateAttempts.unshift({
      ...entry,
      id: `DUP-${crypto.randomBytes(8).toString('hex')}`,
      attemptedAt: new Date().toISOString(),
    });
    if (store.duplicateAttempts.length > 250) {
      store.duplicateAttempts = store.duplicateAttempts.slice(0, 250);
    }
  }

  const SETTINGS_PATH = path.resolve(deps.dataDir, 'admissionSettings.json');

  function buildDefaultAdmissionSettings(): AdmissionSettingsStore {
    const site = deps.readSiteContent() as {
      school?: { session?: string };
      admissions?: {
        statusNoteEn?: string;
        statusNoteAs?: string;
        requiredDocuments?: Array<{ id?: string; titleEn?: string; titleAs?: string; mandatory?: boolean }>;
      };
    };
    const activeSession = sanitizeText(site?.school?.session, 30) || '2026-27';
    const existingDocs = Array.isArray(site?.admissions?.requiredDocuments)
      ? site.admissions.requiredDocuments
          .filter((d) => d && typeof d.titleEn === 'string' && d.titleEn.trim())
          .map((d, idx) => ({
            id: sanitizeText(d.id, 40) || `doc-${idx + 1}`,
            titleEn: sanitizeText(d.titleEn, 160),
            titleAs: sanitizeText(d.titleAs, 160) || sanitizeText(d.titleEn, 160),
            mandatory: d.mandatory !== false,
          }))
      : [];

    const defaultClasses: AdmissionClassSetting[] = [
      { id: 'ankur', nameEn: 'Ankur', nameAs: 'অংকুৰ', stage: 'Pre-Primary', isOpen: true, seats: null, feeAmount: null },
      { id: 'pp', nameEn: 'P.P', nameAs: 'প্ৰাক্-প্ৰাথমিক (P.P)', stage: 'Pre-Primary', isOpen: true, seats: null, feeAmount: null },
      { id: 'class-1', nameEn: 'One', nameAs: 'প্ৰথম শ্ৰেণী', stage: 'Primary', isOpen: true, seats: null, feeAmount: null },
      { id: 'class-2', nameEn: 'Two', nameAs: 'দ্বিতীয় শ্ৰেণী', stage: 'Primary', isOpen: true, seats: null, feeAmount: null },
      { id: 'class-3', nameEn: 'Three', nameAs: 'তৃতীয় শ্ৰেণী', stage: 'Primary', isOpen: true, seats: null, feeAmount: null },
      { id: 'class-4', nameEn: 'Four', nameAs: 'চতুৰ্থ শ্ৰেণী', stage: 'Primary', isOpen: true, seats: null, feeAmount: null },
      { id: 'class-5', nameEn: 'Five', nameAs: 'পঞ্চম শ্ৰেণী', stage: 'Primary', isOpen: true, seats: null, feeAmount: null },
      { id: 'class-6', nameEn: 'Six', nameAs: 'ষষ্ঠ শ্ৰেণী', stage: 'Upper Primary', isOpen: true, seats: null, feeAmount: null },
      { id: 'class-7', nameEn: 'Seven', nameAs: 'সপ্তম শ্ৰেণী', stage: 'Upper Primary', isOpen: true, seats: null, feeAmount: null },
      { id: 'class-8', nameEn: 'Eight', nameAs: 'অষ্টম শ্ৰেণী', stage: 'Upper Primary', isOpen: true, seats: null, feeAmount: null },
      { id: 'class-9', nameEn: 'Nine', nameAs: 'নৱম শ্ৰেণী', stage: 'Secondary', isOpen: true, seats: null, feeAmount: null },
      { id: 'class-10', nameEn: 'Ten', nameAs: 'দশম শ্ৰেণী', stage: 'Secondary', isOpen: true, seats: null, feeAmount: null },
      {
        id: 'hs-1',
        nameEn: 'H.S 1st Year',
        nameAs: 'উচ্চতৰ মাধ্যমিক প্ৰথম বৰ্ষ',
        stage: 'Senior Secondary',
        isOpen: true,
        seats: null,
        feeAmount: null,
        requiresStream: true,
        streams: ['Arts', 'Science', 'Commerce'],
      },
      {
        id: 'hs-2',
        nameEn: 'H.S 2nd Year',
        nameAs: 'উচ্চতৰ মাধ্যমিক দ্বিতীয় বৰ্ষ',
        stage: 'Senior Secondary',
        isOpen: true,
        seats: null,
        feeAmount: null,
        requiresStream: true,
        streams: ['Arts', 'Science', 'Commerce'],
      },
    ];

    return {
      activeSession,
      lastDate: '',
      introEn: sanitizeText(site?.admissions?.statusNoteEn, 300),
      introAs: sanitizeText(site?.admissions?.statusNoteAs, 300),
      classes: defaultClasses,
      requiredDocuments: existingDocs,
      districtSuggestions: [...DEFAULT_DISTRICT_SUGGESTIONS],
      updatedAt: new Date().toISOString(),
    };
  }

  function readSettings(): AdmissionSettingsStore {
    if (!fs.existsSync(SETTINGS_PATH)) {
      const defaults = buildDefaultAdmissionSettings();
      fs.writeFileSync(SETTINGS_PATH, JSON.stringify(defaults, null, 2), 'utf8');
      return defaults;
    }
    try {
      const raw = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8')) as Partial<AdmissionSettingsStore>;
      const fallback = buildDefaultAdmissionSettings();
      const rawDistricts = Array.isArray(raw.districtSuggestions)
        ? raw.districtSuggestions
            .map((d) => sanitizeAddressField(d))
            .filter(Boolean)
        : [];
      return {
        activeSession: sanitizeText(raw.activeSession, 30) || fallback.activeSession,
        lastDate: sanitizeText(raw.lastDate, 30),
        introEn: typeof raw.introEn === 'string' ? raw.introEn : fallback.introEn,
        introAs: typeof raw.introAs === 'string' ? raw.introAs : fallback.introAs,
        classes: Array.isArray(raw.classes) && raw.classes.length > 0 ? raw.classes : fallback.classes,
        requiredDocuments: Array.isArray(raw.requiredDocuments)
          ? raw.requiredDocuments
          : fallback.requiredDocuments,
        districtSuggestions:
          rawDistricts.length > 0 ? rawDistricts : fallback.districtSuggestions,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : fallback.updatedAt,
      };
    } catch {
      return buildDefaultAdmissionSettings();
    }
  }

  function saveSettings(next: AdmissionSettingsStore): void {
    const tmp = `${SETTINGS_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8');
    fs.renameSync(tmp, SETTINGS_PATH);
  }

  function saveStore(store: AdmissionStore): void {
    const tmp = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmp, STORE_PATH);
  }

  function findLocalClassSetting(classNameOrId: string): AdmissionClassSetting | undefined {
    const needle = classNameOrId.trim().toLowerCase();
    const settings = readSettings();
    return settings.classes.find(
      (c) =>
        c.id.toLowerCase() === needle ||
        c.nameEn.trim().toLowerCase() === needle ||
        c.nameAs.trim().toLowerCase() === needle
    );
  }

  function escapeCsvCell(value: unknown): string {
    const str = value === null || value === undefined ? '' : String(value);
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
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
      current_address: app.current_address,
      permanent_address: app.permanent_address,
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
      linkedTwinApplicationNo: app.linkedTwinApplicationNo,
      twinNote: app.twinNote,
      paymentStatus: app.paymentStatus,
      feeHeads: app.feeHeads || [],
      feeAmount: app.feeAmount,
      payableAtAdmission: app.payableAtAdmission ?? null,
      feeUpdatedAt: app.feeUpdatedAt ?? null,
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
      'Vill- Bahakati, P.O-Paglahat, P.S-Tamarhat, Dist-Dhubri (Assam) 783332';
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
        payableAtAdmission: app.payableAtAdmission ?? null,
        feeUpdatedAt: app.feeUpdatedAt ?? null,
        amountInWords: numberToWordsIndian(
          app.payableAtAdmission !== null && app.payableAtAdmission !== undefined
            ? app.payableAtAdmission
            : app.feeAmount
        ),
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

  // ---------------- PUBLIC ADMISSION SETTINGS ----------------
  router.get('/api/admission/settings', (_req, res) => {
    const settings = readSettings();
    const store = readStore();
    const approvedCountByClass = new Map<string, number>();
    for (const app of store.applications) {
      if (app.session === settings.activeSession && app.status !== 'Rejected') {
        const key = app.className.toLowerCase();
        approvedCountByClass.set(key, (approvedCountByClass.get(key) || 0) + 1);
      }
    }
    res.json({
      activeSession: settings.activeSession,
      lastDate: settings.lastDate,
      introEn: settings.introEn,
      introAs: settings.introAs,
      erpConnected: deps.isErpConnected(),
      classes: settings.classes
        .filter((c) => c.isOpen)
        .map((c) => {
          const used = approvedCountByClass.get(c.nameEn.toLowerCase()) || 0;
          const seatsAvailable =
            typeof c.seats === 'number' && c.seats >= 0 ? Math.max(0, c.seats - used) : null;
          return {
            id: c.id,
            nameEn: c.nameEn,
            nameAs: c.nameAs,
            stage: c.stage,
            isOpen: c.isOpen,
            seats: c.seats,
            seatsAvailable,
            feeAmount: c.feeAmount,
            requiresStream: Boolean(c.requiresStream),
            streams: Array.isArray(c.streams) ? c.streams : undefined,
            lastDate: c.lastDate || settings.lastDate || '',
          };
        }),
      requiredDocuments: settings.requiredDocuments,
      districtSuggestions: settings.districtSuggestions,
    });
  });

  // ---------------- DUPLICATE APPLICATION CHECK (STRICT PRIVACY + RATE LIMITED) ----------------
  const dupCaptchaCountMap = new Map<string, number[]>();
  router.post('/api/admission/check-duplicate', async (req, res) => {
    const ip = getClientIp(req);
    const mobile = normalizeMobile(req.body?.fatherMobile ?? req.body?.guardianMobile);
    const rlKey = `adm_dup:${ip}:${mobile || 'anon'}`;
    const rl = hitRateLimit(rlKey, 10, 60 * 60 * 1000);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Too many duplicate checks. Please try again in ${rl.retryAfterSeconds} seconds.`,
      });
      return;
    }
    const ipRl = hitRateLimit(`adm_dup_ip:${ip}`, 25, 60 * 60 * 1000);
    if (!ipRl.allowed) {
      res.status(429).json({
        error: `Too many duplicate checks from this network. Please try again in ${ipRl.retryAfterSeconds} seconds.`,
      });
      return;
    }

    const now = Date.now();
    const recentChecks = (dupCaptchaCountMap.get(rlKey) || []).filter((ts) => ts > now - 60 * 60 * 1000);
    recentChecks.push(now);
    dupCaptchaCountMap.set(rlKey, recentChecks);

    if (recentChecks.length > 3) {
      const captchaId = typeof req.body?.captchaId === 'string' ? req.body.captchaId : '';
      const captchaAnswer = typeof req.body?.captchaAnswer === 'string' ? req.body.captchaAnswer.trim() : '';
      const captchaToken = typeof req.body?.captchaToken === 'string' ? req.body.captchaToken.trim() : '';
      if (captchaId && captchaAnswer) {
        const challenge = captchaMap.get(captchaId);
        if (!challenge || now > challenge.expiresAt || !timingSafeStr(captchaAnswer, challenge.answer)) {
          res.status(400).json({
            error: 'CAPTCHA verification failed. Please complete the challenge.',
            requiresCaptcha: true,
          });
          return;
        }
        captchaMap.delete(captchaId);
      } else if (!captchaToken) {
        res.json({ duplicate: false, requiresCaptcha: true });
        return;
      }
    }

    const studentName = sanitizeText(req.body?.studentName, 120);
    const dob = sanitizeText(req.body?.dob, 20);
    const settings = readSettings();
    const session = sanitizeText(req.body?.session, 30) || settings.activeSession;
    const source: 'parents_step' | 'review_step' =
      req.body?.source === 'review_step' ? 'review_step' : 'parents_step';

    if (studentName.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(dob) || !/^\d{10}$/.test(mobile)) {
      res.json({ duplicate: false });
      return;
    }

    const normalizedStudent = normalizeName(studentName);
    const store = readStore();

    const matchedTwinOverride = store.twinOverrides.find(
      (o) =>
        o.studentNameNormalized === normalizedStudent &&
        o.dob === dob &&
        o.guardianMobile === mobile &&
        o.session === session &&
        !o.usedApplicationNo
    );
    if (matchedTwinOverride) {
      res.json({ duplicate: false, staffTwinOverrideActive: true });
      return;
    }

    const duplicate = store.applications.find(
      (a) =>
        normalizeName(a.studentName) === normalizedStudent &&
        a.dob === dob &&
        a.guardianMobile === mobile &&
        a.session === session
    );

    if (duplicate) {
      appendDuplicateAttemptLog(store, {
        studentName,
        dob,
        guardianMobile: mobile,
        maskedMobile: maskMobileNumber(mobile),
        session,
        matchedApplicationNo: duplicate.applicationNo,
        source,
        ipAddress: ip,
      });
      saveStore(store);

      res.json({
        duplicate: true,
        match: {
          applicationNo: duplicate.applicationNo,
          studentName: duplicate.studentName,
          className: duplicate.className,
          session: duplicate.session,
          submittedAt: duplicate.createdAt,
        },
      });
      return;
    }

    if (deps.isErpConnected()) {
      const erpDup = await deps.callErp<{
        duplicate?: boolean;
        match?: {
          applicationNo?: string;
          studentName?: string;
          className?: string;
          session?: string;
          submittedAt?: string;
        };
      }>('/admission/check-duplicate', {
        method: 'POST',
        body: JSON.stringify({ studentName, dob, fatherMobile: mobile, session }),
      });

      if (erpDup.connected && erpDup.ok && erpDup.data?.duplicate && erpDup.data.match) {
        const matchedAppNo = sanitizeText(erpDup.data.match.applicationNo, 50) || 'EXISTING';
        appendDuplicateAttemptLog(store, {
          studentName,
          dob,
          guardianMobile: mobile,
          maskedMobile: maskMobileNumber(mobile),
          session,
          matchedApplicationNo: matchedAppNo,
          source,
          ipAddress: ip,
        });
        saveStore(store);

        res.json({
          duplicate: true,
          match: {
            applicationNo: matchedAppNo,
            studentName: sanitizeText(erpDup.data.match.studentName, 120) || studentName,
            className: sanitizeText(erpDup.data.match.className, 80) || '',
            session: sanitizeText(erpDup.data.match.session, 30) || session,
            submittedAt: sanitizeText(erpDup.data.match.submittedAt, 40) || '',
          },
        });
        return;
      }
    }

    res.json({ duplicate: false });
  });

  // ---------------- OPEN CLASSES & FEE STRUCTURE (ERP OR LOCAL DB) ----------------
  router.get('/api/erp/admissions/open-classes', async (_req, res) => {
    if (deps.isErpConnected()) {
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

      if (erpRes.connected && erpRes.ok && erpRes.data && Array.isArray(erpRes.data.classes)) {
        res.json({
          connected: true,
          source: 'erp',
          activeSession: erpRes.data.activeSession || readSettings().activeSession,
          classes: erpRes.data.classes,
          message: erpRes.data.message,
        });
        return;
      }
    }

    const settings = readSettings();
    const store = readStore();
    const usedByClass = new Map<string, number>();
    for (const app of store.applications) {
      if (app.session === settings.activeSession && app.status !== 'Rejected') {
        const key = app.className.toLowerCase();
        usedByClass.set(key, (usedByClass.get(key) || 0) + 1);
      }
    }

    const openClasses = settings.classes
      .filter((c) => c.isOpen)
      .map((c) => {
        const used = usedByClass.get(c.nameEn.toLowerCase()) || 0;
        const seatsAvailable =
          typeof c.seats === 'number' && c.seats >= 0 ? Math.max(0, c.seats - used) : null;
        return {
          id: c.id,
          nameEn: c.nameEn,
          nameAs: c.nameAs,
          stage: c.stage,
          requiresStream: Boolean(c.requiresStream),
          streams: Array.isArray(c.streams) ? c.streams : undefined,
          seatsAvailable,
          feeAmount: c.feeAmount,
          lastDate: c.lastDate || settings.lastDate || undefined,
        };
      });

    res.json({
      connected: true,
      source: 'local',
      activeSession: settings.activeSession,
      lastDate: settings.lastDate || undefined,
      classes: openClasses,
    });
  });

  router.get('/api/public/admission/fee', async (req, res) => {
    const classId = sanitizeText(req.query.classId, 80);
    if (!classId) {
      res.status(400).json({ error: 'classId is required.' });
      return;
    }

    if (!deps.isErpConnected()) {
      res.status(503).json({ error: 'Could not load the fee right now' });
      return;
    }

    const erpRes = await deps.callErp<Record<string, unknown>>(
      `/public/admission/fee?classId=${encodeURIComponent(classId)}`
    );

    if (!erpRes.connected || !erpRes.ok || !erpRes.data) {
      res.status(erpRes.status >= 400 ? erpRes.status : 502).json({
        error: 'Could not load the fee right now',
      });
      return;
    }

    res.json(erpRes.data);
  });

  router.get('/api/erp/admissions/fee-structure', async (req, res) => {
    const session = sanitizeText(req.query.session, 40);
    const className = sanitizeText(req.query.className, 80);
    const stream = sanitizeText(req.query.stream, 40);

    if (!session || !className) {
      res.status(400).json({ error: 'session and className are required.' });
      return;
    }

    if (deps.isErpConnected()) {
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
        erpRes.connected &&
        erpRes.ok &&
        erpRes.data &&
        erpRes.data.totalAmount !== null &&
        erpRes.data.totalAmount !== undefined
      ) {
        const heads = Array.isArray(erpRes.data.heads)
          ? erpRes.data.heads.filter(
              (h) => typeof h?.name === 'string' && typeof h?.amount === 'number' && h.amount >= 0
            )
          : [];
        res.json({
          connected: true,
          source: 'erp',
          configured: Number(erpRes.data.totalAmount) > 0,
          currency: erpRes.data.currency || 'INR',
          session,
          className,
          stream: stream || undefined,
          heads,
          totalAmount: Number(erpRes.data.totalAmount),
          message: erpRes.data.message,
        });
        return;
      }
    }

    const localClass = findLocalClassSetting(className);
    if (localClass && typeof localClass.feeAmount === 'number' && localClass.feeAmount > 0) {
      res.json({
        connected: true,
        source: 'local',
        configured: true,
        currency: 'INR',
        session,
        className,
        stream: stream || undefined,
        heads: [{ name: 'Yearly Fee', amount: localClass.feeAmount }],
        totalAmount: localClass.feeAmount,
      });
      return;
    }

    res.json({
      connected: true,
      source: 'local',
      configured: false,
      currency: 'INR',
      session,
      className,
      stream: stream || undefined,
      heads: [],
      totalAmount: null,
      message: 'Fee for this class has not been set yet. Please contact the school office.',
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

    let current_address: StructuredAddressRecord | undefined;
    let permanent_address: StructuredAddressRecord | undefined;
    let presentAddress = '';
    let permanentAddress = '';

    if (body.current_address && typeof body.current_address === 'object') {
      const curParsed = parseStructuredAddress(body.current_address, 'Current Address');
      if (!curParsed.value) {
        res.status(400).json({ error: curParsed.error || 'Current Address is required.' });
        return;
      }
      current_address = curParsed.value;
      presentAddress = formatStructuredAddressRecord(current_address);

      if (body.sameAsCurrent === true) {
        permanent_address = { ...current_address };
        permanentAddress = presentAddress;
      } else {
        const permParsed = parseStructuredAddress(
          body.permanent_address ?? body.current_address,
          'Permanent Address'
        );
        if (!permParsed.value) {
          res.status(400).json({ error: permParsed.error || 'Permanent Address is required.' });
          return;
        }
        permanent_address = permParsed.value;
        permanentAddress = formatStructuredAddressRecord(permanent_address);
      }
    } else {
      presentAddress = sanitizeText(body.presentAddress, 300);
      permanentAddress = sanitizeText(body.permanentAddress, 300);
    }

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
    const matchedTwinOverride = store.twinOverrides.find(
      (o) =>
        o.studentNameNormalized === normalizedStudent &&
        o.dob === dob &&
        o.guardianMobile === guardianMobile &&
        o.session === session &&
        !o.usedApplicationNo
    );
    const duplicate = store.applications.find(
      (a) =>
        normalizeName(a.studentName) === normalizedStudent &&
        a.dob === dob &&
        a.guardianMobile === guardianMobile &&
        a.session === session
    );
    if (duplicate && !matchedTwinOverride) {
      appendDuplicateAttemptLog(store, {
        studentName,
        dob,
        guardianMobile,
        maskedMobile: maskMobileNumber(guardianMobile),
        session,
        matchedApplicationNo: duplicate.applicationNo,
        source: 'submit',
        ipAddress: getClientIp(req),
      });
      saveStore(store);

      res.status(409).json({
        error:
          'An application for this student has already been submitted. A second application cannot be submitted.',
        code: 'DUPLICATE_APPLICATION',
        match: {
          applicationNo: duplicate.applicationNo,
          studentName: duplicate.studentName,
          className: duplicate.className,
          session: duplicate.session,
          submittedAt: duplicate.createdAt,
        },
      });
      return;
    }

    // Consume CAPTCHA only after validations succeed
    captchaMap.delete(captchaId);

    // 8. Fetch authoritative yearly fee from ERP (never trust browser-sent amounts)
    let feeHeads: AdmissionFeeHead[] = [];
    let feeAmount: number | null = null;
    let payableAtAdmission: number | null = null;
    let feeUpdatedAt: string | null = null;

    if (deps.isErpConnected()) {
      const publicFeeRes = await deps.callErp<{
        feeSet?: boolean;
        heads?: AdmissionFeeHead[];
        totalYearlyFee?: number | null;
        payableAtAdmission?: number | null;
        updatedAt?: string | null;
      }>(`/public/admission/fee?classId=${encodeURIComponent(classId)}`);

      if (publicFeeRes.connected && publicFeeRes.ok && publicFeeRes.data) {
        if (publicFeeRes.data.feeSet && typeof publicFeeRes.data.totalYearlyFee === 'number') {
          feeHeads = Array.isArray(publicFeeRes.data.heads) ? publicFeeRes.data.heads : [];
          feeAmount = Number(publicFeeRes.data.totalYearlyFee);
          payableAtAdmission =
            typeof publicFeeRes.data.payableAtAdmission === 'number'
              ? Number(publicFeeRes.data.payableAtAdmission)
              : null;
          feeUpdatedAt =
            typeof publicFeeRes.data.updatedAt === 'string'
              ? publicFeeRes.data.updatedAt
              : null;
        }
      } else {
        const feeParams = new URLSearchParams({ session, className });
        if (stream) feeParams.set('stream', stream);
        const feeRes = await deps.callErp<{
          heads?: AdmissionFeeHead[];
          totalAmount?: number | null;
        }>(`/admissions/fee-structure?${feeParams.toString()}`);

        if (
          feeRes.connected &&
          feeRes.ok &&
          feeRes.data?.totalAmount !== null &&
          feeRes.data?.totalAmount !== undefined
        ) {
          feeHeads = Array.isArray(feeRes.data.heads) ? feeRes.data.heads : [];
          feeAmount = Number(feeRes.data.totalAmount);
        }
      }
    }
    if (feeAmount === null) {
      const localCls = findLocalClassSetting(classId) || findLocalClassSetting(className);
      if (localCls && typeof localCls.feeAmount === 'number' && localCls.feeAmount > 0) {
        feeAmount = localCls.feeAmount;
        feeHeads = [{ name: 'Yearly Fee', amount: localCls.feeAmount }];
      }
    }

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
      current_address,
      permanent_address,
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
      linkedTwinApplicationNo: matchedTwinOverride?.primaryApplicationNo,
      twinNote: matchedTwinOverride?.note,
      paymentStatus: 'Pending',
      feeHeads,
      feeAmount,
      payableAtAdmission,
      feeUpdatedAt,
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
        current_address,
        permanent_address,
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
        error:
          'An application for this student has already been submitted. A second application cannot be submitted.',
        code: 'DUPLICATE_APPLICATION',
      });
      return;
    }

    newApp.syncedToErp = Boolean(erpCreate.connected && erpCreate.ok);

    if (matchedTwinOverride) {
      matchedTwinOverride.usedApplicationNo = applicationNo;
      const primaryApp = store.applications.find(
        (a) => a.applicationNo.toUpperCase() === matchedTwinOverride.primaryApplicationNo.toUpperCase()
      );
      if (primaryApp) {
        primaryApp.linkedTwinApplicationNo = applicationNo;
        primaryApp.twinNote = matchedTwinOverride.note || primaryApp.twinNote;
        primaryApp.updatedAt = nowIso;
      }
    }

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

    // Online payment path — re-check authoritative amount from ERP at payment time
    if (deps.isErpConnected()) {
      const freshFeeRes = await deps.callErp<{
        feeSet?: boolean;
        heads?: AdmissionFeeHead[];
        totalYearlyFee?: number | null;
        payableAtAdmission?: number | null;
        updatedAt?: string | null;
      }>(`/public/admission/fee?classId=${encodeURIComponent(app.classId)}`);
      if (freshFeeRes.connected && freshFeeRes.ok && freshFeeRes.data) {
        if (freshFeeRes.data.feeSet && typeof freshFeeRes.data.totalYearlyFee === 'number') {
          app.feeHeads = Array.isArray(freshFeeRes.data.heads) ? freshFeeRes.data.heads : [];
          app.feeAmount = Number(freshFeeRes.data.totalYearlyFee);
          app.payableAtAdmission =
            typeof freshFeeRes.data.payableAtAdmission === 'number'
              ? Number(freshFeeRes.data.payableAtAdmission)
              : null;
          app.feeUpdatedAt =
            typeof freshFeeRes.data.updatedAt === 'string'
              ? freshFeeRes.data.updatedAt
              : app.feeUpdatedAt;
          saveStore(store);
        } else if (freshFeeRes.data.feeSet === false) {
          app.feeHeads = [];
          app.feeAmount = null;
          app.payableAtAdmission = null;
          saveStore(store);
        }
      }
    }

    const authoritativePayable =
      app.payableAtAdmission !== null && app.payableAtAdmission !== undefined
        ? app.payableAtAdmission
        : app.feeAmount;

    if (authoritativePayable === null || authoritativePayable <= 0) {
      res.status(400).json({
        error: 'Fee for this class has not been set yet. Please contact the school office.',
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

    const amountPaise = Math.round(authoritativePayable * 100);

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
      subject: `Yearly Fee Receipt (${app.receiptNo}) - ${siteSchoolName}`,
      smsMessage: `${siteSchoolName}: Payment received for ${app.applicationNo}. Receipt No: ${app.receiptNo}.${helplineSuffix}`,
      emailMessage: `Dear ${app.guardianName}, yearly fee payment of INR ${(app.payableAtAdmission ?? app.feeAmount) ?? 0} for ${app.studentName} (${app.applicationNo}) is confirmed. Receipt No: ${app.receiptNo}.${helplineSuffix}`,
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

  // ---------------- STAFF ADMIN: ADMISSION SETTINGS ----------------
  router.get(
    '/api/admin/admissions/settings',
    deps.requireStaffRole(['super_admin', 'content_editor', 'notice_writer']),
    (_req, res) => {
      res.json({ settings: readSettings(), erpConnected: deps.isErpConnected() });
    }
  );

  router.put(
    '/api/admin/admissions/settings',
    deps.requireStaffRole(['super_admin', 'content_editor']),
    (req, res) => {
      const body = req.body || {};
      const current = readSettings();
      const activeSession = sanitizeText(body.activeSession, 30) || current.activeSession;
      const lastDate = sanitizeText(body.lastDate, 30);
      const introEn = sanitizeText(body.introEn, 400);
      const introAs = sanitizeText(body.introAs, 400);

      const rawClasses = Array.isArray(body.classes) ? body.classes : current.classes;
      const classes: AdmissionClassSetting[] = rawClasses
        .filter((c: unknown): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
        .slice(0, 30)
        .map((c: Record<string, unknown>, idx: number) => {
          const seatsVal =
            c.seats === null || c.seats === '' || c.seats === undefined
              ? null
              : Number(c.seats);
          const feeVal =
            c.feeAmount === null || c.feeAmount === '' || c.feeAmount === undefined
              ? null
              : Number(c.feeAmount);
          const streams = Array.isArray(c.streams)
            ? c.streams
                .map((s) => sanitizeText(s, 40))
                .filter(Boolean)
                .slice(0, 8)
            : undefined;
          return {
            id: sanitizeText(c.id, 40) || `class-${idx + 1}`,
            nameEn: sanitizeText(c.nameEn, 80) || `Class ${idx + 1}`,
            nameAs: sanitizeText(c.nameAs, 100) || sanitizeText(c.nameEn, 80),
            stage: sanitizeText(c.stage, 60) || 'General',
            isOpen: Boolean(c.isOpen),
            seats:
              seatsVal !== null && Number.isFinite(seatsVal) && seatsVal >= 0
                ? Math.floor(seatsVal)
                : null,
            feeAmount:
              feeVal !== null && Number.isFinite(feeVal) && feeVal >= 0
                ? Math.round(feeVal)
                : null,
            requiresStream: Boolean(c.requiresStream),
            streams: streams && streams.length > 0 ? streams : undefined,
            lastDate: sanitizeText(c.lastDate, 30) || undefined,
          };
        });

      const rawDocs = Array.isArray(body.requiredDocuments)
        ? body.requiredDocuments
        : current.requiredDocuments;
      const requiredDocuments: AdmissionRequiredDocSetting[] = rawDocs
        .filter((d: unknown): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
        .slice(0, 40)
        .map((d: Record<string, unknown>, idx: number) => ({
          id: sanitizeText(d.id, 40) || `req-doc-${idx + 1}`,
          titleEn: sanitizeText(d.titleEn, 180),
          titleAs: sanitizeText(d.titleAs, 180),
          mandatory: d.mandatory !== false,
        }))
        .filter((d: AdmissionRequiredDocSetting) => Boolean(d.titleEn || d.titleAs));

      const rawDistricts = Array.isArray(body.districtSuggestions)
        ? body.districtSuggestions
        : typeof body.districtSuggestions === 'string'
          ? body.districtSuggestions.split(/[\n,]+/)
          : current.districtSuggestions;
      const districtSuggestions = Array.from(
        new Set(
          (rawDistricts as unknown[])
            .map((d) => sanitizeAddressField(d))
            .filter(Boolean)
            .slice(0, 80)
        )
      );

      const next: AdmissionSettingsStore = {
        activeSession,
        lastDate,
        introEn,
        introAs,
        classes: classes.length > 0 ? classes : current.classes,
        requiredDocuments,
        districtSuggestions:
          districtSuggestions.length > 0 ? districtSuggestions : current.districtSuggestions,
        updatedAt: new Date().toISOString(),
      };
      saveSettings(next);
      res.json({ success: true, settings: next });
    }
  );

  // ---------------- STAFF ADMIN: ADMISSION APPLICATIONS ----------------
  const ALLOWED_STATUSES = new Set<AdmissionApplicationStatus>([
    'Submitted',
    'Under Review',
    'Documents Required',
    'Approved',
    'Rejected',
    'Waitlisted',
  ]);

  function filterAdminApplications(query: Request['query']) {
    const store = readStore();
    const search = sanitizeText(query.search, 120).toLowerCase();
    const status = sanitizeText(query.status, 40);
    const className = sanitizeText(query.className, 80);
    const session = sanitizeText(query.session, 30);

    return store.applications
      .filter((app) => {
        if (status && status !== 'All' && app.status !== status) return false;
        if (className && className !== 'All' && app.className !== className) return false;
        if (session && session !== 'All' && app.session !== session) return false;
        if (search) {
          const hay = [
            app.applicationNo,
            app.studentName,
            app.guardianName,
            app.fatherName,
            app.guardianMobile,
            app.className,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .slice()
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }

  router.get(
    '/api/admin/admissions/applications',
    deps.requireStaffRole(['super_admin', 'content_editor', 'notice_writer']),
    (req, res) => {
      const store = readStore();
      const filtered = filterAdminApplications(req.query);
      const sessions = Array.from(new Set(store.applications.map((a) => a.session))).sort().reverse();
      const counts: Record<string, number> = {
        total: store.applications.length,
        Submitted: 0,
        'Under Review': 0,
        'Documents Required': 0,
        Approved: 0,
        Rejected: 0,
        Waitlisted: 0,
      };
      for (const app of store.applications) {
        counts[app.status] = (counts[app.status] || 0) + 1;
      }
      res.json({
        applications: filtered.map(toPublicApplication),
        counts,
        sessions,
        erpConnected: deps.isErpConnected(),
      });
    }
  );

  router.get(
    '/api/admin/admissions/applications/export.csv',
    deps.requireStaffRole(['super_admin', 'content_editor']),
    (req, res) => {
      const rows = filterAdminApplications(req.query);
      const headers = [
        'Application No',
        'Session',
        'Class',
        'Stream',
        'Student Name',
        'DOB',
        'Gender',
        'Blood Group',
        'Category/Religion',
        'Nationality',
        'Previous School',
        'Previous Class',
        'Father Name',
        'Mother Name',
        'Guardian Name',
        'Relation',
        'Guardian Mobile',
        'Guardian Email',
        'Present Address',
        'Permanent Address',
        'Documents Count',
        'Fee Amount (INR)',
        'Payment Status',
        'Payment Mode',
        'Status',
        'Remarks',
        'Synced To ERP',
        'Submitted At',
      ];
      const csvLines = [
        headers.map(escapeCsvCell).join(','),
        ...rows.map((a) =>
          [
            a.applicationNo,
            a.session,
            a.className,
            a.stream || '',
            a.studentName,
            a.dob,
            a.gender,
            a.bloodGroup || '',
            a.religionOrCategory || '',
            a.nationality,
            a.previousSchool || '',
            a.previousClass || '',
            a.fatherName,
            a.motherName,
            a.guardianName,
            a.guardianRelation,
            a.guardianMobile,
            a.guardianEmail || '',
            a.presentAddress,
            a.permanentAddress,
            a.documents.length,
            a.feeAmount ?? '',
            a.paymentStatus,
            a.paymentMode || '',
            a.status,
            a.remarks || '',
            a.syncedToErp ? 'Yes' : 'No',
            a.createdAt,
          ]
            .map(escapeCsvCell)
            .join(',')
        ),
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="admission-applications-${new Date().toISOString().slice(0, 10)}.csv"`
      );
      res.send(`\uFEFF${csvLines.join('\r\n')}`);
    }
  );

  router.get(
    '/api/admin/admissions/applications/:applicationNo',
    deps.requireStaffRole(['super_admin', 'content_editor', 'notice_writer']),
    (req, res) => {
      const appNo = sanitizeText(req.params.applicationNo, 50).toUpperCase();
      const store = readStore();
      const found = store.applications.find((a) => a.applicationNo.toUpperCase() === appNo);
      if (!found) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }
      res.json({ application: toPublicApplication(found) });
    }
  );

  router.patch(
    '/api/admin/admissions/applications/:applicationNo/status',
    deps.requireStaffRole(['super_admin', 'content_editor']),
    async (req, res) => {
      const appNo = sanitizeText(req.params.applicationNo, 50).toUpperCase();
      const status = sanitizeText(req.body?.status, 40) as AdmissionApplicationStatus;
      const remarks = sanitizeText(req.body?.remarks, 500);

      if (!ALLOWED_STATUSES.has(status)) {
        res.status(400).json({ error: 'Invalid application status.' });
        return;
      }

      const store = readStore();
      const idx = store.applications.findIndex((a) => a.applicationNo.toUpperCase() === appNo);
      if (idx === -1) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }

      const app = store.applications[idx];
      app.status = status;
      app.remarks = remarks || undefined;
      app.updatedAt = new Date().toISOString();

      if (deps.isErpConnected()) {
        const sync = await deps.callErp(
          `/admissions/applications/${encodeURIComponent(app.applicationNo)}/status`,
          {
            method: 'PATCH',
            body: JSON.stringify({ status, remarks: app.remarks }),
          }
        );
        if (sync.connected && sync.ok) {
          app.syncedToErp = true;
        }
      }

      saveStore(store);

      void dispatchAdmissionNotification({
        mobile: app.guardianMobile,
        email: app.guardianEmail,
        subject: `Admission Application ${app.applicationNo} — ${status}`,
        smsMessage: `GBSS Paglahat: Application ${app.applicationNo} (${app.studentName}) status updated to ${status}.${remarks ? ` Note: ${remarks}` : ''}`,
        emailMessage: `Dear ${app.guardianName}, admission application ${app.applicationNo} for ${app.studentName} (${app.className}) is now "${status}".${remarks ? ` Remarks: ${remarks}` : ''}`,
      });

      res.json({ success: true, application: toPublicApplication(app) });
    }
  );

  // ---------------- STAFF ADMIN: DUPLICATE ATTEMPTS & TWIN EXCEPTIONS ----------------
  router.get(
    '/api/admin/admissions/duplicates',
    deps.requireStaffRole(['super_admin', 'content_editor', 'notice_writer']),
    (_req, res) => {
      const store = readStore();
      const attempts = store.duplicateAttempts.map((a) => ({
        id: a.id,
        attemptedAt: a.attemptedAt,
        studentName: a.studentName,
        dob: a.dob,
        maskedMobile: a.maskedMobile,
        session: a.session,
        matchedApplicationNo: a.matchedApplicationNo,
        source: a.source,
        ipAddress: a.ipAddress,
        twinAuthorized: store.twinOverrides.some(
          (o) =>
            o.primaryApplicationNo.toUpperCase() === a.matchedApplicationNo.toUpperCase() &&
            o.studentNameNormalized === normalizeName(a.studentName) &&
            o.dob === a.dob
        ),
      }));
      const twinOverrides = store.twinOverrides.map((o) => ({
        id: o.id,
        studentName: o.studentName,
        dob: o.dob,
        maskedMobile: o.maskedMobile,
        session: o.session,
        primaryApplicationNo: o.primaryApplicationNo,
        note: o.note,
        createdAt: o.createdAt,
        createdBy: o.createdBy,
        usedApplicationNo: o.usedApplicationNo,
      }));
      res.json({ attempts, twinOverrides });
    }
  );

  router.post(
    '/api/admin/admissions/duplicates/allow-twin',
    deps.requireStaffRole(['super_admin', 'content_editor']),
    (req, res) => {
      const primaryApplicationNo = sanitizeText(req.body?.primaryApplicationNo, 50).toUpperCase();
      const note = sanitizeText(req.body?.note, 200) || 'Twin exception authorized by school staff';
      const store = readStore();
      const primaryApp = store.applications.find(
        (a) => a.applicationNo.toUpperCase() === primaryApplicationNo
      );
      if (!primaryApp) {
        res.status(404).json({ error: 'Primary application not found.' });
        return;
      }

      const staffUser = (req as Request & { staffUser?: { username?: string } }).staffUser;
      const override: TwinOverrideRecord = {
        id: `TWIN-${crypto.randomBytes(6).toString('hex')}`,
        studentNameNormalized: normalizeName(primaryApp.studentName),
        studentName: primaryApp.studentName,
        dob: primaryApp.dob,
        guardianMobile: primaryApp.guardianMobile,
        maskedMobile: maskMobileNumber(primaryApp.guardianMobile),
        session: primaryApp.session,
        primaryApplicationNo: primaryApp.applicationNo,
        note,
        createdAt: new Date().toISOString(),
        createdBy: sanitizeText(staffUser?.username, 60) || 'staff',
      };
      store.twinOverrides.unshift(override);
      saveStore(store);

      res.json({
        success: true,
        override: {
          id: override.id,
          studentName: override.studentName,
          dob: override.dob,
          maskedMobile: override.maskedMobile,
          session: override.session,
          primaryApplicationNo: override.primaryApplicationNo,
          note: override.note,
          createdAt: override.createdAt,
          createdBy: override.createdBy,
          usedApplicationNo: override.usedApplicationNo,
        },
      });
    }
  );

  router.post(
    '/api/admin/admissions/applications/:applicationNo/link-twin',
    deps.requireStaffRole(['super_admin', 'content_editor']),
    (req, res) => {
      const appNo = sanitizeText(req.params.applicationNo, 50).toUpperCase();
      const twinAppNo = sanitizeText(req.body?.linkedTwinApplicationNo, 50).toUpperCase();
      const twinNote = sanitizeText(req.body?.twinNote, 200) || 'Linked twin application';

      if (!appNo || !twinAppNo || appNo === twinAppNo) {
        res.status(400).json({ error: 'Provide two distinct Application Numbers to link as twins.' });
        return;
      }

      const store = readStore();
      const primary = store.applications.find((a) => a.applicationNo.toUpperCase() === appNo);
      const secondary = store.applications.find((a) => a.applicationNo.toUpperCase() === twinAppNo);
      if (!primary || !secondary) {
        res.status(404).json({ error: 'Both Application Numbers must exist to link as twins.' });
        return;
      }

      const nowIso = new Date().toISOString();
      primary.linkedTwinApplicationNo = secondary.applicationNo;
      primary.twinNote = twinNote;
      primary.updatedAt = nowIso;

      secondary.linkedTwinApplicationNo = primary.applicationNo;
      secondary.twinNote = twinNote;
      secondary.updatedAt = nowIso;

      saveStore(store);
      res.json({ success: true, application: toPublicApplication(primary) });
    }
  );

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
