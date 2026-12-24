import type { MapProvider } from '@trace/map';
import type { FocusEvent } from 'react';
import { Button } from '../../../components/Button';
import { Tip } from '../../../components/Tip';
import { PlaceSearch } from '../../../map/PlaceSearch';
import type { Place } from '../../../map/geocoding';
import styles from './SearchLauncher.module.css';
import { useLauncher } from './useLauncher';

interface SearchLauncherProps {
  provider: MapProvider;
  onSelect: (place: Place) => void;
}

const SHORTCUT = 'Ctrl+K';

/**
 * The place search of the app bar: a magnifier button that opens into the search box, so a closed search takes no room
 * from the map. Ctrl+K (Cmd+K) opens it with the focus in the field, and the field names the shortcut. It closes, with
 * the opening animation played back, on Escape, when the focus leaves it empty (a click outside), and after a place is
 * chosen.
 */
export function SearchLauncher({ provider, onSelect }: SearchLauncherProps) {
  const { state, open, close, boxRef, buttonRef } = useLauncher();

  if (state === 'closed') {
    return (
      <Tip label={`חיפוש מקום (${SHORTCUT})`} placement="bottom">
        <Button
          ref={buttonRef}
          variant="icon"
          aria-label="חיפוש מקום"
          aria-keyshortcuts="Control+K Meta+K"
          onPress={open}
        >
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
    if (state !== 'open') return;
    const next = e.relatedTarget;
    if (next instanceof Node && e.currentTarget.contains(next)) return;
    if (e.target instanceof HTMLInputElement && e.target.value === '') close(false);
  };

  return (
    <div
      ref={boxRef}
      className={styles.box}
      data-state={state}
      onBlur={onBlur}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.isDefaultPrevented() && state === 'open') close(true);
      }}
    >
      <PlaceSearch
        provider={provider}
        autoFocus
        fullWidth
        onGlass
        placeholder={`חפש מקום, כתובת או נחל… (${SHORTCUT})`}
        onSelect={(place) => {
          onSelect(place);
          close(true);
        }}
      />
    </div>
  );
}
