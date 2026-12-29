import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { resetLocation } from './navigation/location';

// jsdom has no layout: a virtual list gets a tall view and short rows, so a test sees the rows it renders.
// The view's height is read from clientHeight, a row's from offsetHeight.
Object.defineProperty(Element.prototype, 'clientHeight', {
  configurable: true,
  get(this: Element) {
    return this.hasAttribute('data-virtual-scroll') ? 4000 : 0;
  },
});
Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
  configurable: true,
  get(this: HTMLElement) {
    return this.tagName === 'TR' && this.hasAttribute('data-index') ? 40 : 0;
  },
});
Object.defineProperty(Element.prototype, 'scrollHeight', {
  configurable: true,
  get(this: Element) {
    return this.hasAttribute('data-virtual-scroll') ? 100_000 : 0;
  },
});
// jsdom does not implement scrolling an element from code.
Element.prototype.scrollTo = function (this: Element, options?: ScrollToOptions | number) {
  if (typeof options === 'object') this.scrollTop = options.top ?? this.scrollTop;
};

afterEach(() => {
  cleanup();
  // What a test marked as seen must not reach the next one.
  localStorage.clear();
  sessionStorage.clear();
  resetLocation();
});
