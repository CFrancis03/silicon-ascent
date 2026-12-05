// Cloudflare Worker entry point.
import { createApp, defaultDeps } from './app';
import type { Env, QueueMessageBody } from './env';

const app = createApp(defaultDeps);

export default {
  fetch: (req, env, ctx) => app.fetch(req, env, ctx),
  queue: (batch, env) => app.queue(batch, env),
  scheduled: (event, env) => app.scheduled(event, env),
} satisfies ExportedHandler<Env, QueueMessageBody>;
