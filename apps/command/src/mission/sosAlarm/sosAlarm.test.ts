import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installAlarmUnlock, playSosAlarm, readSosSound, writeSosSound } from '.';

const started: number[] = [];

class FakeContext {
  state: 'suspended' | 'running' = 'suspended';
  currentTime = 0;
  destination = {};
  resume = vi.fn(() => {
    this.state = 'running';
    return Promise.resolve();
  });
  createGain() {
    return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} };
  }
  createOscillator() {
    return {
      frequency: { value: 0 },
      connect() {},
      start: (at: number) => started.push(at),
      stop() {},
    };
  }
}

describe('sosAlarm', () => {
  beforeEach(() => {
    started.length = 0;
    vi.stubGlobal('AudioContext', FakeContext);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('makes no sound before the commander has acted on the page, which the browser would block', () => {
    playSosAlarm();
    expect(started).toEqual([]);
  });

  it('plays three short beeps once the first click unlocked the sound', async () => {
    const remove = installAlarmUnlock();
    window.dispatchEvent(new Event('pointerdown'));
    await Promise.resolve();
    playSosAlarm();
    expect(started).toHaveLength(3);
    remove();
  });

  it('tells when a click made the sound possible, and not on later clicks', async () => {
    // A fresh module: no context made yet.
    vi.resetModules();
    const { installAlarmUnlock } = await import('.');
    const onUnlocked = vi.fn();
    const remove = installAlarmUnlock(onUnlocked);
    window.dispatchEvent(new Event('keydown'));
    await Promise.resolve();
    await Promise.resolve();
    expect(onUnlocked).toHaveBeenCalledTimes(1);
    remove();
    const again = vi.fn();
    const removeAgain = installAlarmUnlock(again);
    window.dispatchEvent(new Event('keydown'));
    await Promise.resolve();
    await Promise.resolve();
    expect(again).not.toHaveBeenCalled();
    removeAgain();
  });

  it('keeps the choice of sound, on unless the commander turned it off', () => {
    expect(readSosSound()).toBe(true);
    writeSosSound(false);
    expect(readSosSound()).toBe(false);
    writeSosSound(true);
    expect(readSosSound()).toBe(true);
  });
});
