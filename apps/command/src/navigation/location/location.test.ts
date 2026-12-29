import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { goBack, navigate, openScreen, resetLocation } from '.';

const address = () => `${window.location.pathname}${window.location.search}`;

describe('location', () => {
  it('adds an entry for another path and replaces it for the same one', () => {
    const entries = window.history.length;
    navigate('/a?x=1');
    navigate('/a?x=2');
    expect(window.history.length).toBe(entries + 1);
    expect(address()).toBe('/a?x=2');
  });

  it('opens a screen as it was left, and forgets that on reset', () => {
    navigate('/a?x=1');
    navigate('/b');
    openScreen('/a');
    expect(address()).toBe('/a?x=1');
    resetLocation();
    openScreen('/a');
    expect(address()).toBe('/a');
  });

  it('goes back to the entry under the screen', async () => {
    navigate('/a');
    navigate('/b');
    goBack('/');
    await waitFor(() => expect(address()).toBe('/a'));
  });

  it('replaces a screen the tab started on with the fallback, so back does not return to it', () => {
    window.history.replaceState(null, '', '/notifications');
    const entries = window.history.length;
    goBack('/a');
    expect(address()).toBe('/a');
    expect(window.history.length).toBe(entries);
  });
});
