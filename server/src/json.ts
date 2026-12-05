// Safe JSON parsing and canonical serialisation for untrusted request bodies.

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export class ForbiddenKeyError extends Error {}

/** JSON.parse with a reviver that rejects prototype-pollution keys (§8.1). */
export function safeParse(text: string): unknown {
  return JSON.parse(text, function (key: string, value: unknown) {
    if (FORBIDDEN_KEYS.has(key)) throw new ForbiddenKeyError(`forbidden key: ${key}`);
    return value;
  });
}

/** JSON with object keys sorted recursively; arrays keep their order. Used for the dedupe log hash. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}
