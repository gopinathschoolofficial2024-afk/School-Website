import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { sanitizeRichHtml } from './sanitizeHtml.ts';

export type StaffRole = 'super_admin' | 'content_editor' | 'notice_writer';

export interface StaffUserRecord {
  staffId: string;
  name: string;
  email: string;
  mobile: string;
  role: StaffRole;
  passwordHash: string;
  twoFactorEnabled: boolean;
  active: boolean;
  failedAttempts: number;
  lockedUntil: number;
  createdAt: string;
  lastLoginAt?: string;
}

export interface ActivityLogRecord {
  id: string;
  timestamp: string;
  staffId: string;
  staffName: string;
  role: StaffRole;
  action: string;
  section: string;
  itemTitle: string;
  summary: string;
}

export interface TrashRecord {
  trashId: string;
  section: string;
  title: string;
  deletedAt: string;
  expiresAt: string;
  deletedBy: string;
  item: Record<string, unknown>;
}

export interface ApprovedAchievementRecord {
  id: string;
  session: string;
  studentName: string;
  streamOrSubject: string;
  rankBadge: string;
  photoUrl?: string | null;
  approved: boolean;
  visible: boolean;
  updatedAt: string;
}

export interface EnquiryMetaRecord {
  status: 'New' | 'Contacted' | 'Closed';
  staffNote?: string;
  updatedAt: string;
  updatedBy: string;
}

interface StaffStore {
  users: StaffUserRecord[];
  activityLog: ActivityLogRecord[];
  trash: TrashRecord[];
  approvedAchievements: ApprovedAchievementRecord[];
  enquiryMeta: Record<string, EnquiryMetaRecord>;
  staffSequence: number;
}

interface StaffSessionRecord {
  tokenId: string;
  staffId: string;
  csrfToken: string;
  createdAt: number;
  lastActiveAt: number;
}

interface StaffOtpChallenge {
  id: string;
  purpose: '2fa' | 'forgot_password';
  staffId: string;
  otpHash: string;
  expiresAt: number;
  attempts: number;
  createdAt: number;
}

interface StaffAuthedRequest extends Request {
  staffSession?: StaffSessionRecord;
  staffUser?: StaffUserRecord;
}

export interface CmsDeps {
  dataDir: string;
  uploadsDir: string;
  signingSecret: string;
  readSiteContent: () => Record<string, unknown>;
  writeSiteContent: (content: Record<string, unknown>) => void;
  readPublicEnquiries: () => Array<Record<string, unknown>>;
  callErp: <T>(
    endpoint: string,
    init?: RequestInit
  ) => Promise<{ connected: boolean; ok: boolean; status: number; data: T | null }>;
  isErpConnected: () => boolean;
  dispatchSmsOtp: (mobile: string, otp: string) => Promise<{ configured: boolean; sent: boolean }>;
  isSafeHttpUrl: (val: unknown) => val is string;
  isSafeMediaUrl: (val: unknown) => boolean;
}

const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const SESSION_COOKIE_NAME = 'gb_staff_session';
const CSRF_COOKIE_NAME = 'gb_staff_csrf';

const NOTICE_WRITER_SECTIONS = new Set(['notices', 'announcements']);
const ALL_CONTENT_SECTIONS = new Set([
  'notices',
  'announcements',
  'quickLinksLeft',
  'quickLinksRight',
  'navMenu',
  'heroSlides',
  'newsEvents',
  'gallery',
  'videoGallery',
  'glimpses',
  'downloads',
  'importantLinks',
  'principal',
  'about',
  'visionMissionCards',
  'campusLife',
  'specialCelebration',
  'academics',
  'admissions',
  'school',
  'contact',
  'customPages',
]);

const staffSessions = new Map<string, StaffSessionRecord>();
const staffOtpChallenges = new Map<string, StaffOtpChallenge>();
const ipAttemptTracker = new Map<string, { count: number; lockedUntil: number }>();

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

