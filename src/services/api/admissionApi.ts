import {
  ApiRateLimitError,
  ApiValidationError,
  assertMockMode,
  getRestBaseUrl,
  mockDelay,
  readLocalJson,
  sanitizeMobile,
  sanitizeText,
  writeLocalJson,
} from './client';
import { MOCK_ADMISSION_CONFIG, MOCK_INITIAL_APPLICATIONS } from './mockConfig';
import { getSchoolInfo } from './contentApi';
import type {
  AdmissionApiAdapter,
  AdmissionConfig,
  AdmissionYearlyFeeHead,
  AdmissionYearlyFeeResponse,
  DuplicateAttemptLog,
  DuplicateCheckInput,
  DuplicateCheckResult,
  DuplicateHintResult,
  PrintApplicationResult,
  StaffTwinException,
  StructuredAddress,
  SubmitApplicationInput,
  SubmitApplicationResult,
  SubmittedApplication,
  TrackApplicationInput,
  TrackApplicationResult,
  TrackApplicationTimelineStep,
} from './types';

const APPS_STORAGE_KEY = 'gbss_phase2_mock_applications_v1';
const SEQ_STORAGE_KEY = 'gbss_phase2_mock_app_seq_v1';
const CONFIG_OVERRIDE_KEY = 'gbss_phase2_mock_config_status_v1';
const DISTRICT_SUGGESTIONS_KEY = 'gbss_phase2_mock_district_suggestions_v1';
const DUP_LOGS_STORAGE_KEY = 'gbss_phase2_mock_dup_logs_v1';
const TWIN_EXCEPTIONS_KEY = 'gbss_phase2_mock_twin_exceptions_v1';
const DUP_RATE_STORAGE_KEY = 'gbss_phase2_mock_dup_rl_v1';

const DUP_RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const DUP_RATE_MAX_PER_HOUR = 10;
const DUP_CAPTCHA_THRESHOLD = 3;

export const INDIAN_STATES_AND_UTS: readonly string[] = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export const ADDRESS_ALLOWED_REGEX = /^[A-Za-z0-9\u0980-\u09FF\s.,/\-()&']+$/;
export const ADDRESS_FIELD_MAX_LENGTH = 80;

export function createEmptyStructuredAddress(): StructuredAddress {
  return {
    village: '',
    post_office: '',
    police_station: '',
    district: '',
    state: 'Assam',
    pin_code: '',
  };
}

export function sanitizeAddressPart(value: unknown, maxLen = ADDRESS_FIELD_MAX_LENGTH): string {
  return sanitizeText(value, maxLen);
}

export function sanitizeOptionalPin(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, 6);
}

export function normalizeStructuredAddress(
  input?: Partial<StructuredAddress> | null,
  fallbackText = ''
): StructuredAddress {
  const raw = input && typeof input === 'object' ? input : {};
  const pinRaw = typeof raw.pin_code === 'string' ? raw.pin_code.trim() : '';
  return {
    village: sanitizeAddressPart(raw.village || fallbackText),
    post_office: sanitizeAddressPart(raw.post_office),
    police_station: sanitizeAddressPart(raw.police_station),
    district: sanitizeAddressPart(raw.district),
    state: sanitizeAddressPart(raw.state) || 'Assam',
    pin_code: pinRaw ? pinRaw : null,
  };
}

export function validateAddressTextField(
  rawValue: string,
  labelEn: string,
  labelAs: string,
  lang: 'en' | 'as' = 'en'
): string | null {
  const trimmed = rawValue.replace(/\s+/g, ' ').trim();
  if (!trimmed) {
    return lang === 'as'
      ? `অনুগ্ৰহ কৰি ${labelAs} লিখক।`
      : `Please enter ${labelEn}.`;
  }
  if (trimmed.length > ADDRESS_FIELD_MAX_LENGTH) {
    return lang === 'as'
      ? `${labelAs} সৰ্বাধিক ${ADDRESS_FIELD_MAX_LENGTH} আখৰৰ ভিতৰত হ’ব লাগিব।`
      : `${labelEn} must be at most ${ADDRESS_FIELD_MAX_LENGTH} characters.`;
  }
  if (!ADDRESS_ALLOWED_REGEX.test(trimmed)) {
    return lang === 'as'
      ? `${labelAs}ত কেৱল আখৰ, সংখ্যা আৰু সাধাৰণ বিৰাম চিহ্ন ব্যৱহাৰ কৰক।`
      : `${labelEn} may contain only letters, numbers, and basic punctuation.`;
  }
  return null;
}

export function validateOptionalPinCode(
  rawValue: string | null | undefined,
  lang: 'en' | 'as' = 'en'
): string | null {
  const trimmed = (rawValue || '').trim();
  if (!trimmed) return null;
  if (!/^\d{6}$/.test(trimmed)) {
    return lang === 'as'
      ? 'পিন কোড ৬টা সংখ্যাৰ হ’ব লাগিব'
      : 'PIN Code must be 6 digits';
  }
  return null;
}

