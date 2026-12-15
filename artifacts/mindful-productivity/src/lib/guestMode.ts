/**
 * Guest mode (App Store guideline 5.1.1(v)): features that are not account-based
 * (breathing, focus timer and sounds, check-ins, journal, tasks, crisis help) can be
 * used without registering. Guest data stays on this device (see guestStore.ts).
 */
export const GUEST_MODE_KEY = "kindease_guest_mode";
export const GUEST_MODE_EVENT = "kindease-guest-mode-changed";

function notify(): void {
  try {
    window.dispatchEvent(new Event(GUEST_MODE_EVENT));
  } catch {
    // ignore
  }
}

export function isGuestModeEnabled(): boolean {
  try {
    return localStorage.getItem(GUEST_MODE_KEY) === "1";
  } catch {
    return false;
  }
}

export function enableGuestMode(): void {
  try {
    localStorage.setItem(GUEST_MODE_KEY, "1");
  } catch {
    // ignore
  }
  notify();
}

export function disableGuestMode(): void {
  try {
    localStorage.removeItem(GUEST_MODE_KEY);
  } catch {
    // ignore
  }
  notify();
}
