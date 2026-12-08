const TOAST_EVENT = 'gbss:erp-login-unconfigured';

/**
 * Resolves the single external ERP login URL from VITE_ERP_LOGIN_URL.
 * Defaults to "#" when unset or invalid (never hardcodes a domain).
 */
export function getErpLoginUrl(): string {
  const raw = String(import.meta.env?.VITE_ERP_LOGIN_URL ?? '').trim();
  if (!raw || raw === '#') return '#';

  // Allow relative paths (e.g. /erp/login) except protocol-relative //
  if (raw.startsWith('/') && !raw.startsWith('//')) {
    return raw;
  }

  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '#';
  }
  return '#';
}

export function isErpLoginConfigured(): boolean {
  return getErpLoginUrl() !== '#';
}

export function isErpLoginPath(path: string | undefined): boolean {
  if (!path) return false;
  const clean = path.split('#')[0].split('?')[0].replace(/\/+$/, '');
  return clean === '/staff-login' || clean === '/teacher-login';
}

export function notifyErpLoginNotConfigured(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(TOAST_EVENT));
}

export function subscribeErpLoginToast(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(TOAST_EVENT, listener);
  return () => window.removeEventListener(TOAST_EVENT, listener);
}
