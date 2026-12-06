import {
  ApiAuthError,
  ApiValidationError,
  assertMockMode,
  mockDelay,
  readLocalJson,
  readSessionJson,
  removeSessionKey,
  sanitizeText,
  writeLocalJson,
  writeSessionJson,
} from './client';
import { MOCK_SAMPLE_STUDENT } from './mockConfig';
import type {
  AdmitCardData,
  ChangePasswordInput,
  ChangePasswordResult,
  MarksheetData,
  StudentApiAdapter,
  StudentFeesData,
  StudentLoginInput,
  StudentLoginResult,
  StudentNoticeItem,
  StudentProfileData,
  StudentResultData,
  StudentSession,
  SubmitFeeRefInput,
} from './types';

export const STUDENT_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

const SESSION_STORAGE_KEY = 'gbss_phase2_student_session_v1';
const PASSWORD_STORAGE_KEY = 'gbss_phase2_mock_student_pw_v1';
const FEE_REFS_STORAGE_KEY = 'gbss_phase2_mock_fee_refs_v1';

let memorySession: StudentSession | null = null;

function loadActiveSession(): StudentSession | null {
  const sess =
    memorySession || readSessionJson<StudentSession | null>(SESSION_STORAGE_KEY, null);
  if (!sess) return null;
  if (Date.now() - sess.lastActivityAt > STUDENT_IDLE_TIMEOUT_MS) {
    memorySession = null;
    removeSessionKey(SESSION_STORAGE_KEY);
    return null;
  }
  memorySession = sess;
  return sess;
}

function requireActiveSession(): StudentSession {
  const sess = loadActiveSession();
  if (!sess) {
    throw new ApiAuthError('Your session has expired. Please log in again.');
  }
  return sess;
}

export function getCurrentStudentSession(): StudentSession | null {
  return loadActiveSession();
}

export function isStudentSessionIdleExpired(session: StudentSession | null): boolean {
  if (!session) return true;
  return Date.now() - session.lastActivityAt > STUDENT_IDLE_TIMEOUT_MS;
}

export function touchStudentSession(): StudentSession | null {
  const sess = loadActiveSession();
  if (!sess) return null;
  const updated: StudentSession = {
    ...sess,
    lastActivityAt: Date.now(),
  };
  memorySession = updated;
  writeSessionJson(SESSION_STORAGE_KEY, updated);
  return updated;
}

function getMockPassword(): string {
  return readLocalJson<string>(PASSWORD_STORAGE_KEY, MOCK_SAMPLE_STUDENT.defaultPassword);
}

