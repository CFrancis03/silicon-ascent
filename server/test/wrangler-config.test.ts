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

  it('dev uses its own -dev database, queue and dead-letter queue', () => {
    const dev = s.get('dev')!;
    const queues = [...dev.matchAll(/queue = "([a-z-]+)"/g)].map((m) => m[1]!);
    expect(queues.length).toBeGreaterThan(0);
    for (const q of queues) expect(q, q).toMatch(/^silicon-ascent-runs-dev(-dlq)?$/);
    expect(dev).toContain('dead_letter_queue = "silicon-ascent-runs-dev-dlq"');
    expect(dev).toContain('database_name = "silicon-ascent-leaderboard-dev"');
    // Production queue names appear only in the production section.
    for (const env of ['dev', 'loadtest']) expect(s.get(env)!).not.toMatch(/"silicon-ascent-runs(-dlq)?"/);
  });

  it('production is on workers.dev (no custom domain), dev and loadtest opt out, and loadtest carries a never-deploy warning', () => {
    expect(s.get('')!).toMatch(/^workers_dev = true$/m);
    for (const env of ['dev', 'loadtest']) expect(s.get(env)!, env).toMatch(/^workers_dev = false$/m);
    const before = toml.slice(0, toml.indexOf('\n[env.loadtest]'));
    expect(before.slice(-800)).toMatch(/NEVER DEPLOY THE loadtest ENVIRONMENT/);
  });

  it('the loadtest env raises the per-source queued cap through MAX_QUEUED_PER_IP', () => {
    expect(s.get('loadtest')!).toContain(`MAX_QUEUED_PER_IP = "${CONFIG.loadtestMaxQueuedPerIp}"`);
    expect(s.get('')!).not.toContain('MAX_QUEUED_PER_IP');
    expect(s.get('dev')!).not.toContain('MAX_QUEUED_PER_IP');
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
