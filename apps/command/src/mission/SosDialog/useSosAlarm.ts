import { useEffect, useState } from 'react';
import { installAlarmUnlock, playSosAlarm, readSosSound, writeSosSound } from '../sosAlarm';

/** How often the beeps repeat while the SOS waits to be acknowledged, and how many times at most. */
const REPEAT_MS = 10_000;
const MAX_REPEATS = 6;

/**
 * The sound of the SOS that waits for the commander: the beeps once when it comes up, then every 10 seconds, six times
 * at most, until it is acknowledged. The commander can turn the sound off; the choice is kept.
 */
export function useSosAlarm(sosId: string | undefined) {
  const [soundOn, setSoundOn] = useState(readSosSound);

  // The first click or key press lets the browser play sound.
  useEffect(() => installAlarmUnlock(), []);

  useEffect(() => {
    if (!sosId || !soundOn) return;
    playSosAlarm();
    // Still locked: the first beep comes with the click that unlocks it.
    const removeUnlock = installAlarmUnlock(playSosAlarm);
    let repeats = 0;
    const timer = setInterval(() => {
      repeats += 1;
      playSosAlarm();
      if (repeats >= MAX_REPEATS) clearInterval(timer);
    }, REPEAT_MS);
    return () => {
      clearInterval(timer);
      removeUnlock();
    };
  }, [sosId, soundOn]);

  return {
    soundOn,
    setSoundOn: (on: boolean) => {
      writeSosSound(on);
      setSoundOn(on);
    },
  };
}
