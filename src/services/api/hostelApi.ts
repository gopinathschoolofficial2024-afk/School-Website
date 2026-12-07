import {
  ApiAuthError,
  assertMockMode,
  mockDelay,
  readLocalJson,
  sanitizeText,
  writeLocalJson,
} from './client';
import { SAMPLE_STUDENT_HOSTEL } from './mockConfig';
import {
  SAMPLE_HOSTEL_INFO,
  SAMPLE_MESS_MENU,
} from './mockContentSample';
import { getCurrentStudentSession } from './studentApi';

export interface HostelFacilityBlock {
  id: string;
  wing: 'Boys' | 'Girls';
  titleEn: string;
  titleAs: string;
  summaryEn: string;
  summaryAs: string;
  featuresEn: string[];
  featuresAs: string[];
}

export interface HostelRuleItem {
  id: string;
  textEn: string;
  textAs: string;
}

/**
 * STRICT PRIVACY: Public hostel info contains ZERO student names,
 * warden names, or personal phone numbers.
 */
export interface HostelInfoRecord {
  introEn: string;
  introAs: string;
  facilities: HostelFacilityBlock[];
  visitingHoursEn: string;
  visitingHoursAs: string;
  visitingNoteEn: string;
  visitingNoteAs: string;
  feeInfoNoteEn: string;
  feeInfoNoteAs: string;
  rules: HostelRuleItem[];
  isSample?: boolean;
}

export interface MessMenuDayRecord {
  id: string;
  dayEn: string;
  dayAs: string;
  breakfast: string;
  lunch: string;
  snacks: string;
  dinner: string;
}

export interface MessMenuRecord {
  effectiveNoteEn: string;
  effectiveNoteAs: string;
  timingsEn: string;
  timingsAs: string;
  days: MessMenuDayRecord[];
  isSample?: boolean;
}

export type HostelOccupancyStatus = 'Active' | 'Pending' | 'Vacated' | 'Suspended';
export type HostelLeaveStatus = 'Approved' | 'Pending' | 'Rejected';

export interface HostelLeaveRecord {
  id: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: HostelLeaveStatus;
  appliedOn: string;
  remark?: string;
}

export interface StudentHostelRecord {
  admissionNo: string;
  building: string;
  roomNo: string;
  bedNo: string;
  fromDate: string;
  status: HostelOccupancyStatus;
  feeDueAmount: number;
  feeCurrency: string;
  feeNoteEn: string;
  feeNoteAs: string;
  leaves: HostelLeaveRecord[];
  isSample?: boolean;
}

const STORAGE_KEYS = {
  info: 'gbss_hostel_mock_info_v1',
  menu: 'gbss_hostel_mock_menu_v1',
  student: 'gbss_hostel_mock_student_v1',
} as const;

function sanitizeHostelInfo(raw: HostelInfoRecord): HostelInfoRecord {
  return {
    introEn: sanitizeText(raw.introEn, 600),
    introAs: sanitizeText(raw.introAs, 600),
    facilities: Array.isArray(raw.facilities)
      ? raw.facilities.map((fac) => ({
          id: sanitizeText(fac.id, 40),
          wing: fac.wing === 'Girls' ? 'Girls' : 'Boys',
          titleEn: sanitizeText(fac.titleEn, 120),
          titleAs: sanitizeText(fac.titleAs, 120),
          summaryEn: sanitizeText(fac.summaryEn, 400),
          summaryAs: sanitizeText(fac.summaryAs, 400),
          featuresEn: Array.isArray(fac.featuresEn)
            ? fac.featuresEn.map((f) => sanitizeText(f, 160))
            : [],
          featuresAs: Array.isArray(fac.featuresAs)
            ? fac.featuresAs.map((f) => sanitizeText(f, 160))
            : [],
        }))
      : [],
    visitingHoursEn: sanitizeText(raw.visitingHoursEn, 240),
    visitingHoursAs: sanitizeText(raw.visitingHoursAs, 240),
    visitingNoteEn: sanitizeText(raw.visitingNoteEn, 320),
    visitingNoteAs: sanitizeText(raw.visitingNoteAs, 320),
    feeInfoNoteEn: sanitizeText(raw.feeInfoNoteEn, 420),
    feeInfoNoteAs: sanitizeText(raw.feeInfoNoteAs, 420),
    rules: Array.isArray(raw.rules)
      ? raw.rules.map((r) => ({
          id: sanitizeText(r.id, 40),
          textEn: sanitizeText(r.textEn, 280),
          textAs: sanitizeText(r.textAs, 280),
        }))
      : [],
    isSample: Boolean(raw.isSample),
  };
}

