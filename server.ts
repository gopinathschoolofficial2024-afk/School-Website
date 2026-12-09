import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { createCmsRouter, filterSiteContentForPublic } from './server/cmsRouter.ts';
import { createAdmissionRouter } from './server/admissionRouter.ts';

dotenv.config();

const PORT = 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const SITE_CONTENT_PATH = path.resolve(DATA_DIR, 'siteContent.json');
const PORTAL_STORE_PATH = path.resolve(DATA_DIR, 'portalStore.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Ephemeral in-memory fallback signing key if SESSION_SECRET is not set
const SIGNING_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

interface LinkedStudent {
  admissionNo: string;
  name: string;
  className: string;
  section?: string;
  rollNo?: string;
}

interface PortalAccount {
  portalId: string;
  role: 'student' | 'guardian';
  displayName: string;
  mobile: string;
  passwordHash: string;
  linkedStudents: LinkedStudent[];
  locked: boolean;
  approved: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

interface CertificateRequestRecord {
  id: string;
  admissionNo: string;
  portalId: string;
  type: 'TC' | 'Bonafide';
  reason: string;
  requestedAt: string;
  status: 'Requested' | 'Under Review' | 'Ready for Collection' | 'Issued';
  remarks?: string;
}

interface EnquiryRecord {
  referenceId: string;
  type: 'admission' | 'contact';
  applicantName: string;
  guardianName?: string;
  applyingClass?: string;
  mobile: string;
  email?: string;
  message: string;
  createdAt: string;
  syncedToErp: boolean;
}

interface PortalStore {
  adminPasswordHash: string | null;
  portalAccounts: PortalAccount[];
  certificateRequests: CertificateRequestRecord[];
  enquiries: EnquiryRecord[];
  portalSequence: number;
}

interface SessionRecord {
  tokenId: string;
  kind: 'portal' | 'admin';
  subject: string; // portalId or 'admin'
  createdAt: number;
  lastActiveAt: number;
}

interface PendingVerificationRecord {
  id: string;
  purpose: 'register' | 'link_child' | 'forgot_password';
  role: 'student' | 'guardian';
  admissionNo: string;
  studentName: string;
  className: string;
  section?: string;
  rollNo?: string;
  mobile: string;
  portalIdForReset?: string;
  otpHash?: string;
  otpExpiresAt?: number;
  otpAttempts: number;
  otpVerified: boolean;
  createdAt: number;
}

const activeSessions = new Map<string, SessionRecord>();
const pendingVerifications = new Map<string, PendingVerificationRecord>();
const loginAttemptTracker = new Map<string, { count: number; lockedUntil: number }>();

function ensurePortalStore(): PortalStore {
  if (!fs.existsSync(PORTAL_STORE_PATH)) {
    const initial: PortalStore = {
      adminPasswordHash: null,
      portalAccounts: [],
      certificateRequests: [],
      enquiries: [],
      portalSequence: 1000,
    };
    fs.writeFileSync(PORTAL_STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  const raw = fs.readFileSync(PORTAL_STORE_PATH, 'utf8');
  return JSON.parse(raw) as PortalStore;
}

function savePortalStore(store: PortalStore): void {
  fs.writeFileSync(PORTAL_STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

function readSiteContent(): Record<string, unknown> {
  const raw = fs.readFileSync(SITE_CONTENT_PATH, 'utf8');
  return JSON.parse(raw) as Record<string, unknown>;
}

function writeSiteContent(content: Record<string, unknown>): void {
  fs.writeFileSync(SITE_CONTENT_PATH, JSON.stringify(content, null, 2), 'utf8');
}

// Password hashing via scrypt
function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecretHash(plain: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const derived = crypto.scryptSync(plain, salt, 64);
  const expected = Buffer.from(hexHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function isStrongPassword(password: string): boolean {
  if (password.length < 8 || password.length > 128) return false;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  return hasUpper && hasLower && hasDigit && hasSpecial;
}

function maskMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, '');
  if (digits.length < 4) return '******';
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

function normalizeMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function createSignedToken(kind: 'portal' | 'admin', subject: string): string {
  const tokenId = crypto.randomBytes(24).toString('hex');
  const now = Date.now();
  activeSessions.set(tokenId, {
    tokenId,
    kind,
    subject,
    createdAt: now,
    lastActiveAt: now,
  });
  const payload = Buffer.from(JSON.stringify({ tokenId, kind, subject })).toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedToken(token: string, expectedKind: 'portal' | 'admin'): SessionRecord | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', SIGNING_SECRET).update(payload).digest('base64url');
  if (!timingSafeStringEqual(sig, expectedSig)) return null;

  let decoded: { tokenId?: string; kind?: string; subject?: string };
  try {
    decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (!decoded.tokenId || decoded.kind !== expectedKind) return null;
  const session = activeSessions.get(decoded.tokenId);
  if (!session || session.kind !== expectedKind) return null;

  const now = Date.now();
  if (now - session.lastActiveAt > INACTIVITY_TIMEOUT_MS) {
    activeSessions.delete(decoded.tokenId);
    return null;
  }

  session.lastActiveAt = now;
  return session;
}

function extractBearer(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(key: string): { allowed: boolean; retryAfterSeconds?: number } {
  const entry = loginAttemptTracker.get(key);
  if (!entry) return { allowed: true };
  const now = Date.now();
  if (entry.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000),
    };
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
    loginAttemptTracker.delete(key);
  }
  return { allowed: true };
}

function recordFailedAttempt(key: string): void {
  const now = Date.now();
  const current = loginAttemptTracker.get(key) || { count: 0, lockedUntil: 0 };
  const nextCount = current.count + 1;
  loginAttemptTracker.set(key, {
    count: nextCount,
    lockedUntil: nextCount >= MAX_LOGIN_ATTEMPTS ? now + LOCKOUT_MS : 0,
  });
}

function clearFailedAttempts(key: string): void {
  loginAttemptTracker.delete(key);
}

// ERP Gateway Helper (server-side only)
function getErpConfig(): { baseUrl: string; apiKey: string } | null {
  const baseUrl = (process.env.ERP_API_BASE_URL || '').trim().replace(/\/+$/, '');
  const apiKey = (process.env.ERP_API_KEY || '').trim();
  if (!baseUrl) return null;
  try {
    const parsed = new URL(baseUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  } catch {
    return null;
  }
  return { baseUrl, apiKey };
}

async function callErp<T>(endpoint: string, init: RequestInit = {}): Promise<{ connected: boolean; ok: boolean; status: number; data: T | null }> {
  const cfg = getErpConfig();
  if (!cfg) {
    return { connected: false, ok: false, status: 503, data: null };
  }
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');
  if (cfg.apiKey) {
    headers.set('Authorization', `Bearer ${cfg.apiKey}`);
    headers.set('X-API-Key', cfg.apiKey);
  }
  try {
    const res = await fetch(`${cfg.baseUrl}${endpoint}`, {
      ...init,
      headers,
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json().catch(() => null)) as T | null;
    return { connected: true, ok: res.ok, status: res.status, data };
  } catch {
    return { connected: true, ok: false, status: 502, data: null };
  }
}

const SCHOOL_LOGO_PATH = '/logo.png';

function getPublicLogoUrl(): string {
  const baseUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  return baseUrl ? `${baseUrl}${SCHOOL_LOGO_PATH}` : SCHOOL_LOGO_PATH;
}

function buildEmailOtpTemplateHeader(): string {
  const logoUrl = getPublicLogoUrl();
  const content = readSiteContent() as {
    school?: { nameEn?: string; locationEn?: string };
    contact?: { addressEn?: string; phone?: string };
  };
  const nameEn = content.school?.nameEn || 'Gopinath Bordoloi Sr. Sec. School, Paglahat';
  const addressEn =
    content.contact?.addressEn ||
    content.school?.locationEn ||
    'Vill- Bahakati, P.O-Paglahat, P.S-Tamarhat, Dist-Dhubri (Assam) 783332';
  const phone = (content.contact?.phone || '').trim();
  const phoneLine = phone ? `<p style="margin:2px 0 0;color:#475569;font-size:11px;">Helpline: ${phone}</p>` : '';
  return `<div style="text-align:center;padding:16px 0;border-bottom:2px solid #C9A227;"><img src="${logoUrl}" alt="${nameEn} logo" width="84" height="78" style="object-fit:contain;display:inline-block;" /><h2 style="margin:8px 0 0;color:#0B1F4A;font-family:Georgia,serif;">${nameEn}</h2><p style="margin:4px 0 0;color:#475569;font-size:12px;">${addressEn}</p>${phoneLine}</div>`;
}

async function dispatchSmsOtp(mobile: string, otp: string): Promise<{ configured: boolean; sent: boolean }> {
  const smsUrl = (process.env.SMS_GATEWAY_URL || '').trim();
  const smsKey = (process.env.SMS_GATEWAY_KEY || '').trim();
  if (!smsUrl) {
    return { configured: false, sent: false };
  }
  const logoUrl = getPublicLogoUrl();
  const emailHeaderHtml = buildEmailOtpTemplateHeader();
  try {
    const parsed = new URL(smsUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { configured: false, sent: false };
    }
    const res = await fetch(smsUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(smsKey ? { Authorization: `Bearer ${smsKey}`, 'X-API-Key': smsKey } : {}),
      },
      body: JSON.stringify({
        to: mobile,
        logoUrl,
        headerHtml: emailHeaderHtml,
        message: `Your Gopinath Bordoloi Sr. Sec. School, Paglahat Portal verification OTP is ${otp}. Valid for 5 minutes. Do not share.`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return { configured: true, sent: res.ok };
  } catch {
    return { configured: true, sent: false };
  }
}

function isSafeHttpUrl(val: unknown): val is string {
  if (typeof val !== 'string' || !val.trim()) return false;
  try {
    const u = new URL(val.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeMediaUrl(val: unknown): boolean {
  if (val === null || val === '') return true;
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (
    trimmed === SCHOOL_LOGO_PATH ||
    trimmed === '/udise-logo.png' ||
    trimmed === '/asseb-logo.png' ||
    trimmed.startsWith('/api/uploads/') ||
    trimmed.startsWith('/assets/')
  ) {
    return true;
  }
  return isSafeHttpUrl(trimmed);
}

interface AuthedRequest extends Request {
  portalSession?: SessionRecord;
  portalAccount?: PortalAccount;
  adminSession?: SessionRecord;
}

function requirePortalAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const session = verifySignedToken(token, 'portal');
  if (!session) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const store = ensurePortalStore();
  const account = store.portalAccounts.find((a) => a.portalId === session.subject);
  if (!account || account.locked || !account.approved) {
    res.status(403).json({ error: 'Portal account is locked or pending school approval.' });
    return;
  }
  req.portalSession = session;
  req.portalAccount = account;
  next();
}

function requireAdminAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Admin authentication required' });
    return;
  }
  const session = verifySignedToken(token, 'admin');
  if (!session) {
    res.status(401).json({ error: 'Admin session expired. Please sign in again.' });
    return;
  }
  req.adminSession = session;
  next();
}

function verifyStudentOwnership(req: AuthedRequest, admissionNo: string): boolean {
  const account = req.portalAccount;
  if (!account) return false;
  return account.linkedStudents.some((s) => s.admissionNo === admissionNo);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  const cms = createCmsRouter({
    dataDir: DATA_DIR,
    uploadsDir: UPLOADS_DIR,
    signingSecret: SIGNING_SECRET,
    readSiteContent,
    writeSiteContent,
    readPublicEnquiries: () => {
      const store = ensurePortalStore();
      return (store.enquiries || []) as unknown as Array<Record<string, unknown>>;
    },
    callErp,
    isErpConnected: () => Boolean(getErpConfig()),
    dispatchSmsOtp,
    isSafeHttpUrl,
    isSafeMediaUrl,
  });

  app.use('/api/cms', cms.router);

  const admission = createAdmissionRouter({
    dataDir: DATA_DIR,
    signingSecret: SIGNING_SECRET,
    readSiteContent,
    callErp,
    isErpConnected: () => Boolean(getErpConfig()),
    dispatchSmsOtp,
    requireStaffRole: cms.requireStaffRole,
  });

  app.use(admission.router);

  // Clean up expired verifications periodically
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of pendingVerifications.entries()) {
      if (now - v.createdAt > 30 * 60 * 1000) {
        pendingVerifications.delete(k);
      }
    }
    for (const [k, s] of activeSessions.entries()) {
      if (now - s.lastActiveAt > INACTIVITY_TIMEOUT_MS) {
        activeSessions.delete(k);
      }
    }
  }, 60_000);

  // ---------------- PUBLIC CONTENT & UPLOADS ----------------
  app.get('/api/site-content', (_req, res) => {
    try {
      const content = filterSiteContentForPublic(readSiteContent());
      res.json(content);
    } catch {
      res.status(500).json({ error: 'Unable to read site configuration' });
    }
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|pdf)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid filename' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // ---------------- PUBLIC ENQUIRIES (FRONT OFFICE) ----------------
  app.post('/api/enquiries', async (req, res) => {
    const body = req.body || {};
    const type = body.type === 'contact' ? 'contact' : 'admission';
    const applicantName = typeof body.applicantName === 'string' ? body.applicantName.trim() : '';
    const guardianName = typeof body.guardianName === 'string' ? body.guardianName.trim() : '';
    const applyingClass = typeof body.applyingClass === 'string' ? body.applyingClass.trim() : '';
    const mobile = typeof body.mobile === 'string' ? normalizeMobile(body.mobile) : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (applicantName.length < 2 || applicantName.length > 120) {
      res.status(400).json({ error: 'Please enter a valid name (2–120 characters).' });
      return;
    }
    if (!/^\d{10}$/.test(mobile)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
      return;
    }
    if (message.length > 2000) {
      res.status(400).json({ error: 'Message must be under 2000 characters.' });
      return;
    }

    const referenceId = `ENQ-26-${crypto.randomInt(1000, 9999)}`;
    let syncedToErp = false;

    const erpRes = await callErp('/front-office/enquiries', {
      method: 'POST',
      body: JSON.stringify({
        referenceId,
        type,
        applicantName,
        guardianName,
        applyingClass,
        mobile,
        email,
        message,
      }),
    });
    if (erpRes.connected && erpRes.ok) {
      syncedToErp = true;
    }

    const store = ensurePortalStore();
    store.enquiries.unshift({
      referenceId,
      type,
      applicantName,
      guardianName: guardianName || undefined,
      applyingClass: applyingClass || undefined,
      mobile,
      email: email || undefined,
      message,
      createdAt: new Date().toISOString(),
      syncedToErp,
    });
    savePortalStore(store);

    res.status(201).json({
      success: true,
      referenceId,
      syncedToErp,
      message: syncedToErp
        ? 'Enquiry submitted and synced to School ERP Front Office.'
        : 'Enquiry recorded in School Front Office queue.',
    });
  });

  // ---------------- PUBLIC ERP NOTICES ----------------
  app.get('/api/erp/notices', async (_req, res) => {
    const erpRes = await callErp<{ notices?: unknown[] }>('/notices');
    if (!erpRes.connected || !erpRes.ok || !erpRes.data) {
      res.json({ connected: erpRes.connected, notices: [] });
      return;
    }
    res.json({
      connected: true,
      notices: Array.isArray(erpRes.data.notices) ? erpRes.data.notices : [],
    });
  });

  app.get('/api/erp/achievements', async (req, res) => {
    const session = typeof req.query.session === 'string' ? req.query.session.trim() : '';
    const suffix = session ? `?session=${encodeURIComponent(session)}` : '';
    const erpRes = await callErp<{ sessions?: string[]; items?: Array<Record<string, unknown>> }>(`/achievements${suffix}`);
    const erpItems = erpRes.connected && erpRes.ok && erpRes.data && Array.isArray(erpRes.data.items)
      ? erpRes.data.items
      : [];
    const merged = cms.mergePublicAchievements(erpRes.connected, erpItems, session || undefined);
    res.json({
      connected: merged.connected,
      sessions: Array.isArray(erpRes.data?.sessions) ? erpRes.data.sessions : [],
      items: merged.items,
    });
  });

  // ---------------- PORTAL REGISTRATION & AUTH ----------------
  app.post('/api/portal/verify-student', async (req, res) => {
    const body = req.body || {};
    const role = body.role === 'guardian' ? 'guardian' : 'student';
    const admissionNo = typeof body.admissionNo === 'string' ? body.admissionNo.trim() : '';
    const dob = typeof body.dob === 'string' ? body.dob.trim() : '';
    const mobile = typeof body.mobile === 'string' ? normalizeMobile(body.mobile) : '';

    if (!admissionNo || !dob || !/^\d{10}$/.test(mobile)) {
      res.status(400).json({
        verified: false,
        erpConnected: Boolean(getErpConfig()),
        message: 'Please provide Admission Number, Date of Birth, and a 10-digit registered Guardian Mobile number.',
      });
      return;
    }

    const erpRes = await callErp<{
      matched?: boolean;
      student?: {
        admissionNo: string;
        name: string;
        className: string;
        section?: string;
        rollNo?: string;
      };
    }>('/students/verify', {
      method: 'POST',
      body: JSON.stringify({ admissionNo, dob, mobile }),
    });

    if (!erpRes.connected) {
      res.status(503).json({
        verified: false,
        erpConnected: false,
        message:
          'School ERP verification service is not connected yet. Please contact the school office to complete verification.',
      });
      return;
    }

    if (!erpRes.ok || !erpRes.data?.matched || !erpRes.data.student) {
      res.status(404).json({
        verified: false,
        erpConnected: true,
        message:
          'No matching student record was found in school ERP records. Please verify your details or contact the school office.',
      });
      return;
    }

    const verificationId = crypto.randomBytes(24).toString('hex');
    pendingVerifications.set(verificationId, {
      id: verificationId,
      purpose: 'register',
      role,
      admissionNo: erpRes.data.student.admissionNo,
      studentName: erpRes.data.student.name,
      className: erpRes.data.student.className,
      section: erpRes.data.student.section,
      rollNo: erpRes.data.student.rollNo,
      mobile,
      otpAttempts: 0,
      otpVerified: false,
      createdAt: Date.now(),
    });

    res.json({
      verified: true,
      erpConnected: true,
      verificationToken: verificationId,
      maskedMobile: maskMobile(mobile),
      studentSummary: {
        admissionNo: erpRes.data.student.admissionNo,
        name: erpRes.data.student.name,
        className: erpRes.data.student.className,
      },
      message: 'Student record verified against school ERP.',
    });
  });

  app.post('/api/portal/send-otp', async (req, res) => {
    const verificationToken = typeof req.body?.verificationToken === 'string' ? req.body.verificationToken : '';
    const record = pendingVerifications.get(verificationToken);
    if (!record) {
      res.status(400).json({ error: 'Verification session expired. Please restart verification.' });
      return;
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const smsResult = await dispatchSmsOtp(record.mobile, otp);

    if (!smsResult.configured) {
      res.status(503).json({
        error: 'SMS OTP gateway is not configured on the server yet. Please contact the school office.',
        code: 'SMS_NOT_CONFIGURED',
      });
      return;
    }
    if (!smsResult.sent) {
      res.status(502).json({ error: 'Unable to send OTP via SMS gateway. Please try again shortly.' });
      return;
    }

    record.otpHash = hashSecret(otp);
    record.otpExpiresAt = Date.now() + 5 * 60 * 1000;
    record.otpAttempts = 0;
    record.otpVerified = false;

    res.json({
      sent: true,
      maskedMobile: maskMobile(record.mobile),
      expiresInSeconds: 300,
    });
  });

  app.post('/api/portal/verify-otp', (req, res) => {
    const verificationToken = typeof req.body?.verificationToken === 'string' ? req.body.verificationToken : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
    const record = pendingVerifications.get(verificationToken);

    if (!record || !record.otpHash || !record.otpExpiresAt) {
      res.status(400).json({ error: 'No active OTP request found. Please request a new OTP.' });
      return;
    }
    if (Date.now() > record.otpExpiresAt) {
      res.status(400).json({ error: 'OTP has expired. Please request a new OTP.' });
      return;
    }
    if (record.otpAttempts >= 3) {
      res.status(429).json({ error: 'Maximum OTP attempts exceeded. Please request a new OTP.' });
      return;
    }

    record.otpAttempts += 1;
    if (!verifySecretHash(otp, record.otpHash)) {
      res.status(400).json({ error: 'Incorrect OTP code. Please check and try again.' });
      return;
    }

    record.otpVerified = true;
    const store = ensurePortalStore();
    const previewPortalId =
      record.purpose === 'register'
        ? `GBSS-26-${store.portalSequence + 1}`
        : record.portalIdForReset || '';

    res.json({
      verified: true,
      assignedPortalIdPreview: previewPortalId,
    });
  });

  app.post('/api/portal/complete-registration', (req, res) => {
    const verificationToken = typeof req.body?.verificationToken === 'string' ? req.body.verificationToken : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const record = pendingVerifications.get(verificationToken);

    if (!record || record.purpose !== 'register' || !record.otpVerified) {
      res.status(400).json({ error: 'Mobile OTP verification must be completed before registration.' });
      return;
    }
    if (!isStrongPassword(password)) {
      res.status(400).json({
        error: 'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol.',
      });
      return;
    }

    const store = ensurePortalStore();
    store.portalSequence += 1;
    const portalId = `GBSS-26-${store.portalSequence}`;

    const account: PortalAccount = {
      portalId,
      role: record.role,
      displayName: record.role === 'guardian' ? `Guardian of ${record.studentName}` : record.studentName,
      mobile: record.mobile,
      passwordHash: hashSecret(password),
      linkedStudents: [
        {
          admissionNo: record.admissionNo,
          name: record.studentName,
          className: record.className,
          section: record.section,
          rollNo: record.rollNo,
        },
      ],
      locked: false,
      approved: true,
      createdAt: new Date().toISOString(),
    };

    store.portalAccounts.push(account);
    savePortalStore(store);
    pendingVerifications.delete(verificationToken);

    const token = createSignedToken('portal', portalId);
    res.status(201).json({
      portalId,
      token,
      user: {
        portalId: account.portalId,
        role: account.role,
        displayName: account.displayName,
        maskedMobile: maskMobile(account.mobile),
        linkedStudents: account.linkedStudents,
        activeAdmissionNo: account.linkedStudents[0].admissionNo,
      },
    });
  });

  app.post('/api/portal/login', (req, res) => {
    const portalId = typeof req.body?.portalId === 'string' ? req.body.portalId.trim().toUpperCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!portalId || !password) {
      res.status(400).json({ error: 'Portal ID and password are required.' });
      return;
    }

    const rateKey = `portal:${getClientIp(req)}:${portalId}`;
    const limit = checkRateLimit(rateKey);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Too many failed sign-in attempts. Please try again in ${Math.ceil((limit.retryAfterSeconds || 60) / 60)} minute(s).`,
      });
      return;
    }

    const store = ensurePortalStore();
    const account = store.portalAccounts.find((a) => a.portalId.toUpperCase() === portalId);
    if (!account || !verifySecretHash(password, account.passwordHash)) {
      recordFailedAttempt(rateKey);
      res.status(401).json({ error: 'Invalid Portal ID or password.' });
      return;
    }

    if (account.locked) {
      res.status(403).json({ error: 'This portal account is locked. Please contact the school office.' });
      return;
    }
    if (!account.approved) {
      res.status(403).json({ error: 'This portal account is pending approval by the school office.' });
      return;
    }

    clearFailedAttempts(rateKey);
    account.lastLoginAt = new Date().toISOString();
    savePortalStore(store);

    const token = createSignedToken('portal', account.portalId);
    res.json({
      token,
      user: {
        portalId: account.portalId,
        role: account.role,
        displayName: account.displayName,
        maskedMobile: maskMobile(account.mobile),
        linkedStudents: account.linkedStudents,
        activeAdmissionNo: account.linkedStudents[0]?.admissionNo || '',
      },
    });
  });

  app.post('/api/portal/logout', (req, res) => {
    const token = extractBearer(req);
    if (token) {
      const session = verifySignedToken(token, 'portal');
      if (session) activeSessions.delete(session.tokenId);
    }
    res.json({ success: true });
  });

  app.post('/api/portal/heartbeat', requirePortalAuth, (_req, res) => {
    res.json({ active: true });
  });

  app.post('/api/portal/change-password', requirePortalAuth, (req: AuthedRequest, res) => {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const account = req.portalAccount!;

    if (!verifySecretHash(currentPassword, account.passwordHash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (!isStrongPassword(newPassword)) {
      res.status(400).json({
        error: 'New password must be at least 8 characters and include uppercase, lowercase, number, and symbol.',
      });
      return;
    }

    const store = ensurePortalStore();
    const target = store.portalAccounts.find((a) => a.portalId === account.portalId);
    if (target) {
      target.passwordHash = hashSecret(newPassword);
      savePortalStore(store);
    }
    res.json({ success: true });
  });

  // Forgot password via OTP
  app.post('/api/portal/forgot-password/init', async (req, res) => {
    const portalId = typeof req.body?.portalId === 'string' ? req.body.portalId.trim().toUpperCase() : '';
    const mobile = typeof req.body?.mobile === 'string' ? normalizeMobile(req.body.mobile) : '';

    const store = ensurePortalStore();
    const account = store.portalAccounts.find(
      (a) => a.portalId.toUpperCase() === portalId && a.mobile === mobile
    );
    if (!account) {
      res.status(404).json({
        error: 'No portal account matched that Portal ID and registered mobile number.',
      });
      return;
    }

    const verificationId = crypto.randomBytes(24).toString('hex');
    const otp = String(crypto.randomInt(100000, 999999));
    const smsResult = await dispatchSmsOtp(account.mobile, otp);

    if (!smsResult.configured) {
      res.status(503).json({
        error: 'SMS OTP gateway is not configured yet. Please contact the school office to reset your password.',
      });
      return;
    }
    if (!smsResult.sent) {
      res.status(502).json({ error: 'Unable to deliver reset OTP. Please try again later.' });
      return;
    }

    pendingVerifications.set(verificationId, {
      id: verificationId,
      purpose: 'forgot_password',
      role: account.role,
      admissionNo: account.linkedStudents[0]?.admissionNo || '',
      studentName: account.displayName,
      className: '',
      mobile: account.mobile,
      portalIdForReset: account.portalId,
      otpHash: hashSecret(otp),
      otpExpiresAt: Date.now() + 5 * 60 * 1000,
      otpAttempts: 0,
      otpVerified: false,
      createdAt: Date.now(),
    });

    res.json({
      verificationToken: verificationId,
      maskedMobile: maskMobile(account.mobile),
    });
  });

  app.post('/api/portal/forgot-password/reset', (req, res) => {
    const verificationToken = typeof req.body?.verificationToken === 'string' ? req.body.verificationToken : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const record = pendingVerifications.get(verificationToken);

    if (!record || record.purpose !== 'forgot_password' || !record.otpVerified || !record.portalIdForReset) {
      res.status(400).json({ error: 'OTP verification is required before resetting password.' });
      return;
    }
    if (!isStrongPassword(newPassword)) {
      res.status(400).json({
        error: 'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol.',
      });
      return;
    }

    const store = ensurePortalStore();
    const account = store.portalAccounts.find((a) => a.portalId === record.portalIdForReset);
    if (!account) {
      res.status(404).json({ error: 'Portal account not found.' });
      return;
    }

    account.passwordHash = hashSecret(newPassword);
    savePortalStore(store);
    pendingVerifications.delete(verificationToken);

    res.json({ success: true });
  });

  // Guardian multi-child linking (after ERP verification + OTP)
  app.post('/api/portal/link-child', requirePortalAuth, async (req: AuthedRequest, res) => {
    const account = req.portalAccount!;
    if (account.role !== 'guardian') {
      res.status(403).json({ error: 'Only guardian accounts can link multiple students.' });
      return;
    }
    const admissionNo = typeof req.body?.admissionNo === 'string' ? req.body.admissionNo.trim() : '';
    const dob = typeof req.body?.dob === 'string' ? req.body.dob.trim() : '';
    if (!admissionNo || !dob) {
      res.status(400).json({ error: 'Admission number and date of birth are required.' });
      return;
    }
    if (account.linkedStudents.some((s) => s.admissionNo === admissionNo)) {
      res.status(409).json({ error: 'This student is already linked to your guardian account.' });
      return;
    }

    const erpRes = await callErp<{
      matched?: boolean;
      student?: LinkedStudent;
    }>('/students/verify', {
      method: 'POST',
      body: JSON.stringify({ admissionNo, dob, mobile: account.mobile }),
    });

    if (!erpRes.connected) {
      res.status(503).json({
        error: 'School ERP verification service is not connected yet. Please contact the school office.',
      });
      return;
    }
    if (!erpRes.ok || !erpRes.data?.matched || !erpRes.data.student) {
      res.status(404).json({
        error: 'No matching student record found for your registered guardian mobile number.',
      });
      return;
    }

    const store = ensurePortalStore();
    const target = store.portalAccounts.find((a) => a.portalId === account.portalId);
    if (target) {
      target.linkedStudents.push(erpRes.data.student);
      savePortalStore(store);
      res.json({ linkedStudents: target.linkedStudents });
      return;
    }
    res.status(404).json({ error: 'Account not found.' });
  });

  // ---------------- PORTAL PROTECTED STUDENT ERP ROUTES ----------------
  app.get('/api/erp/student/:admissionNo/profile', requirePortalAuth, async (req: AuthedRequest, res) => {
    const admissionNo = req.params.admissionNo;
    if (!verifyStudentOwnership(req, admissionNo)) {
      res.status(403).json({ error: 'Access denied for this student record.' });
      return;
    }
    const erpRes = await callErp<{ profile?: unknown }>(`/students/${encodeURIComponent(admissionNo)}/profile`);
    if (!erpRes.connected || !erpRes.ok || !erpRes.data?.profile) {
      res.json({ connected: erpRes.connected, profile: null });
      return;
    }
    res.json({ connected: true, profile: erpRes.data.profile });
  });

  app.get('/api/erp/student/:admissionNo/attendance', requirePortalAuth, async (req: AuthedRequest, res) => {
    const admissionNo = req.params.admissionNo;
    if (!verifyStudentOwnership(req, admissionNo)) {
      res.status(403).json({ error: 'Access denied for this student record.' });
      return;
    }
    const month = typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
      ? req.query.month
      : new Date().toISOString().slice(0, 7);

    const erpRes = await callErp<Record<string, unknown>>(
      `/students/${encodeURIComponent(admissionNo)}/attendance?month=${encodeURIComponent(month)}`
    );
    if (!erpRes.connected || !erpRes.ok || !erpRes.data) {
      res.json({
        connected: erpRes.connected,
        month,
        totalWorkingDays: 0,
        presentDays: 0,
        absentDays: 0,
        leaveDays: 0,
        percentage: null,
        days: [],
      });
      return;
    }
    res.json({ connected: true, month, ...erpRes.data });
  });

  app.get('/api/erp/student/:admissionNo/results', requirePortalAuth, async (req: AuthedRequest, res) => {
    const admissionNo = req.params.admissionNo;
    if (!verifyStudentOwnership(req, admissionNo)) {
      res.status(403).json({ error: 'Access denied for this student record.' });
      return;
    }
    const erpRes = await callErp<{ exams?: unknown[] }>(
      `/students/${encodeURIComponent(admissionNo)}/results`
    );
    if (!erpRes.connected || !erpRes.ok || !erpRes.data) {
      res.json({ connected: erpRes.connected, exams: [] });
      return;
    }
    res.json({
      connected: true,
      exams: Array.isArray(erpRes.data.exams) ? erpRes.data.exams : [],
    });
  });

  app.get('/api/erp/student/:admissionNo/fees', requirePortalAuth, async (req: AuthedRequest, res) => {
    const admissionNo = req.params.admissionNo;
    if (!verifyStudentOwnership(req, admissionNo)) {
      res.status(403).json({ error: 'Access denied for this student record.' });
      return;
    }
    const erpRes = await callErp<Record<string, unknown>>(
      `/students/${encodeURIComponent(admissionNo)}/fees`
    );
    if (!erpRes.connected || !erpRes.ok || !erpRes.data) {
      res.json({
        connected: erpRes.connected,
        currency: 'INR',
        totalPaid: null,
        totalDue: null,
        totalOverdue: null,
        installments: [],
        receipts: [],
      });
      return;
    }
    res.json({ connected: true, currency: 'INR', ...erpRes.data });
  });

  app.get('/api/erp/student/:admissionNo/timetable', requirePortalAuth, async (req: AuthedRequest, res) => {
    const admissionNo = req.params.admissionNo;
    if (!verifyStudentOwnership(req, admissionNo)) {
      res.status(403).json({ error: 'Access denied for this student record.' });
      return;
    }
    const erpRes = await callErp<Record<string, unknown>>(
      `/students/${encodeURIComponent(admissionNo)}/timetable`
    );
    if (!erpRes.connected || !erpRes.ok || !erpRes.data) {
      res.json({
        connected: erpRes.connected,
        periods: [],
        examRoutine: [],
        homework: [],
      });
      return;
    }
    res.json({ connected: true, ...erpRes.data });
  });

  app.get('/api/erp/student/:admissionNo/certificates', requirePortalAuth, (req: AuthedRequest, res) => {
    const admissionNo = req.params.admissionNo;
    if (!verifyStudentOwnership(req, admissionNo)) {
      res.status(403).json({ error: 'Access denied for this student record.' });
      return;
    }
    const store = ensurePortalStore();
    const items = store.certificateRequests.filter((c) => c.admissionNo === admissionNo);
    res.json({ items });
  });

  app.post('/api/erp/student/:admissionNo/certificates', requirePortalAuth, async (req: AuthedRequest, res) => {
    const admissionNo = req.params.admissionNo;
    if (!verifyStudentOwnership(req, admissionNo)) {
      res.status(403).json({ error: 'Access denied for this student record.' });
      return;
    }
    const type = req.body?.type === 'TC' ? 'TC' : 'Bonafide';
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (reason.length < 3 || reason.length > 500) {
      res.status(400).json({ error: 'Please provide a brief reason (3–500 characters).' });
      return;
    }

    const item: CertificateRequestRecord = {
      id: `CERT-26-${crypto.randomInt(1000, 9999)}`,
      admissionNo,
      portalId: req.portalAccount!.portalId,
      type,
      reason,
      requestedAt: new Date().toISOString(),
      status: 'Requested',
    };

    const erpRes = await callErp(`/students/${encodeURIComponent(admissionNo)}/certificates`, {
      method: 'POST',
      body: JSON.stringify(item),
    });

    const store = ensurePortalStore();
    store.certificateRequests.unshift(item);
    savePortalStore(store);

    res.status(201).json({
      item,
      syncedToErp: Boolean(erpRes.connected && erpRes.ok),
    });
  });

  app.get('/api/erp/student/:admissionNo/admission-receipt', requirePortalAuth, async (req: AuthedRequest, res) => {
    const admissionNo = req.params.admissionNo;
    if (!verifyStudentOwnership(req, admissionNo)) {
      res.status(403).json({ error: 'Access denied for this student record.' });
      return;
    }
    const receiptType = req.query.type === 'fee' ? 'fee' : 'application';
    const profRes = await callErp<{ profile?: { applicationNo?: string } }>(
      `/students/${encodeURIComponent(admissionNo)}/profile`
    );
    const appNo = profRes.data?.profile?.applicationNo;
    if (appNo) {
      const localReceipt = admission.getPortalStudentAdmissionReceipt(appNo, receiptType);
      if (localReceipt) {
        res.json({ connected: profRes.connected, receipt: localReceipt });
        return;
      }
    }
    const erpReceipt = await callErp<{ receipt?: unknown }>(
      `/students/${encodeURIComponent(admissionNo)}/admission-receipt?type=${encodeURIComponent(receiptType)}`
    );
    res.json({
      connected: erpReceipt.connected,
      receipt: erpReceipt.ok && erpReceipt.data?.receipt ? erpReceipt.data.receipt : null,
    });
  });

  // ---------------- ADMIN-LITE AUTH & MANAGEMENT ----------------
  app.get('/api/admin/status', (_req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      res.json({ needsClaim: false, usingEnvPasscode: true });
      return;
    }
    const store = ensurePortalStore();
    res.json({
      needsClaim: !store.adminPasswordHash,
      usingEnvPasscode: false,
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      res.status(409).json({ error: 'Admin passcode is managed via server environment.' });
      return;
    }
    const store = ensurePortalStore();
    if (store.adminPasswordHash) {
      res.status(409).json({ error: 'Admin password has already been claimed.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!isStrongPassword(password)) {
      res.status(400).json({
        error: 'Admin password must be at least 8 characters with uppercase, lowercase, digit, and symbol.',
      });
      return;
    }
    store.adminPasswordHash = hashSecret(password);
    savePortalStore(store);

    const token = createSignedToken('admin', 'admin');
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const rateKey = `admin:${getClientIp(req)}`;
    const limit = checkRateLimit(rateKey);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Too many failed admin login attempts. Retry in ${Math.ceil((limit.retryAfterSeconds || 60) / 60)} minute(s).`,
      });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const store = ensurePortalStore();

    let valid = false;
    if (envPasscode.length > 0) {
      valid = timingSafeStringEqual(passcode, envPasscode);
    } else if (store.adminPasswordHash) {
      valid = verifySecretHash(passcode, store.adminPasswordHash);
    }

    if (!valid) {
      recordFailedAttempt(rateKey);
      res.status(401).json({ error: 'Invalid admin passcode.' });
      return;
    }

    clearFailedAttempts(rateKey);
    const token = createSignedToken('admin', 'admin');
    res.json({ token });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearer(req);
    if (token) {
      const session = verifySignedToken(token, 'admin');
      if (session) activeSessions.delete(session.tokenId);
    }
    res.json({ success: true });
  });

  app.put('/api/admin/site-content', requireAdminAuth, (req, res) => {
    const payload = req.body;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      res.status(400).json({ error: 'Invalid site content payload.' });
      return;
    }

    // Validate media URLs against unsafe schemes (e.g. javascript:)
    const schoolLogo = payload?.school?.logoUrl;
    const heroBanner = payload?.hero?.bannerImageUrl;
    const principalPhoto = payload?.principal?.photoUrl;
    if (!isSafeMediaUrl(schoolLogo) || !isSafeMediaUrl(heroBanner) || !isSafeMediaUrl(principalPhoto)) {
      res.status(400).json({ error: 'Invalid image URL protocol.' });
      return;
    }

    if (payload?.contact?.mapEmbedUrl && !isSafeHttpUrl(payload.contact.mapEmbedUrl)) {
      res.status(400).json({ error: 'Map embed URL must begin with https:// or http://.' });
      return;
    }

    const notices = Array.isArray(payload?.notices) ? payload.notices : [];
    for (const notice of notices) {
      if (notice?.pdfUrl && !isSafeMediaUrl(notice.pdfUrl)) {
        res.status(400).json({ error: 'Invalid notice PDF URL protocol.' });
        return;
      }
    }

    const socials = payload?.contact?.socialLinks || {};
    for (const key of ['facebook', 'youtube', 'instagram']) {
      if (socials[key] && !isSafeHttpUrl(socials[key])) {
        res.status(400).json({ error: `Social link (${key}) must begin with https:// or http://.` });
        return;
      }
    }

    const gallery = Array.isArray(payload?.gallery) ? payload.gallery : [];
    for (const item of gallery) {
      if (item?.imageUrl && !isSafeMediaUrl(item.imageUrl)) {
        res.status(400).json({ error: 'Invalid gallery image URL protocol.' });
        return;
      }
    }

    const campusSlots = [
      payload?.campusLife?.tour?.imageUrl,
      payload?.campusLife?.greenCampus?.imageUrl,
      payload?.campusLife?.ecoWaste?.imageUrl,
      payload?.specialCelebration?.imageUrl,
    ];
    for (const imgUrl of campusSlots) {
      if (imgUrl && !isSafeMediaUrl(imgUrl)) {
        res.status(400).json({ error: 'Invalid campus or celebration image URL protocol.' });
        return;
      }
    }

    const heroSlides = Array.isArray(payload?.heroSlides) ? payload.heroSlides : [];
    for (const slide of heroSlides) {
      const slideImg = slide?.image || slide?.imageUrl;
      if (slideImg && !isSafeMediaUrl(slideImg)) {
        res.status(400).json({ error: 'Invalid hero slide image URL protocol.' });
        return;
      }
      if (slide && typeof slide === 'object') {
        if (typeof slide.focalX === 'number' && Number.isFinite(slide.focalX)) {
          slide.focalX = Math.max(0, Math.min(100, Math.round(slide.focalX * 10) / 10));
        }
        if (typeof slide.focalY === 'number' && Number.isFinite(slide.focalY)) {
          slide.focalY = Math.max(0, Math.min(100, Math.round(slide.focalY * 10) / 10));
        }
        if (slide.fitMode !== undefined) {
          slide.fitMode = slide.fitMode === 'contain' ? 'contain' : 'cover';
        }
      }
    }

    const videoLists = [
      ...(Array.isArray(payload?.glimpses) ? payload.glimpses : []),
      ...(Array.isArray(payload?.videoGallery) ? payload.videoGallery : []),
    ];
    for (const vid of videoLists) {
      if (vid?.youtubeUrl && !isSafeHttpUrl(vid.youtubeUrl)) {
        res.status(400).json({ error: 'Video URL must begin with https:// or http://.' });
        return;
      }
      if (vid?.thumbnailUrl && !isSafeMediaUrl(vid.thumbnailUrl)) {
        res.status(400).json({ error: 'Invalid video thumbnail URL protocol.' });
        return;
      }
    }

    const newsEvents = Array.isArray(payload?.newsEvents) ? payload.newsEvents : [];
    for (const ev of newsEvents) {
      if (ev?.imageUrl && !isSafeMediaUrl(ev.imageUrl)) {
        res.status(400).json({ error: 'Invalid news/event image URL protocol.' });
        return;
      }
    }

    const importantLinks = Array.isArray(payload?.importantLinks) ? payload.importantLinks : [];
    for (const link of importantLinks) {
      if (link?.url && !isSafeHttpUrl(link.url)) {
        res.status(400).json({ error: 'Important link URL must begin with https:// or http://.' });
        return;
      }
      if (link?.logoUrl && !isSafeMediaUrl(link.logoUrl)) {
        res.status(400).json({ error: 'Invalid important link logo URL protocol.' });
        return;
      }
    }

    const downloads = Array.isArray(payload?.downloads) ? payload.downloads : [];
    for (const dl of downloads) {
      if (dl?.fileUrl && !isSafeMediaUrl(dl.fileUrl)) {
        res.status(400).json({ error: 'Invalid download file URL protocol.' });
        return;
      }
    }

    if (payload?.contact?.facebookPageUrl && !isSafeHttpUrl(payload.contact.facebookPageUrl)) {
      res.status(400).json({ error: 'Facebook page URL must begin with https:// or http://.' });
      return;
    }
    if (payload?.contact?.appDownloadUrl && !isSafeHttpUrl(payload.contact.appDownloadUrl)) {
      res.status(400).json({ error: 'App download URL must begin with https:// or http://.' });
      return;
    }

    writeSiteContent(payload as Record<string, unknown>);
    res.json({ success: true, content: payload });
  });

  app.post('/api/admin/upload', requireAdminAuth, (req, res) => {
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : '';
    const dataBase64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64 : '';

    const extMap: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/webp': 'webp',
      'application/pdf': 'pdf',
    };
    const ext = extMap[mimeType];
    if (!ext) {
      res.status(400).json({ error: 'Only PNG, JPEG, WebP images and PDF files are permitted.' });
      return;
    }

    const cleanB64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanB64, 'base64');
    if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'File must be between 1 byte and 4 MB.' });
      return;
    }

    const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Invalid upload destination.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ url: `/api/uploads/${filename}` });
  });

  app.get('/api/admin/overview', requireAdminAuth, (_req, res) => {
    const store = ensurePortalStore();
    const accounts = store.portalAccounts.map((a) => ({
      portalId: a.portalId,
      role: a.role,
      displayName: a.displayName,
      maskedMobile: maskMobile(a.mobile),
      linkedStudents: a.linkedStudents,
      locked: a.locked,
      approved: a.approved,
      createdAt: a.createdAt,
      lastLoginAt: a.lastLoginAt,
    }));

    res.json({
      erpConnected: Boolean(getErpConfig()),
      smsConfigured: Boolean((process.env.SMS_GATEWAY_URL || '').trim()),
      accounts,
      enquiries: store.enquiries,
      certificateRequests: store.certificateRequests,
    });
  });

  app.patch('/api/admin/accounts/:portalId', requireAdminAuth, (req, res) => {
    const portalId = req.params.portalId;
    const store = ensurePortalStore();
    const account = store.portalAccounts.find((a) => a.portalId === portalId);
    if (!account) {
      res.status(404).json({ error: 'Portal account not found.' });
      return;
    }
    if (typeof req.body?.locked === 'boolean') account.locked = req.body.locked;
    if (typeof req.body?.approved === 'boolean') account.approved = req.body.approved;
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      if (!isStrongPassword(req.body.newPassword)) {
        res.status(400).json({ error: 'Reset password does not meet strength requirements.' });
        return;
      }
      account.passwordHash = hashSecret(req.body.newPassword);
    }
    savePortalStore(store);
    res.json({ success: true });
  });

  app.patch('/api/admin/certificates/:id', requireAdminAuth, (req, res) => {
    const id = req.params.id;
    const status = req.body?.status;
    const allowed = ['Requested', 'Under Review', 'Ready for Collection', 'Issued'];
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'Invalid certificate status.' });
      return;
    }
    const store = ensurePortalStore();
    const cert = store.certificateRequests.find((c) => c.id === id);
    if (!cert) {
      res.status(404).json({ error: 'Certificate request not found.' });
      return;
    }
    cert.status = status;
    if (typeof req.body?.remarks === 'string') {
      cert.remarks = req.body.remarks.trim();
    }
    savePortalStore(store);
    res.json({ success: true, item: cert });
  });

  // ---------------- VITE / STATIC SERVING ----------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
