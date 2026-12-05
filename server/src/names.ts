// Display-name rules (docs/specs/leaderboard.md §7). Pure and dependency-free so the UI can import it
// for instant feedback; the server's check is authoritative.

export const nameMin = 3;
export const nameMax = 20;

const ALLOWED = /^[A-Za-z0-9 _.-]+$/;
/** Compared after `squash` (lowercase, leetspeak digits as letters, separators and other non-letters dropped). */
const RESERVED = new Set(['admin', 'moderator', 'siliconascent', 'system']);
/** Separators a name may contain (the allowed non-alphanumerics); tokens are split on any run of them. */
const SEPARATORS = /[ _.-]+/;

/** Matched anywhere in the squashed (lowercased, de-leeted, letters-only) name. Severe slurs only. */
const SUBSTRING_TERMS = ['nigger', 'nigga', 'faggot', 'kike', 'wetback', 'raghead'];

/**
 * Matched only when a whole whitespace token (de-leeted, letters-only) equals the term. Whole tokens
 * avoid the Scunthorpe problem. Extend as moderation needs; keep it lowercase ASCII.
 */
const TOKEN_TERMS = new Set([
  'cunt', 'fuck', 'fucker', 'fucking', 'shit', 'bitch', 'whore', 'slut', 'retard', 'retarded',
  'nazi', 'hitler', 'rape', 'rapist', 'chink', 'spic', 'gook', 'tranny', 'dyke', 'fag', 'cock',
  'dick', 'pussy', 'twat', 'wanker', 'kkk',
]);

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

/** Lowercase, map leetspeak (0→o 1→i 3→e 4→a 5→s 7→t @→a $→s), then keep letters only. */
function squash(s: string): string {
  let out = '';
  for (const ch of s.toLowerCase()) out += LEET[ch] ?? ch;
  return out.replace(/[^a-z]/g, '');
}

/** NFC-normalise, trim, collapse internal runs of whitespace. */
export function normalizeName(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

export type NameError = 'length' | 'chars' | 'reserved' | 'profanity';

/** Returns the normalised name, or the reason it is rejected. */
export function checkName(raw: string): { ok: true; name: string } | { ok: false; reason: NameError } {
  const name = normalizeName(raw);
  if (name.length < nameMin || name.length > nameMax) return { ok: false, reason: 'length' };
  if (!ALLOWED.test(name)) return { ok: false, reason: 'chars' };
  // `Adm1n`, `a.d.m.i.n`, `Silicon_Ascent` and `5y5tem` are all reserved.
  const squashed = squash(name);
  if (RESERVED.has(squashed)) return { ok: false, reason: 'reserved' };
  if (SUBSTRING_TERMS.some((t) => squashed.includes(t))) return { ok: false, reason: 'profanity' };
  // Whole-token terms, normalised the same way: tokens split on spaces and on every separator, each space token
  // squashed (catches `f.u.c.k`), and the whole name squashed (catches `f u c k`).
  const candidates = [squashed, ...name.split(' ').map(squash), ...name.split(SEPARATORS).map(squash)];
  if (candidates.some((tok) => TOKEN_TERMS.has(tok))) return { ok: false, reason: 'profanity' };
  return { ok: true, name };
}
