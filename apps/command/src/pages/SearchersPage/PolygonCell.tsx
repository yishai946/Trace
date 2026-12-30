import type { MissionPolygon, Participant } from '@trace/schemas';
import { useRef, useState } from 'react';
import { MenuTrigger } from 'react-aria-components';
import styles from './SearchersPage.module.css';
import { Button } from '../../components/Button';
import { ChevronDownIcon } from '../../components/icons';
import type { AssignmentAdvice } from '../../mission/assignmentAdvice';
import { hasActiveSearch, isUnmovable } from '../../mission/participantStatus';
import { UnassignConfirm } from '../../mission/UnassignConfirm';
import { AssignMenu, REMOVE } from './AssignMenu';

/**
 * The polygon cell is also the assign control (UC-C09, wireframe Cd08): for an assigned searcher it names the polygon
 * and opens the other polygons to move them to; for a waiting one it reads "שבץ לפוליגון". An assigned searcher who is
 * offline cannot be moved (decision 86), and the cell says so. Its menu also takes them off the polygon (decision 136).
 */
export function PolygonCell({
  participant,
  polygonName,
  polygons,
  advice,
  onAssign,
  onUnassign,
}: {
  participant: Participant;
  polygonName: string;
  polygons: MissionPolygon[];
  /** The areas are listed best match first, each with the reason, when the searcher has a profile (UC-C26). */
  advice?: AssignmentAdvice;
  onAssign?: (participantId: string, polygonId: string) => void;
  onUnassign?: (participantId: string) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  const assigned = participant.status === 'assigned';
  const candidates = polygons.filter((p) => !assigned || p.id !== participant.polygonId);
  const targets = advice
    ? advice.rankAreas(participant, candidates).map(({ area, fit }) => ({ ...area, fit }))
    : candidates.map((area) => ({ ...area, fit: null }));
  const removable = assigned && !!onUnassign;
  const unreachable = isUnmovable(participant) && (targets.length > 0 || removable);
  const hintId = `move-hint-${participant.id}`;
  return (
    <>
      <MenuTrigger>
        <Button
          ref={triggerRef}
          size="sm"
          className={assigned ? undefined : styles.assign}
          aria-label={assigned ? `${polygonName}, העבר את ${participant.name}` : `שבץ לפוליגון: ${participant.name}`}
          aria-describedby={unreachable ? hintId : undefined}
          isDisabled={!onAssign || (targets.length === 0 && !removable) || unreachable}
        >
          {assigned ? polygonName : 'שבץ לפוליגון'}
          <ChevronDownIcon />
        </Button>
        <AssignMenu
          name={participant.name}
          targets={targets}
          removable={removable}
          onAction={(key) => {
            if (key !== REMOVE) onAssign?.(participant.id, key);
            else if (hasActiveSearch(participant)) setConfirming(true);
            else onUnassign?.(participant.id);
          }}
        />
        {unreachable && (
          <span id={hintId} className={styles.meta}>
            לא מקוון, אפשר להעביר כשיתחבר
          </span>
        )}
      </MenuTrigger>
      <UnassignConfirm
        participant={participant}
        triggerRef={triggerRef}
        isOpen={confirming}
        onOpenChange={setConfirming}
        onUnassign={onUnassign}
      />
    </>
  );
}