export function formatStructuredAddress(
  addr?: Partial<StructuredAddress> | null,
  legacyFallback?: string
): string {
  if (!addr || typeof addr !== 'object') {
    return (legacyFallback || '').trim();
  }
  const village = (addr.village || '').trim();
  const po = (addr.post_office || '').trim();
  const ps = (addr.police_station || '').trim();
  const district = (addr.district || '').trim();
  const state = (addr.state || '').trim();
  const pin = typeof addr.pin_code === 'string' ? addr.pin_code.trim() : '';

  if (!village && !po && !ps && !district && !state) {
    return (legacyFallback || '').trim();
  }

  const parts: string[] = [];
  if (village) parts.push(`Vill: ${village}`);
  if (po) parts.push(`P.O.: ${po}`);
  if (ps) parts.push(`P.S.: ${ps}`);
  if (district) parts.push(`Dist.: ${district}`);
  if (state) parts.push(`State: ${state}`);
  if (pin) parts.push(`PIN: ${pin}`);
  return parts.join(', ');
}

export function normalizeApplicantName(name: string): string {
  return name.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function maskPhoneNumber(mobile: string): string {
  const digits = sanitizeMobile(mobile);
  if (digits.length < 4) return '******';
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

// In-memory store backed by localStorage
let memoryApplications: SubmittedApplication[] | null = null;
let trackAttempts: number[] = [];

const LEGACY_CLASS_NAME_MAP: Record<string, string> = {
  'ankur': 'Ankur',
  'p.p (ka-shreni)': 'P.P',
  'p.p. (ka-shreni)': 'P.P',
  'pp (ka-shreni)': 'P.P',
  'ka-shreni': 'P.P',
  'p.p': 'P.P',
  'p.p.': 'P.P',
  'pp': 'P.P',
  'class i': 'One',
  'one': 'One',
  'class ii': 'Two',
  'two': 'Two',
  'class iii': 'Three',
  'three': 'Three',
  'class iv': 'Four',
  'four': 'Four',
  'class v': 'Five',
  'five': 'Five',
  'class vi': 'Six',
  'six': 'Six',
  'class vii': 'Seven',
  'seven': 'Seven',
  'class viii': 'Eight',
  'eight': 'Eight',
  'class ix': 'Nine',
  'nine': 'Nine',
  'class x': 'Ten',
  'ten': 'Ten',
  'h.s. 1st year': 'HS 1st Year',
  'h.s 1st year': 'HS 1st Year',
  'hs 1st year': 'HS 1st Year',
  'h.s. 2nd year': 'HS 2nd Year',
  'h.s 2nd year': 'HS 2nd Year',
  'hs 2nd year': 'HS 2nd Year',
};

const LEGACY_CLASS_ID_MAP: Record<string, string> = {
  'ankur': 'ankur',
  'pp': 'pp',
  'p.p': 'pp',
  'p.p (ka-shreni)': 'pp',
  'class-1': 'class-1',
  'class i': 'class-1',
  'one': 'class-1',
  'class-2': 'class-2',
  'class ii': 'class-2',
  'two': 'class-2',
  'class-3': 'class-3',
  'class iii': 'class-3',
  'three': 'class-3',
  'class-4': 'class-4',
  'class iv': 'class-4',
  'four': 'class-4',
  'class-5': 'class-5',
  'class v': 'class-5',
  'five': 'class-5',
  'class-6': 'class-6',
  'class vi': 'class-6',
  'six': 'class-6',
  'class-7': 'class-7',
  'class vii': 'class-7',
  'seven': 'class-7',
  'class-8': 'class-8',
  'class viii': 'class-8',
  'eight': 'class-8',
  'class-9': 'class-9',
  'class ix': 'class-9',
  'nine': 'class-9',
  'class-10': 'class-10',
  'class x': 'class-10',
  'ten': 'class-10',
  'hs-1': 'hs-1',
  'h.s. 1st year': 'hs-1',
  'hs 1st year': 'hs-1',
  'hs-2': 'hs-2',
  'h.s. 2nd year': 'hs-2',
  'hs 2nd year': 'hs-2',
};

export function normalizeAdmissionClassName(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return LEGACY_CLASS_NAME_MAP[trimmed.toLowerCase()] || trimmed;
}

export function normalizeAdmissionClassId(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return LEGACY_CLASS_ID_MAP[trimmed.toLowerCase()] || trimmed;
}

function normalizeStoredApplication(app: SubmittedApplication): SubmittedApplication {
  const curStructured =
    app.data.current_address ||
    normalizeStructuredAddress(
      {
        village: app.data.currentAddress,
        district: app.data.district,
        state: app.data.state,
        pin_code: app.data.pinCode || null,
      },
      app.data.currentAddress
    );
  const permStructured =
    app.data.permanent_address ||
    normalizeStructuredAddress(
      {
        village: app.data.permanentAddress,
        district: app.data.district,
        state: app.data.state,
        pin_code: app.data.pinCode || null,
      },
      app.data.permanentAddress
    );
  return {
    ...app,
    approvedClass: app.approvedClass
      ? normalizeAdmissionClassName(app.approvedClass)
      : undefined,
    data: {
      ...app.data,
      classId: normalizeAdmissionClassId(app.data.classId),
      className: normalizeAdmissionClassName(app.data.className),
      current_address: curStructured,
      permanent_address: permStructured,
    },
  };
}

function getStore(): SubmittedApplication[] {
  if (memoryApplications) return memoryApplications;
  const loaded = readLocalJson<SubmittedApplication[]>(
    APPS_STORAGE_KEY,
    MOCK_INITIAL_APPLICATIONS
  );
  memoryApplications = Array.isArray(loaded)
    ? loaded.map(normalizeStoredApplication)
    : [];
  return memoryApplications;
}

function saveStore(apps: SubmittedApplication[]): void {
  memoryApplications = apps;
  writeLocalJson(APPS_STORAGE_KEY, apps);
}

function getMockDupLogs(): DuplicateAttemptLog[] {
  const loaded = readLocalJson<DuplicateAttemptLog[]>(DUP_LOGS_STORAGE_KEY, []);
  return Array.isArray(loaded) ? loaded : [];
}

function appendMockDupLog(entry: Omit<DuplicateAttemptLog, 'id' | 'attemptedAt'>): void {
  const logs = getMockDupLogs();
  const next: DuplicateAttemptLog = {
    id: `dup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    attemptedAt: new Date().toISOString(),
    ...entry,
  };
  writeLocalJson(DUP_LOGS_STORAGE_KEY, [next, ...logs].slice(0, 200));
}

function getMockTwinExceptions(): StaffTwinException[] {
  const loaded = readLocalJson<StaffTwinException[]>(TWIN_EXCEPTIONS_KEY, []);
  return Array.isArray(loaded) ? loaded : [];
}

function saveMockTwinExceptions(list: StaffTwinException[]): void {
  writeLocalJson(TWIN_EXCEPTIONS_KEY, list);
}

function hitMockDuplicateRateLimit(
  mobile: string,
  hasCaptcha: boolean
): { requiresCaptcha: boolean } {
  const now = Date.now();
  const cutoff = now - DUP_RATE_WINDOW_MS;
  const all = readLocalJson<Record<string, number[]>>(DUP_RATE_STORAGE_KEY, {});
  const key = mobile || 'anon';
  const recent = (Array.isArray(all[key]) ? all[key] : []).filter((ts) => ts > cutoff);

  if (recent.length >= DUP_RATE_MAX_PER_HOUR) {
    throw new ApiRateLimitError(
      'Too many duplicate checks for this mobile number. Please try again later or contact the school office.'
    );
  }

  if (recent.length >= DUP_CAPTCHA_THRESHOLD && !hasCaptcha) {
    return { requiresCaptcha: true };
  }

  recent.push(now);
  all[key] = recent;
  writeLocalJson(DUP_RATE_STORAGE_KEY, all);
  return { requiresCaptcha: false };
}

function findMatchingApplication(
  studentName: string,
  dob: string,
  fatherMobile: string,
  session: string
): SubmittedApplication | undefined {
  const cleanName = normalizeApplicantName(sanitizeText(studentName, 120));
  const cleanDob = sanitizeText(dob, 20);
  const cleanMobile = sanitizeMobile(fatherMobile);
  const cleanSession = sanitizeText(session, 30);

  if (!cleanName || !cleanDob || cleanMobile.length !== 10 || !cleanSession) {
    return undefined;
  }

  return getStore().find(
    (a) =>
      normalizeApplicantName(a.data.studentName) === cleanName &&
      a.data.dob === cleanDob &&
      sanitizeMobile(a.data.fatherMobile) === cleanMobile &&
      a.data.session === cleanSession
  );
}

function findUnusedTwinException(
  studentName: string,
  dob: string,
  fatherMobile: string,
  session: string
): StaffTwinException | undefined {
  const cleanName = normalizeApplicantName(sanitizeText(studentName, 120));
  const cleanDob = sanitizeText(dob, 20);
  const cleanMobile = sanitizeMobile(fatherMobile);
  const cleanSession = sanitizeText(session, 30);

  return getMockTwinExceptions().find(
    (ex) =>
      !ex.usedApplicationNo &&
      ex.studentNameNormalized === cleanName &&
      ex.dob === cleanDob &&
      ex.fatherMobile === cleanMobile &&
      ex.session === cleanSession
  );
}

export function listMockDuplicateAttemptLogs(): DuplicateAttemptLog[] {
  return getMockDupLogs();
}

export function listMockTwinExceptions(): StaffTwinException[] {
  return getMockTwinExceptions();
}

export function grantMockTwinException(
  primaryApplicationNo: string,
  note = 'Staff verified twin admission exception'
): StaffTwinException | null {
  const app = getStore().find(
    (a) => a.applicationNo.toUpperCase() === primaryApplicationNo.trim().toUpperCase()
  );
  if (!app) return null;
  const ex: StaffTwinException = {
    id: `twin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    studentNameNormalized: normalizeApplicantName(app.data.studentName),
    dob: app.data.dob,
    fatherMobile: sanitizeMobile(app.data.fatherMobile),
    session: app.data.session,
    primaryApplicationNo: app.applicationNo,
    note: sanitizeText(note, 200) || 'Twin exception authorized by staff',
    createdAt: new Date().toISOString(),
  };
  saveMockTwinExceptions([ex, ...getMockTwinExceptions()]);
  return ex;
}

export function linkMockTwinApplications(
  applicationNo: string,
  linkedTwinApplicationNo: string,
  twinNote?: string
): SubmittedApplication | null {
  const store = getStore();
  const idx = store.findIndex(
    (a) => a.applicationNo.toUpperCase() === applicationNo.trim().toUpperCase()
  );
  if (idx === -1) return null;
  const updated: SubmittedApplication = {
    ...store[idx],
    linkedTwinApplicationNo: linkedTwinApplicationNo.trim().toUpperCase(),
    twinNote: sanitizeText(twinNote, 200) || undefined,
  };
  const next = [...store];
  next[idx] = updated;
  saveStore(next);
  return updated;
}

export function saveMockDistrictSuggestions(districts: string[]): string[] {
  const cleaned = districts
    .map((d) => sanitizeAddressPart(d, 80))
    .filter(Boolean);
  const unique = Array.from(new Set(cleaned));
  writeLocalJson(DISTRICT_SUGGESTIONS_KEY, unique);
  return unique;
}

function nextApplicationNo(session: string): string {
  const yearMatch = session.match(/\d{4}/);
  const year = yearMatch ? yearMatch[0] : String(new Date().getFullYear());
  const currentSeq = readLocalJson<number>(SEQ_STORAGE_KEY, getStore().length);
  const nextSeq = Math.max(currentSeq, getStore().length) + 1;
  writeLocalJson(SEQ_STORAGE_KEY, nextSeq);
  return `OA-${year}-${String(nextSeq).padStart(4, '0')}`;
}

function buildTimeline(app: SubmittedApplication): TrackApplicationTimelineStep[] {
  const isDecision =
    app.status === 'Approved' || app.status === 'Rejected' || app.status === 'On Hold';

  return [
    {
      key: 'Submitted',
      labelEn: 'Application Submitted',
      labelAs: 'আবেদন দাখিল কৰা হৈছে',
      completed: true,
      active: app.status === 'Submitted',
      date: app.submittedAt,
    },
    {
      key: 'Under Review',
      labelEn: 'Under Review by School',
      labelAs: 'বিদ্যালয়ৰ দ্বাৰা পৰীক্ষাধীন',
      completed: isDecision,
      active: app.status === 'Under Review',
      date: app.status === 'Under Review' ? app.statusUpdatedAt : undefined,
    },
    {
      key: 'Decision',
      labelEn: isDecision ? app.status : 'Decision Pending',
      labelAs:
        app.status === 'Approved'
          ? 'অনুমোদিত'
          : app.status === 'Rejected'
            ? 'প্ৰত্যাখ্যান'
            : app.status === 'On Hold'
              ? 'স্থগিত ৰখা হৈছে'
              : 'সিদ্ধান্ত বাকী',
      completed: app.status === 'Approved',
      active: isDecision,
      date: isDecision ? app.statusUpdatedAt : undefined,
      outcome: isDecision
        ? (app.status as 'Approved' | 'Rejected' | 'On Hold')
        : undefined,
    },
  ];
}

export function formatIndianRupees(amount: number): string {
  if (!Number.isFinite(amount)) return '';
  const rounded = Math.round(amount * 100) / 100;
  const hasDecimals = Math.abs(rounded - Math.round(rounded)) > 0.001;
  return `₹${rounded.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  })}`;
}

export function formatFeeUpdatedDate(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function normalizeErpFeeHeads(rawHeads: unknown): AdmissionYearlyFeeHead[] {
  if (!Array.isArray(rawHeads)) return [];
  const out: AdmissionYearlyFeeHead[] = [];
  for (const item of rawHeads) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const name = typeof row.name === 'string' ? row.name.trim() : '';
    const amountRaw =
      typeof row.amount === 'number'
        ? row.amount
        : typeof row.yearlyAmount === 'number'
          ? row.yearlyAmount
          : NaN;
    if (!name || !Number.isFinite(amountRaw) || amountRaw < 0) continue;
    out.push({
      id: typeof row.id === 'string' ? row.id : undefined,
      name,
      amount: amountRaw,
    });
  }
  return out;
}

export async function getAdmissionClassFee(
  classId: string,
  signal?: AbortSignal
): Promise<AdmissionYearlyFeeResponse> {
  const cleanClassId = normalizeAdmissionClassId(classId) || sanitizeText(classId, 60);
  if (!cleanClassId) {
    throw new Error('Class identifier is required.');
  }

  const baseUrl = getRestBaseUrl();
  const endpoint = `${baseUrl}/api/public/admission/fee?classId=${encodeURIComponent(cleanClassId)}`;

  const res = await fetch(endpoint, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    throw new Error(`Unable to fetch fee (${res.status}).`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new Error('Invalid response from fee endpoint.');
  }

  const raw = (await res.json()) as Record<string, unknown> | null;
  if (!raw || typeof raw !== 'object' || typeof raw.feeSet !== 'boolean') {
    throw new Error('Unexpected fee response shape.');
  }

  const heads = normalizeErpFeeHeads(raw.heads ?? raw.feeHeads);
  const rawTotal =
    typeof raw.totalYearlyFee === 'number' && Number.isFinite(raw.totalYearlyFee)
      ? raw.totalYearlyFee
      : null;
  const rawPayable =
    typeof raw.payableAtAdmission === 'number' && Number.isFinite(raw.payableAtAdmission)
      ? raw.payableAtAdmission
      : null;

  return {
    feeSet: raw.feeSet,
    session: typeof raw.session === 'string' ? raw.session.trim() : '',
    classId: typeof raw.classId === 'string' && raw.classId.trim() ? raw.classId.trim() : cleanClassId,
    className: typeof raw.className === 'string' ? raw.className.trim() : undefined,
    heads,
    totalYearlyFee: raw.feeSet ? rawTotal : null,
    payableAtAdmission: raw.feeSet ? rawPayable : null,
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt.trim() ? raw.updatedAt.trim() : null,
  };
}

const mockAdmissionAdapter: AdmissionApiAdapter = {
  async getAdmissionConfig(): Promise<AdmissionConfig> {
    await mockDelay(100);
    const statusOverride = readLocalJson<'Open' | 'Closed' | null>(
      CONFIG_OVERRIDE_KEY,
      null
    );
    const districtOverride = readLocalJson<string[] | null>(
      DISTRICT_SUGGESTIONS_KEY,
      null
    );

    const schoolInfo = await getSchoolInfo().catch(() => null);

    // Also inspect public admission settings from backend if available so school-edited district suggestions stay in sync
    let serverDistricts: string[] | null = null;
    try {
      const baseUrl = getRestBaseUrl();
      const resp = await fetch(`${baseUrl}/api/admission/settings`, {
        headers: { Accept: 'application/json' },
      });
      if (resp.ok) {
        const json = (await resp.json()) as { districtSuggestions?: string[] };
        if (Array.isArray(json.districtSuggestions) && json.districtSuggestions.length > 0) {
          serverDistricts = json.districtSuggestions
            .map((d) => sanitizeAddressPart(d, 80))
            .filter(Boolean);
        }
      }
    } catch {
      // Fall back cleanly to local / mock suggestions
    }

    return {
      ...MOCK_ADMISSION_CONFIG,
      udiseCode: schoolInfo?.udiseCode || MOCK_ADMISSION_CONFIG.udiseCode,
      affiliationText: schoolInfo?.boardAffiliation || MOCK_ADMISSION_CONFIG.affiliationText,
      session: schoolInfo?.session || MOCK_ADMISSION_CONFIG.session,
      addressEn: schoolInfo?.addressEn || MOCK_ADMISSION_CONFIG.addressEn,
      addressAs: schoolInfo?.addressAs || MOCK_ADMISSION_CONFIG.addressAs,
      status: statusOverride || MOCK_ADMISSION_CONFIG.status,
      districtSuggestions:
        serverDistricts ||
        (Array.isArray(districtOverride) && districtOverride.length > 0
          ? districtOverride
          : MOCK_ADMISSION_CONFIG.districtSuggestions || []),
      classes: MOCK_ADMISSION_CONFIG.classes.map((cls) => {
        const isOpen = (cls.open ?? cls.status === 'Open') && cls.status === 'Open';
        const isFull = Boolean(cls.seatsFull);
        const canonicalName = normalizeAdmissionClassName(cls.name || cls.nameEn);
        return {
          ...cls,
          name: canonicalName,
          nameEn: canonicalName,
          open: isOpen,
          seatsFull: isFull,
          status: isOpen && !isFull ? 'Open' : 'Closed',
          totalSeats: null,
          availableSeats: null,
        };
      }),
    };
  },

  async checkDuplicate(input: DuplicateCheckInput): Promise<DuplicateCheckResult> {
    await mockDelay(140);
    const cleanName = sanitizeText(input.studentName, 120);
    const cleanDob = sanitizeText(input.dob, 20);
    const cleanMobile = sanitizeMobile(input.fatherMobile);
    const session = sanitizeText(input.session, 30) || MOCK_ADMISSION_CONFIG.session;

    if (!normalizeApplicantName(cleanName) || !cleanDob || cleanMobile.length !== 10) {
      return { duplicate: false };
    }

    const rateRes = hitMockDuplicateRateLimit(cleanMobile, Boolean(input.captchaToken));
    if (rateRes.requiresCaptcha) {
      return { duplicate: false, requiresCaptcha: true };
    }

    const existing = findMatchingApplication(cleanName, cleanDob, cleanMobile, session);
    if (!existing) {
      return { duplicate: false };
    }

    // Staff-authorized twin override?
    const twinEx = findUnusedTwinException(cleanName, cleanDob, cleanMobile, session);
    if (twinEx) {
      return { duplicate: false, staffTwinOverrideActive: true };
    }

    appendMockDupLog({
      studentName: cleanName,
      dob: cleanDob,
      maskedMobile: maskPhoneNumber(cleanMobile),
      session,
      matchedApplicationNo: existing.applicationNo,
      source: input.source || 'parents_step',
    });

    // Privacy: return ONLY Application No., Student Name, Class, Session, Date submitted.
    return {
      duplicate: true,
      match: {
        applicationNo: existing.applicationNo,
        studentName: existing.data.studentName,
        className: normalizeAdmissionClassName(existing.data.className),
        session: existing.data.session,
        submittedAt: existing.submittedAt,
      },
    };
  },

  async checkDuplicateHint(
    studentName: string,
    dob: string,
    fatherMobile: string
  ): Promise<DuplicateHintResult> {
    const res = await this.checkDuplicate({
      studentName,
      dob,
      fatherMobile,
      session: MOCK_ADMISSION_CONFIG.session,
      source: 'review_step',
    });
    return {
      possibleDuplicate: res.duplicate,
      matchingApplicationNos: res.match ? [res.match.applicationNo] : [],
      match: res.match,
    };
  },

  async submitApplication(
    input: SubmitApplicationInput
  ): Promise<SubmitApplicationResult> {
    await mockDelay(280);
    const config = await this.getAdmissionConfig();
    if (config.status !== 'Open') {
      throw new ApiValidationError('Online admissions are currently closed.');
    }

    const requestedClassId = normalizeAdmissionClassId(input.classId);
    const selectedClass = config.classes.find(
      (c) => c.id === requestedClassId && c.open !== false && c.status === 'Open' && !c.seatsFull
    );
    if (!selectedClass) {
      throw new ApiValidationError('Selected class is not open for admission.');
    }
    if (selectedClass.requiresStream && !sanitizeText(input.stream, 40)) {
      throw new ApiValidationError('Please select a stream for Higher Secondary admission.');
    }

    const studentName = sanitizeText(input.studentName, 120);
    const fatherName = sanitizeText(input.fatherName, 120);
    const motherName = sanitizeText(input.motherName, 120);
    const fatherMobile = sanitizeMobile(input.fatherMobile);
    const dob = sanitizeText(input.dob, 20);

    if (!studentName || !dob) {
      throw new ApiValidationError('Student name and date of birth are required.');
    }
    if (!fatherName || !motherName || fatherMobile.length !== 10) {
      throw new ApiValidationError(
        'Father name, mother name, and a valid 10-digit mobile number are required.'
      );
    }

    const currentAddr = normalizeStructuredAddress(input.current_address, input.currentAddress);
    const permanentAddr = input.sameAsCurrent
      ? { ...currentAddr }
      : normalizeStructuredAddress(input.permanent_address, input.permanentAddress);

    const validateStructured = (addr: StructuredAddress, prefix: string) => {
      const checks: Array<[string, string]> = [
        [addr.village, `${prefix} Village / Town / Ward`],
        [addr.post_office, `${prefix} Post Office`],
        [addr.police_station, `${prefix} Police Station`],
        [addr.district, `${prefix} District`],
        [addr.state, `${prefix} State`],
      ];
      for (const [val, label] of checks) {
        const err = validateAddressTextField(val, label, label, 'en');
        if (err) throw new ApiValidationError(err);
      }
      const pinErr = validateOptionalPinCode(addr.pin_code, 'en');
      if (pinErr) throw new ApiValidationError(pinErr);
    };

    validateStructured(currentAddr, 'Current');
    validateStructured(permanentAddr, 'Permanent');

    if (!input.photo || !input.photo.dataUrl) {
      throw new ApiValidationError('Passport photograph is required.');
    }
    if (!input.declarationAccepted) {
      throw new ApiValidationError('Please accept the declaration before submitting.');
    }
    if (!sanitizeText(input.captchaToken, 120)) {
      throw new ApiValidationError('Please complete the verification check.');
    }

    // Authoritative duplicate submission block (same student name + DOB + father mobile + session)
    const duplicateExisting = findMatchingApplication(
      studentName,
      dob,
      fatherMobile,
      config.session
    );
    const twinException = duplicateExisting
      ? findUnusedTwinException(studentName, dob, fatherMobile, config.session)
      : undefined;

    if (duplicateExisting && !twinException) {
      appendMockDupLog({
        studentName,
        dob,
        maskedMobile: maskPhoneNumber(fatherMobile),
        session: config.session,
        matchedApplicationNo: duplicateExisting.applicationNo,
        source: 'submit',
      });
      throw new ApiValidationError(
        'An application for this student has already been submitted. A second application cannot be submitted.'
      );
    }

    const authoritativeFee = await getAdmissionClassFee(selectedClass.id).catch(() => null);
    const nowIso = new Date().toISOString();
    const applicationNo = nextApplicationNo(config.session);

    const formattedCurrent = formatStructuredAddress(currentAddr);
    const formattedPermanent = formatStructuredAddress(permanentAddr);

    const sanitizedRecord: SubmittedApplication = {
      applicationNo,
      submittedAt: nowIso,
      status: 'Submitted',
      statusUpdatedAt: nowIso,
      duplicateWarning: Boolean(duplicateExisting && twinException),
      linkedTwinApplicationNo: twinException?.primaryApplicationNo,
      twinNote: twinException?.note,
      yearlyFee: authoritativeFee,
      data: {
        session: config.session,
        classId: selectedClass.id,
        className: selectedClass.name || selectedClass.nameEn,
        stream: selectedClass.requiresStream ? sanitizeText(input.stream, 40) : undefined,
        studentName,
        gender: input.gender,
        dob,
        bloodGroup: sanitizeText(input.bloodGroup, 10) || undefined,
        religion: sanitizeText(input.religion, 40) || undefined,
        category: sanitizeText(input.category, 20) || undefined,
        nationality: sanitizeText(input.nationality, 50) || 'Indian',
        photo: {
          ...input.photo,
          fileName: sanitizeText(input.photo.fileName, 120),
        },
        fatherName,
        fatherOccupation: sanitizeText(input.fatherOccupation, 80) || undefined,
        fatherMobile,
        motherName,
        motherOccupation: sanitizeText(input.motherOccupation, 80) || undefined,
        guardianName: sanitizeText(input.guardianName, 120) || undefined,
        email: sanitizeText(input.email, 120) || undefined,
        alternateMobile: sanitizeMobile(input.alternateMobile) || undefined,
        current_address: currentAddr,
        permanent_address: permanentAddr,
        sameAsCurrent: Boolean(input.sameAsCurrent),
        currentAddress: formattedCurrent,
        permanentAddress: formattedPermanent,
        pinCode: currentAddr.pin_code || null,
        district: currentAddr.district,
        state: currentAddr.state,
        previousSchoolName: sanitizeText(input.previousSchoolName, 150) || undefined,
        previousClass: sanitizeText(input.previousClass, 60) || undefined,
        tcNumber: sanitizeText(input.tcNumber, 60) || undefined,
        documents: (input.documents || []).map((doc) => ({
          ...doc,
          fileName: sanitizeText(doc.fileName, 120),
        })),
        declarationAccepted: true,
      },
    };

    const store = getStore();
    saveStore([sanitizedRecord, ...store]);

    if (twinException) {
      const updatedExceptions = getMockTwinExceptions().map((ex) =>
        ex.id === twinException.id ? { ...ex, usedApplicationNo: applicationNo } : ex
      );
      saveMockTwinExceptions(updatedExceptions);
    }

    return {
      applicationNo,
      submittedAt: nowIso,
      status: sanitizedRecord.status,
      duplicateWarning: Boolean(sanitizedRecord.duplicateWarning),
      acknowledgement: sanitizedRecord,
    };
  },

  async getSubmittedAcknowledgement(
    applicationNo: string
  ): Promise<SubmittedApplication | null> {
    await mockDelay(60);
    const clean = sanitizeText(applicationNo, 40).toUpperCase();
    if (!clean) return null;
    return (
      getStore().find((a) => a.applicationNo.toUpperCase() === clean) || null
    );
  },

  async trackApplication(
    input: TrackApplicationInput
  ): Promise<TrackApplicationResult> {
    await mockDelay(220);

    // Rate-limit placeholder: max 10 lookup attempts per 60 seconds in client mock
    const now = Date.now();
    trackAttempts = trackAttempts.filter((ts) => now - ts < 60_000);
    if (trackAttempts.length >= 10) {
      throw new ApiRateLimitError(
        'Too many lookup attempts. Please wait a minute and try again.'
      );
    }
    trackAttempts.push(now);

    const appNo = sanitizeText(input.applicationNo, 40).toUpperCase();
    const mobile = sanitizeMobile(input.mobile);
    if (!appNo || mobile.length !== 10) {
      throw new ApiValidationError(
        'Both Application No. and 10-digit registered mobile number are required.'
      );
    }

    const found = getStore().find(
      (a) =>
        a.applicationNo.toUpperCase() === appNo &&
        (a.data.fatherMobile === mobile || a.data.alternateMobile === mobile)
    );

    if (!found) {
      return {
        found: false,
        message: 'No application found',
      };
    }

    // Privacy rule: return ONLY student name, class, and status details (no extra personal data).
    return {
      found: true,
      applicationNo: found.applicationNo,
      studentName: found.data.studentName,
      appliedClass: normalizeAdmissionClassName(found.data.className),
      stream: found.data.stream,
      session: found.data.session,
      submittedAt: found.submittedAt,
      status: found.status,
      statusUpdatedAt: found.statusUpdatedAt,
      rejectReason: found.status === 'Rejected' ? found.rejectReason : undefined,
      holdNote: found.status === 'On Hold' ? found.holdNote : undefined,
      approvedClass:
        found.status === 'Approved'
          ? normalizeAdmissionClassName(found.approvedClass || found.data.className)
          : undefined,
      approvedSection: found.status === 'Approved' ? found.approvedSection : undefined,
      approvedAdmissionNo:
        found.status === 'Approved' ? found.approvedAdmissionNo : undefined,
      nextStepEn: 'Visit school with original documents for verification when intimated.',
      nextStepAs: 'জাননী লাভ কৰিলে মূল নথিপত্ৰসহ বিদ্যালয়ৰ কাৰ্যালয়ত উপস্থিত হওক।',
      timeline: buildTimeline(found),
    };
  },

  async getApplicationForPrint(
    input: TrackApplicationInput
  ): Promise<PrintApplicationResult> {
    await mockDelay(160);

    const now = Date.now();
    trackAttempts = trackAttempts.filter((ts) => now - ts < 60_000);
    if (trackAttempts.length >= 10) {
      throw new ApiRateLimitError(
        'Too many lookup attempts. Please wait a minute and try again.'
      );
    }
    trackAttempts.push(now);

    const appNo = sanitizeText(input.applicationNo, 40).toUpperCase();
    const mobile = sanitizeMobile(input.mobile);
    if (!appNo || mobile.length !== 10) {
      throw new ApiValidationError(
        'Both Application No. and 10-digit registered mobile number are required.'
      );
    }

    const found = getStore().find(
      (a) =>
        a.applicationNo.toUpperCase() === appNo &&
        (a.data.fatherMobile === mobile || a.data.alternateMobile === mobile)
    );

    if (!found) {
      return {
        found: false,
        message: 'No application found',
      };
    }

    return {
      found: true,
      application: found,
    };
  },
};

export async function getAdmissionConfig(): Promise<AdmissionConfig> {
  assertMockMode('getAdmissionConfig');
  return mockAdmissionAdapter.getAdmissionConfig();
}

export async function checkDuplicateApplication(
  input: DuplicateCheckInput
): Promise<DuplicateCheckResult> {
  assertMockMode('checkDuplicateApplication');
  return mockAdmissionAdapter.checkDuplicate(input);
}

export async function checkDuplicateHint(
  studentName: string,
  dob: string,
  fatherMobile: string
): Promise<DuplicateHintResult> {
  assertMockMode('checkDuplicateHint');
  return mockAdmissionAdapter.checkDuplicateHint(studentName, dob, fatherMobile);
}

export async function submitApplication(
  input: SubmitApplicationInput
): Promise<SubmitApplicationResult> {
  assertMockMode('submitApplication');
  return mockAdmissionAdapter.submitApplication(input);
}

export async function getSubmittedAcknowledgement(
  applicationNo: string
): Promise<SubmittedApplication | null> {
  assertMockMode('getSubmittedAcknowledgement');
  return mockAdmissionAdapter.getSubmittedAcknowledgement(applicationNo);
}

export async function trackApplication(
  input: TrackApplicationInput
): Promise<TrackApplicationResult> {
  assertMockMode('trackApplication');
  return mockAdmissionAdapter.trackApplication(input);
}

export async function getApplicationForPrint(
  input: TrackApplicationInput
): Promise<PrintApplicationResult> {
  assertMockMode('getApplicationForPrint');
  return mockAdmissionAdapter.getApplicationForPrint(input);
}

