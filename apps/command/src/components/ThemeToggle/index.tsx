import type { ReactNode } from 'react';
import { Button } from '../Button';
import { MonitorIcon, MoonIcon, SunIcon } from '../icons';
import { Tip } from '../Tip';
import { useTheme } from '../../theme/theme';
import type { ThemePreference } from '../../theme/themePreference';

const ORDER: { id: ThemePreference; label: string; icon: ReactNode }[] = [
  { id: 'day', label: 'יום', icon: <SunIcon /> },
  { id: 'night', label: 'לילה', icon: <MoonIcon /> },
  { id: 'system', label: 'לפי המכשיר', icon: <MonitorIcon /> },
];

/** The color scheme as one icon button: each press moves to the next of day, night and follow the device. */
export function ThemeToggle() {
  const { preference, setPreference } = useTheme();
  const index = Math.max(
    0,
    ORDER.findIndex((option) => option.id === preference),
  );
  const current = ORDER[index];
  const next = ORDER[(index + 1) % ORDER.length];
  if (!current || !next) return null;
  const name = `ערכת צבעים: ${current.label}. מעבר ל${next.label}`;

  return (
    <Tip label={name} placement="bottom">
      <Button variant="icon" aria-label={name} onPress={() => setPreference(next.id)}>
        {current.icon}
      </Button>
    </Tip>
  );
}
