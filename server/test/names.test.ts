// Display-name rules (§7, §13.8).
import { describe, expect, it } from 'vitest';
import { checkName, nameMax, nameMin } from '../src/names';

describe('checkName', () => {
  it('accepts ordinary names, including Scunthorpe-style innocent substrings', () => {
    for (const n of ['Ada', 'Scunthorpe Labs', 'Grace_Hopper', 'R2.D2', 'x-y-z', 'Essex Assembly', 'Cockburn']) {
      expect(checkName(n), n).toMatchObject({ ok: true });
    }
  });

  it(`enforces length ${nameMin}–${nameMax} after normalising`, () => {
    expect(checkName('a')).toEqual({ ok: false, reason: 'length' });
    expect(checkName('  ab  ')).toEqual({ ok: false, reason: 'length' });
    expect(checkName('x'.repeat(nameMax + 1))).toEqual({ ok: false, reason: 'length' });
    expect(checkName('x'.repeat(nameMax))).toMatchObject({ ok: true });
  });

  it('trims and collapses internal whitespace', () => {
    expect(checkName('  Ada    Lovelace  ')).toEqual({ ok: true, name: 'Ada Lovelace' });
  });

  it('allows ASCII letters, digits, space, _ . - only', () => {
    for (const n of ['Ädä', 'аdmin', 'name!', 'tab‮evil', 'emoji 🚀']) {
      expect(checkName(n).ok, n).toBe(false);
    }
  });

  it('rejects reserved names case-insensitively', () => {
    for (const n of ['admin', 'ADMIN', 'Moderator', 'Silicon  Ascent', 'system']) {
      expect(checkName(n), n).toEqual({ ok: false, reason: 'reserved' });
    }
  });

  it('reserved names cannot be dodged with separators or digits-as-letters', () => {
    for (const n of ['Adm1n', 'a.d.m.i.n', 'A_D_M_I_N', 'adm-in', '4dmin', 'M0derat0r', 'Silicon_Ascent', 'S1licon-Ascent', 'silicon.ascent', '5y5tem', 'Sys tem']) {
      expect(checkName(n), n).toEqual({ ok: false, reason: 'reserved' });
    }
    for (const n of ['Administrator', 'Systems Inc', 'Silicon Valley']) expect(checkName(n), n).toMatchObject({ ok: true });
  });

  it('whole-token profanity is normalised the same way (separators, digits-as-letters)', () => {
    for (const n of ['f.u.c.k', 'F_U_C_K', 'Big_Cunt', 'cunt-face', 'big.sh1t', 'f u c k', 'c0ck']) {
      expect(checkName(n), n).toEqual({ ok: false, reason: 'profanity' });
    }
    for (const n of ['Scunthorpe Labs', 'Cockburn', 'Dickens Co', 'Sussex.Shipping', 'Grace_Hopper']) {
      expect(checkName(n), n).toMatchObject({ ok: true });
    }
  });

  it('rejects a leetspeak slur (substring list) and whole-token profanity', () => {
    expect(checkName('N1gg3r')).toEqual({ ok: false, reason: 'profanity' });
    expect(checkName('xxN1GG3Rxx')).toEqual({ ok: false, reason: 'profanity' });
    expect(checkName('f4gg0t team')).toEqual({ ok: false, reason: 'profanity' });
    expect(checkName('Big Cunt')).toEqual({ ok: false, reason: 'profanity' });
    expect(checkName('sh1t')).toEqual({ ok: false, reason: 'profanity' });
  });
});
