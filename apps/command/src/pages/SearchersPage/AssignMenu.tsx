import type { MissionPolygon } from '@trace/schemas';
import { missingDataText, type SearcherFit } from '@trace/domain';
import { Collection, Menu, MenuItem, Popover, Separator, Text } from 'react-aria-components';
import styles from './SearchersPage.module.css';

/** The menu key of "הסר מהאזור"; polygon ids are UUIDs, so it cannot collide. */
export const REMOVE = 'remove';

/** The areas a searcher may be assigned or moved to, then, for an assigned one, "הסר מהאזור" (decision 136). */
export function AssignMenu({
  name,
  targets,
  removable,
  onAction,
}: {
  name: string;
  targets: (MissionPolygon & { fit: SearcherFit | null })[];
  removable: boolean;
  onAction: (key: string) => void;
}) {
  return (
    <Popover className={styles.popover} placement="bottom start">
      <Menu className={styles.menu} aria-label={`פוליגונים לשיבוץ ${name}`} onAction={(key) => onAction(String(key))}>
        <Collection items={targets}>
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
        </Collection>
        {removable && targets.length > 0 && <Separator className={styles.separator} />}
        {removable && (
          <MenuItem id={REMOVE} className={`${styles.item} ${styles.danger}`}>
            הסר מהאזור
          </MenuItem>
        )}
      </Menu>
    </Popover>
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
