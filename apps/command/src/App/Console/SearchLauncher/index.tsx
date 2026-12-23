import type { MapProvider } from '@trace/map';
import { useEffect, useState, type FocusEvent } from 'react';
import { Button } from '../../../components/Button';
import { Tip } from '../../../components/Tip';
import { PlaceSearch } from '../../../map/PlaceSearch';
import type { Place } from '../../../map/geocoding';
import styles from './SearchLauncher.module.css';

interface SearchLauncherProps {
  provider: MapProvider;
  onSelect: (place: Place) => void;
}

const SHORTCUT = 'Ctrl+K';

/** Ctrl+K (or Cmd+K), unmodified otherwise. */
const isShortcut = (e: KeyboardEvent) =>
  (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k';

/**
 * The place search of the app bar: a magnifier button that opens into the search box, so a closed search takes no room
 * from the map. Ctrl+K opens it with the focus in the field, and the field names the shortcut. It closes on Escape, when
 * the focus leaves it empty, and after a place is chosen.
 */
export function SearchLauncher({ provider, onSelect }: SearchLauncherProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isShortcut(e)) return;
      e.preventDefault();
      setOpen(true);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!open) {
    return (
      <Tip label={`חיפוש מקום (${SHORTCUT})`} placement="bottom">
        <Button variant="icon" aria-label="חיפוש מקום" aria-keyshortcuts="Control+K" onPress={() => setOpen(true)}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
        </Button>
      </Tip>
    );
  }

  // Focus leaving the field with nothing typed closes it; a list item being chosen keeps it open until it is picked.
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    const next = e.relatedTarget;
    if (next instanceof Node && e.currentTarget.contains(next)) return;
    if (e.target instanceof HTMLInputElement && e.target.value === '') setOpen(false);
  };

  return (
    <div
      className={styles.open}
      onBlur={onBlur}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.isDefaultPrevented()) setOpen(false);
      }}
    >
      <PlaceSearch
        provider={provider}
        autoFocus
        fullWidth
        placeholder={`חפש מקום, כתובת או נחל… (${SHORTCUT})`}
        onSelect={(place) => {
          onSelect(place);
          setOpen(false);
        }}
      />
    </div>
  );
}
