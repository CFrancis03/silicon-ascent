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

/** Where "Send feedback" opens: the public repo's new-issue page. Override with VITE_FEEDBACK_URL (empty hides the link). */
export const DEFAULT_FEEDBACK_URL = 'https://github.com/CFrancis03/silicon-ascent/issues/new';
/** Longest run summary, so a prefilled issue URL stays well under 2 KB. */
export const RUN_SUMMARY_MAX_CHARS = 1200;

/** Issue-form field ids (see .github/ISSUE_TEMPLATE/feedback.yml). */
export const FEEDBACK_FIELD = { summary: 'run-summary', happened: 'what-happened', expected: 'expected' } as const;

/** The base feedback URL, or '' when hidden. */
export function feedbackBase(): string {
  const env: unknown = import.meta.env['VITE_FEEDBACK_URL'];
  if (env === undefined) return DEFAULT_FEEDBACK_URL;
  const u = safeUrl(clean(env));
  return u.startsWith('https:') ? u : '';
}

/** Prefilled new-issue link. `title` has no names; `summary` is only sent from inside a game. */
export function feedbackUrl(summary?: string, title = '[Feedback]'): string {
  const base = feedbackBase();
  if (base === '') return '';
  const q = new URLSearchParams({ template: 'feedback.yml', labels: 'feedback', title });
  if (summary) q.set(FEEDBACK_FIELD.summary, summary);
  return `${base}${base.includes('?') ? '&' : '?'}${q.toString()}`;
}
