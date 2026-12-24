import type { MapFocus } from '../../../map/MissionMap';
import { SearcherPanel } from '../../../mission/SearcherPanel';
import styles from '../../App.module.css';
import type { useSearcherPanel } from '../useSearcherPanel';
import { usePanelFocus } from './usePanelFocus';

interface SearcherSlotProps {
  panel: ReturnType<typeof useSearcherPanel>;
  /** A polygon is open or being reshaped: its panel holds the end-side slot. */
  taken: boolean;
  onClose: () => void;
  /** Moves the map to a position. */
  onShow: (focus: MapFocus) => void;
}

/** The searcher's panel in the end-side slot of the map (UC-C10), unless a polygon panel is there. Escape closes it. */
export function SearcherSlot({ panel, taken, onClose, onShow }: SearcherSlotProps) {
  const searcher = taken ? null : panel.searcher;
  const ref = usePanelFocus(searcher?.id ?? null);
  if (!searcher) return null;
  return (
    <div
      ref={ref}
      role="group"
      aria-label={searcher.name}
      tabIndex={-1}
      className={`${styles.inspector} ${styles.scrolling}`}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        onClose();
      }}
    >
      <SearcherPanel
        searcher={searcher}
        polygonName={panel.polygonName}
        historical={panel.historical}
        coveredSquareMeters={panel.coveredSquareMeters}
        coverageFailed={panel.coverageFailed}
        onRetryCoverage={panel.retryCoverage}
        onShowOnMap={() => searcher.position && onShow({ center: searcher.position })}
        onClose={onClose}
      />
    </div>
  );
}
