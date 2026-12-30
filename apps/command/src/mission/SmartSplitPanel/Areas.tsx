import { useState } from 'react';
import { Button } from '../../components/Button';
import { BackIcon, ForwardIcon } from '../../components/icons';
import type { useSmartSplit } from '../smartSplit';
import { AreaRow } from './AreaRow';
import styles from './SmartSplitPanel.module.css';

interface AreasProps {
  split: ReturnType<typeof useSmartSplit>;
  busy: boolean;
  offline: boolean;
  onSave: () => void;
}

/** The proposed areas one at a time, the one in view marked on the map, and saving what is left of them. */
export function Areas({ split, busy, offline, onSave }: AreasProps) {
  const { kept, picked, shown } = split;
  const [apart, setApart] = useState(false);
  const index = Math.max(
    0,
    kept.findIndex((area) => area.priority === shown),
  );
  const area = kept[index];
  const step = (by: number) => {
    const next = kept[(index + by + kept.length) % kept.length];
    if (next) split.show(next.priority);
  };
  const pick = (priority: number) => {
    setApart(false);
    split.pick(priority);
  };
  const join = () => {
    if (!split.merge(picked)) setApart(true);
  };
  return (
    <>
      {area && (
        <ol className={styles.list}>
          <AreaRow
            key={area.priority}
            area={area}
            picked={picked.includes(area.priority)}
            onPick={() => pick(area.priority)}
            onEdit={() => split.startEdit(area.priority)}
            onRemove={() => split.remove(area.priority)}
          />
        </ol>
      )}
      {picked.length >= 2 && (
        <Button variant="secondary" size="sm" onPress={join}>
          איחוד {picked.length} האזורים שנבחרו
        </Button>
      )}
      {apart && <p className={styles.note}>האזורים לא נוגעים זה בזה ולא ניתן לאחד אותם.</p>}
      <div className={styles.foot}>
        {kept.length > 1 && (
          <div className={styles.pager}>
            <Button variant="icon" aria-label="האזור הקודם" onPress={() => step(-1)}>
              <BackIcon />
            </Button>
            <span className={styles.meta} aria-live="polite">
              {index + 1} מתוך {kept.length}
            </span>
            <Button variant="icon" aria-label="האזור הבא" onPress={() => step(1)}>
              <ForwardIcon />
            </Button>
          </div>
        )}
        <Button variant="primary" isDisabled={kept.length === 0 || busy || offline} onPress={onSave}>
          {kept.length > 1 ? `שמור ${kept.length} אזורים` : 'שמור אזור'}
        </Button>
      </div>
    </>
  );
}
