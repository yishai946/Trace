import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
  // What a test marked as seen must not reach the next one.
  localStorage.clear();
  sessionStorage.clear();
});
