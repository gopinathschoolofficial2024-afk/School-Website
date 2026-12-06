import type { ApiMode } from './types';

export class ApiNotConnectedError extends Error {
  readonly code = 'API_NOT_CONNECTED';
  constructor(methodName: string) {
    super(
      `REST API is not connected yet (${methodName}). Implement the PHP backend endpoint per docs/API_CONTRACT.md or set VITE_API_MODE=mock.`
    );
    this.name = 'ApiNotConnectedError';
  }
}

export class ApiValidationError extends Error {
  readonly code = 'VALIDATION_ERROR';
  constructor(message: string) {
    super(message);
    this.name = 'ApiValidationError';
  }
}

export class ApiAuthError extends Error {
  readonly code = 'UNAUTHORIZED';
  constructor(message: string) {
    super(message);
    this.name = 'ApiAuthError';
  }
}

export class ApiRateLimitError extends Error {
  readonly code = 'RATE_LIMITED';
  constructor(message: string) {
    super(message);
    this.name = 'ApiRateLimitError';
  }
}

/**
 * Resolves VITE_API_MODE ('mock' default | 'rest').
 */
export function getApiMode(): ApiMode {
  const raw = String(import.meta.env?.VITE_API_MODE ?? 'mock')
    .trim()
    .toLowerCase();
  return raw === 'rest' ? 'rest' : 'mock';
}

export function getRestBaseUrl(): string {
  return String(import.meta.env?.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
}

export function assertMockMode(methodName: string): void {
  if (getApiMode() === 'rest') {
    throw new ApiNotConnectedError(methodName);
  }
}

/**
 * Strips HTML tags, angle brackets, and unsafe control characters from plain text inputs.
 * Zero raw HTML is ever stored or rendered.
 */
export function sanitizeText(value: unknown, maxLength = 300): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Strips non-digits and clamps to 10-digit Indian mobile number.
 */
export function sanitizeMobile(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\D/g, '').slice(-10);
}

/**
 * Strips non-digits and clamps to 6-digit PIN code.
 */
export function sanitizePin(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\D/g, '').slice(0, 6);
}

export function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeLocalJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors gracefully; in-memory store still holds the data.
  }
}

export function readSessionJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeSessionJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors gracefully; in-memory session still works.
  }
}

export function removeSessionKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

/**
 * Tiny mock network delay so loading states and double-click guards are visibly exercised.
 */
export function mockDelay(ms = 160): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
