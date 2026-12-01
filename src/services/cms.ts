import type {
  AchievementRecord,
  ActivityLogEntry,
  CmsBootstrapPayload,
  CmsSectionKey,
  EnquiryStatus,
  NoticeItem,
  StaffRole,
  StaffUserSession,
} from '../types/school';
import {
  compressImageForUpload,
  fileToDataUrl,
  validateUploadFile,
} from '../utils/imageCompress';

let csrfTokenInMemory: string | null = null;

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

async function cmsRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');

  const csrf = csrfTokenInMemory || readCookieValue('gb_staff_csrf');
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

  if (typeof data?.csrfToken === 'string' && data.csrfToken) {
    csrfTokenInMemory = data.csrfToken;
  }

  return data as T;
}

export interface StaffAuthStatus {
  needsBootstrap: boolean;
  emailOtpConfigured: boolean;
  smsOtpConfigured: boolean;
  erpConnected: boolean;
}

export interface StaffLoginResponse {
  requiresOtp?: boolean;
  challengeId?: string;
  maskedDestination?: string;
  user?: StaffUserSession;
  csrfToken?: string;
}

export const cmsService = {
  setCsrfToken(token: string | null) {
    csrfTokenInMemory = token;
  },

  async getAuthStatus(): Promise<StaffAuthStatus> {
    return cmsRequest<StaffAuthStatus>('/api/cms/auth/status', { method: 'GET' });
  },

  async bootstrapSuperAdmin(payload: {
    name: string;
    staffId: string;
    email: string;
    mobile: string;
    password: string;
  }): Promise<{ user: StaffUserSession; csrfToken: string }> {
    return cmsRequest<{ user: StaffUserSession; csrfToken: string }>('/api/cms/auth/bootstrap', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async login(identifier: string, password: string): Promise<StaffLoginResponse> {
    return cmsRequest<StaffLoginResponse>('/api/cms/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
  },

  async verifyLoginOtp(challengeId: string, otp: string): Promise<{ user: StaffUserSession; csrfToken: string }> {
    return cmsRequest<{ user: StaffUserSession; csrfToken: string }>('/api/cms/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ challengeId, otp }),
    });
  },

  async forgotPassword(identifier: string): Promise<{ sent: boolean; challengeId: string; maskedDestination: string }> {
    return cmsRequest<{ sent: boolean; challengeId: string; maskedDestination: string }>(
      '/api/cms/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify({ identifier }),
      }
    );
  },

  async resetPassword(challengeId: string, otp: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    return cmsRequest<{ success: boolean; message: string }>('/api/cms/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ challengeId, otp, newPassword }),
    });
  },

  async getSession(): Promise<{ user: StaffUserSession; csrfToken: string }> {
    return cmsRequest<{ user: StaffUserSession; csrfToken: string }>('/api/cms/auth/me', {
      method: 'GET',
    });
  },

  async heartbeat(): Promise<{ ok: boolean }> {
    return cmsRequest<{ ok: boolean }>('/api/cms/auth/heartbeat', { method: 'POST' });
  },

  async logout(): Promise<void> {
    await cmsRequest('/api/cms/auth/logout', { method: 'POST' }).catch(() => {});
    csrfTokenInMemory = null;
  },

  async getBootstrap(): Promise<CmsBootstrapPayload> {
    return cmsRequest<CmsBootstrapPayload>('/api/cms/bootstrap', { method: 'GET' });
  },

  async saveSection<T>(
    section: string,
    value: T,
    actionLabel = 'SAVE',
    itemTitle = section
  ): Promise<{ success: boolean; section: string; value: T }> {
    return cmsRequest<{ success: boolean; section: string; value: T }>(
      `/api/cms/section/${encodeURIComponent(section)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ value, actionLabel, itemTitle }),
      }
    );
  },

  async moveToTrash(section: CmsSectionKey, itemId: string, title: string) {
    return cmsRequest<{ success: boolean }>('/api/cms/trash', {
      method: 'POST',
      body: JSON.stringify({ section, itemId, title }),
    });
  },

  async restoreFromTrash(trashId: string) {
    return cmsRequest<{ success: boolean; section: string }>(
      `/api/cms/trash/${encodeURIComponent(trashId)}/restore`,
      { method: 'POST' }
    );
  },

  async deleteFromTrashPermanently(trashId: string) {
    return cmsRequest<{ success: boolean }>(
      `/api/cms/trash/${encodeURIComponent(trashId)}`,
      { method: 'DELETE' }
    );
  },

  async uploadFile(file: File, options?: { maxWidth?: number; maxBytes?: number }): Promise<string> {
    const err = validateUploadFile(file);
    if (err) throw new Error(err);

    const processed =
      file.type === 'application/pdf'
        ? file
        : await compressImageForUpload(file, options?.maxWidth ?? 1600, options?.maxBytes ?? 300 * 1024);

    const postErr = validateUploadFile(processed);
    if (postErr) throw new Error(postErr);

    const dataBase64 = await fileToDataUrl(processed);
    const res = await cmsRequest<{ url: string }>('/api/cms/upload', {
      method: 'POST',
      body: JSON.stringify({
        mimeType: processed.type,
        dataBase64,
        filename: processed.name,
      }),
    });
    return res.url;
  },

  async publishErpNotice(notice: NoticeItem) {
    return cmsRequest<{ success: boolean; notices: NoticeItem[] }>('/api/cms/erp/publish-notice', {
      method: 'POST',
      body: JSON.stringify({ notice }),
    });
  },

  async getAchievements(session?: string): Promise<{
    erpConnected: boolean;
    erpSessions: string[];
    erpItems: AchievementRecord[];
    approvedItems: AchievementRecord[];
  }> {
    const q = session ? `?session=${encodeURIComponent(session)}` : '';
    return cmsRequest(`/api/cms/achievements${q}`, { method: 'GET' });
  },

  async saveApprovedAchievements(items: AchievementRecord[]) {
    return cmsRequest<{ success: boolean; approvedItems: AchievementRecord[] }>(
      '/api/cms/achievements',
      {
        method: 'PUT',
        body: JSON.stringify({ items }),
      }
    );
  },

  async updateEnquiryStatus(referenceId: string, status: EnquiryStatus, staffNote?: string) {
    return cmsRequest(`/api/cms/enquiries/${encodeURIComponent(referenceId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, staffNote }),
    });
  },

  async getUsers(): Promise<{ users: StaffUserSession[] }> {
    return cmsRequest('/api/cms/users', { method: 'GET' });
  },

  async createUser(payload: {
    name: string;
    staffId?: string;
    email: string;
    mobile?: string;
    role: StaffRole;
    password: string;
    twoFactorEnabled?: boolean;
  }): Promise<{ user: StaffUserSession }> {
    return cmsRequest('/api/cms/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateUser(
    staffId: string,
    payload: {
      role?: StaffRole;
      active?: boolean;
      twoFactorEnabled?: boolean;
      unlock?: boolean;
      newPassword?: string;
    }
  ): Promise<{ user: StaffUserSession }> {
    return cmsRequest(`/api/cms/users/${encodeURIComponent(staffId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async getActivityLog(): Promise<{ items: ActivityLogEntry[] }> {
    return cmsRequest('/api/cms/activity-log', { method: 'GET' });
  },
};
