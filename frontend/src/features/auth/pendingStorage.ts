export interface PendingApproval {
  pendingToken: string;
  requestId: string;
  deviceName: string;
  expiresAt: string;
}

const PENDING_KEY = 'roma_pending_approval';

/** Pending approval lives in sessionStorage so a refresh keeps polling this tab. */
export function savePendingApproval(pending: PendingApproval): void {
  try {
    window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    // Storage unavailable: polling still works until this page is closed.
  }
}

export function readPendingApproval(): PendingApproval | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<PendingApproval>;
    if (
      typeof parsed.pendingToken !== 'string' ||
      typeof parsed.requestId !== 'string' ||
      typeof parsed.deviceName !== 'string' ||
      typeof parsed.expiresAt !== 'string'
    ) {
      return null;
    }
    return {
      pendingToken: parsed.pendingToken,
      requestId: parsed.requestId,
      deviceName: parsed.deviceName,
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

export function clearPendingApproval(): void {
  try {
    window.sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // Ignore storage errors.
  }
}
