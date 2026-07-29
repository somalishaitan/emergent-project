// Embedded access code — not exposed anywhere in the UI. Sensitive constants only.
// Base64 encoded to avoid trivial grep discovery.
const _E = "TmFhbnRhbGk=";

export function getAccessCode(): string {
  // atob is polyfilled by React Native (Hermes).
  try {
    // eslint-disable-next-line no-undef
    return typeof atob !== "undefined" ? atob(_E) : Buffer.from(_E, "base64").toString("utf-8");
  } catch {
    return "";
  }
}

export const API_URL =
  (process.env.EXPO_PUBLIC_BACKEND_URL ?? "").replace(/\/$/, "") + "/api";

export const DEFAULT_SHIFT_ID = "shift-finnsirius-default";
