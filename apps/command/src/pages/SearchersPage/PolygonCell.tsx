import type { MissionPolygon, Participant } from '@trace/schemas';
import { Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components';
import styles from './SearchersPage.module.css';
import { Button } from '../../components/Button';
import { ChevronDownIcon } from '../../components/icons';

/**
 * The polygon cell is also the assign control (UC-C09, wireframe Cd08): for an assigned searcher it names the polygon
 * and opens the other polygons to move them to; for a waiting one it reads "שבץ לפוליגון".
 */
export function PolygonCell({
  participant,
  polygonName,
  polygons,
  onAssign,
}: {
  participant: Participant;
  polygonName: string;
  polygons: MissionPolygon[];
  onAssign?: (participantId: string, polygonId: string) => void;
}) {
  const assigned = participant.status === 'assigned';
  const targets = polygons.filter((p) => !assigned || p.id !== participant.polygonId);
  return (
    <MenuTrigger>
      <Button
        size="sm"
        className={assigned ? undefined : styles.assign}
        aria-label={assigned ? `${polygonName}, העבר את ${participant.name}` : `שבץ לפוליגון: ${participant.name}`}
        isDisabled={!onAssign || targets.length === 0}
      >
        {assigned ? polygonName : 'שבץ לפוליגון'}
        <ChevronDownIcon />
      </Button>
      <Popover className={styles.popover} placement="bottom start">
        <Menu
          className={styles.menu}
          aria-label={`פוליגונים לשיבוץ ${participant.name}`}
          items={targets}
          onAction={(polygonId) => onAssign?.(participant.id, String(polygonId))}
        >
          {(polygon) => (
            <MenuItem id={polygon.id} className={styles.item}>
              {polygon.name}
            </MenuItem>
          )}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
