import {
  ApiValidationError,
  assertMockMode,
  mockDelay,
  readLocalJson,
  sanitizeMobile,
  sanitizeText,
  writeLocalJson,
} from './client';
import {
  ABOUT_CONTENT,
  type AboutContentConfig,
  type AboutFacilityConfig,
} from '../../config/aboutContent';
import {
  SAMPLE_ALBUMS,
  SAMPLE_CALENDAR_EVENTS,
  SAMPLE_DOWNLOADS,
  SAMPLE_EXAM_ROUTINES,
  SAMPLE_FACULTY,
  SAMPLE_HOLIDAYS,
  SAMPLE_NOTICES,
  SAMPLE_SCHOOL_INFO,
  SAMPLE_SCHOOL_MOTTOS,
  SAMPLE_SLIDER_IMAGES,
  SAMPLE_WEEKLY_OFF_SETTINGS,
  SAMPLE_WELCOME_MESSAGE,
} from './mockContentSample';

export type { AboutContentConfig, AboutFacilityConfig };

export type PublicNoticeType =
  | 'Notice'
  | 'Update'
  | 'Event'
  | 'Result'
  | 'Admission'
  | 'Holiday';

export const PUBLIC_NOTICE_TYPES: PublicNoticeType[] = [
  'Notice',
  'Update',
  'Event',
  'Result',
  'Admission',
  'Holiday',
];

export interface SliderImageRecord {
  id: string;
  imageUrl: string;
  title: string;
  caption: string;
  alt: string;
  order: number;
}

export interface PublicNoticeRecord {
  id: string;
  title: string;
  type: PublicNoticeType;
  date: string; // YYYY-MM-DD
  pinned: boolean;
  summary: string;
  body: string;
  attachmentLabel?: string;
  attachmentUrl?: string;
  imageUrl?: string;
}

