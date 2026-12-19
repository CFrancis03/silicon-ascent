import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { usePrefs } from './prefs';

// M32: unit tests assert on the full screens; the Simple view has its own tests.
beforeEach(() => {
  usePrefs.setState({ view: 'detailed' });
});

afterEach(() => {
  cleanup();
});

// jsdom has no canvas: make the share card's getContext a quiet no-op instead of a "not implemented" log.
if (typeof HTMLCanvasElement !== 'undefined') {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, value: () => null });
  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', { configurable: true, value: (cb: BlobCallback) => cb(null) });
}