const mockStudentAdapter: StudentApiAdapter = {
  async studentLogin(input: StudentLoginInput): Promise<StudentLoginResult> {
    await mockDelay(240);
    const admissionNo = sanitizeText(input.admissionNo, 40).toUpperCase();
    const password = typeof input.password === 'string' ? input.password : '';

    if (!admissionNo || !password) {
      throw new ApiValidationError('Please enter both Admission No. and password.');
    }

    const expectedId = MOCK_SAMPLE_STUDENT.admissionNo.toUpperCase();
    const expectedPw = getMockPassword();

    if (admissionNo !== expectedId || password !== expectedPw) {
      throw new ApiAuthError('Invalid Admission No. or password.');
    }

    const now = Date.now();
    const session: StudentSession = {
      token: `mock-student-token-${now}`,
      admissionNo: MOCK_SAMPLE_STUDENT.profile.admissionNo,
      studentName: MOCK_SAMPLE_STUDENT.profile.studentName,
      className: MOCK_SAMPLE_STUDENT.profile.className,
      section: MOCK_SAMPLE_STUDENT.profile.section,
      rollNo: MOCK_SAMPLE_STUDENT.profile.rollNo,
      session: MOCK_SAMPLE_STUDENT.profile.session,
      photoUrl: MOCK_SAMPLE_STUDENT.profile.photoUrl,
      loginAt: now,
      lastActivityAt: now,
    };

    memorySession = session;
    writeSessionJson(SESSION_STORAGE_KEY, session);
    return { success: true, session };
  },

  async studentLogout(): Promise<{ success: boolean }> {
    await mockDelay(80);
    memorySession = null;
    removeSessionKey(SESSION_STORAGE_KEY);
    return { success: true };
  },

  async getStudentProfile(): Promise<StudentProfileData> {
    await mockDelay(120);
    requireActiveSession();
    touchStudentSession();
    return { ...MOCK_SAMPLE_STUDENT.profile };
  },

  async getStudentFees(): Promise<StudentFeesData> {
    await mockDelay(120);
    requireActiveSession();
    touchStudentSession();
    const savedRefs = readLocalJson<
      Record<string, { referenceNo: string; submittedAt: string }>
    >(FEE_REFS_STORAGE_KEY, {});
    const items = MOCK_SAMPLE_STUDENT.fees.items.map((item) => {
      const ref = savedRefs[item.id];
      return ref
        ? {
            ...item,
            status: 'Verification Pending' as const,
            upiReference: ref.referenceNo,
            submittedAt: ref.submittedAt,
          }
        : item;
    });
    return {
      ...MOCK_SAMPLE_STUDENT.fees,
      items,
    };
  },

  async submitFeePaymentReference(input: SubmitFeeRefInput): Promise<StudentFeesData> {
    await mockDelay(180);
    requireActiveSession();
    touchStudentSession();
    const feeItemId = sanitizeText(input.feeItemId, 60);
    const referenceNo = sanitizeText(input.referenceNo, 80);
    if (!feeItemId || !referenceNo) {
      throw new ApiValidationError('Please enter a valid payment reference number.');
    }
    const savedRefs = readLocalJson<
      Record<string, { referenceNo: string; submittedAt: string }>
    >(FEE_REFS_STORAGE_KEY, {});
    savedRefs[feeItemId] = {
      referenceNo,
      submittedAt: new Date().toISOString(),
    };
    writeLocalJson(FEE_REFS_STORAGE_KEY, savedRefs);
    return this.getStudentFees();
  },

  async getAdmitCard(): Promise<AdmitCardData> {
    await mockDelay(120);
    requireActiveSession();
    touchStudentSession();
    return { ...MOCK_SAMPLE_STUDENT.admitCard };
  },

  async getResult(): Promise<StudentResultData> {
    await mockDelay(120);
    requireActiveSession();
    touchStudentSession();
    return { ...MOCK_SAMPLE_STUDENT.result };
  },

  async getMarksheet(): Promise<MarksheetData> {
    await mockDelay(120);
    requireActiveSession();
    touchStudentSession();
    return { ...MOCK_SAMPLE_STUDENT.marksheet };
  },

  async getStudentNotices(): Promise<StudentNoticeItem[]> {
    await mockDelay(120);
    requireActiveSession();
    touchStudentSession();
    return [...MOCK_SAMPLE_STUDENT.notices];
  },

  async changePassword(input: ChangePasswordInput): Promise<ChangePasswordResult> {
    await mockDelay(200);
    requireActiveSession();
    touchStudentSession();

    const currentPassword =
      typeof input.currentPassword === 'string' ? input.currentPassword : '';
    const newPassword = typeof input.newPassword === 'string' ? input.newPassword : '';

    if (!currentPassword || !newPassword) {
      throw new ApiValidationError('Current and new passwords are required.');
    }
    if (currentPassword !== getMockPassword()) {
      throw new ApiAuthError('Current password is incorrect.');
    }
    if (newPassword.length < 8) {
      throw new ApiValidationError('New password must be at least 8 characters long.');
    }
    if (newPassword === currentPassword) {
      throw new ApiValidationError(
        'New password must be different from the current password.'
      );
    }

    writeLocalJson(PASSWORD_STORAGE_KEY, newPassword);
    return {
      success: true,
      message: 'Password updated successfully.',
    };
  },
};

export async function studentLogin(
  input: StudentLoginInput
): Promise<StudentLoginResult> {
  assertMockMode('studentLogin');
  return mockStudentAdapter.studentLogin(input);
}

export async function studentLogout(): Promise<{ success: boolean }> {
  assertMockMode('studentLogout');
  return mockStudentAdapter.studentLogout();
}

export async function getStudentProfile(): Promise<StudentProfileData> {
  assertMockMode('getStudentProfile');
  return mockStudentAdapter.getStudentProfile();
}

export async function getStudentFees(): Promise<StudentFeesData> {
  assertMockMode('getStudentFees');
  return mockStudentAdapter.getStudentFees();
}

export async function submitFeePaymentReference(
  input: SubmitFeeRefInput
): Promise<StudentFeesData> {
  assertMockMode('submitFeePaymentReference');
  return mockStudentAdapter.submitFeePaymentReference(input);
}

export async function getAdmitCard(): Promise<AdmitCardData> {
  assertMockMode('getAdmitCard');
  return mockStudentAdapter.getAdmitCard();
}

export async function getResult(): Promise<StudentResultData> {
  assertMockMode('getResult');
  return mockStudentAdapter.getResult();
}

export async function getMarksheet(): Promise<MarksheetData> {
  assertMockMode('getMarksheet');
  return mockStudentAdapter.getMarksheet();
}

export async function getStudentNotices(): Promise<StudentNoticeItem[]> {
  assertMockMode('getStudentNotices');
  return mockStudentAdapter.getStudentNotices();
}

export async function changePassword(
  input: ChangePasswordInput
): Promise<ChangePasswordResult> {
  assertMockMode('changePassword');
  return mockStudentAdapter.changePassword(input);
}

/**
 * Exposes sample login hint ONLY when VITE_API_MODE=mock so reviewers can test the UI shell.
 */
export function getMockDemoLoginHint(): { admissionNo: string } | null {
  if (String(import.meta.env?.VITE_API_MODE ?? 'mock').toLowerCase() === 'rest') {
    return null;
  }
  return { admissionNo: MOCK_SAMPLE_STUDENT.admissionNo };
}
