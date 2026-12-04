const SOUND_KEY = 'trace.command.sosSound';

/** Three short beeps: a pattern that stands out from the notification sounds of a browser, under two seconds. */
const BEEPS = 3;
const BEEP_SECONDS = 0.22;
const GAP_SECONDS = 0.14;
const BEEP_HERTZ = 880;
const VOLUME = 0.25;

let context: AudioContext | null = null;

/** Whether the commander wants the SOS to sound. It is on unless they turned it off. */
export function readSosSound(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function writeSosSound(on: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // Blocked storage: the choice holds for this visit only.
  }
}

/**
 * A browser lets a page make sound only after the person acted on it, so the sound is unlocked by the first click or
 * key press of the commander. Until then the alarm is silent; the blocking dialog is what cannot be missed.
 * `onUnlocked` runs when that click is what made sound possible, so a waiting SOS beeps at once.
 * Returns the function that removes the listeners.
 */
export function installAlarmUnlock(onUnlocked?: () => void): () => void {
  const unlock = () => {
    if (typeof AudioContext === 'undefined') return;
    const wasRunning = context?.state === 'running';
    context ??= new AudioContext();
    void context.resume().then(() => {
      if (!wasRunning) onUnlocked?.();
    });
  };
  const events = ['pointerdown', 'keydown'] as const;
  events.forEach((event) => window.addEventListener(event, unlock, { once: true }));
  return () => events.forEach((event) => window.removeEventListener(event, unlock));
}

/** Plays the SOS beeps, if the browser allows sound now. No library and no audio file: the beeps are made here. */
export function playSosAlarm(): void {
  if (!context || context.state !== 'running') return;
  const ctx = context;
  for (let i = 0; i < BEEPS; i += 1) {
    const start = ctx.currentTime + i * (BEEP_SECONDS + GAP_SECONDS);
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.frequency.value = BEEP_HERTZ;
    // A short fade in and out, so the beep does not click.
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(VOLUME, start + 0.02);
    gain.gain.linearRampToValueAtTime(0, start + BEEP_SECONDS);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + BEEP_SECONDS);
  }
}