function sanitizeMessMenu(raw: MessMenuRecord): MessMenuRecord {
  return {
    effectiveNoteEn: sanitizeText(raw.effectiveNoteEn, 240),
    effectiveNoteAs: sanitizeText(raw.effectiveNoteAs, 240),
    timingsEn: sanitizeText(raw.timingsEn, 260),
    timingsAs: sanitizeText(raw.timingsAs, 260),
    days: Array.isArray(raw.days)
      ? raw.days.map((d) => ({
          id: sanitizeText(d.id, 30),
          dayEn: sanitizeText(d.dayEn, 30),
          dayAs: sanitizeText(d.dayAs, 40),
          breakfast: sanitizeText(d.breakfast, 180),
          lunch: sanitizeText(d.lunch, 200),
          snacks: sanitizeText(d.snacks, 160),
          dinner: sanitizeText(d.dinner, 200),
        }))
      : [],
    isSample: Boolean(raw.isSample),
  };
}

function requireStudentSession() {
  const session = getCurrentStudentSession();
  if (!session) {
    throw new ApiAuthError('Your session has expired. Please log in again.');
  }
  return session;
}

/**
 * Public: returns school hostel intro (boys & girls wings), rules,
 * visiting hours, and fee information note.
 * Never exposes student or warden personal data.
 */
export async function getHostelInfo(): Promise<HostelInfoRecord> {
  assertMockMode('getHostelInfo');
  await mockDelay(110);
  const stored = readLocalJson<HostelInfoRecord | null>(STORAGE_KEYS.info, null);
  const base = stored && typeof stored === 'object' ? stored : SAMPLE_HOSTEL_INFO;
  if (!stored || typeof stored !== 'object') {
    writeLocalJson(STORAGE_KEYS.info, SAMPLE_HOSTEL_INFO);
  }
  return sanitizeHostelInfo(base);
}

/**
 * Public: returns weekly hostel mess menu (Monday – Sunday).
 */
export async function getMessMenu(): Promise<MessMenuRecord> {
  assertMockMode('getMessMenu');
  await mockDelay(90);
  const stored = readLocalJson<MessMenuRecord | null>(STORAGE_KEYS.menu, null);
  const base = stored && typeof stored === 'object' ? stored : SAMPLE_MESS_MENU;
  if (!stored || typeof stored !== 'object') {
    writeLocalJson(STORAGE_KEYS.menu, SAMPLE_MESS_MENU);
  }
  return sanitizeMessMenu(base);
}

/**
 * Protected: returns the authenticated student's hostel allotment,
 * leave status list, and fee due note, or null if not assigned.
 */
export async function getMyHostel(): Promise<StudentHostelRecord | null> {
  assertMockMode('getMyHostel');
  await mockDelay(140);
  const session = requireStudentSession();
  const stored = readLocalJson<StudentHostelRecord[] | null>(
    STORAGE_KEYS.student,
    null
  );
  const base = Array.isArray(stored) ? stored : SAMPLE_STUDENT_HOSTEL;
  if (!Array.isArray(stored)) {
    writeLocalJson(STORAGE_KEYS.student, SAMPLE_STUDENT_HOSTEL);
  }
  const match = base.find(
    (rec) => rec.admissionNo.toUpperCase() === session.admissionNo.toUpperCase()
  );
  if (!match) return null;

  const safeStatus: HostelOccupancyStatus =
    match.status === 'Pending' ||
    match.status === 'Vacated' ||
    match.status === 'Suspended'
      ? match.status
      : 'Active';

  return {
    admissionNo: sanitizeText(match.admissionNo, 40),
    building: sanitizeText(match.building, 120),
    roomNo: sanitizeText(match.roomNo, 30),
    bedNo: sanitizeText(match.bedNo, 30),
    fromDate: sanitizeText(match.fromDate, 24),
    status: safeStatus,
    feeDueAmount: Math.max(0, Number(match.feeDueAmount) || 0),
    feeCurrency: sanitizeText(match.feeCurrency || 'INR', 10),
    feeNoteEn: sanitizeText(match.feeNoteEn || 'Pay at school office', 160),
    feeNoteAs: sanitizeText(
      match.feeNoteAs || 'বিদ্যালয়ৰ কাৰ্যালয়ত জমা দিয়ক',
      160
    ),
    leaves: Array.isArray(match.leaves)
      ? match.leaves.map((lv) => {
          const safeLeaveStatus: HostelLeaveStatus =
            lv.status === 'Approved' || lv.status === 'Rejected'
              ? lv.status
              : 'Pending';
          return {
            id: sanitizeText(lv.id, 40),
            fromDate: sanitizeText(lv.fromDate, 24),
            toDate: sanitizeText(lv.toDate, 24),
            reason: sanitizeText(lv.reason, 200),
            status: safeLeaveStatus,
            appliedOn: sanitizeText(lv.appliedOn, 24),
            remark: lv.remark ? sanitizeText(lv.remark, 180) : undefined,
          };
        })
      : [],
    isSample: Boolean(match.isSample),
  };
}
