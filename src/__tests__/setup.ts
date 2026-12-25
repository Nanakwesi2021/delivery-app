import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Waiting longer only costs time when something is missing; 1 second was too short on a busy machine.
configure({ asyncUtilTimeout: 5000 });

// Things a browser has and jsdom does not.
window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as any;
Element.prototype.scrollTo ??= () => undefined;
Element.prototype.scrollIntoView ??= () => undefined;
if (!('BroadcastChannel' in window)) {
  (globalThis as any).BroadcastChannel = class {
    onmessage = null;
    postMessage() {}
    close() {}
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
