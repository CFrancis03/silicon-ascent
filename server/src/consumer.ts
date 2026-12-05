// Queue consumer: async verification (§8.2). Status flow queued → verifying → verified | rejected.
import { gunzipLimited } from './body';
import { CONFIG } from './config';
import { base64ToBytes } from './crypto';
import { markRejected, markVerified, markVerifying } from './db';
import type { Env, QueueMessageBody } from './env';
import { safeParse } from './json';
import { validateSubmission, type Claim } from './schema';
import type { VerifyFn, VerifyResult } from './verify';

export type Disposition = 'ack' | 'retry';

/** §4 "the score matches": total, outcome key and end tick all equal the replay. */
export function matchesClaim(v: Extract<VerifyResult, { ok: true }>, claim: Claim): boolean {
  return v.score === claim.total && v.outcome === claim.outcome && v.endTick === claim.endTick;
}

/**
 * Process one queue message. Deterministic outcomes (verified, replay_*, score_mismatch) are final
 * and acked. Unexpected exceptions are retried until `attempts > maxRetries`, then rejected
 * `internal`, so a poison message never loops and never surfaces as a 5xx.
 */
export async function processMessage(
  msg: { body: QueueMessageBody; attempts: number },
  env: Env,
  deps: { verify: VerifyFn; now: () => number },
): Promise<Disposition> {
  const { runId } = msg.body;
  if (!(await markVerifying(env.DB, runId))) return 'ack'; // already final, or unknown: idempotent skip

  try {
    const text = new TextDecoder().decode(await gunzipLimited(base64ToBytes(msg.body.body), CONFIG.maxBodyBytes));
    const shape = validateSubmission(safeParse(text));
    if (!shape.ok) {
      // POST /runs validated this body already; reaching here means the message was corrupted.
      await markRejected(env.DB, runId, 'internal');
      return 'ack';
    }
    const result = await deps.verify(shape.value);
    if (!result.ok) {
      await markRejected(env.DB, runId, result.code);
    } else if (!matchesClaim(result, shape.value.claim)) {
      await markRejected(env.DB, runId, 'score_mismatch');
    } else {
      await markVerified(env.DB, runId, {
        total: result.score,
        endTick: result.endTick,
        outcome: result.outcome,
        breakdown: JSON.stringify(result.breakdown),
        verifiedAt: deps.now(),
      });
    }
    return 'ack';
  } catch (e) {
    if (msg.attempts > CONFIG.maxRetries) {
      await markRejected(env.DB, runId, 'internal');
      return 'ack';
    }
    console.error('verify failed, will retry', runId, e);
    return 'retry';
  }
}

/** Dead-letter queue: anything that lands here (e.g. repeated CPU-limit kills) is rejected `internal`. */
export async function processDeadLetter(msg: { body: QueueMessageBody }, env: Env): Promise<void> {
  await markRejected(env.DB, msg.body.runId, 'internal');
}
