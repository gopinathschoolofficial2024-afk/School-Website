import {
  erpService,
  type AdmissionCaptchaChallenge,
  type AdmissionOtpSendResponse,
  type AdmissionOtpVerifyResponse,
  type AdmissionSubmitResponse,
  type CreateAdmissionPaymentResponse,
  type VerifyAdmissionPaymentInput,
  type VerifyAdmissionPaymentResponse,
} from './erp';
import type {
  AdmissionApplicationPayload,
  AdmissionApplicationRecord,
  AdmissionApplicationStatus,
  AdmissionDocumentRecord,
  AdmissionDocumentType,
  AdmissionFeeStructureResponse,
  AdmissionReceiptData,
  FeePaymentReceiptData,
  OpenClassesResponse,
  PublicReceiptVerifyResult,
} from '../types/school';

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

export interface PublicAdmissionClassItem extends AdmissionClassSetting {
  seatsAvailable: number | null;
}

export interface AdmissionRequiredDocSetting {
  id: string;
  titleEn: string;
  titleAs: string;
  mandatory: boolean;
}

export interface AdmissionSettings {
  activeSession: string;
  lastDate: string;
  introEn: string;
  introAs: string;
  classes: AdmissionClassSetting[];
  requiredDocuments: AdmissionRequiredDocSetting[];
  districtSuggestions?: string[];
  updatedAt?: string;
}

export interface PublicAdmissionSettings {
  activeSession: string;
  lastDate: string;
  introEn: string;
  introAs: string;
  erpConnected: boolean;
  classes: PublicAdmissionClassItem[];
  requiredDocuments: AdmissionRequiredDocSetting[];
  districtSuggestions?: string[];
}

export interface DuplicateAttemptAdminRecord {
  id: string;
  attemptedAt: string;
  studentName: string;
  dob: string;
  maskedMobile: string;
  session: string;
  matchedApplicationNo: string;
  source: 'parents_step' | 'review_step' | 'submit';
  ipAddress?: string;
  twinAuthorized?: boolean;
}

export interface TwinOverrideAdminRecord {
  id: string;
  studentName: string;
  dob: string;
  maskedMobile: string;
  session: string;
  primaryApplicationNo: string;
  note: string;
  createdAt: string;
  createdBy: string;
  usedApplicationNo?: string;
}

export interface AdminApplicationsFilter {
  search?: string;
  status?: string;
  className?: string;
  session?: string;
}

export interface AdminApplicationsResponse {
  applications: AdmissionApplicationRecord[];
  counts: Record<string, number>;
  sessions: string[];
  erpConnected: boolean;
}

