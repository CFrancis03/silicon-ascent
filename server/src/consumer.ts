// Queue consumer: async verification (§8.2). Status flow queued → verifying → verified | rejected.
import { gunzipLimited } from './body';
import { CONFIG } from './config';
import { base64ToBytes } from './crypto';
import { markRejected, markVerified, markVerifying } from './db';
import type { Env, QueueMessageBody } from './env';
import { safeParse } from './json';
import { validateJob, type Claim, type Job } from './schema';
import type { VerifyFn, VerifyResult } from './verify';

export type Disposition = 'ack' | 'retry';

/** §4 "the score matches": total, outcome key and end tick all equal the replay. */
export function matchesClaim(v: Extract<VerifyResult, { ok: true }>, claim: Claim): boolean {
  return v.score === claim.total && v.outcome === claim.outcome && v.endTick === claim.endTick;
}

/** Decodes and re-checks the message's job. Deterministic: a bad job is bad on every attempt. */
async function readJob(body: QueueMessageBody): Promise<Job | null> {
  try {
    const text = new TextDecoder().decode(await gunzipLimited(base64ToBytes(body.job), CONFIG.maxBodyBytes));
    const shape = validateJob(safeParse(text));
    if (!shape.ok || shape.value.log.opts.playerId !== body.playerId) return null;
    return shape.value;
  } catch {
    return null;
  }
}

type Outcome = { kind: 'verified'; result: Extract<VerifyResult, { ok: true }> } | { kind: 'rejected'; code: string };

/**
 * Process one queue message.
 *
 * - The verification itself is deterministic, so it is never retried: a reject code, a score mismatch, a corrupt
 *   message or an exception thrown by the sim (a bug, or a log the sim chokes on) is final, the last as `internal`.
 * - Only infrastructure failures (D1 reads/writes) throw out of here and are retried by the queue; after
 *   `maxRetries` they land in the dead-letter queue, which rejects the run `internal`.
 */
export async function processMessage(
  msg: { body: QueueMessageBody; attempts: number },
  env: Env,
  deps: { verify: VerifyFn; now: () => number },
): Promise<Disposition> {
  const { runId } = msg.body;
  try {
    if (!(await markVerifying(env.DB, runId))) return 'ack'; // already final, or unknown: idempotent skip
  } catch (e) {
    return infraRetry(msg, env, runId, e);
  }

  let outcome: Outcome;
  const job = await readJob(msg.body);
  if (job === null) {
    // POST /runs validated this job already; reaching here means the message was corrupted or tampered with.
    outcome = { kind: 'rejected', code: 'internal' };
  } else {
    try {
      const result = await deps.verify(job);
      if (!result.ok) outcome = { kind: 'rejected', code: result.code };
      else if (!matchesClaim(result, job.claim)) outcome = { kind: 'rejected', code: 'score_mismatch' };
      else outcome = { kind: 'verified', result };
    } catch (e) {
      console.error('verify threw; rejecting as internal', runId, e);
      outcome = { kind: 'rejected', code: 'internal' };
    }
  }

  try {
    if (outcome.kind === 'rejected') await markRejected(env.DB, runId, outcome.code);
    else {
      const r = outcome.result;
      await markVerified(env.DB, runId, {
        total: r.score,
        endTick: r.endTick,
        outcome: r.outcome,
        breakdown: JSON.stringify(r.breakdown),
        verifiedAt: deps.now(),
      });
    }
    return 'ack';
  } catch (e) {
    return infraRetry(msg, env, runId, e);
  }
}

/** A D1 failure: retry while attempts remain; past maxRetries try once more to reject, else let the DLQ do it. */
async function infraRetry(msg: { attempts: number }, env: Env, runId: string, e: unknown): Promise<Disposition> {
  console.error('infrastructure error, will retry', runId, e);
  if (msg.attempts <= CONFIG.maxRetries) return 'retry';
  try {
    await markRejected(env.DB, runId, 'internal');
    return 'ack';
  } catch {
    return 'retry'; // the queue moves it to the dead-letter queue
  }
}

/** Dead-letter queue: anything that lands here (repeated infrastructure failures, CPU-limit kills) is rejected `internal`. */
export async function processDeadLetter(msg: { body: QueueMessageBody }, env: Env): Promise<void> {
  await markRejected(env.DB, msg.body.runId, 'internal');
}
