// Response helpers and CORS (§8.4).

export function allowedOrigins(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0),
  );
}

/**
 * CORS headers for a request. `Access-Control-Allow-Origin` echoes the origin only on an exact
 * allow-list match; no credentials. `Vary: Origin` always, so caches never mix origins.
 */
export function corsHeaders(origin: string | null, allowed: Set<string>): Record<string, string> {
  const h: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Content-Encoding',
    'Access-Control-Max-Age': '86400',
  };
  if (origin !== null && allowed.has(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

export function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

export type ErrorCode =
  | 'bad_json'
  | 'bad_shape'
  | 'bad_query'
  | 'bad_name'
  | 'bad_encoding'
  | 'origin_forbidden'
  | 'duplicate_log'
  | 'too_large'
  | 'ineligible'
  | 'unknown_version'
  | 'season_closed'
  | 'unknown_season'
  | 'rate_limited'
  | 'queue_full'
  | 'not_found'
  | 'method_not_allowed'
  | 'internal';

export function error(status: number, code: ErrorCode, message: string, headers: Record<string, string> = {}): Response {
  return json(status, { error: { code, message } }, headers);
}

/** Copy a response, adding headers (Response headers can be immutable, e.g. from the Cache API). */
export function withHeaders(res: Response, headers: Record<string, string>): Response {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(headers)) out.headers.set(k, v);
  return out;
}
