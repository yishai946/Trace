import type { MapProvider } from '@trace/map';
import { Button, ComboBox, Input, Label, ListBox, ListBoxItem, Popover, useAsyncList } from 'react-aria-components';
import { searchPlaces, type Place } from '../geocoding';
import styles from './PlaceSearch.module.css';

interface PlaceSearchProps {
  provider: MapProvider;
  onSelect: (place: Place) => void;
  /** The accessible name of the field. */
  label?: string;
  placeholder?: string;
  /** Fills its container instead of the app bar's fixed width. */
  fullWidth?: boolean;
  /** Focuses the field when it appears, for a search opened by a button. */
  autoFocus?: boolean;
  /** Over the map, in the control layer: a capsule field and a Liquid Glass list. Forms keep the regular ones. */
  onGlass?: boolean;
}

/** Search for a place or address in Israel and move the map there, or place a point on it. */
export function PlaceSearch({
  provider,
  onSelect,
  label = 'חיפוש מקום',
  placeholder = 'חפש מקום, כתובת או נחל…',
  fullWidth = false,
  autoFocus = false,
  onGlass = false,
}: PlaceSearchProps) {
  const list = useAsyncList<Place>({
    async load({ signal, filterText }) {
      try {
        return { items: await searchPlaces(provider, filterText ?? '', signal) };
      } catch (error) {
        if (signal.aborted) return { items: [] };
        throw error;
      }
    },
  });

  return (
    <ComboBox
      className={styles.root}
      data-full-width={fullWidth || undefined}
      data-glass={onGlass || undefined}
      items={list.items}
      inputValue={list.filterText}
      onInputChange={list.setFilterText}
      allowsEmptyCollection
      menuTrigger="input"
      // A search is an action, not a value: the field empties after a choice, so a text left in it does not pull the map back.
      selectedKey={null}
      onSelectionChange={(key) => {
        const place = list.items.find((p) => p.id === key);
        if (!place) return;
        onSelect(place);
        list.setFilterText('');
      }}
    >
      <Label className={styles.label}>{label}</Label>
      <div className={styles.field}>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className={styles.icon}
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
        </svg>
        <Input className={styles.input} placeholder={placeholder} autoFocus={autoFocus} />
        {list.filterText && (
          // slot={null}: a plain button, not the ComboBox's own trigger that opens the list.
          <Button slot={null} className={styles.clear} aria-label="נקה חיפוש" onPress={() => list.setFilterText('')}>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </Button>
        )}
      </div>
      <Popover className={onGlass ? styles.glassPopover : styles.popover} placement="bottom start">
        <ListBox<Place>
          className={styles.list}
          renderEmptyState={() =>
            // No text typed (e.g. right after a choice): nothing was searched, so nothing is "not found"; the popover is hidden.
            list.filterText.trim() ? (
              <div className={styles.empty}>
                {list.loadingState === 'loading' || list.loadingState === 'filtering' ? 'מחפש…' : 'לא נמצאו מקומות'}
              </div>
            ) : (
              <div hidden data-idle />
            )
          }
        >
          {(place) => (
            <ListBoxItem id={place.id} textValue={place.name} className={styles.item}>
              <span className={styles.name}>{place.name}</span>
              <span className={styles.description}>{place.description}</span>
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}
