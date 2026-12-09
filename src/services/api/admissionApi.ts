import {
  ApiRateLimitError,
  ApiValidationError,
  assertMockMode,
  mockDelay,
  readLocalJson,
  sanitizeMobile,
  sanitizePin,
  sanitizeText,
  writeLocalJson,
} from './client';
import { MOCK_ADMISSION_CONFIG, MOCK_INITIAL_APPLICATIONS } from './mockConfig';
import { getSchoolInfo } from './contentApi';
import type {
  AdmissionApiAdapter,
  AdmissionConfig,
  DuplicateHintResult,
  PrintApplicationResult,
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

// In-memory store backed by localStorage
let memoryApplications: SubmittedApplication[] | null = null;
let trackAttempts: number[] = [];

function getStore(): SubmittedApplication[] {
  if (memoryApplications) return memoryApplications;
  const loaded = readLocalJson<SubmittedApplication[]>(
    APPS_STORAGE_KEY,
    MOCK_INITIAL_APPLICATIONS
  );
  memoryApplications = Array.isArray(loaded) ? loaded : [];
  return memoryApplications;
}

function saveStore(apps: SubmittedApplication[]): void {
  memoryApplications = apps;
  writeLocalJson(APPS_STORAGE_KEY, apps);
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
  const isReviewOrLater = app.status === 'Under Review' || isDecision;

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

function normalizeClassFees(
  fees?: AdmissionConfig['classes'][number]['fees']
): AdmissionConfig['classes'][number]['fees'] {
  if (!fees) return null;
  const admissionFee =
    typeof fees.admissionFee === 'number' && Number.isFinite(fees.admissionFee) && fees.admissionFee >= 0
      ? Math.round(fees.admissionFee)
      : null;
  const tuitionFee =
    typeof fees.tuitionFee === 'number' && Number.isFinite(fees.tuitionFee) && fees.tuitionFee >= 0
      ? Math.round(fees.tuitionFee)
      : null;
  const otherFee =
    typeof fees.otherFee === 'number' && Number.isFinite(fees.otherFee) && fees.otherFee >= 0
      ? Math.round(fees.otherFee)
      : null;

  const computedSum = (admissionFee || 0) + (tuitionFee || 0) + (otherFee || 0);
  const rawTotal =
    typeof fees.total === 'number' && Number.isFinite(fees.total) && fees.total >= 0
      ? Math.round(fees.total)
      : null;

  const hasPublishedPositiveValue =
    (rawTotal !== null && rawTotal > 0) ||
    (admissionFee !== null && admissionFee > 0) ||
    (tuitionFee !== null && tuitionFee > 0) ||
    (otherFee !== null && otherFee > 0);

  if (!hasPublishedPositiveValue) {
    return null;
  }

  const total = rawTotal !== null && rawTotal > 0 ? rawTotal : computedSum;

  return {
    admissionFee,
    tuitionFee,
    otherFee,
    total,
    note: fees.note ? sanitizeText(fees.note, 240) : undefined,
    noteAs: fees.noteAs ? sanitizeText(fees.noteAs, 240) : undefined,
    feeFileUrl: fees.feeFileUrl ? sanitizeText(fees.feeFileUrl, 500) : undefined,
    isSample: Boolean(fees.isSample),
  };
}

const mockAdmissionAdapter: AdmissionApiAdapter = {
  async getAdmissionConfig(): Promise<AdmissionConfig> {
    await mockDelay(100);
    const statusOverride = readLocalJson<'Open' | 'Closed' | null>(
      CONFIG_OVERRIDE_KEY,
      null
    );

    const schoolInfo = await getSchoolInfo().catch(() => null);

    return {
      ...MOCK_ADMISSION_CONFIG,
      addressEn: schoolInfo?.addressEn || MOCK_ADMISSION_CONFIG.addressEn,
      addressAs: schoolInfo?.addressAs || MOCK_ADMISSION_CONFIG.addressAs,
      status: statusOverride || MOCK_ADMISSION_CONFIG.status,
      classes: MOCK_ADMISSION_CONFIG.classes.map((cls) => {
        const isOpen = (cls.open ?? cls.status === 'Open') && cls.status === 'Open';
        const isFull = Boolean(cls.seatsFull);
        return {
          ...cls,
          open: isOpen,
          seatsFull: isFull,
          status: isOpen && !isFull ? 'Open' : 'Closed',
          totalSeats: null,
          availableSeats: null,
          fees: normalizeClassFees(cls.fees),
        };
      }),
    };
  },

  async checkDuplicateHint(
    studentName: string,
    dob: string,
    fatherMobile: string
  ): Promise<DuplicateHintResult> {
    const cleanName = sanitizeText(studentName, 120).toLowerCase();
    const cleanDob = sanitizeText(dob, 20);
    const cleanMobile = sanitizeMobile(fatherMobile);
    if (!cleanName || !cleanDob || cleanMobile.length !== 10) {
      return { possibleDuplicate: false, matchingApplicationNos: [] };
    }
    const matches = getStore()
      .filter(
        (a) =>
          a.data.studentName.toLowerCase() === cleanName &&
          a.data.dob === cleanDob &&
          a.data.fatherMobile === cleanMobile
      )
      .map((a) => a.applicationNo);

    return {
      possibleDuplicate: matches.length > 0,
      matchingApplicationNos: matches,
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

    const selectedClass = config.classes.find(
      (c) => c.id === input.classId && c.open !== false && c.status === 'Open' && !c.seatsFull
    );
    if (!selectedClass) {
      throw new ApiValidationError('Selected class is not open for admission.');
    }

    const studentName = sanitizeText(input.studentName, 120);
    const fatherName = sanitizeText(input.fatherName, 120);
    const motherName = sanitizeText(input.motherName, 120);
    const fatherMobile = sanitizeMobile(input.fatherMobile);
    const pinCode = sanitizePin(input.pinCode);
    const dob = sanitizeText(input.dob, 20);

    if (!studentName || !dob) {
      throw new ApiValidationError('Student name and date of birth are required.');
    }
    if (!fatherName || !motherName || fatherMobile.length !== 10) {
      throw new ApiValidationError(
        'Father name, mother name, and a valid 10-digit mobile number are required.'
      );
    }
    if (pinCode.length !== 6) {
      throw new ApiValidationError('Please enter a valid 6-digit PIN code.');
    }
    if (!input.photo || !input.photo.dataUrl) {
      throw new ApiValidationError('Passport photograph is required.');
    }
    if (!input.declarationAccepted) {
      throw new ApiValidationError('Please accept the declaration before submitting.');
    }
    if (!sanitizeText(input.captchaToken, 120)) {
      throw new ApiValidationError('Please complete the verification check.');
    }

    const dup = await this.checkDuplicateHint(studentName, dob, fatherMobile);
    const nowIso = new Date().toISOString();
    const applicationNo = nextApplicationNo(config.session);

    const sanitizedRecord: SubmittedApplication = {
      applicationNo,
      submittedAt: nowIso,
      status: 'Submitted',
      statusUpdatedAt: nowIso,
      duplicateWarning: dup.possibleDuplicate,
      data: {
        session: config.session,
        classId: selectedClass.id,
        className: selectedClass.nameEn,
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
        currentAddress: sanitizeText(input.currentAddress, 300),
        permanentAddress: sanitizeText(input.permanentAddress, 300),
        pinCode,
        district: sanitizeText(input.district, 80),
        state: sanitizeText(input.state, 80) || 'Assam',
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

    return {
      applicationNo,
      submittedAt: nowIso,
      status: sanitizedRecord.status,
      duplicateWarning: dup.possibleDuplicate,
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
      appliedClass: found.data.className,
      stream: found.data.stream,
      session: found.data.session,
      submittedAt: found.submittedAt,
      status: found.status,
      statusUpdatedAt: found.statusUpdatedAt,
      rejectReason: found.status === 'Rejected' ? found.rejectReason : undefined,
      holdNote: found.status === 'On Hold' ? found.holdNote : undefined,
      approvedClass: found.status === 'Approved' ? found.approvedClass || found.data.className : undefined,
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
