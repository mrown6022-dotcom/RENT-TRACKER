/**
 * Stable, non-sensitive device identifier for the device-approval workflow.
 * Stored in localStorage so the owner only approves a browser once.
 * This is NOT a credential - authentication still requires the owner password.
 */
const DEVICE_ID_KEY = 'roma_device_id';
const DEVICE_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

let memoryDeviceId: string | null = null;

function generateDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function readStoredDeviceId(): string | null {
  try {
    return window.localStorage.getItem(DEVICE_ID_KEY);
  } catch {
    return memoryDeviceId;
  }
}

function storeDeviceId(id: string): void {
  memoryDeviceId = id;
  try {
    window.localStorage.setItem(DEVICE_ID_KEY, id);
  } catch {
    // Private mode / blocked storage: fall back to the in-memory id for this tab.
  }
}

export function getDeviceId(): string {
  const existing = readStoredDeviceId();
  if (existing && DEVICE_ID_PATTERN.test(existing)) {
    return existing;
  }
  const created = generateDeviceId();
  storeDeviceId(created);
  return created;
}

/** Human-readable device label derived from the browser user agent. */
export function describeDevice(userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent): string {
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /OPR\//.test(userAgent)
      ? 'Opera'
      : /Chrome\//.test(userAgent)
        ? 'Chrome'
        : /Firefox\//.test(userAgent)
          ? 'Firefox'
          : /Safari\//.test(userAgent)
            ? 'Safari'
            : 'Browser';

  const os = /Windows NT/.test(userAgent)
    ? 'Windows'
    : /Android/.test(userAgent)
      ? 'Android'
      : /iPhone|iPad|iPod/.test(userAgent)
        ? 'iOS'
        : /Mac OS X/.test(userAgent)
          ? 'macOS'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : 'Unknown OS';

  const formFactor = /iPad|Tablet/.test(userAgent)
    ? 'Tablet'
    : /Android|iPhone|iPod/.test(userAgent)
      ? 'Phone'
      : 'Desktop';

  return `${browser} on ${os} (${formFactor})`.slice(0, 80);
}

export function getDeviceIdentity(): { id: string; name: string } {
  return { id: getDeviceId(), name: describeDevice() };
}