function readCookieValue(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

async function adminRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');

  const csrf = readCookieValue('gb_staff_csrf');
  if (csrf) {
    headers.set('X-CSRF-Token', csrf);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data?.error === 'string'
        ? data.error
        : typeof data?.message === 'string'
          ? data.message
          : `Request failed (${res.status})`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return data as T;
}

async function publicRequest<T>(url: string): Promise<T> {
  const res = await fetch(url, { method: 'GET' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data?.error === 'string'
        ? data.error
        : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

/**
 * Unified Admission Service Layer
 * Connects to the school website's own server-side admission database and
 * automatically syncs with external ERP endpoints via erpService when configured.
 */
export const admissionService = {
  // ---------------- PUBLIC ADMISSION ENDPOINTS ----------------
  async getPublicSettings(): Promise<PublicAdmissionSettings> {
    return publicRequest<PublicAdmissionSettings>('/api/admission/settings');
  },

  async getOpenClasses(): Promise<OpenClassesResponse> {
    return erpService.getOpenClasses();
  },

  async getFeeStructure(
    session: string,
    className: string,
    stream?: string
  ): Promise<AdmissionFeeStructureResponse> {
    return erpService.getFeeStructure(session, className, stream);
  },

  async getCaptcha(): Promise<AdmissionCaptchaChallenge> {
    return erpService.getAdmissionCaptcha();
  },

  async sendOtp(
    mobile: string,
    purpose: 'apply' | 'track',
    applicationNo?: string
  ): Promise<AdmissionOtpSendResponse> {
    return erpService.sendAdmissionOtp(mobile, purpose, applicationNo);
  },

  async verifyOtp(challengeId: string, otp: string): Promise<AdmissionOtpVerifyResponse> {
    return erpService.verifyAdmissionOtp(challengeId, otp);
  },

  async uploadDocument(
    file: Blob,
    fileName: string,
    mimeType: string,
    docType: AdmissionDocumentType,
    reuploadContext?: { applicationNo: string; accessToken: string }
  ): Promise<{ document: AdmissionDocumentRecord }> {
    return erpService.uploadDocument(file, fileName, mimeType, docType, reuploadContext);
  },

  async submitApplication(payload: AdmissionApplicationPayload): Promise<AdmissionSubmitResponse> {
    return erpService.submitApplication(payload);
  },

  async createPayment(
    applicationNo: string,
    mode: 'Online' | 'School Office',
    accessToken: string
  ): Promise<CreateAdmissionPaymentResponse> {
    return erpService.createPayment(applicationNo, mode, accessToken);
  },

  async verifyPayment(
    input: VerifyAdmissionPaymentInput
  ): Promise<VerifyAdmissionPaymentResponse> {
    return erpService.verifyPayment(input);
  },

  async checkStatus(
    applicationNo: string,
    mobile: string,
    otpToken: string
  ): Promise<{
    connected: boolean;
    accessToken: string;
    application: AdmissionApplicationRecord;
  }> {
    return erpService.getApplicationStatus(applicationNo, mobile, otpToken);
  },

  async getReceipt(
    applicationNo: string,
    receiptType: 'application' | 'fee',
    accessToken: string
  ): Promise<{ receipt: AdmissionReceiptData | FeePaymentReceiptData }> {
    return erpService.getReceipt(applicationNo, receiptType, accessToken);
  },

  async verifyReceipt(receiptNo: string): Promise<PublicReceiptVerifyResult> {
    return erpService.verifyReceiptPublic(receiptNo);
  },

  // ---------------- STAFF ADMIN ENDPOINTS ----------------
  async getAdminSettings(): Promise<{ settings: AdmissionSettings; erpConnected: boolean }> {
    return adminRequest<{ settings: AdmissionSettings; erpConnected: boolean }>(
      '/api/admin/admissions/settings',
      { method: 'GET' }
    );
  },

  async saveAdminSettings(
    settings: Omit<AdmissionSettings, 'updatedAt'>
  ): Promise<{ success: boolean; settings: AdmissionSettings }> {
    return adminRequest<{ success: boolean; settings: AdmissionSettings }>(
      '/api/admin/admissions/settings',
      {
        method: 'PUT',
        body: JSON.stringify(settings),
      }
    );
  },

  async getAdminApplications(
    filters: AdminApplicationsFilter = {}
  ): Promise<AdminApplicationsResponse> {
    const params = new URLSearchParams();
    if (filters.search?.trim()) params.set('search', filters.search.trim());
    if (filters.status && filters.status !== 'All') params.set('status', filters.status);
    if (filters.className && filters.className !== 'All') {
      params.set('className', filters.className);
    }
    if (filters.session && filters.session !== 'All') params.set('session', filters.session);
    const qs = params.toString();
    return adminRequest<AdminApplicationsResponse>(
      `/api/admin/admissions/applications${qs ? `?${qs}` : ''}`,
      { method: 'GET' }
    );
  },

  async getAdminApplication(
    applicationNo: string
  ): Promise<{ application: AdmissionApplicationRecord }> {
    return adminRequest<{ application: AdmissionApplicationRecord }>(
      `/api/admin/admissions/applications/${encodeURIComponent(applicationNo)}`,
      { method: 'GET' }
    );
  },

  async updateApplicationStatus(
    applicationNo: string,
    status: AdmissionApplicationStatus,
    remarks: string
  ): Promise<{ success: boolean; application: AdmissionApplicationRecord }> {
    return adminRequest<{ success: boolean; application: AdmissionApplicationRecord }>(
      `/api/admin/admissions/applications/${encodeURIComponent(applicationNo)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, remarks }),
      }
    );
  },

  async getDuplicateLogs(): Promise<{
    attempts: DuplicateAttemptAdminRecord[];
    twinOverrides: TwinOverrideAdminRecord[];
  }> {
    return adminRequest<{
      attempts: DuplicateAttemptAdminRecord[];
      twinOverrides: TwinOverrideAdminRecord[];
    }>('/api/admin/admissions/duplicates', { method: 'GET' });
  },

  async authorizeTwinException(payload: {
    attemptId?: string;
    primaryApplicationNo: string;
    note?: string;
  }): Promise<{ success: boolean; override: TwinOverrideAdminRecord }> {
    return adminRequest<{ success: boolean; override: TwinOverrideAdminRecord }>(
      '/api/admin/admissions/duplicates/allow-twin',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  async linkTwinApplications(
    applicationNo: string,
    linkedTwinApplicationNo: string,
    twinNote?: string
  ): Promise<{ success: boolean; application: AdmissionApplicationRecord }> {
    return adminRequest<{ success: boolean; application: AdmissionApplicationRecord }>(
      `/api/admin/admissions/applications/${encodeURIComponent(applicationNo)}/link-twin`,
      {
        method: 'POST',
        body: JSON.stringify({ linkedTwinApplicationNo, twinNote }),
      }
    );
  },

  getExportCsvUrl(filters: AdminApplicationsFilter = {}): string {
    const params = new URLSearchParams();
    if (filters.search?.trim()) params.set('search', filters.search.trim());
    if (filters.status && filters.status !== 'All') params.set('status', filters.status);
    if (filters.className && filters.className !== 'All') {
      params.set('className', filters.className);
    }
    if (filters.session && filters.session !== 'All') params.set('session', filters.session);
    const qs = params.toString();
    return `/api/admin/admissions/applications/export.csv${qs ? `?${qs}` : ''}`;
  },
};

export type {
  AdmissionCaptchaChallenge,
  AdmissionOtpSendResponse,
  AdmissionOtpVerifyResponse,
  AdmissionSubmitResponse,
  CreateAdmissionPaymentResponse,
  VerifyAdmissionPaymentInput,
  VerifyAdmissionPaymentResponse,
};
