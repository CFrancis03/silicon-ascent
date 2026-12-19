import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
});

// jsdom has no canvas: make the share card's getContext a quiet no-op instead of a "not implemented" log.
if (typeof HTMLCanvasElement !== 'undefined') {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, value: () => null });
  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', { configurable: true, value: (cb: BlobCallback) => cb(null) });
}
