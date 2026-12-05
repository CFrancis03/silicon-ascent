// wrangler.toml must agree with src/config.ts for the numbers Cloudflare reads at deploy time.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';

const toml = readFileSync(join(import.meta.dirname, '..', 'wrangler.toml'), 'utf8');

/** Split into sections by environment ('' = top level). */
function sections(): Map<string, string> {
  const out = new Map<string, string>();
  let env = '';
  for (const line of toml.split('\n')) {
    const m = /^\[\[?env\.([a-z]+)[.\]]/.exec(line);
    if (m) env = m[1]!;
    out.set(env, (out.get(env) ?? '') + line + '\n');
  }
  return out;
}

function limit(section: string, name: string): { limit: number; period: number } {
  const re = new RegExp(`name = "${name}"\\s*\\n[^\\n]*\\n\\s*simple = \\{ limit = (\\d+), period = (\\d+) \\}`);
  const m = re.exec(section);
  if (!m) throw new Error(`no ratelimit ${name}`);
  return { limit: Number(m[1]), period: Number(m[2]) };
}

describe('wrangler.toml mirrors config.ts', () => {
  const s = sections();

  it('per-IP rate limits (production and dev)', () => {
    for (const env of ['', 'dev']) {
      expect(limit(s.get(env)!, 'POST_IP_LIMITER'), env).toEqual({ limit: CONFIG.postPerIpPerMin, period: CONFIG.rateLimitPeriodSeconds });
      expect(limit(s.get(env)!, 'GET_IP_LIMITER'), env).toEqual({ limit: CONFIG.getPerIpPerMin, period: CONFIG.rateLimitPeriodSeconds });
    }
  });

  it('raised per-IP limits in the loadtest env', () => {
    expect(limit(s.get('loadtest')!, 'POST_IP_LIMITER').limit).toBe(CONFIG.loadtestPostPerIpPerMin);
    expect(limit(s.get('loadtest')!, 'GET_IP_LIMITER').limit).toBe(CONFIG.loadtestGetPerIpPerMin);
  });

  it('queue consumer settings and CPU limit', () => {
    for (const env of ['', 'dev', 'loadtest']) {
      const sec = s.get(env)!;
      expect(sec, env).toContain(`max_batch_size = ${CONFIG.consumerBatchSize}`);
      expect(sec, env).toContain(`max_concurrency = ${CONFIG.consumerConcurrency}`);
      expect(sec, env).toContain(`max_retries = ${CONFIG.maxRetries}`);
      expect(sec, env).toMatch(/dead_letter_queue = "[a-z-]+-dlq"/);
    }
    expect(toml).toContain(`cpu_ms = ${CONFIG.cpuLimitMs}`);
  });

  it('every environment binds DB, RUNS_QUEUE and both limiters', () => {
    for (const env of ['', 'dev', 'loadtest']) {
      const sec = s.get(env)!;
      for (const b of ['binding = "DB"', 'binding = "RUNS_QUEUE"', 'name = "POST_IP_LIMITER"', 'name = "GET_IP_LIMITER"', 'ALLOWED_ORIGINS']) {
        expect(sec, `${env}: ${b}`).toContain(b);
      }
    }
  });
});
