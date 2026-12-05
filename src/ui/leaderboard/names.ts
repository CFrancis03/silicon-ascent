// Display-name rules (docs/specs/leaderboard.md §7). The server's check (server/src/names.ts) is authoritative; this
// is a client-side mirror for instant feedback. Keep the normalisation, charset, length, reserved names and the
// two-list filter (severe substrings, whole tokens) in step with the server.

export const NAME_MIN = 3;
export const NAME_MAX = 20;
const CHARSET = /^[A-Za-z0-9 _.-]+$/;
const RESERVED = new Set(['admin', 'moderator', 'silicon ascent', 'system']);

/** Severe terms: rejected anywhere in the normalised name (after leetspeak mapping and stripping non-letters). */
const SUBSTRING_TERMS: readonly string[] = ['fuck', 'shit', 'nigger', 'nigga', 'faggot', 'retard', 'whore', 'rapist'];
/** Whole-token terms: rejected only when a whitespace-separated token equals one (avoids the Scunthorpe problem). */
const TOKEN_TERMS: readonly string[] = ['ass', 'cunt', 'cock', 'dick', 'piss', 'slut', 'tits', 'twat', 'bitch', 'bastard', 'nazi', 'rape', 'fag'];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

/** NFC-normalised, trimmed, internal runs of whitespace collapsed to one space. */
export function normalizeName(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

function letters(s: string): string {
  let out = '';
  for (const ch of s.toLowerCase()) out += LEET[ch] ?? ch;
  return out.replace(/[^a-z]/g, '');
}

/** Why the name is not acceptable, or null. */
export function nameProblem(raw: string): string | null {
  const name = normalizeName(raw);
  if (name.length < NAME_MIN) return `Use at least ${String(NAME_MIN)} characters.`;
  if (name.length > NAME_MAX) return `Use at most ${String(NAME_MAX)} characters.`;
  if (!CHARSET.test(name)) return 'Use only letters A-Z, digits, spaces, and _ . -';
  if (RESERVED.has(name.toLowerCase())) return 'That name is reserved.';
  const flat = letters(name);
  if (SUBSTRING_TERMS.some((t) => flat.includes(t))) return 'That name is not allowed.';
  if (name.split(' ').some((tok) => TOKEN_TERMS.includes(letters(tok)))) return 'That name is not allowed.';
  return null;
}

export type NameCheck = { ok: true; name: string } | { ok: false; error: string };

export function checkName(raw: string): NameCheck {
  const error = nameProblem(raw);
  return error === null ? { ok: true, name: normalizeName(raw) } : { ok: false, error };
}
