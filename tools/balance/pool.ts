// Runs jobs across worker_threads (or in-process for workers = 1). Jobs are handed out one at a time to
// whichever worker is free; results are stored by job index, so the output order (and every number derived
// from it) is independent of the worker count and of scheduling.
import { Worker } from 'node:worker_threads';
import { playGame } from './runner';
import type { RunJob, RunRecord } from './types';

export interface JobMessage {
  index: number;
  job: RunJob;
}

export interface ResultMessage {
  index: number;
  record: RunRecord | null;
  error: string | null;
}

export type ProgressFn = (done: number, total: number) => void;

export function runJobsInProcess(jobs: readonly RunJob[], onProgress?: ProgressFn): RunRecord[] {
  const out: RunRecord[] = [];
  for (const job of jobs) {
    out.push(playGame(job));
    onProgress?.(out.length, jobs.length);
  }
  return out;
}

export async function runJobs(jobs: readonly RunJob[], workers: number, onProgress?: ProgressFn): Promise<RunRecord[]> {
  const n = Math.min(workers, jobs.length);
  if (n <= 1) return runJobsInProcess(jobs, onProgress);

  return new Promise<RunRecord[]>((resolve, reject) => {
    const results = new Array<RunRecord | undefined>(jobs.length);
    const pool: Worker[] = [];
    let next = 0;
    let done = 0;
    let settled = false;

    const settle = (err: Error | null): void => {
      if (settled) return;
      settled = true;
      for (const w of pool) void w.terminate();
      if (err) {
        reject(err);
        return;
      }
      const missing = results.findIndex((r) => r === undefined);
      if (missing >= 0) reject(new Error(`internal: job ${missing} has no result`));
      else resolve(results as RunRecord[]);
    };

    const feed = (w: Worker): void => {
      if (next >= jobs.length) return;
      const index = next;
      next += 1;
      const msg: JobMessage = { index, job: jobs[index] as RunJob };
      w.postMessage(msg);
    };

    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./worker.ts', import.meta.url));
      pool.push(w);
      w.on('message', (msg: ResultMessage) => {
        if (msg.error !== null || msg.record === null) {
          settle(new Error(`job ${msg.index} failed in a worker: ${msg.error ?? 'no record'}`));
          return;
        }
        results[msg.index] = msg.record;
        done += 1;
        onProgress?.(done, jobs.length);
        if (done === jobs.length) settle(null);
        else feed(w);
      });
      w.on('error', (err) => settle(err));
      w.on('exit', (code) => {
        if (code !== 0) settle(new Error(`balance worker exited with code ${code}`));
      });
      feed(w);
    }
  });
}
