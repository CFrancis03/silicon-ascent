// Release settings read from Vite env vars at build time. Both default to empty, and an empty value hides the matching UI.

const clean = (raw: unknown): string => (typeof raw === 'string' ? raw.trim() : '');

/** Only http(s) links are ever rendered (never javascript: or data: URLs, whatever the env says). */
const safeUrl = (raw: string): string => {
  if (raw === '') return '';
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
};

/** Fallback when VITE_SUPPORT_URL is not set: the owner's Buy Me a Coffee page (Q7, 2026-12-18). */
export const DEFAULT_SUPPORT_URL = 'https://buymeacoffee.com/cfrancis03';

/** The tip-jar page, or '' (link hidden). Read per call so tests can stub the env. */
export function supportUrl(): string {
  return safeUrl(clean(import.meta.env['VITE_SUPPORT_URL']) || DEFAULT_SUPPORT_URL);
}

/** Where to ask for data deletion (a mailto: or page link), or '' when not set. */
export function contactUrl(): string {
  const raw = clean(import.meta.env['VITE_CONTACT_URL']);
  if (/^mailto:\S+$/i.test(raw)) return raw;
  return safeUrl(raw);
}
