import type {
  AchievementRecord,
  AttendanceResponse,
  CertificateRequestItem,
  EnquiryPayload,
  FeesResponse,
  NoticeItem,
  PortalRole,
  ResultsResponse,
  StudentProfile,
  TimetableResponse,
} from '../types/school';

export interface ErpAchievementsResponse {
  connected: boolean;
  sessions: string[];
  items: AchievementRecord[];
}

export interface VerifyStudentInput {
  role: PortalRole;
  admissionNo: string;
  dob: string;
  mobile: string;
}

export interface VerifyStudentResult {
  verified: boolean;
  verificationToken?: string;
  maskedMobile?: string;
  studentSummary?: {
    admissionNo: string;
    name: string;
    className: string;
  };
  message: string;
  erpConnected: boolean;
}

export interface ErpNoticesResponse {
  connected: boolean;
  notices: NoticeItem[];
}

export interface EnquirySubmitResponse {
  success: boolean;
  referenceId: string;
  syncedToErp: boolean;
  message: string;
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg =
      typeof payload?.error === 'string'
        ? payload.error
        : typeof payload?.message === 'string'
        ? payload.message
        : `Request failed (${response.status})`;
    const error = new Error(errMsg) as Error & { status?: number; code?: string };
    error.status = response.status;
    error.code = payload?.code;
    throw error;
  }

  return payload as T;
}

/**
 * Typed ERP API Service Layer
 * Proxies through the Express backend (/api/erp/* and /api/portal/*) so that
 * ERP_API_BASE_URL and ERP_API_KEY remain strictly on the server.
 * When ERP is not yet connected, endpoints return clean empty states (never mock data).
 */
export const erpService = {
  async verifyStudent(input: VerifyStudentInput): Promise<VerifyStudentResult> {
    return apiRequest<VerifyStudentResult>('/api/portal/verify-student', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async getProfile(admissionNo: string, token: string): Promise<{ connected: boolean; profile: StudentProfile | null }> {
    return apiRequest<{ connected: boolean; profile: StudentProfile | null }>(
      `/api/erp/student/${encodeURIComponent(admissionNo)}/profile`,
      { method: 'GET' },
      token
    );
  },

  async getAttendance(
    admissionNo: string,
    month: string,
    token: string
  ): Promise<AttendanceResponse> {
    return apiRequest<AttendanceResponse>(
      `/api/erp/student/${encodeURIComponent(admissionNo)}/attendance?month=${encodeURIComponent(month)}`,
      { method: 'GET' },
      token
    );
  },

  async getResults(admissionNo: string, token: string): Promise<ResultsResponse> {
    return apiRequest<ResultsResponse>(
      `/api/erp/student/${encodeURIComponent(admissionNo)}/results`,
      { method: 'GET' },
      token
    );
  },

  async getFees(admissionNo: string, token: string): Promise<FeesResponse> {
    return apiRequest<FeesResponse>(
      `/api/erp/student/${encodeURIComponent(admissionNo)}/fees`,
      { method: 'GET' },
      token
    );
  },

  async getNotices(): Promise<ErpNoticesResponse> {
    return apiRequest<ErpNoticesResponse>('/api/erp/notices', { method: 'GET' });
  },

  async getAchievements(session?: string): Promise<ErpAchievementsResponse> {
    const query = session ? `?session=${encodeURIComponent(session)}` : '';
    return apiRequest<ErpAchievementsResponse>(`/api/erp/achievements${query}`, { method: 'GET' });
  },

  async getTimetable(admissionNo: string, token: string): Promise<TimetableResponse> {
    return apiRequest<TimetableResponse>(
      `/api/erp/student/${encodeURIComponent(admissionNo)}/timetable`,
      { method: 'GET' },
      token
    );
  },

  async submitEnquiry(payload: EnquiryPayload): Promise<EnquirySubmitResponse> {
    return apiRequest<EnquirySubmitResponse>('/api/enquiries', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getCertificates(
    admissionNo: string,
    token: string
  ): Promise<{ items: CertificateRequestItem[] }> {
    return apiRequest<{ items: CertificateRequestItem[] }>(
      `/api/erp/student/${encodeURIComponent(admissionNo)}/certificates`,
      { method: 'GET' },
      token
    );
  },

  async requestCertificate(
    admissionNo: string,
    type: 'TC' | 'Bonafide',
    reason: string,
    token: string
  ): Promise<{ item: CertificateRequestItem; syncedToErp: boolean }> {
    return apiRequest<{ item: CertificateRequestItem; syncedToErp: boolean }>(
      `/api/erp/student/${encodeURIComponent(admissionNo)}/certificates`,
      {
        method: 'POST',
        body: JSON.stringify({ type, reason }),
      },
      token
    );
  },
};
