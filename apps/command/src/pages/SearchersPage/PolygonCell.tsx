import type { MissionPolygon, Participant } from '@trace/schemas';
import { missingDataText, type SearcherFit } from '@trace/domain';
import { Menu, MenuItem, MenuTrigger, Popover, Text } from 'react-aria-components';
import styles from './SearchersPage.module.css';
import { Button } from '../../components/Button';
import { ChevronDownIcon } from '../../components/icons';
import type { AssignmentAdvice } from '../../mission/assignmentAdvice';

/**
 * The polygon cell is also the assign control (UC-C09, wireframe Cd08): for an assigned searcher it names the polygon
 * and opens the other polygons to move them to; for a waiting one it reads "שבץ לפוליגון". An assigned searcher who is
 * offline cannot be moved (decision 86), and the cell says so.
 */
export function PolygonCell({
  participant,
  polygonName,
  polygons,
  advice,
  onAssign,
}: {
  participant: Participant;
  polygonName: string;
  polygons: MissionPolygon[];
  /** The areas are listed best match first, each with the reason, when the searcher has a profile (UC-C26). */
  advice?: AssignmentAdvice;
  onAssign?: (participantId: string, polygonId: string) => void;
}) {
  const assigned = participant.status === 'assigned';
  const candidates = polygons.filter((p) => !assigned || p.id !== participant.polygonId);
  const targets = advice
    ? advice.rankAreas(participant, candidates).map(({ area, fit }) => ({ ...area, fit }))
    : candidates.map((area) => ({ ...area, fit: null }));
  const unreachable = assigned && participant.offline && targets.length > 0;
  const hintId = `move-hint-${participant.id}`;
  return (
    <MenuTrigger>
      <Button
        size="sm"
        className={assigned ? undefined : styles.assign}
        aria-label={assigned ? `${polygonName}, העבר את ${participant.name}` : `שבץ לפוליגון: ${participant.name}`}
        aria-describedby={unreachable ? hintId : undefined}
        isDisabled={!onAssign || targets.length === 0 || unreachable}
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
              <Text slot="label">{polygon.name}</Text>
              {polygon.fit && (
                <Text slot="description" className={styles.itemReason}>
                  {adviceText(polygon.fit)}
                </Text>
              )}
            </MenuItem>
          )}
        </Menu>
      </Popover>
      {unreachable && (
        <span id={hintId} className={styles.meta}>
          לא מקוון, אפשר להעביר כשיתחבר
        </span>
      )}
    </MenuTrigger>
  );
}

const LEVEL_TEXT = { good: 'מתאים', neutral: '', poor: 'פחות מתאים' } as const;

/** The recommendation of an area in a phrase: how well it suits, why, and what the advice lacked. */
function adviceText(fit: SearcherFit): string {
  const level = LEVEL_TEXT[fit.level];
  const reason = fit.reasons.slice(0, 2).join(' · ');
  const text = [level, reason].filter(Boolean).join(': ');
  const missing = missingDataText(fit.missing);
  return [text, missing].filter(Boolean).join(' · ');
}
