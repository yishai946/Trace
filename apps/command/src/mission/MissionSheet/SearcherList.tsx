import type { MissionPolygon, Participant } from '@trace/schemas';
import { Button } from 'react-aria-components';
import styles from './MissionSheet.module.css';
import { CallsignChip } from '../../components/CallsignChip';
import type { OutsideSearcher } from '../outsideSearchers';
import { isSearching, statusLabel } from '../participantStatus';

export interface SearcherListProps {
  /** Undefined while they load. */
  participants: Participant[] | undefined;
  participantsFailed: boolean;
  polygons: MissionPolygon[];
  /** Searchers outside their polygon now (UC-S04): their row says how far. */
  outside?: OutsideSearcher[];
  /** The mission ended: everyone has ended their activity, and the list shows who took part. */
  missionEnded?: boolean;
  /** A tap on a searcher opens their panel (UC-C10). */
  onOpenSearcher?: (participantId: string) => void;
}

/** The searchers the sheet lists, by callsign: those still in the mission, or everyone once it ended. */
export const listedSearchers = (participants: Participant[] | undefined, missionEnded?: boolean) =>
  participants?.filter((p) => missionEnded || p.status !== 'ended').sort((a, b) => a.callsign - b.callsign);

const sheetStatus = (p: Participant) => {
  if (p.status === 'ended') return statusLabel(p);
  return p.status === 'available' ? 'זמין' : 'משובץ';
};

/** The searchers tab of the phone sheet: each row opens the searcher. */
export function SearcherList({
  participants,
  participantsFailed,
  polygons,
  outside = [],
  missionEnded,
  onOpenSearcher,
}: SearcherListProps) {
  const searchers = listedSearchers(participants, missionEnded);
  if (!searchers) {
    return <p className={styles.empty}>{participantsFailed ? 'לא ניתן לטעון מחפשים מהשרת.' : 'טוען מחפשים…'}</p>;
  }
  if (searchers.length === 0) {
    return <p className={styles.empty}>{missionEnded ? 'לא השתתפו מחפשים במסע.' : 'עוד לא הצטרפו מחפשים.'}</p>;
  }
  return (
    <ul className={styles.list}>
      {searchers.map((p) => {
        const polygon = p.status === 'assigned' ? polygons.find((x) => x.id === p.polygonId) : undefined;
        const out = outside.find((o) => o.participantId === p.id);
        return (
          <li key={p.id} className={styles.row}>
            <Button className={styles.searcher} onPress={() => onOpenSearcher?.(p.id)}>
              <CallsignChip callsign={p.callsign} state={p.status === 'available' ? 'waiting' : 'normal'} />
              <span className={styles.name}>{p.name}</span>
              <span className={styles.status}>
                {isSearching(p) && p.gpsUnavailableSince && <span className={styles.warn}>אין GPS</span>}
                {out && <span className={styles.warn}>{`מחוץ לגבול, ${out.meters} מ׳ ביציאה`}</span>}
                <span>{sheetStatus(p)}</span>
                {polygon && <span>{polygon.name}</span>}
              </span>
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
