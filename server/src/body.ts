// Bounded body reading and streaming gzip decompression (§8.1). Limits are enforced while streaming,
// so neither a huge upload nor a decompression bomb is ever held in memory.

export class TooLargeError extends Error {}
export class BadEncodingError extends Error {}

/** Read a stream into memory, failing as soon as more than `max` bytes have arrived. */
export async function readLimited(stream: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => undefined);
      throw new TooLargeError(`more than ${max} bytes`);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

function streamOf(bytes: Uint8Array): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

/** Gunzip `gz`, failing with TooLargeError past `maxOut` decompressed bytes, BadEncodingError if not gzip. */
export async function gunzipLimited(gz: Uint8Array, maxOut: number): Promise<Uint8Array> {
  const out = streamOf(gz).pipeThrough(new DecompressionStream('gzip'));
  try {
    return await readLimited(out, maxOut);
  } catch (e) {
    if (e instanceof TooLargeError) throw e;
    throw new BadEncodingError('not valid gzip');
  }
}

/** Gzip bytes (used by tests and the burst script; the client does the same with CompressionStream). */
export async function gzip(data: string | Uint8Array): Promise<Uint8Array> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const out = streamOf(bytes).pipeThrough(new CompressionStream('gzip'));
  return readLimited(out, Number.MAX_SAFE_INTEGER);
}
