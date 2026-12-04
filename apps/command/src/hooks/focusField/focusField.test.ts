import { afterEach, describe, expect, it, vi } from 'vitest';
import { focusField } from '.';

function formWith(html: string): HTMLFormElement {
  const form = document.createElement('form');
  form.innerHTML = html;
  document.body.append(form);
  return form;
}

describe('focusField', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('focuses the first invalid field, after the marks had a tick to render', () => {
    vi.useFakeTimers();
    const form = formWith('<input name="a"><input name="b" aria-invalid="true"><input name="c" aria-invalid="true">');
    focusField(form);
    expect(document.activeElement).toBe(document.body);
    vi.runAllTimers();
    expect(document.activeElement).toBe(form.elements.namedItem('b'));
  });

  it('focuses the field a selector names', () => {
    vi.useFakeTimers();
    const form = formWith('<input name="email"><input name="password">');
    focusField(form, 'input[name="password"]');
    vi.runAllTimers();
    expect(document.activeElement).toBe(form.elements.namedItem('password'));
  });

  it('does nothing without a form or a match', () => {
    vi.useFakeTimers();
    expect(() => focusField(null)).not.toThrow();
    focusField(formWith('<input>'));
    expect(() => vi.runAllTimers()).not.toThrow();
  });
});
