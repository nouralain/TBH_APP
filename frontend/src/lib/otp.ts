// Remembers when the last OTP was sent (per email) so the countdown survives a page reload.
// Matches OTP_TTL_SECONDS in the backend's auth.services.js.
export const OTP_TTL_SECONDS = 120;

const key = (email: string) => `tbh.otpSentAt:${email}`;

export const markOtpSent = (email: string) => {
  try {
    sessionStorage.setItem(key(email), String(Date.now()));
  } catch {}
};

/** Seconds left before the current code expires (0 when unknown or expired). */
export const otpSecondsLeft = (email: string) => {
  try {
    const sentAt = Number(sessionStorage.getItem(key(email)));
    if (!sentAt) return 0;
    return Math.max(0, OTP_TTL_SECONDS - Math.floor((Date.now() - sentAt) / 1000));
  } catch {
    return 0;
  }
};

/* password reset: only the "ask again" cooldown (RESET_COOLDOWN_SECONDS in auth.services.js) */
export const RESET_COOLDOWN_SECONDS = 60;

const resetKey = (email: string) => `tbh.resetSentAt:${email}`;

export const markResetSent = (email: string) => {
  try {
    sessionStorage.setItem(resetKey(email), String(Date.now()));
  } catch {}
};

export const resetCooldownLeft = (email: string) => {
  try {
    const sentAt = Number(sessionStorage.getItem(resetKey(email)));
    if (!sentAt) return 0;
    return Math.max(0, RESET_COOLDOWN_SECONDS - Math.floor((Date.now() - sentAt) / 1000));
  } catch {
    return 0;
  }
};

export const clearOtp = (email: string) => {
  try {
    sessionStorage.removeItem(key(email));
  } catch {}
};
