// worker_threads entry: plays the jobs the pool sends and posts each RunRecord back.
import { parentPort } from 'node:worker_threads';
import { playGame } from './runner';
import type { JobMessage, ResultMessage } from './pool';

const port = parentPort;
if (!port) throw new Error('tools/balance/worker.ts must run as a worker thread');

port.on('message', (msg: JobMessage) => {
  let reply: ResultMessage;
  try {
    reply = { index: msg.index, record: playGame(msg.job), error: null };
  } catch (err) {
    reply = { index: msg.index, record: null, error: err instanceof Error ? err.message : String(err) };
  }
  port.postMessage(reply);
});
