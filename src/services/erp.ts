import type {
  AchievementRecord,
  AdmissionApplicationPayload,
  AdmissionApplicationRecord,
  AdmissionDocumentRecord,
  AdmissionDocumentType,
  AdmissionFeeStructureResponse,
  AdmissionReceiptData,
  AttendanceResponse,
  CertificateRequestItem,
  EnquiryPayload,
  FeePaymentReceiptData,
  FeesResponse,
  NoticeItem,
  OpenClassesResponse,
  PortalRole,
  PublicReceiptVerifyResult,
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

export interface AdmissionCaptchaChallenge {
  captchaId: string;
  svgDataUri: string;
  accessiblePrompt: string;
}

export interface AdmissionOtpSendResponse {
  sent: boolean;
  challengeId: string;
  maskedMobile: string;
  expiresInSeconds: number;
}

export interface AdmissionOtpVerifyResponse {
  verified: boolean;
  otpToken: string;
}

export interface AdmissionSubmitResponse {
  success: boolean;
  applicationNo: string;
  accessToken: string;
  syncedToErp: boolean;
  application: AdmissionApplicationRecord;
}

export interface CreateAdmissionPaymentResponse {
  connected: boolean;
  mode: 'Online' | 'School Office';
  paymentStatus: 'Pending' | 'Paid' | 'Failed' | 'Refunded';
  provider?: string;
  gatewayConfigured: boolean;
  keyId?: string;
  orderId?: string;
  amountPaise?: number;
  currency?: string;
  officeReference?: string;
  message: string;
  application: AdmissionApplicationRecord;
}

export interface VerifyAdmissionPaymentInput {
  applicationNo: string;
  accessToken: string;
  gatewayOrderId: string;
  gatewayPaymentId: string;
  gatewaySignature: string;
}

export interface VerifyAdmissionPaymentResponse {
  verified: boolean;
  paymentStatus: 'Pending' | 'Paid' | 'Failed' | 'Refunded';
  receiptNo: string | null;
  message: string;
  application: AdmissionApplicationRecord;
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

function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Typed ERP API Service Layer
 * Proxies through the Express backend (/api/erp/* and /api/portal/*) so that
 * ERP_API_BASE_URL, ERP_API_KEY, and Payment Gateway secrets remain strictly on the server.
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

  // ---------------- ONLINE NEW ADMISSION ERP SERVICE METHODS ----------------
  async getAdmissionCaptcha(): Promise<AdmissionCaptchaChallenge> {
    return apiRequest<AdmissionCaptchaChallenge>('/api/admission/captcha', { method: 'GET' });
  },

  async sendAdmissionOtp(
    mobile: string,
    purpose: 'apply' | 'track',
    applicationNo?: string
  ): Promise<AdmissionOtpSendResponse> {
    return apiRequest<AdmissionOtpSendResponse>('/api/admission/send-otp', {
      method: 'POST',
      body: JSON.stringify({ mobile, purpose, applicationNo }),
    });
  },

  async verifyAdmissionOtp(
    challengeId: string,
    otp: string
  ): Promise<AdmissionOtpVerifyResponse> {
    return apiRequest<AdmissionOtpVerifyResponse>('/api/admission/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ challengeId, otp }),
    });
  },

  async getOpenClasses(): Promise<OpenClassesResponse> {
    return apiRequest<OpenClassesResponse>('/api/erp/admissions/open-classes', { method: 'GET' });
  },

  async getFeeStructure(
    session: string,
    className: string,
    stream?: string
  ): Promise<AdmissionFeeStructureResponse> {
    const params = new URLSearchParams({ session, className });
    if (stream) params.set('stream', stream);
    return apiRequest<AdmissionFeeStructureResponse>(
      `/api/erp/admissions/fee-structure?${params.toString()}`,
      { method: 'GET' }
    );
  },

  async uploadDocument(
    file: Blob,
    fileName: string,
    mimeType: string,
    docType: AdmissionDocumentType,
    reuploadContext?: { applicationNo: string; accessToken: string }
  ): Promise<{ document: AdmissionDocumentRecord }> {
    const dataBase64 = await fileToBase64(file);
    return apiRequest<{ document: AdmissionDocumentRecord }>(
      '/api/erp/admissions/documents',
      {
        method: 'POST',
        body: JSON.stringify({
          docType,
          originalName: fileName,
          mimeType,
          dataBase64,
          ...(reuploadContext
            ? {
                applicationNo: reuploadContext.applicationNo,
                accessToken: reuploadContext.accessToken,
              }
            : {}),
        }),
      }
    );
  },

  async submitApplication(payload: AdmissionApplicationPayload): Promise<AdmissionSubmitResponse> {
    return apiRequest<AdmissionSubmitResponse>('/api/erp/admissions/applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getApplicationStatus(
    applicationNo: string,
    mobile: string,
    otpToken: string
  ): Promise<{
    connected: boolean;
    accessToken: string;
    application: AdmissionApplicationRecord;
  }> {
    return apiRequest<{
      connected: boolean;
      accessToken: string;
      application: AdmissionApplicationRecord;
    }>('/api/erp/admissions/status', {
      method: 'POST',
      body: JSON.stringify({ applicationNo, mobile, otpToken }),
    });
  },

  async createPayment(
    applicationNo: string,
    mode: 'Online' | 'School Office',
    accessToken: string
  ): Promise<CreateAdmissionPaymentResponse> {
    return apiRequest<CreateAdmissionPaymentResponse>('/api/erp/admissions/payments/create', {
      method: 'POST',
      body: JSON.stringify({ applicationNo, mode, accessToken }),
    });
  },

  async verifyPayment(
    input: VerifyAdmissionPaymentInput
  ): Promise<VerifyAdmissionPaymentResponse> {
    return apiRequest<VerifyAdmissionPaymentResponse>('/api/erp/admissions/payments/verify', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async getReceipt(
    applicationNo: string,
    receiptType: 'application' | 'fee',
    accessToken: string
  ): Promise<{ receipt: AdmissionReceiptData | FeePaymentReceiptData }> {
    const params = new URLSearchParams({
      applicationNo,
      type: receiptType,
    });
    return apiRequest<{ receipt: AdmissionReceiptData | FeePaymentReceiptData }>(
      `/api/erp/admissions/receipt?${params.toString()}`,
      { method: 'GET' },
      accessToken
    );
  },

  async getPortalAdmissionReceipt(
    admissionNo: string,
    receiptType: 'application' | 'fee',
    portalToken: string
  ): Promise<{ connected: boolean; receipt: AdmissionReceiptData | FeePaymentReceiptData | null }> {
    return apiRequest<{
      connected: boolean;
      receipt: AdmissionReceiptData | FeePaymentReceiptData | null;
    }>(
      `/api/erp/student/${encodeURIComponent(admissionNo)}/admission-receipt?type=${encodeURIComponent(receiptType)}`,
      { method: 'GET' },
      portalToken
    );
  },

  async verifyReceiptPublic(receiptNo: string): Promise<PublicReceiptVerifyResult> {
    return apiRequest<PublicReceiptVerifyResult>(
      `/api/admission/verify-receipt?no=${encodeURIComponent(receiptNo)}`,
      { method: 'GET' }
    );
  },
};

