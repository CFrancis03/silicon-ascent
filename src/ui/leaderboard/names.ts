// Display-name rules (docs/specs/leaderboard.md §7). The rules themselves live in server/src/names.ts, a pure,
// dependency-free module shared with the server, so the client's instant feedback and the server's authoritative
// check can never drift apart. This file only turns the server's reasons into sentences for the UI.
import { checkName as serverCheckName, nameMax, nameMin, normalizeName } from '../../../server/src/names';
import type { NameError } from '../../../server/src/names';

export { normalizeName };
export const NAME_MIN = nameMin;
export const NAME_MAX = nameMax;

function reasonText(reason: NameError, name: string): string {
  switch (reason) {
    case 'length':
      return name.length < NAME_MIN ? `Use at least ${String(NAME_MIN)} characters.` : `Use at most ${String(NAME_MAX)} characters.`;
    case 'chars':
      return 'Use only letters A-Z, digits, spaces, and _ . -';
    case 'reserved':
      return 'That name is reserved.';
    case 'profanity':
      return 'That name is not allowed.';
  }
}

/** Why the name is not acceptable, or null. */
export function nameProblem(raw: string): string | null {
  const c = serverCheckName(raw);
  return c.ok ? null : reasonText(c.reason, normalizeName(raw));
}

export type NameCheck = { ok: true; name: string } | { ok: false; error: string };

export function checkName(raw: string): NameCheck {
  const c = serverCheckName(raw);
  return c.ok ? { ok: true, name: c.name } : { ok: false, error: reasonText(c.reason, normalizeName(raw)) };
}
