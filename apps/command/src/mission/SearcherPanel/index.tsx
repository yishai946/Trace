import type { ReactNode } from 'react';
import type { Participant } from '@trace/schemas';
import { CallButton } from '../../components/CallButton';
import { CallsignChip } from '../../components/CallsignChip';
import { isSearching, statusLabel } from '../participantStatus';
import { ShowOnMapButton } from './ShowOnMapButton';
import { SearcherFacts } from './SearcherFacts';
import { PanelHead } from '../../components/PanelHead';
import { PanelTabs } from '../../components/PanelTabs';
import { SearcherFieldProfile } from '../SearcherFieldProfile';
import { timeLabel } from '../timeLabel';
import styles from './SearcherPanel.module.css';

interface SearcherPanelProps {
  searcher: Participant;
  /** The polygon the searcher is assigned to, or null. */
  polygonName: string | null;
  /** The area of the hex cells the searcher covered, in square meters; null while it loads (decision 103). */
  coveredSquareMeters: number | null;
  coverageFailed: boolean;
  /** The mission ended: the position and battery are the last known. */
  historical?: boolean;
  onRetryCoverage: () => void;
  /** Centers the map on the searcher; without it, or without a position, there is no button. */
  onShowOnMap?: () => void;
  /** A section under the actions: taking the searcher off their polygon or out of the mission. */
  removal?: ReactNode;
  onClose: () => void;
}

/**
 * One searcher's details over the map (UC-C10, wireframe Cd09): position, polygon, status, covered area, last update,
 * connectivity and battery (decision 13), then what the searcher told about themselves (UC-F18).
 */
export function SearcherPanel({
  searcher,
  polygonName,
  coveredSquareMeters,
  coverageFailed,
  historical,
  onRetryCoverage,
  onShowOnMap,
  removal,
  onClose,
}: SearcherPanelProps) {
  const searching = isSearching(searcher);

  return (
    <section className={styles.panel} aria-label="פרטי מחפש">
      <PanelHead
        lead={
          <CallsignChip callsign={searcher.callsign} state={searching && searcher.offline ? 'offline' : 'normal'} />
        }
        title={searcher.name}
        subtitle={statusLabel(searcher)}
        actions={
          <>
            <CallButton phone={searcher.phone} name={searcher.name} display="icon" />
            <ShowOnMapButton searcher={searcher} onShow={onShowOnMap} />
          </>
        }
        onClose={onClose}
      />
      {searching && searcher.gpsUnavailableSince && (
        <p className={styles.warning} role="status">
          GPS לא זמין מאז <time dateTime={searcher.gpsUnavailableSince}>{timeLabel(searcher.gpsUnavailableSince)}</time>
        </p>
      )}
      <PanelTabs
        label="פרטי המחפש"
        tabs={[
          {
            id: 'state',
            label: 'מצב',
            content: (
              <SearcherFacts
                searcher={searcher}
                polygonName={polygonName}
                coveredSquareMeters={coveredSquareMeters}
                coverageFailed={coverageFailed}
                historical={historical}
                onRetryCoverage={onRetryCoverage}
              />
            ),
          },
          { id: 'profile', label: 'פרופיל', content: <SearcherFieldProfile profile={searcher.fieldProfile} /> },
          ...(removal && searcher.status !== 'ended'
            ? [{ id: 'removal', keepMounted: true, label: 'הסרה', content: removal }]
            : []),
        ]}
      />
    </section>
  );
}
