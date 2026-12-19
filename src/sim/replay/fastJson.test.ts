// The recorder's JSON fast paths must give exactly the JSON results (perf work, reports/perf/sim-perf.md).
import { describe, expect, it } from 'vitest';
import { canonicalEqual, canonicalJson, jsonCopy } from './rules';

class Box {
  constructor(public v: number) {}
}

const VALUES: unknown[] = [
  null,
  true,
  false,
  0,
  -0,
  1.5,
  -3,
  1e21,
  5e-324,
  Number.NaN,
  Number.POSITIVE_INFINITY,
  '',
  'emp-12',
  '\ud800 lone surrogate',
  [],
  [1, 'a', null],
  [1, undefined, 3],
  // eslint-disable-next-line no-sparse-arrays
  [1, , 3],
  {},
  { type: 'setSalary', employeeId: 'emp-3', salary: 41_000 },
  { salary: 41_000, employeeId: 'emp-3', type: 'setSalary' },
  { type: 'assign', employeeId: 'emp-3', assignment: { kind: 'research', discipline: 'data' } },
  { type: 'assign', employeeId: 'emp-3', assignment: { discipline: 'data', kind: 'research' } },
  { a: undefined, b: 1 },
  { b: 1 },
  { b: -0 },
  { b: 0 },
  { 2: 'x', 1: 'y', z: 1 },
  { f: () => 1, b: 1 },
  { s: Symbol('s'), b: 1 },
  { m: new Map([[1, 2]]) },
  { box: new Box(2) },
  { toJSON: () => 'custom' },
  JSON.parse('{"__proto__": {"x": 1}, "b": 1}') as unknown,
  Object.assign(Object.create(null) as object, { b: 1 }),
  { n: Number.NaN },
  { n: null },
  { list: ['a', 'b'] },
  { list: ['b', 'a'] },
  { nested: { deeper: { deepest: [1, { k: 'v' }] } } },
];

function deep(n: number): unknown {
  let v: unknown = 1;
  for (let i = 0; i < n; i++) v = { v };
  return v;
}

describe('jsonCopy', () => {
  it('equals JSON.parse(JSON.stringify(x)), key order included', () => {
    for (const v of [...VALUES, deep(5), deep(40)]) {
      const expected: unknown = JSON.parse(JSON.stringify(v)) as unknown;
      const got = jsonCopy(v);
      expect(JSON.stringify(got)).toBe(JSON.stringify(expected));
      expect(got).toStrictEqual(expected);
      if (typeof expected === 'object' && expected !== null) expect(Object.keys(got as object)).toEqual(Object.keys(expected));
    }
  });

  it('turns -0 into 0 and keeps the copy independent', () => {
    expect(Object.is(jsonCopy(-0), 0)).toBe(true);
    const src = { a: { b: [1, 2] } };
    const out = jsonCopy(src);
    out.a.b.push(3);
    expect(src.a.b).toEqual([1, 2]);
  });

  it('throws as JSON does (cycles, BigInt)', () => {
    const cyc: Record<string, unknown> = {};
    cyc.self = cyc;
    expect(() => jsonCopy(cyc)).toThrow(TypeError);
    expect(() => jsonCopy({ n: BigInt(1) })).toThrow(TypeError);
  });
});

describe('canonicalEqual', () => {
  it('agrees with comparing canonicalJson texts for every pair', () => {
    const all = [...VALUES, deep(5), deep(40), undefined];
    for (const a of all) {
      for (const b of all) {
        expect(canonicalEqual(a, b)).toBe(canonicalJson(a) === canonicalJson(b));
      }
    }
  });

  it('throws as canonicalJson does', () => {
    expect(() => canonicalEqual({ n: BigInt(1) }, { n: 1 })).toThrow(TypeError);
  });
});