function timingSafeEqualStr(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function isStrongPassword(password: string): boolean {
  if (password.length < 8 || password.length > 128) return false;
  return (
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

function maskMobile(mobile: string): string {
  const digits = (mobile || '').replace(/\D/g, '');
  if (digits.length < 4) return 'Not set';
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

function normalizeMobile(mobile: string): string {
  const digits = (mobile || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function hasValidMagicBytes(mimeType: string, buf: Buffer): boolean {
  if (mimeType === 'image/png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === 'image/jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'application/pdf') {
    return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  return false;
}

async function dispatchEmailOtp(
  email: string,
  otp: string,
  purpose: string
): Promise<{ configured: boolean; sent: boolean }> {
  const url = (process.env.EMAIL_OTP_GATEWAY_URL || '').trim();
  const apiKey = (process.env.EMAIL_OTP_GATEWAY_KEY || '').trim();
  if (!url) return { configured: false, sent: false };
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { configured: false, sent: false };
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}`, 'X-API-Key': apiKey } : {}),
      },
      body: JSON.stringify({
        to: email,
        subject: 'Gopinath Bordoloi Sr. Sec. School — Staff Portal Verification Code',
        message: `Your one-time verification code for ${purpose} is ${otp}. Valid for 5 minutes. Do not share this code.`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return { configured: true, sent: res.ok };
  } catch {
    return { configured: true, sent: false };
  }
}

function isItemPublishedForPublic(item: Record<string, unknown>, nowMs: number): boolean {
  if (item.visible === false) return false;
  if (item.deletedAt) return false;
  const status = item.status;
  if (status === 'draft') return false;
  if (status === 'scheduled') {
    if (typeof item.scheduledAt !== 'string' || !item.scheduledAt) return false;
    const schedMs = new Date(item.scheduledAt).getTime();
    if (Number.isNaN(schedMs) || schedMs > nowMs) return false;
  }
  return true;
}

export function filterSiteContentForPublic(raw: Record<string, unknown>): Record<string, unknown> {
  const nowMs = Date.now();
  const out: Record<string, unknown> = { ...raw };

  const filterOrdered = (key: string) => {
    const list = Array.isArray(raw[key]) ? (raw[key] as Array<Record<string, unknown>>) : [];
    return list
      .filter((item) => isItemPublishedForPublic(item, nowMs))
      .sort((a, b) => (Number(a.order ?? 0) || 0) - (Number(b.order ?? 0) || 0));
  };

  // Notices: filter published/visible/scheduled, compute 7-day NEW auto-expiry, sort pinned first then date desc
  const rawNotices = Array.isArray(raw.notices) ? (raw.notices as Array<Record<string, unknown>>) : [];
  out.notices = rawNotices
    .filter((n) => isItemPublishedForPublic(n, nowMs))
    .map((n): Record<string, unknown> => {
      let isNew = Boolean(n.isNew);
      if (isNew) {
        const expStr = typeof n.newExpiresAt === 'string' ? n.newExpiresAt : null;
        const markedStr = typeof n.newMarkedAt === 'string' ? n.newMarkedAt : null;
        if (expStr) {
          const expMs = new Date(expStr).getTime();
          if (!Number.isNaN(expMs) && nowMs > expMs) isNew = false;
        } else if (markedStr) {
          const markedMs = new Date(markedStr).getTime();
          if (!Number.isNaN(markedMs) && nowMs > markedMs + 7 * 24 * 60 * 60 * 1000) {
            isNew = false;
          }
        }
      }
      return { ...n, isNew };
    })
    .sort((a, b) => {
      const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pinDiff !== 0) return pinDiff;
      return String(b.date || '').localeCompare(String(a.date || ''));
    });

  out.announcements = filterOrdered('announcements');
  out.quickLinksLeft = filterOrdered('quickLinksLeft');
  out.quickLinksRight = filterOrdered('quickLinksRight');
  if (Array.isArray(raw.navMenu) && raw.navMenu.length > 0) {
    out.navMenu = (raw.navMenu as Array<Record<string, unknown>>)
      .filter((item) => isItemPublishedForPublic(item, nowMs))
      .sort((a, b) => (Number(a.order ?? 0) || 0) - (Number(b.order ?? 0) || 0))
      .map((item) => ({
        ...item,
        children: Array.isArray(item.children)
          ? (item.children as Array<Record<string, unknown>>)
              .filter((child) => isItemPublishedForPublic(child, nowMs))
              .sort((a, b) => (Number(a.order ?? 0) || 0) - (Number(b.order ?? 0) || 0))
          : [],
      }));
  }
  out.heroSlides = filterOrdered('heroSlides');
  out.importantLinks = filterOrdered('importantLinks');

  for (const key of ['newsEvents', 'gallery', 'videoGallery', 'glimpses', 'downloads', 'customPages']) {
    const list = Array.isArray(raw[key]) ? (raw[key] as Array<Record<string, unknown>>) : [];
    out[key] = list.filter((item) => isItemPublishedForPublic(item, nowMs));
  }

  return out;
}

export function createCmsRouter(deps: CmsDeps) {
  const router = express.Router();
  const STAFF_STORE_PATH = path.resolve(deps.dataDir, 'staffStore.json');

  // Cleanup stale sessions & challenges periodically
  setInterval(() => {
    const now = Date.now();
    for (const [k, s] of staffSessions.entries()) {
      if (now - s.lastActiveAt > INACTIVITY_TIMEOUT_MS) {
        staffSessions.delete(k);
      }
    }
    for (const [k, c] of staffOtpChallenges.entries()) {
      if (now > c.expiresAt + 5 * 60 * 1000) {
        staffOtpChallenges.delete(k);
      }
    }
  }, 60_000);

  function readStaffStore(): StaffStore {
    if (!fs.existsSync(STAFF_STORE_PATH)) {
      const initial: StaffStore = {
        users: [],
        activityLog: [],
        trash: [],
        approvedAchievements: [],
        enquiryMeta: {},
        staffSequence: 100,
      };
      fs.writeFileSync(STAFF_STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const parsed = JSON.parse(fs.readFileSync(STAFF_STORE_PATH, 'utf8')) as StaffStore;
    const now = Date.now();
    const activeTrash = (parsed.trash || []).filter(
      (t) => new Date(t.expiresAt).getTime() > now
    );
    if (activeTrash.length !== (parsed.trash || []).length) {
      parsed.trash = activeTrash;
      fs.writeFileSync(STAFF_STORE_PATH, JSON.stringify(parsed, null, 2), 'utf8');
    }
    return {
      users: parsed.users || [],
      activityLog: parsed.activityLog || [],
      trash: activeTrash,
      approvedAchievements: parsed.approvedAchievements || [],
      enquiryMeta: parsed.enquiryMeta || {},
      staffSequence: parsed.staffSequence || 100,
    };
  }

  function saveStaffStore(store: StaffStore): void {
    fs.writeFileSync(STAFF_STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  }

  function appendActivityLog(
    store: StaffStore,
    user: { staffId: string; name: string; role: StaffRole },
    action: string,
    section: string,
    itemTitle: string,
    summary?: string
  ): void {
    const entry: ActivityLogRecord = {
      id: `LOG-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      timestamp: new Date().toISOString(),
      staffId: user.staffId,
      staffName: user.name,
      role: user.role,
      action,
      section,
      itemTitle,
      summary: summary || `${action} in ${section} (${itemTitle}) by ${user.name}`,
    };
    store.activityLog.unshift(entry);
    if (store.activityLog.length > 500) {
      store.activityLog.length = 500;
    }
  }

  function sanitizeStaffUser(u: StaffUserRecord) {
    return {
      staffId: u.staffId,
      name: u.name,
      email: u.email,
      maskedMobile: maskMobile(u.mobile),
      role: u.role,
      twoFactorEnabled: u.twoFactorEnabled,
      active: u.active,
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt,
      locked: u.lockedUntil > Date.now(),
    };
  }

  function signSessionToken(tokenId: string, staffId: string): string {
    const payload = Buffer.from(JSON.stringify({ tokenId, staffId })).toString('base64url');
    const sig = crypto.createHmac('sha256', deps.signingSecret).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifySessionCookieToken(token: string): StaffSessionRecord | null {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    if (!payload || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', deps.signingSecret)
      .update(payload)
      .digest('base64url');
    if (!timingSafeEqualStr(sig, expectedSig)) return null;

    let decoded: { tokenId?: string; staffId?: string };
    try {
      decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
    if (!decoded.tokenId || !decoded.staffId) return null;
    const session = staffSessions.get(decoded.tokenId);
    if (!session || session.staffId !== decoded.staffId) return null;

    const now = Date.now();
    if (now - session.lastActiveAt > INACTIVITY_TIMEOUT_MS) {
      staffSessions.delete(decoded.tokenId);
      return null;
    }
    session.lastActiveAt = now;
    return session;
  }

  function issueStaffSessionCookies(res: Response, staffId: string): { csrfToken: string } {
    const tokenId = crypto.randomBytes(24).toString('hex');
    const csrfToken = crypto.randomBytes(24).toString('hex');
    const now = Date.now();
    staffSessions.set(tokenId, {
      tokenId,
      staffId,
      csrfToken,
      createdAt: now,
      lastActiveAt: now,
    });
    const signed = signSessionToken(tokenId, staffId);

    res.cookie(SESSION_COOKIE_NAME, signed, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
    });
    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
      httpOnly: false,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
    });

    return { csrfToken };
  }

  function clearStaffCookies(res: Response): void {
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
    });
    res.clearCookie(CSRF_COOKIE_NAME, {
      httpOnly: false,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
    });
  }

  function verifyOriginAndCsrf(req: Request, session: StaffSessionRecord): boolean {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      return true;
    }
    const origin = req.headers.origin;
    if (origin) {
      try {
        const originHost = new URL(origin).host;
        const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '');
        if (expectedHost && originHost !== expectedHost) {
          return false;
        }
      } catch {
        return false;
      }
    }
    const headerCsrf = String(req.headers['x-csrf-token'] || '');
    const requestedWith = String(req.headers['x-requested-with'] || '');
    if (!headerCsrf || requestedWith !== 'XMLHttpRequest') {
      return false;
    }
    return timingSafeEqualStr(headerCsrf, session.csrfToken);
  }

  function requireStaffRole(allowedRoles?: StaffRole[]) {
    return (req: StaffAuthedRequest, res: Response, next: NextFunction): void => {
      const cookies = parseCookies(req.headers.cookie);
      const token = cookies[SESSION_COOKIE_NAME];
      if (!token) {
        res.status(401).json({ error: 'Staff sign-in required.' });
        return;
      }
      const session = verifySessionCookieToken(token);
      if (!session) {
        clearStaffCookies(res);
        res.status(401).json({ error: 'Staff session expired due to inactivity. Please sign in again.' });
        return;
      }
      if (!verifyOriginAndCsrf(req, session)) {
        res.status(403).json({ error: 'Invalid CSRF or origin check.' });
        return;
      }

      const store = readStaffStore();
      const user = store.users.find((u) => u.staffId === session.staffId);
      if (!user || !user.active) {
        clearStaffCookies(res);
        res.status(403).json({ error: 'Staff account is inactive or unavailable.' });
        return;
      }
      if (allowedRoles && !allowedRoles.includes(user.role)) {
        res.status(403).json({ error: 'Your staff role does not have permission for this action.' });
        return;
      }

      req.staffSession = session;
      req.staffUser = user;
      next();
    };
  }

  function validateSectionPayload(section: string, value: unknown): string | null {
    if (section === 'notices' && Array.isArray(value)) {
      for (const n of value) {
        const attachment = n?.pdfUrl || n?.attachmentUrl;
        if (attachment && !deps.isSafeMediaUrl(attachment)) {
          return 'Invalid notice attachment URL.';
        }
      }
    }
    if (section === 'announcements' && Array.isArray(value)) {
      for (const a of value) {
        if (a?.linkUrl && !deps.isSafeMediaUrl(a.linkUrl) && !String(a.linkUrl).startsWith('/')) {
          return 'Invalid ticker link URL.';
        }
      }
    }
    if ((section === 'quickLinksLeft' || section === 'quickLinksRight') && Array.isArray(value)) {
      for (const q of value) {
        const p = String(q?.path || '').trim();
        if (!p) return 'Quick link URL cannot be empty.';
        if (!p.startsWith('/') && !p.startsWith('#') && !deps.isSafeHttpUrl(p)) {
          return 'Quick link URL must be an internal path (/) or begin with https:// or http://.';
        }
      }
    }
    if (section === 'navMenu' && Array.isArray(value)) {
      for (const item of value) {
        const kids = Array.isArray(item?.children) ? item.children : [];
        const p = String(item?.path || '').trim();
        if (kids.length === 0) {
          if (!p) return 'Navigation menu item URL cannot be empty when it has no dropdown options.';
          if (!p.startsWith('/') && !p.startsWith('#') && !deps.isSafeHttpUrl(p)) {
            return 'Menu item URL must be an internal path (/) or begin with https:// or http://.';
          }
        } else if (p && !p.startsWith('/') && !p.startsWith('#') && !deps.isSafeHttpUrl(p)) {
          return 'Menu item URL must be an internal path (/) or begin with https:// or http://.';
        }
        for (const child of kids) {
          const cp = String(child?.path || '').trim();
          if (!cp) return 'Dropdown option URL cannot be empty.';
          if (!cp.startsWith('/') && !cp.startsWith('#') && !deps.isSafeHttpUrl(cp)) {
            return 'Dropdown option URL must be an internal path (/) or begin with https:// or http://.';
          }
        }
      }
    }
    if (section === 'heroSlides' && Array.isArray(value)) {
      for (const s of value) {
        const img = s?.image || s?.imageUrl;
        if (img && !deps.isSafeMediaUrl(img)) return 'Invalid hero slide image URL.';
      }
    }
    if (section === 'newsEvents' && Array.isArray(value)) {
      for (const ev of value) {
        if (ev?.imageUrl && !deps.isSafeMediaUrl(ev.imageUrl)) return 'Invalid event cover image URL.';
        if (Array.isArray(ev?.galleryPhotos)) {
          for (const gp of ev.galleryPhotos) {
            if (gp && !deps.isSafeMediaUrl(gp)) return 'Invalid event gallery photo URL.';
          }
        }
      }
    }
    if (section === 'gallery' && Array.isArray(value)) {
      for (const g of value) {
        if (g?.imageUrl && !deps.isSafeMediaUrl(g.imageUrl)) return 'Invalid gallery image URL.';
      }
    }
    if ((section === 'videoGallery' || section === 'glimpses') && Array.isArray(value)) {
      for (const v of value) {
        if (v?.youtubeUrl && !deps.isSafeHttpUrl(v.youtubeUrl)) return 'Invalid YouTube URL.';
        if (v?.thumbnailUrl && !deps.isSafeMediaUrl(v.thumbnailUrl)) return 'Invalid video thumbnail URL.';
      }
    }
    if (section === 'downloads' && Array.isArray(value)) {
      for (const d of value) {
        if (d?.fileUrl && !deps.isSafeMediaUrl(d.fileUrl)) return 'Invalid download PDF URL.';
      }
    }
    if (section === 'importantLinks' && Array.isArray(value)) {
      for (const l of value) {
        if (l?.url && !deps.isSafeHttpUrl(l.url)) return 'Important link URL must start with https:// or http://.';
        if (l?.logoUrl && !deps.isSafeMediaUrl(l.logoUrl)) return 'Invalid partner logo URL.';
      }
    }
    if (section === 'contact' && value && typeof value === 'object') {
      const c = value as Record<string, unknown>;
      if (c.mapEmbedUrl && !deps.isSafeHttpUrl(c.mapEmbedUrl)) return 'Map embed URL must start with https:// or http://.';
      if (c.facebookPageUrl && !deps.isSafeHttpUrl(c.facebookPageUrl)) return 'Facebook page URL must start with https:// or http://.';
      if (c.appDownloadUrl && !deps.isSafeHttpUrl(c.appDownloadUrl)) return 'App URL must start with https:// or http://.';
      const socials = (c.socialLinks || {}) as Record<string, unknown>;
      for (const k of ['facebook', 'youtube', 'instagram']) {
        if (socials[k] && !deps.isSafeHttpUrl(socials[k])) {
          return `Social link (${k}) must start with https:// or http://.`;
        }
      }
    }
    if (section === 'principal' && value && typeof value === 'object') {
      const p = value as Record<string, unknown>;
      if (p.photoUrl && !deps.isSafeMediaUrl(p.photoUrl)) return 'Invalid principal photo URL.';
    }
    if (section === 'customPages' && Array.isArray(value)) {
      for (const pg of value) {
        if (!pg?.slug || !/^[a-z0-9-]+$/.test(String(pg.slug))) {
          return 'Page URL slug may contain only lowercase letters, numbers, and hyphens.';
        }
      }
    }
    return null;
  }

  // ---------------- STAFF AUTH ROUTES ----------------
  router.get('/auth/status', (_req, res) => {
    const store = readStaffStore();
    res.json({
      needsBootstrap: store.users.length === 0,
      emailOtpConfigured: Boolean((process.env.EMAIL_OTP_GATEWAY_URL || '').trim()),
      smsOtpConfigured: Boolean((process.env.SMS_GATEWAY_URL || '').trim()),
      erpConnected: deps.isErpConnected(),
    });
  });

  // First-run Super Admin creation (only when 0 staff users exist)
  router.post('/auth/bootstrap', (req, res) => {
    const store = readStaffStore();
    if (store.users.length > 0) {
      res.status(409).json({ error: 'Staff accounts already exist. Please sign in.' });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const staffId = typeof req.body?.staffId === 'string' ? req.body.staffId.trim().toUpperCase() : 'ADMIN-01';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const mobile = typeof req.body?.mobile === 'string' ? normalizeMobile(req.body.mobile) : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2 || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please provide a valid staff name and email address.' });
      return;
    }
    if (!/^[A-Z0-9_-]{3,24}$/.test(staffId)) {
      res.status(400).json({ error: 'Staff ID must be 3–24 characters (letters, numbers, hyphen).' });
      return;
    }
    if (!isStrongPassword(password)) {
      res.status(400).json({
        error: 'Password must be at least 8 characters with uppercase, lowercase, number, and symbol.',
      });
      return;
    }

    const user: StaffUserRecord = {
      staffId,
      name,
      email,
      mobile,
      role: 'super_admin',
      passwordHash: hashSecret(password),
      twoFactorEnabled: false,
      active: true,
      failedAttempts: 0,
      lockedUntil: 0,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    };

    store.users.push(user);
    appendActivityLog(store, user, 'BOOTSTRAP_ADMIN', 'users', user.staffId, `Initial Super Admin account created by ${user.name}`);
    saveStaffStore(store);

    const { csrfToken } = issueStaffSessionCookies(res, user.staffId);
    res.status(201).json({
      user: sanitizeStaffUser(user),
      csrfToken,
    });
  });

  router.post('/auth/login', async (req, res) => {
    const ip = getClientIp(req);
    const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const ipEntry = ipAttemptTracker.get(ip);
    const now = Date.now();
    if (ipEntry && ipEntry.lockedUntil > now) {
      res.status(429).json({
        error: `Too many failed attempts. Try again in ${Math.ceil((ipEntry.lockedUntil - now) / 60000)} minute(s).`,
      });
      return;
    }

    if (!identifier || !password) {
      res.status(400).json({ error: 'Please enter your Staff ID or Email and password.' });
      return;
    }

    const store = readStaffStore();
    const norm = identifier.toLowerCase();
    const user = store.users.find(
      (u) => u.staffId.toLowerCase() === norm || u.email.toLowerCase() === norm
    );

    if (!user) {
      const nextCount = (ipEntry?.count || 0) + 1;
      ipAttemptTracker.set(ip, {
        count: nextCount,
        lockedUntil: nextCount >= MAX_LOGIN_ATTEMPTS ? now + LOCKOUT_MS : 0,
      });
      res.status(401).json({ error: 'Invalid Staff ID / Email or password.' });
      return;
    }

    if (!user.active) {
      res.status(403).json({ error: 'This staff account is deactivated. Contact the Principal / Super Admin.' });
      return;
    }

    if (user.lockedUntil > now) {
      res.status(423).json({
        error: `Account temporarily locked due to repeated failed attempts. Retry in ${Math.ceil((user.lockedUntil - now) / 60000)} minute(s).`,
      });
      return;
    }

    if (!verifySecretHash(password, user.passwordHash)) {
      user.failedAttempts = (user.failedAttempts || 0) + 1;
      if (user.failedAttempts >= MAX_LOGIN_ATTEMPTS) {
        user.lockedUntil = now + LOCKOUT_MS;
      }
      saveStaffStore(store);
      res.status(401).json({
        error:
          user.lockedUntil > now
            ? 'Account temporarily locked for 15 minutes after repeated failed sign-in attempts.'
            : 'Invalid Staff ID / Email or password.',
      });
      return;
    }

    user.failedAttempts = 0;
    user.lockedUntil = 0;
    ipAttemptTracker.delete(ip);

    // Optional 2-step verification for Super Admin when OTP gateway is configured
    const hasEmailGw = Boolean((process.env.EMAIL_OTP_GATEWAY_URL || '').trim() && user.email);
    const hasSmsGw = Boolean((process.env.SMS_GATEWAY_URL || '').trim() && user.mobile);
    if (user.role === 'super_admin' && user.twoFactorEnabled && (hasEmailGw || hasSmsGw)) {
      const otp = String(crypto.randomInt(100000, 999999));
      let sent = false;
      let maskedDestination = user.email;
      if (hasEmailGw) {
        const emailRes = await dispatchEmailOtp(user.email, otp, 'Super Admin 2-Step Verification');
        sent = emailRes.sent;
      } else if (hasSmsGw) {
        const smsRes = await deps.dispatchSmsOtp(user.mobile, otp);
        sent = smsRes.sent;
        maskedDestination = maskMobile(user.mobile);
      }
      if (!sent) {
        res.status(502).json({ error: 'Unable to dispatch 2-step verification OTP right now.' });
        return;
      }
      const challengeId = crypto.randomBytes(24).toString('hex');
      staffOtpChallenges.set(challengeId, {
        id: challengeId,
        purpose: '2fa',
        staffId: user.staffId,
        otpHash: hashSecret(otp),
        expiresAt: now + 5 * 60 * 1000,
        attempts: 0,
        createdAt: now,
      });
      saveStaffStore(store);
      res.json({
        requiresOtp: true,
        challengeId,
        maskedDestination,
      });
      return;
    }

    user.lastLoginAt = new Date().toISOString();
    appendActivityLog(store, user, 'LOGIN', 'auth', user.staffId, `${user.name} signed in`);
    saveStaffStore(store);

    const { csrfToken } = issueStaffSessionCookies(res, user.staffId);
    res.json({
      requiresOtp: false,
      user: sanitizeStaffUser(user),
      csrfToken,
    });
  });

  router.post('/auth/verify-otp', (req, res) => {
    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
    const challenge = staffOtpChallenges.get(challengeId);
    if (!challenge || challenge.purpose !== '2fa') {
      res.status(400).json({ error: 'Verification challenge expired. Please sign in again.' });
      return;
    }
    if (Date.now() > challenge.expiresAt) {
      staffOtpChallenges.delete(challengeId);
      res.status(400).json({ error: 'Verification code expired. Please sign in again.' });
      return;
    }
    challenge.attempts += 1;
    if (challenge.attempts > 3) {
      staffOtpChallenges.delete(challengeId);
      res.status(429).json({ error: 'Maximum OTP attempts exceeded.' });
      return;
    }
    if (!verifySecretHash(otp, challenge.otpHash)) {
      res.status(400).json({ error: 'Invalid verification code.' });
      return;
    }
    staffOtpChallenges.delete(challengeId);

    const store = readStaffStore();
    const user = store.users.find((u) => u.staffId === challenge.staffId);
    if (!user || !user.active) {
      res.status(403).json({ error: 'Staff account unavailable.' });
      return;
    }
    user.lastLoginAt = new Date().toISOString();
    appendActivityLog(store, user, 'LOGIN_2FA', 'auth', user.staffId, `${user.name} verified 2-step OTP sign-in`);
    saveStaffStore(store);

    const { csrfToken } = issueStaffSessionCookies(res, user.staffId);
    res.json({
      user: sanitizeStaffUser(user),
      csrfToken,
    });
  });

  router.post('/auth/forgot-password', async (req, res) => {
    const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim().toLowerCase() : '';
    if (!identifier) {
      res.status(400).json({ error: 'Enter your Staff ID or Email address.' });
      return;
    }

    const emailConfigured = Boolean((process.env.EMAIL_OTP_GATEWAY_URL || '').trim());
    const smsConfigured = Boolean((process.env.SMS_GATEWAY_URL || '').trim());
    if (!emailConfigured && !smsConfigured) {
      res.status(503).json({
        connected: false,
        error: 'Email / SMS OTP service is not configured on the server yet. Please ask your Super Admin to reset your password from Staff Users.',
      });
      return;
    }

    const store = readStaffStore();
    const user = store.users.find(
      (u) => u.staffId.toLowerCase() === identifier || u.email.toLowerCase() === identifier
    );

    if (!user || !user.active) {
      // Avoid account enumeration while staying helpful when gateway exists
      res.json({
        sent: true,
        challengeId: crypto.randomBytes(16).toString('hex'),
        maskedDestination: 'registered email/mobile',
      });
      return;
    }

    const otp = String(crypto.randomInt(100000, 999999));
    let dispatched = false;
    let maskedDestination = user.email;
    if (emailConfigured && user.email) {
      const r = await dispatchEmailOtp(user.email, otp, 'Staff Password Reset');
      dispatched = r.sent;
    } else if (smsConfigured && user.mobile) {
      const r = await deps.dispatchSmsOtp(user.mobile, otp);
      dispatched = r.sent;
      maskedDestination = maskMobile(user.mobile);
    }

    if (!dispatched) {
      res.status(502).json({ error: 'Failed to dispatch OTP via gateway. Please try again or contact Super Admin.' });
      return;
    }

    const challengeId = crypto.randomBytes(24).toString('hex');
    staffOtpChallenges.set(challengeId, {
      id: challengeId,
      purpose: 'forgot_password',
      staffId: user.staffId,
      otpHash: hashSecret(otp),
      expiresAt: Date.now() + 5 * 60 * 1000,
      attempts: 0,
      createdAt: Date.now(),
    });

    res.json({
      sent: true,
      challengeId,
      maskedDestination,
    });
  });

  router.post('/auth/reset-password', (req, res) => {
    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!isStrongPassword(newPassword)) {
      res.status(400).json({
        error: 'New password must be at least 8 characters with uppercase, lowercase, number, and symbol.',
      });
      return;
    }

    const challenge = staffOtpChallenges.get(challengeId);
    if (!challenge || challenge.purpose !== 'forgot_password' || Date.now() > challenge.expiresAt) {
      res.status(400).json({ error: 'Reset verification expired. Request a new OTP.' });
      return;
    }
    challenge.attempts += 1;
    if (challenge.attempts > 3) {
      staffOtpChallenges.delete(challengeId);
      res.status(429).json({ error: 'Too many invalid OTP attempts.' });
      return;
    }
    if (!verifySecretHash(otp, challenge.otpHash)) {
      res.status(400).json({ error: 'Incorrect OTP.' });
      return;
    }
    staffOtpChallenges.delete(challengeId);

    const store = readStaffStore();
    const user = store.users.find((u) => u.staffId === challenge.staffId);
    if (!user || !user.active) {
      res.status(404).json({ error: 'Staff account not found.' });
      return;
    }
    user.passwordHash = hashSecret(newPassword);
    user.failedAttempts = 0;
    user.lockedUntil = 0;
    appendActivityLog(store, user, 'PASSWORD_RESET', 'auth', user.staffId, `${user.name} reset their password via OTP`);
    saveStaffStore(store);

    res.json({ success: true, message: 'Password updated. You can now sign in.' });
  });

  router.get('/auth/me', requireStaffRole(), (req: StaffAuthedRequest, res) => {
    res.json({
      user: sanitizeStaffUser(req.staffUser!),
      csrfToken: req.staffSession!.csrfToken,
    });
  });

  router.post('/auth/heartbeat', requireStaffRole(), (_req, res) => {
    res.json({ ok: true });
  });

  router.post('/auth/logout', (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE_NAME];
    if (token) {
      const session = verifySessionCookieToken(token);
      if (session) {
        staffSessions.delete(session.tokenId);
      }
    }
    clearStaffCookies(res);
    res.json({ success: true });
  });

  // ---------------- CMS BOOTSTRAP & CONTENT ROUTES ----------------
  router.get('/bootstrap', requireStaffRole(), (req: StaffAuthedRequest, res) => {
    const user = req.staffUser!;
    const staffStore = readStaffStore();
    const rawSite = deps.readSiteContent();

    let scopedContent: Record<string, unknown>;
    if (user.role === 'notice_writer') {
      scopedContent = {
        school: rawSite.school,
        notices: rawSite.notices || [],
        announcements: rawSite.announcements || [],
      };
    } else {
      scopedContent = rawSite;
    }

    const filteredTrash =
      user.role === 'notice_writer'
        ? staffStore.trash.filter((t) => NOTICE_WRITER_SECTIONS.has(t.section))
        : staffStore.trash;

    // Enquiries (applicant/front-office enquiries only, never ERP student records)
    const enquiries =
      user.role === 'notice_writer'
        ? []
        : deps.readPublicEnquiries().map((enq) => {
            const refId = String(enq.referenceId || '');
            const meta = staffStore.enquiryMeta[refId];
            return {
              ...enq,
              status: meta?.status || 'New',
              staffNote: meta?.staffNote || '',
              updatedAt: meta?.updatedAt,
              updatedBy: meta?.updatedBy,
            };
          });

    res.json({
      user: sanitizeStaffUser(user),
      integrations: {
        erpConnected: deps.isErpConnected(),
        emailOtpConfigured: Boolean((process.env.EMAIL_OTP_GATEWAY_URL || '').trim()),
        smsOtpConfigured: Boolean((process.env.SMS_GATEWAY_URL || '').trim()),
      },
      siteContent: scopedContent,
      trash: filteredTrash,
      enquiries,
      approvedAchievements: user.role === 'notice_writer' ? [] : staffStore.approvedAchievements,
      ...(user.role === 'super_admin'
        ? {
            users: staffStore.users.map(sanitizeStaffUser),
            activityLog: staffStore.activityLog,
          }
        : {}),
    });
  });

  router.put('/section/:section', requireStaffRole(), (req: StaffAuthedRequest, res) => {
    const user = req.staffUser!;
    const section = req.params.section;

    if (!ALL_CONTENT_SECTIONS.has(section)) {
      res.status(400).json({ error: 'Unknown content section.' });
      return;
    }

    if (user.role === 'notice_writer' && !NOTICE_WRITER_SECTIONS.has(section)) {
      res.status(403).json({
        error: 'Notice Writer permission allows modifying only Notices and Latest Updates Ticker.',
      });
      return;
    }

    let nextValue = req.body?.value;
    const actionLabel =
      typeof req.body?.actionLabel === 'string' && req.body.actionLabel.trim()
        ? req.body.actionLabel.trim().slice(0, 60)
        : 'UPDATE';
    const itemTitle =
      typeof req.body?.itemTitle === 'string' && req.body.itemTitle.trim()
        ? req.body.itemTitle.trim().slice(0, 120)
        : section;

    // Server-side HTML sanitization on custom rich-text pages
    if (section === 'customPages' && Array.isArray(nextValue)) {
      nextValue = nextValue.map((pg: Record<string, unknown>) => ({
        ...pg,
        slug: String(pg.slug || '')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-+|-+$/g, ''),
        contentEn: sanitizeRichHtml(String(pg.contentEn || '')),
        contentAs: sanitizeRichHtml(String(pg.contentAs || '')),
        updatedAt: new Date().toISOString(),
      }));
    }

    // Auto-manage 7-day NEW expiration on notices when marked NEW
    if (section === 'notices' && Array.isArray(nextValue)) {
      const now = Date.now();
      nextValue = nextValue.map((n: Record<string, unknown>) => {
        if (n.isNew && !n.newMarkedAt) {
          return {
            ...n,
            newMarkedAt: new Date(now).toISOString(),
            newExpiresAt: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
          };
        }
        if (!n.isNew) {
          return { ...n, newMarkedAt: null, newExpiresAt: null };
        }
        return n;
      });
    }

    const validationError = validateSectionPayload(section, nextValue);
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }

    const siteContent = deps.readSiteContent();
    siteContent[section] = nextValue;
    deps.writeSiteContent(siteContent);

    const staffStore = readStaffStore();
    appendActivityLog(
      staffStore,
      user,
      actionLabel,
      section,
      itemTitle,
      `${itemTitle} (${actionLabel.toLowerCase()}) by ${user.name}`
    );
    saveStaffStore(staffStore);

    res.json({ success: true, section, value: nextValue });
  });

  // Soft delete -> move item into 30-day Trash
  router.post('/trash', requireStaffRole(), (req: StaffAuthedRequest, res) => {
    const user = req.staffUser!;
    const section = typeof req.body?.section === 'string' ? req.body.section : '';
    const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId : '';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : itemId;

    if (!ALL_CONTENT_SECTIONS.has(section)) {
      res.status(400).json({ error: 'Invalid section for trash.' });
      return;
    }
    if (user.role === 'notice_writer' && !NOTICE_WRITER_SECTIONS.has(section)) {
      res.status(403).json({ error: 'Notice Writer can only remove Notices or Ticker items.' });
      return;
    }

    const siteContent = deps.readSiteContent();
    const list = Array.isArray(siteContent[section])
      ? (siteContent[section] as Array<Record<string, unknown>>)
      : null;
    if (!list) {
      res.status(400).json({ error: 'Target section is not a list.' });
      return;
    }

    const idx = list.findIndex((x) => String(x.id || '') === itemId);
    if (idx === -1) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }

    const [removed] = list.splice(idx, 1);
    siteContent[section] = list;
    deps.writeSiteContent(siteContent);

    const now = Date.now();
    const staffStore = readStaffStore();
    const trashEntry: TrashRecord = {
      trashId: `TRASH-${now}-${crypto.randomBytes(3).toString('hex')}`,
      section,
      title: title || String(removed.titleEn || removed.labelEn || removed.textEn || removed.id || 'Item'),
      deletedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + TRASH_RETENTION_MS).toISOString(),
      deletedBy: user.name,
      item: removed,
    };
    staffStore.trash.unshift(trashEntry);
    appendActivityLog(
      staffStore,
      user,
      'MOVE_TO_TRASH',
      section,
      trashEntry.title,
      `${trashEntry.title} moved to 30-day Trash by ${user.name}`
    );
    saveStaffStore(staffStore);

    res.json({ success: true, trashItem: trashEntry, list });
  });

  // Undo / Restore from Trash
  router.post('/trash/:trashId/restore', requireStaffRole(), (req: StaffAuthedRequest, res) => {
    const user = req.staffUser!;
    const staffStore = readStaffStore();
    const idx = staffStore.trash.findIndex((t) => t.trashId === req.params.trashId);
    if (idx === -1) {
      res.status(404).json({ error: 'Trash item not found or already expired.' });
      return;
    }
    const entry = staffStore.trash[idx];
    if (user.role === 'notice_writer' && !NOTICE_WRITER_SECTIONS.has(entry.section)) {
      res.status(403).json({ error: 'Permission denied to restore items outside Notices/Ticker.' });
      return;
    }

    staffStore.trash.splice(idx, 1);
    const siteContent = deps.readSiteContent();
    const list = Array.isArray(siteContent[entry.section])
      ? (siteContent[entry.section] as Array<Record<string, unknown>>)
      : [];
    list.unshift(entry.item);
    siteContent[entry.section] = list;
    deps.writeSiteContent(siteContent);

    appendActivityLog(
      staffStore,
      user,
      'RESTORE_FROM_TRASH',
      entry.section,
      entry.title,
      `${entry.title} restored from Trash by ${user.name}`
    );
    saveStaffStore(staffStore);

    res.json({ success: true, section: entry.section, restoredItem: entry.item });
  });

  // Permanent delete from Trash (Super Admin only)
  router.delete('/trash/:trashId', requireStaffRole(['super_admin']), (req: StaffAuthedRequest, res) => {
    const user = req.staffUser!;
    const staffStore = readStaffStore();
    const idx = staffStore.trash.findIndex((t) => t.trashId === req.params.trashId);
    if (idx === -1) {
      res.status(404).json({ error: 'Trash item not found.' });
      return;
    }
    const [removed] = staffStore.trash.splice(idx, 1);
    appendActivityLog(
      staffStore,
      user,
      'PERMANENT_DELETE',
      removed.section,
      removed.title,
      `${removed.title} permanently deleted by ${user.name}`
    );
    saveStaffStore(staffStore);
    res.json({ success: true });
  });

  // Strict File Upload (JPG / PNG / WebP / PDF, max 5 MB, magic byte verification)
  router.post('/upload', requireStaffRole(), (req: StaffAuthedRequest, res) => {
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
      res.status(400).json({ error: 'Only JPG, PNG, WebP images and PDF documents (max 5 MB) are allowed.' });
      return;
    }

    const cleanB64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanB64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'File size must be between 1 byte and 5 MB.' });
      return;
    }

    if (!hasValidMagicBytes(mimeType, buffer)) {
      res.status(400).json({ error: 'File content does not match an allowed JPG, PNG, WebP, or PDF file.' });
      return;
    }

    const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${ext}`;
    const targetPath = path.resolve(deps.uploadsDir, filename);
    if (!targetPath.startsWith(deps.uploadsDir + path.sep)) {
      res.status(403).json({ error: 'Invalid upload destination.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    const staffStore = readStaffStore();
    appendActivityLog(
      staffStore,
      req.staffUser!,
      'UPLOAD_MEDIA',
      'uploads',
      filename,
      `Uploaded ${ext.toUpperCase()} asset (${Math.round(buffer.length / 1024)} KB) by ${req.staffUser!.name}`
    );
    saveStaffStore(staffStore);

    res.status(201).json({ url: `/api/uploads/${filename}`, sizeBytes: buffer.length });
  });

  // Publish Notice directly from ERP Notice Board to Website
  router.post('/erp/publish-notice', requireStaffRole(), async (req: StaffAuthedRequest, res) => {
    const notice = req.body?.notice;
    if (!notice || typeof notice !== 'object') {
      res.status(400).json({ error: 'Notice details required.' });
      return;
    }
    const attachment = notice.pdfUrl || notice.attachmentUrl || null;
    if (attachment && !deps.isSafeMediaUrl(attachment)) {
      res.status(400).json({ error: 'Invalid notice attachment URL.' });
      return;
    }

    const now = Date.now();
    const id = `erp-${String(notice.id || now)}`;
    const siteContent = deps.readSiteContent();
    const notices = Array.isArray(siteContent.notices)
      ? (siteContent.notices as Array<Record<string, unknown>>)
      : [];

    if (!notices.some((x) => x.id === id)) {
      notices.unshift({
        id,
        titleEn: String(notice.titleEn || '').trim(),
        titleAs: String(notice.titleAs || '').trim(),
        descriptionEn: String(notice.descriptionEn || '').trim(),
        descriptionAs: String(notice.descriptionAs || '').trim(),
        date: String(notice.date || new Date().toISOString().slice(0, 10)),
        category: String(notice.category || 'General'),
        pdfUrl: attachment,
        attachmentUrl: attachment,
        isNew: true,
        newMarkedAt: new Date(now).toISOString(),
        newExpiresAt: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
        pinned: false,
        status: 'published',
        visible: true,
        source: 'erp',
      });
      siteContent.notices = notices;
      deps.writeSiteContent(siteContent);
    }

    const staffStore = readStaffStore();
    appendActivityLog(
      staffStore,
      req.staffUser!,
      'PUBLISH_ERP_NOTICE',
      'notices',
      String(notice.titleEn || id),
      `ERP notice "${String(notice.titleEn || id)}" published to website by ${req.staffUser!.name}`
    );
    saveStaffStore(staffStore);

    res.json({ success: true, notices });
  });

  // Achievements / Toppers Curation (from ERP results)
  router.get(
    '/achievements',
    requireStaffRole(['super_admin', 'content_editor']),
    async (req, res) => {
      const session = typeof req.query.session === 'string' ? req.query.session.trim() : '';
      const suffix = session ? `?session=${encodeURIComponent(session)}` : '';
      const erpRes = await deps.callErp<{ sessions?: string[]; items?: Array<Record<string, unknown>> }>(
        `/achievements${suffix}`
      );
      const staffStore = readStaffStore();
      res.json({
        erpConnected: erpRes.connected,
        erpSessions: erpRes.data?.sessions || [],
        erpItems: erpRes.data?.items || [],
        approvedItems: staffStore.approvedAchievements,
      });
    }
  );

  router.put(
    '/achievements',
    requireStaffRole(['super_admin', 'content_editor']),
    (req: StaffAuthedRequest, res) => {
      const items = Array.isArray(req.body?.items) ? req.body.items : null;
      if (!items) {
        res.status(400).json({ error: 'Achievements list required.' });
        return;
      }
      for (const item of items) {
        if (item?.photoUrl && !deps.isSafeMediaUrl(item.photoUrl)) {
          res.status(400).json({ error: 'Invalid topper photo URL.' });
          return;
        }
      }
      const staffStore = readStaffStore();
      staffStore.approvedAchievements = items.map((item: Record<string, unknown>) => ({
        id: String(item.id || `ach-${Date.now()}`),
        session: String(item.session || '2026-27'),
        studentName: String(item.studentName || '').trim(),
        streamOrSubject: String(item.streamOrSubject || '').trim(),
        rankBadge: String(item.rankBadge || '').trim(),
        photoUrl: item.photoUrl ? String(item.photoUrl) : null,
        approved: item.approved !== false,
        visible: item.visible !== false,
        updatedAt: new Date().toISOString(),
      }));
      appendActivityLog(
        staffStore,
        req.staffUser!,
        'UPDATE_ACHIEVEMENTS',
        'achievements',
        'Toppers / Achievements',
        `Updated approved toppers list by ${req.staffUser!.name}`
      );
      saveStaffStore(staffStore);
      res.json({ success: true, approvedItems: staffStore.approvedAchievements });
    }
  );

  // Enquiries Inbox (Status: New / Contacted / Closed)
  router.patch(
    '/enquiries/:referenceId',
    requireStaffRole(['super_admin', 'content_editor']),
    (req: StaffAuthedRequest, res) => {
      const refId = req.params.referenceId;
      const status = req.body?.status;
      if (status !== 'New' && status !== 'Contacted' && status !== 'Closed') {
        res.status(400).json({ error: 'Status must be New, Contacted, or Closed.' });
        return;
      }
      const staffNote = typeof req.body?.staffNote === 'string' ? req.body.staffNote.trim().slice(0, 500) : '';
      const staffStore = readStaffStore();
      staffStore.enquiryMeta[refId] = {
        status,
        staffNote,
        updatedAt: new Date().toISOString(),
        updatedBy: req.staffUser!.name,
      };
      appendActivityLog(
        staffStore,
        req.staffUser!,
        'UPDATE_ENQUIRY',
        'enquiries',
        refId,
        `Marked enquiry ${refId} as ${status} by ${req.staffUser!.name}`
      );
      saveStaffStore(staffStore);
      res.json({ success: true, meta: staffStore.enquiryMeta[refId] });
    }
  );

  // ---------------- STAFF USERS & ACTIVITY LOG (SUPER ADMIN ONLY) ----------------
  router.get('/users', requireStaffRole(['super_admin']), (_req, res) => {
    const store = readStaffStore();
    res.json({ users: store.users.map(sanitizeStaffUser) });
  });

  router.post('/users', requireStaffRole(['super_admin']), (req: StaffAuthedRequest, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const mobile = typeof req.body?.mobile === 'string' ? normalizeMobile(req.body.mobile) : '';
    const role: StaffRole =
      req.body?.role === 'super_admin' || req.body?.role === 'notice_writer'
        ? req.body.role
        : 'content_editor';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const twoFactorEnabled = Boolean(req.body?.twoFactorEnabled && role === 'super_admin');

    if (name.length < 2 || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Valid staff name and email are required.' });
      return;
    }
    if (!isStrongPassword(password)) {
      res.status(400).json({
        error: 'Password must be at least 8 characters with uppercase, lowercase, number, and symbol.',
      });
      return;
    }

    const store = readStaffStore();
    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'A staff account with this email already exists.' });
      return;
    }

    store.staffSequence += 1;
    const customId =
      typeof req.body?.staffId === 'string' && /^[A-Z0-9_-]{3,24}$/i.test(req.body.staffId.trim())
        ? req.body.staffId.trim().toUpperCase()
        : `STAFF-${store.staffSequence}`;

    if (store.users.some((u) => u.staffId.toLowerCase() === customId.toLowerCase())) {
      res.status(409).json({ error: 'Staff ID already exists.' });
      return;
    }

    const created: StaffUserRecord = {
      staffId: customId,
      name,
      email,
      mobile,
      role,
      passwordHash: hashSecret(password),
      twoFactorEnabled,
      active: true,
      failedAttempts: 0,
      lockedUntil: 0,
      createdAt: new Date().toISOString(),
    };
    store.users.push(created);
    appendActivityLog(
      store,
      req.staffUser!,
      'CREATE_STAFF_USER',
      'users',
      `${created.name} (${created.role})`,
      `Created staff user ${created.name} [${created.role}] by ${req.staffUser!.name}`
    );
    saveStaffStore(store);

    res.status(201).json({ user: sanitizeStaffUser(created) });
  });

  router.patch('/users/:staffId', requireStaffRole(['super_admin']), (req: StaffAuthedRequest, res) => {
    const targetId = req.params.staffId;
    const store = readStaffStore();
    const target = store.users.find((u) => u.staffId === targetId);
    if (!target) {
      res.status(404).json({ error: 'Staff user not found.' });
      return;
    }

    if (
      target.staffId === req.staffUser!.staffId &&
      (req.body?.active === false || (req.body?.role && req.body.role !== 'super_admin'))
    ) {
      res.status(400).json({ error: 'You cannot deactivate or demote your own Super Admin account.' });
      return;
    }

    if (req.body?.role === 'super_admin' || req.body?.role === 'content_editor' || req.body?.role === 'notice_writer') {
      target.role = req.body.role;
    }
    if (typeof req.body?.active === 'boolean') {
      target.active = req.body.active;
      if (!target.active) {
        for (const [tid, sess] of staffSessions.entries()) {
          if (sess.staffId === target.staffId) staffSessions.delete(tid);
        }
      }
    }
    if (typeof req.body?.twoFactorEnabled === 'boolean') {
      target.twoFactorEnabled = target.role === 'super_admin' ? req.body.twoFactorEnabled : false;
    }
    if (req.body?.unlock === true) {
      target.failedAttempts = 0;
      target.lockedUntil = 0;
    }
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      if (!isStrongPassword(req.body.newPassword)) {
        res.status(400).json({
          error: 'New password must be at least 8 characters with uppercase, lowercase, number, and symbol.',
        });
        return;
      }
      target.passwordHash = hashSecret(req.body.newPassword);
      target.failedAttempts = 0;
      target.lockedUntil = 0;
    }

    appendActivityLog(
      store,
      req.staffUser!,
      'UPDATE_STAFF_USER',
      'users',
      target.staffId,
      `Updated staff user ${target.name} (${target.role}, active=${target.active}) by ${req.staffUser!.name}`
    );
    saveStaffStore(store);

    res.json({ user: sanitizeStaffUser(target) });
  });

  router.get('/activity-log', requireStaffRole(['super_admin']), (_req, res) => {
    const store = readStaffStore();
    res.json({ items: store.activityLog });
  });

  // Helper returned for public /api/erp/achievements merge
  function mergePublicAchievements(
    erpConnected: boolean,
    erpItems: Array<Record<string, unknown>>,
    sessionFilter?: string
  ) {
    const staffStore = readStaffStore();
    const approvedMap = new Map(
      staffStore.approvedAchievements.map((a) => [a.id, a])
    );

    const curatedOnly = staffStore.approvedAchievements.filter((a) => {
      if (!a.approved || !a.visible) return false;
      if (sessionFilter && a.session !== sessionFilter) return false;
      return true;
    });

    if (curatedOnly.length > 0) {
      return {
        connected: true,
        items: curatedOnly,
      };
    }

    const filteredErp = erpItems.filter((item) => {
      const override = approvedMap.get(String(item.id || ''));
      if (override) return override.approved && override.visible;
      return true;
    });

    return {
      connected: erpConnected,
      items: filteredErp,
    };
  }

  return { router, mergePublicAchievements, requireStaffRole };
}