export interface GetNoticesParams {
  type?: PublicNoticeType | 'All';
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface GetNoticesResult {
  items: PublicNoticeRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface GalleryPhotoRecord {
  id: string;
  url: string;
  caption: string;
}

export interface GalleryAlbumSummary {
  id: string;
  title: string;
  date: string;
  description: string;
  coverUrl: string;
  photoCount: number;
}

export interface GalleryAlbumDetail extends GalleryAlbumSummary {
  photos: GalleryPhotoRecord[];
}

/**
 * STRICT PRIVACY: Faculty records expose ONLY photo, name, designation, and qualification.
 * No phone number, email, address, or personal data.
 */
export interface FacultyCardRecord {
  id: string;
  photoUrl: string;
  name: string;
  designation: string;
  qualification: string;
}

export type DownloadCategory = 'Prospectus' | 'Syllabus' | 'Forms';

export interface DownloadFileRecord {
  id: string;
  title: string;
  category: DownloadCategory;
  sizeLabel: string;
  updatedAt: string;
  downloadUrl: string;
  description?: string;
}

export type CalendarEventType =
  | 'Holiday'
  | 'Vacation'
  | 'Exam'
  | 'Event'
  | 'PTM'
  | 'Special Working Day';

export const CALENDAR_EVENT_TYPES: CalendarEventType[] = [
  'Holiday',
  'Vacation',
  'Exam',
  'Event',
  'PTM',
  'Special Working Day',
];

export const CALENDAR_SESSIONS: string[] = ['2026-27', '2027-28'];

export interface CalendarEventRecord {
  id: string;
  session: string;
  date: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD (inclusive for multi-day vacations/exams)
  daysCount?: number;
  title: string;
  type: CalendarEventType;
  category: string;
  description?: string;
  showOnWebsite: boolean;
  isSample?: boolean;
}

export interface WeeklyOffSettings {
  /** 0 = Sunday, 1 = Monday, ..., 6 = Saturday */
  weeklyOffDays: number[];
  /** Optional nth-Saturday offs (1-indexed, e.g. [2, 4] for 2nd & 4th Saturday) */
  offSaturdays?: number[];
  noteEn: string;
  noteAs: string;
  isSample?: boolean;
}

export interface HolidayRecord {
  id: string;
  date: string;
  day: string;
  occasion: string;
  type: string;
}

export interface ExamRoutineRow {
  date: string;
  day: string;
  time: string;
  subject: string;
}

export interface ExamRoutineRecord {
  className: string;
  examTitle: string;
  published: boolean;
  rows: ExamRoutineRow[];
}

export interface ImportantLinkRecord {
  id: string;
  labelEn: string;
  labelAs: string;
  url: string;
  isExternal: boolean;
}

export interface SchoolHistoryItem {
  year: string;
  title: string;
  text: string;
  titleAs?: string;
  textAs?: string;
}

export interface SchoolFacilityItem {
  icon: string;
  title: string;
  text: string;
  titleAs?: string;
  textAs?: string;
}

export interface CommitteeMemberRecord {
  id: string;
  role: {
    en: string;
    as: string;
  };
  title: string;
  name: string;
  photo: string;
}

export interface SchoolInfoRecord {
  isSample?: boolean;
  schoolNameEn: string;
  schoolNameAs: string;
  taglineEn: string;
  taglineAs: string;
  addressEn: string;
  addressAs: string;
  udiseCode: string;
  boardAffiliation: string;
  classRange?: string;
  classRangeAs?: string;
  streams?: string;
  streamsAs?: string;
  board?: string;
  recognition?: string;
  recognitionAs?: string;
  admissionsOpen?: boolean;
  establishedYear: string;
  studentCount?: string;
  teacherCount?: string;
  session: string;
  logoUrl: string;
  phones: string[];
  email: string;
  officeHoursEn: string;
  officeHoursAs: string;
  mapLink: string;
  overview: string;
  overviewAs?: string;
  overviewPhotoUrl?: string;
  vision: string;
  visionAs?: string;
  mission: string;
  missionAs?: string;
  history: SchoolHistoryItem[];
  facilities: SchoolFacilityItem[];
  about: {
    overview: string;
    overviewAs?: string;
    overviewPhotoUrl?: string;
    history: string;
    vision: string;
    visionAs?: string;
    mission: string;
    missionAs?: string;
  };
  principal: {
    name: string;
    designation: string;
    designationAs?: string;
    qualification: string;
    photo: string;
    photoUrl: string;
    message: string;
    messageAs?: string;
  };
  committee: CommitteeMemberRecord[];
  managingCommittee: Array<{
    id: string;
    name: string;
    role: string;
    roleAs?: string;
    title?: string;
    photo?: string;
    note?: string;
  }>;
  rules: Array<{
    id: string;
    title: string;
    detail: string;
  }>;
  transport: {
    summary: string;
    routes: Array<{
      id: string;
      routeName: string;
      stops: string;
      pickupTime: string;
      dropTime: string;
    }>;
  };
  activities: Array<{
    id: string;
    title: string;
    category: string;
    description: string;
  }>;
  importantLinks: ImportantLinkRecord[];
}

export interface WelcomeMessageRecord {
  headingAs: string;
  headingEn: string;
  messageAs: string;
  messageEn: string;
  showButtons: boolean;
  isSample?: boolean;
}

export interface SchoolMottoRecord {
  as: string;
  en: string;
}

export interface ContactEnquiryInput {
  name: string;
  mobile: string;
  email?: string;
  subject: string;
  message: string;
  captchaToken: string;
}

export interface ContactEnquiryResult {
  success: boolean;
  referenceId: string;
  submittedAt: string;
  message: string;
}

const STORAGE_KEYS = {
  slider: 'gbss_phase3_mock_slider_v1',
  notices: 'gbss_phase3_mock_notices_v1',
  albums: 'gbss_phase3_mock_albums_v1',
  faculty: 'gbss_phase3_mock_faculty_v1',
  downloads: 'gbss_phase3_mock_downloads_v1',
  calendar: 'gbss_phase3_mock_calendar_v2',
  weeklyOff: 'gbss_phase3_mock_weekly_off_v1',
  holidays: 'gbss_phase3_mock_holidays_v1',
  examRoutines: 'gbss_phase3_mock_exam_routines_v1',
  schoolInfo: 'gbss_phase3_mock_school_info_v1',
  schoolMottos: 'gbss_phase3_mock_mottos_v1',
  welcomeMessage: 'gbss_phase3_mock_welcome_v1',
  enquiries: 'gbss_phase3_mock_enquiries_v1',
} as const;

export function isNoticeRecent(dateIso: string, withinDays = 7): boolean {
  if (!dateIso) return false;
  const parsed = new Date(dateIso);
  if (Number.isNaN(parsed.getTime())) return false;
  const diffMs = Date.now() - parsed.getTime();
  return diffMs >= -86_400_000 && diffMs <= withinDays * 86_400_000;
}

export function isSafeHref(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

export async function getSliderImages(): Promise<SliderImageRecord[]> {
  assertMockMode('getSliderImages');
  await mockDelay(60);
  const stored = readLocalJson<SliderImageRecord[]>(
    STORAGE_KEYS.slider,
    SAMPLE_SLIDER_IMAGES
  );
  return [...stored].sort((a, b) => a.order - b.order);
}

export async function getNotices(
  params: GetNoticesParams = {}
): Promise<GetNoticesResult> {
  assertMockMode('getNotices');
  await mockDelay(70);
  const all = readLocalJson<PublicNoticeRecord[]>(STORAGE_KEYS.notices, SAMPLE_NOTICES);
  const type = params.type && params.type !== 'All' ? params.type : null;
  const q = sanitizeText(params.q || '', 120).toLowerCase();
  const pageSize = Math.max(1, Math.min(50, params.pageSize ?? 10));

  const filtered = all
    .filter((item) => {
      if (type && item.type !== type) return false;
      if (q) {
        const hay = `${item.title} ${item.summary} ${item.body} ${item.type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.date.localeCompare(a.date);
    });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(totalPages, params.page ?? 1));
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  };
}

export async function getNotice(id: string): Promise<PublicNoticeRecord | null> {
  assertMockMode('getNotice');
  await mockDelay(60);
  const cleanId = sanitizeText(id, 80);
  if (!cleanId) return null;
  const all = readLocalJson<PublicNoticeRecord[]>(STORAGE_KEYS.notices, SAMPLE_NOTICES);
  return all.find((n) => n.id === cleanId) || null;
}

export async function getAlbums(): Promise<GalleryAlbumSummary[]> {
  assertMockMode('getAlbums');
  await mockDelay(70);
  const albums = readLocalJson<GalleryAlbumDetail[]>(STORAGE_KEYS.albums, SAMPLE_ALBUMS);
  return albums.map((a) => ({
    id: a.id,
    title: a.title,
    date: a.date,
    description: a.description,
    coverUrl: a.coverUrl,
    photoCount: a.photos.length,
  }));
}

export async function getAlbum(id: string): Promise<GalleryAlbumDetail | null> {
  assertMockMode('getAlbum');
  await mockDelay(60);
  const cleanId = sanitizeText(id, 80);
  if (!cleanId) return null;
  const albums = readLocalJson<GalleryAlbumDetail[]>(STORAGE_KEYS.albums, SAMPLE_ALBUMS);
  return albums.find((a) => a.id === cleanId) || null;
}

export async function getFacultyList(): Promise<FacultyCardRecord[]> {
  assertMockMode('getFacultyList');
  await mockDelay(70);
  const raw = readLocalJson<FacultyCardRecord[]>(STORAGE_KEYS.faculty, SAMPLE_FACULTY);
  // Strip any stray personal keys even if present in storage
  return raw.map((f) => ({
    id: f.id,
    photoUrl: f.photoUrl,
    name: sanitizeText(f.name, 120),
    designation: sanitizeText(f.designation, 120),
    qualification: sanitizeText(f.qualification, 120),
  }));
}

export async function getDownloads(
  category?: DownloadCategory | 'All'
): Promise<DownloadFileRecord[]> {
  assertMockMode('getDownloads');
  await mockDelay(60);
  const items = readLocalJson<DownloadFileRecord[]>(
    STORAGE_KEYS.downloads,
    SAMPLE_DOWNLOADS
  );
  if (!category || category === 'All') return items;
  return items.filter((d) => d.category === category);
}

export function computeInclusiveDays(startIso: string, endIso?: string): number {
  const start = new Date(`${startIso}T00:00:00`);
  if (Number.isNaN(start.getTime())) return 1;
  if (!endIso) return 1;
  const end = new Date(`${endIso}T00:00:00`);
  if (Number.isNaN(end.getTime()) || end < start) return 1;
  return Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
}

export function isDateWeeklyOff(date: Date, settings: WeeklyOffSettings | null): boolean {
  if (!settings) return date.getDay() === 0;
  const dow = date.getDay();
  if (settings.weeklyOffDays.includes(dow)) return true;
  if (dow === 6 && Array.isArray(settings.offSaturdays) && settings.offSaturdays.length > 0) {
    const nth = Math.ceil(date.getDate() / 7);
    if (settings.offSaturdays.includes(nth)) return true;
  }
  return false;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function toIcsDate(isoDate: string, addDays = 0): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return '20260101';
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + addDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/**
 * Generates an RFC 5545 compliant .ics calendar file for the supplied session events.
 */
export function buildCalendarIcsContent(
  events: CalendarEventRecord[],
  schoolName: string,
  sessionLabel: string
): string {
  const nowStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
  const safeSchool = sanitizeText(schoolName, 140) || 'School Calendar';
  const safeSession = sanitizeText(sessionLabel, 40) || 'Session';

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${escapeIcsText(safeSchool)}//Academic Calendar//EN`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`${safeSchool} (${safeSession})`)}`,
  ];

  for (const ev of events) {
    const dtStart = toIcsDate(ev.date, 0);
    // RFC 5545 all-day DTEND is exclusive (day after inclusive endDate)
    const dtEnd = toIcsDate(ev.endDate || ev.date, 1);
    const uid = `${sanitizeText(ev.id, 60)}-${dtStart}@school-calendar.local`;
    const summary = escapeIcsText(sanitizeText(ev.title, 180));
    const descParts = [
      `Type: ${ev.type}`,
      ev.description ? sanitizeText(ev.description, 400) : '',
      `Session: ${ev.session}`,
    ].filter(Boolean);

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${summary}`,
      `CATEGORIES:${escapeIcsText(ev.type)}`,
      `DESCRIPTION:${escapeIcsText(descParts.join(' | '))}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

function normalizeCalendarEvent(raw: CalendarEventRecord): CalendarEventRecord {
  const safeType: CalendarEventType = CALENDAR_EVENT_TYPES.includes(raw.type)
    ? raw.type
    : 'Event';
  const date = sanitizeText(raw.date, 16);
  const endDate = raw.endDate ? sanitizeText(raw.endDate, 16) : undefined;
  return {
    id: sanitizeText(raw.id, 60),
    session: sanitizeText(raw.session || '2026-27', 20),
    date,
    endDate: endDate && endDate >= date ? endDate : undefined,
    daysCount: computeInclusiveDays(date, endDate),
    title: sanitizeText(raw.title, 180),
    type: safeType,
    category: sanitizeText(raw.category || safeType, 60),
    description: raw.description ? sanitizeText(raw.description, 400) : undefined,
    showOnWebsite: raw.showOnWebsite !== false,
    isSample: Boolean(raw.isSample),
  };
}

export async function getCalendarEvents(session?: string): Promise<CalendarEventRecord[]> {
  assertMockMode('getCalendarEvents');
  await mockDelay(80);
  const stored = readLocalJson<CalendarEventRecord[] | null>(STORAGE_KEYS.calendar, null);
  const base = Array.isArray(stored) ? stored : SAMPLE_CALENDAR_EVENTS;
  if (!Array.isArray(stored)) {
    writeLocalJson(STORAGE_KEYS.calendar, SAMPLE_CALENDAR_EVENTS);
  }
  const normalized = base.map(normalizeCalendarEvent);
  const cleanSession = sanitizeText(session || '', 20);
  const filtered = cleanSession
    ? normalized.filter((ev) => ev.session === cleanSession)
    : normalized;
  return filtered.sort((a, b) => a.date.localeCompare(b.date));
}

export async function getWeeklyOffSettings(): Promise<WeeklyOffSettings> {
  assertMockMode('getWeeklyOffSettings');
  await mockDelay(50);
  const stored = readLocalJson<WeeklyOffSettings | null>(STORAGE_KEYS.weeklyOff, null);
  const src = stored || SAMPLE_WEEKLY_OFF_SETTINGS;
  if (!stored) {
    writeLocalJson(STORAGE_KEYS.weeklyOff, SAMPLE_WEEKLY_OFF_SETTINGS);
  }
  return {
    weeklyOffDays: Array.isArray(src.weeklyOffDays)
      ? src.weeklyOffDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
      : [0],
    offSaturdays: Array.isArray(src.offSaturdays)
      ? src.offSaturdays.filter((n) => Number.isInteger(n) && n >= 1 && n <= 5)
      : [],
    noteEn: sanitizeText(src.noteEn, 200),
    noteAs: sanitizeText(src.noteAs, 200),
    isSample: Boolean(src.isSample),
  };
}

export async function getHolidays(): Promise<HolidayRecord[]> {
  assertMockMode('getHolidays');
  await mockDelay(60);
  const items = readLocalJson<HolidayRecord[]>(STORAGE_KEYS.holidays, SAMPLE_HOLIDAYS);
  return [...items].sort((a, b) => a.date.localeCompare(b.date));
}

export async function getPublishedExamRoutine(className?: string): Promise<{
  availableClasses: string[];
  routine: ExamRoutineRecord | null;
}> {
  assertMockMode('getPublishedExamRoutine');
  await mockDelay(70);
  const all = readLocalJson<ExamRoutineRecord[]>(
    STORAGE_KEYS.examRoutines,
    SAMPLE_EXAM_ROUTINES
  ).filter((r) => r.published);

  const availableClasses = all.map((r) => r.className);
  if (all.length === 0) {
    return { availableClasses: [], routine: null };
  }
  const cleanClass = sanitizeText(className || '', 60);
  const matched = cleanClass
    ? all.find((r) => r.className.toLowerCase() === cleanClass.toLowerCase()) || null
    : all[0];

  return { availableClasses, routine: matched };
}

export async function getSchoolInfo(): Promise<SchoolInfoRecord> {
  assertMockMode('getSchoolInfo');
  await mockDelay(50);
  const stored = readLocalJson<Partial<SchoolInfoRecord>>(
    STORAGE_KEYS.schoolInfo,
    SAMPLE_SCHOOL_INFO
  );

  const isSample = Boolean(stored.isSample);
  const hasStaleUdise = isSample && stored.udiseCode === '18020112202';
  const needsAddressRefresh =
    isSample &&
    (!stored.addressEn || stored.addressEn === 'Bahakati, Paglahat, Dhubri (Assam) 783332');
  const hasStaleAboutData =
    isSample &&
    (stored.establishedYear === '2012 (Sample)' ||
      stored.studentCount === '650+ (Sample)' ||
      stored.teacherCount === '28+ (Sample)' ||
      stored.streams === 'H.S. Arts (Sample)' ||
      stored.classRangeAs === 'অংকুৰৰ পৰা উচ্চতৰ মাধ্যমিক ২য় বৰ্ষলৈ' ||
      (typeof stored.overview === 'string' && stored.overview.startsWith('[Sample]')) ||
      (typeof stored.overviewAs === 'string' &&
        (stored.overviewAs.includes('কলা শাখাত শিক্ষাদান') ||
          stored.overviewAs.includes('প্ৰাক্‌-প্ৰাথমিক'))) ||
      (typeof stored.missionAs === 'string' && stored.missionAs.includes('প্ৰাক্‌-প্ৰাথমিকৰ পৰা')) ||
      (Array.isArray(stored.history) && stored.history[0]?.year === '2012'));

  const rawAbout = stored.about;
  const rawPrincipal = stored.principal;

  const overview = hasStaleAboutData
    ? SAMPLE_SCHOOL_INFO.overview
    : (stored.overview ??
        rawAbout?.overview ??
        (isSample ? SAMPLE_SCHOOL_INFO.overview : ''));
  const overviewAs = hasStaleAboutData
    ? SAMPLE_SCHOOL_INFO.overviewAs
    : (stored.overviewAs ??
        rawAbout?.overviewAs ??
        (isSample ? SAMPLE_SCHOOL_INFO.overviewAs : ''));
  const overviewPhotoUrl = hasStaleAboutData
    ? SAMPLE_SCHOOL_INFO.overviewPhotoUrl
    : (stored.overviewPhotoUrl ??
        rawAbout?.overviewPhotoUrl ??
        (isSample ? SAMPLE_SCHOOL_INFO.overviewPhotoUrl : ''));
  const vision = hasStaleAboutData
    ? SAMPLE_SCHOOL_INFO.vision
    : (stored.vision ??
        rawAbout?.vision ??
        (isSample ? SAMPLE_SCHOOL_INFO.vision : ''));
  const visionAs = hasStaleAboutData
    ? SAMPLE_SCHOOL_INFO.visionAs
    : (stored.visionAs ??
        rawAbout?.visionAs ??
        (isSample ? SAMPLE_SCHOOL_INFO.visionAs : ''));
  const mission = hasStaleAboutData
    ? SAMPLE_SCHOOL_INFO.mission
    : (stored.mission ??
        rawAbout?.mission ??
        (isSample ? SAMPLE_SCHOOL_INFO.mission : ''));
  const missionAs = hasStaleAboutData
    ? SAMPLE_SCHOOL_INFO.missionAs
    : (stored.missionAs ??
        rawAbout?.missionAs ??
        (isSample ? SAMPLE_SCHOOL_INFO.missionAs : ''));

  const history = hasStaleAboutData
    ? SAMPLE_SCHOOL_INFO.history
    : Array.isArray(stored.history)
      ? stored.history
      : isSample
        ? SAMPLE_SCHOOL_INFO.history
        : [];

  const facilities = hasStaleAboutData
    ? SAMPLE_SCHOOL_INFO.facilities
    : Array.isArray(stored.facilities)
      ? stored.facilities
      : isSample
        ? SAMPLE_SCHOOL_INFO.facilities
        : [];

  const hasStaleCommittee =
    isSample &&
    (!Array.isArray(stored.committee) ||
      stored.committee.length === 0 ||
      (Array.isArray(stored.managingCommittee) &&
        stored.managingCommittee.some(
          (m) =>
            (m?.name || '').includes('(Sample') ||
            m?.note === 'School Managing Committee' ||
            m?.note === 'Administration & Planning' ||
            m?.note === 'Academic Oversight'
        )));

  const committee: CommitteeMemberRecord[] = hasStaleCommittee
    ? SAMPLE_SCHOOL_INFO.committee
    : Array.isArray(stored.committee) && stored.committee.length > 0
      ? stored.committee
      : isSample
        ? SAMPLE_SCHOOL_INFO.committee
        : [];

  const managingCommittee = hasStaleCommittee
    ? SAMPLE_SCHOOL_INFO.managingCommittee
    : Array.isArray(stored.managingCommittee)
      ? stored.managingCommittee
      : isSample
        ? SAMPLE_SCHOOL_INFO.managingCommittee
        : [];

  const hasStaleSamplePrincipal =
    isSample &&
    (!rawPrincipal?.name ||
      rawPrincipal.name.includes('(Sample') ||
      (rawPrincipal.photo || rawPrincipal.photoUrl || '').startsWith('data:image/svg+xml'));

  const principalPhoto = hasStaleSamplePrincipal
    ? SAMPLE_SCHOOL_INFO.principal.photo
    : (rawPrincipal?.photo ??
        rawPrincipal?.photoUrl ??
        (isSample ? SAMPLE_SCHOOL_INFO.principal.photo : ''));
  const principalDesignation = hasStaleSamplePrincipal
    ? SAMPLE_SCHOOL_INFO.principal.designation
    : (rawPrincipal?.designation ??
        (isSample ? SAMPLE_SCHOOL_INFO.principal.designation : ''));

  const normalized: SchoolInfoRecord = {
    ...SAMPLE_SCHOOL_INFO,
    ...stored,
    udiseCode:
      hasStaleUdise || !stored.udiseCode
        ? SAMPLE_SCHOOL_INFO.udiseCode
        : stored.udiseCode,
    addressEn:
      needsAddressRefresh || !stored.addressEn
        ? SAMPLE_SCHOOL_INFO.addressEn
        : stored.addressEn,
    addressAs:
      needsAddressRefresh || !stored.addressAs
        ? SAMPLE_SCHOOL_INFO.addressAs
        : stored.addressAs,
    classRange: hasStaleAboutData
      ? SAMPLE_SCHOOL_INFO.classRange
      : (stored.classRange ?? (isSample ? SAMPLE_SCHOOL_INFO.classRange : '')),
    classRangeAs: hasStaleAboutData
      ? SAMPLE_SCHOOL_INFO.classRangeAs
      : (stored.classRangeAs ?? (isSample ? SAMPLE_SCHOOL_INFO.classRangeAs : '')),
    streams: hasStaleAboutData
      ? SAMPLE_SCHOOL_INFO.streams
      : (stored.streams ?? (isSample ? SAMPLE_SCHOOL_INFO.streams : '')),
    streamsAs: hasStaleAboutData
      ? SAMPLE_SCHOOL_INFO.streamsAs
      : (stored.streamsAs ?? (isSample ? SAMPLE_SCHOOL_INFO.streamsAs : '')),
    board: stored.board ?? (isSample ? SAMPLE_SCHOOL_INFO.board : ''),
    recognition: hasStaleAboutData
      ? SAMPLE_SCHOOL_INFO.recognition
      : (stored.recognition ?? (isSample ? SAMPLE_SCHOOL_INFO.recognition : '')),
    recognitionAs: hasStaleAboutData
      ? SAMPLE_SCHOOL_INFO.recognitionAs
      : (stored.recognitionAs ?? (isSample ? SAMPLE_SCHOOL_INFO.recognitionAs : '')),
    admissionsOpen:
      typeof stored.admissionsOpen === 'boolean'
        ? stored.admissionsOpen
        : SAMPLE_SCHOOL_INFO.admissionsOpen,
    establishedYear:
      hasStaleAboutData ||
      !stored.establishedYear ||
      (isSample && stored.establishedYear === 'Sample — To be updated by school')
        ? SAMPLE_SCHOOL_INFO.establishedYear
        : stored.establishedYear,
    studentCount: hasStaleAboutData
      ? SAMPLE_SCHOOL_INFO.studentCount
      : (stored.studentCount ?? (isSample ? SAMPLE_SCHOOL_INFO.studentCount : '')),
    teacherCount: hasStaleAboutData
      ? SAMPLE_SCHOOL_INFO.teacherCount
      : (stored.teacherCount ?? (isSample ? SAMPLE_SCHOOL_INFO.teacherCount : '')),
    overview,
    overviewAs,
    overviewPhotoUrl,
    vision,
    visionAs,
    mission,
    missionAs,
    history,
    facilities,
    committee,
    managingCommittee,
    about: {
      overview,
      overviewAs,
      overviewPhotoUrl,
      history: hasStaleAboutData
        ? SAMPLE_SCHOOL_INFO.about.history
        : rawAbout?.history || SAMPLE_SCHOOL_INFO.about.history,
      vision,
      visionAs,
      mission,
      missionAs,
    },
    principal: {
      name: hasStaleSamplePrincipal
        ? SAMPLE_SCHOOL_INFO.principal.name
        : (rawPrincipal?.name ?? SAMPLE_SCHOOL_INFO.principal.name),
      designation: principalDesignation,
      designationAs: hasStaleSamplePrincipal
        ? SAMPLE_SCHOOL_INFO.principal.designationAs
        : (rawPrincipal?.designationAs ??
            (isSample ? SAMPLE_SCHOOL_INFO.principal.designationAs : '')),
      qualification: hasStaleSamplePrincipal
        ? SAMPLE_SCHOOL_INFO.principal.qualification
        : (rawPrincipal?.qualification ?? SAMPLE_SCHOOL_INFO.principal.qualification),
      photo: principalPhoto,
      photoUrl: hasStaleSamplePrincipal
        ? SAMPLE_SCHOOL_INFO.principal.photoUrl
        : (rawPrincipal?.photoUrl ?? principalPhoto),
      message: hasStaleSamplePrincipal
        ? SAMPLE_SCHOOL_INFO.principal.message
        : (rawPrincipal?.message ?? SAMPLE_SCHOOL_INFO.principal.message),
      messageAs: hasStaleSamplePrincipal
        ? SAMPLE_SCHOOL_INFO.principal.messageAs
        : (rawPrincipal?.messageAs ??
            (isSample ? SAMPLE_SCHOOL_INFO.principal.messageAs : '')),
    },
  };

  const needsPersist =
    hasStaleUdise ||
    hasStaleAboutData ||
    hasStaleCommittee ||
    hasStaleSamplePrincipal ||
    needsAddressRefresh ||
    stored.classRange === undefined ||
    stored.streams === undefined ||
    stored.board === undefined ||
    stored.studentCount === undefined ||
    stored.teacherCount === undefined ||
    !Array.isArray(stored.history) ||
    !Array.isArray(stored.facilities) ||
    !Array.isArray(stored.committee) ||
    stored.overview === undefined ||
    stored.vision === undefined ||
    stored.mission === undefined ||
    rawPrincipal?.designation === undefined ||
    rawPrincipal?.photo === undefined;

  if (needsPersist) {
    writeLocalJson(STORAGE_KEYS.schoolInfo, normalized);
  }
  return normalized;
}

export async function getCommitteeMembers(): Promise<CommitteeMemberRecord[]> {
  assertMockMode('getCommitteeMembers');
  const school = await getSchoolInfo();
  return school.committee || [];
}

function parseNumericMetric(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const digits = Number.parseInt(raw.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(digits) && digits > 0 ? digits : fallback;
}

export async function getAboutContent(): Promise<AboutContentConfig> {
  assertMockMode('getAboutContent');
  const school = await getSchoolInfo();

  const historyItems =
    Array.isArray(school.history) && school.history.length > 0
      ? school.history.map((item, idx) => ({
          year: item.year,
          title: {
            en: item.title || ABOUT_CONTENT.history.items[idx]?.title.en || '',
            as: item.titleAs || ABOUT_CONTENT.history.items[idx]?.title.as || '',
          },
          text: {
            en: item.text || ABOUT_CONTENT.history.items[idx]?.text.en || '',
            as: item.textAs || ABOUT_CONTENT.history.items[idx]?.text.as || '',
          },
        }))
      : ABOUT_CONTENT.history.items;

  return {
    ...ABOUT_CONTENT,
    stats: {
      ...ABOUT_CONTENT.stats,
      establishedYear: parseNumericMetric(
        school.establishedYear,
        ABOUT_CONTENT.stats.establishedYear
      ),
      studentCount: parseNumericMetric(
        school.studentCount,
        ABOUT_CONTENT.stats.studentCount
      ),
      teacherCount: parseNumericMetric(
        school.teacherCount,
        ABOUT_CONTENT.stats.teacherCount
      ),
      classRange: {
        en: school.classRange || ABOUT_CONTENT.stats.classRange.en,
        as: school.classRangeAs || ABOUT_CONTENT.stats.classRange.as,
      },
      streams: {
        en: school.streams || ABOUT_CONTENT.stats.streams.en,
        as: school.streamsAs || ABOUT_CONTENT.stats.streams.as,
      },
    },
    overview: {
      ...ABOUT_CONTENT.overview,
      text: {
        en: school.overview || ABOUT_CONTENT.overview.text.en,
        as: school.overviewAs || ABOUT_CONTENT.overview.text.as,
      },
      photoUrl: school.overviewPhotoUrl ?? ABOUT_CONTENT.overview.photoUrl,
    },
    visionMission: {
      ...ABOUT_CONTENT.visionMission,
      vision: {
        ...ABOUT_CONTENT.visionMission.vision,
        text: {
          en: school.vision || ABOUT_CONTENT.visionMission.vision.text.en,
          as: school.visionAs || ABOUT_CONTENT.visionMission.vision.text.as,
        },
      },
      mission: {
        ...ABOUT_CONTENT.visionMission.mission,
        text: {
          en: school.mission || ABOUT_CONTENT.visionMission.mission.text.en,
          as: school.missionAs || ABOUT_CONTENT.visionMission.mission.text.as,
        },
      },
    },
    history: {
      ...ABOUT_CONTENT.history,
      items: historyItems,
    },
    facilitiesSection: {
      ...ABOUT_CONTENT.facilitiesSection,
      items: ABOUT_CONTENT.facilitiesSection.items.filter((f) => f.enabled),
    },
    affiliationSection: {
      ...ABOUT_CONTENT.affiliationSection,
      recognitionValue: {
        en: school.recognition || ABOUT_CONTENT.affiliationSection.recognitionValue.en,
        as: school.recognitionAs || ABOUT_CONTENT.affiliationSection.recognitionValue.as,
      },
    },
  };
}

export async function getSchoolMottos(): Promise<SchoolMottoRecord[]> {
  assertMockMode('getSchoolMottos');
  await mockDelay(50);
  const raw = readLocalJson<SchoolMottoRecord[] | null>(
    STORAGE_KEYS.schoolMottos,
    SAMPLE_SCHOOL_MOTTOS
  );
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      as: sanitizeText(item?.as || '', 200),
      en: sanitizeText(item?.en || '', 200),
    }))
    .filter((item) => Boolean(item.as || item.en));
}

export async function getWelcomeMessage(): Promise<WelcomeMessageRecord> {
  assertMockMode('getWelcomeMessage');
  const raw = readLocalJson<Partial<WelcomeMessageRecord> | null>(
    STORAGE_KEYS.welcomeMessage,
    SAMPLE_WELCOME_MESSAGE
  );
  const src = raw || SAMPLE_WELCOME_MESSAGE;
  return {
    headingAs: sanitizeText(src.headingAs || '', 80),
    headingEn: sanitizeText(src.headingEn || '', 80),
    messageAs: sanitizeText(src.messageAs || '', 420),
    messageEn: sanitizeText(src.messageEn || '', 420),
    showButtons: Boolean(src.showButtons),
    isSample: Boolean(src.isSample),
  };
}

export async function submitEnquiry(
  input: ContactEnquiryInput
): Promise<ContactEnquiryResult> {
  assertMockMode('submitEnquiry');
  await mockDelay(220);

  const name = sanitizeText(input.name, 120);
  const mobile = sanitizeMobile(input.mobile);
  const email = sanitizeText(input.email || '', 120);
  const subject = sanitizeText(input.subject, 160);
  const message = sanitizeText(input.message, 1000);
  const captchaToken = sanitizeText(input.captchaToken, 120);

  if (name.length < 2) {
    throw new ApiValidationError('Please enter your full name.');
  }
  if (mobile.length !== 10 || !/^[6-9]\d{9}$/.test(mobile)) {
    throw new ApiValidationError('Please enter a valid 10-digit mobile number.');
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiValidationError('Please enter a valid email address.');
  }
  if (subject.length < 3) {
    throw new ApiValidationError('Please enter a subject.');
  }
  if (message.length < 10) {
    throw new ApiValidationError('Please enter a message (at least 10 characters).');
  }
  if (!captchaToken) {
    throw new ApiValidationError('Please complete the human verification checkbox.');
  }

  const submittedAt = new Date().toISOString();
  const existing = readLocalJson<Array<Record<string, string>>>(
    STORAGE_KEYS.enquiries,
    []
  );
  const referenceId = `ENQ-${new Date().getFullYear()}-${String(
    existing.length + 1
  ).padStart(4, '0')}`;

  writeLocalJson(STORAGE_KEYS.enquiries, [
    { referenceId, name, mobile, email, subject, message, submittedAt },
    ...existing,
  ]);

  return {
    success: true,
    referenceId,
    submittedAt,
    message: 'Your enquiry has been recorded. The school office will respond shortly.',
  };
}
