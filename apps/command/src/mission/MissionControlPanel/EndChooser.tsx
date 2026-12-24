import type { StopMissionBody } from '@trace/schemas';
import { useState, type ComponentProps } from 'react';
import { Label, Radio, RadioGroup } from 'react-aria-components';
import { EndLocatedForm } from './EndLocatedForm';
import { StopMissionForm } from './StopMissionForm';
import styles from './MissionControlPanel.module.css';

type Way = 'located' | 'stopped';

type EndChooserProps = Omit<ComponentProps<typeof EndLocatedForm>, 'mapless' | 'onBack'> & {
  onStop: (body: StopMissionBody) => void;
  /** Which way of ending the commander chose: the map shows the found spot only for "הנעדר אותר". */
  onWayChange?: (way: Way) => void;
};

/** How the mission ends, in the panel over the map (Cd13): a choice of the two ways, then the form of the one chosen. */
export function EndChooser({ onStop, onWayChange, ...form }: EndChooserProps) {
  /** Neither way is chosen when the panel opens: pausing sits first, and ending is a decision the commander makes. */
  const [way, setWay] = useState<Way | null>(null);
  return (
    <>
      <RadioGroup
        aria-label="אופן סיום המסע"
        orientation="horizontal"
        value={way}
        onChange={(next) => {
          const chosen = next === 'stopped' ? 'stopped' : 'located';
          setWay(chosen);
          onWayChange?.(chosen);
        }}
      >
        <Label className={styles.label}>איך המסע מסתיים</Label>
        <div className={styles.seg}>
          <Radio value="located" className={styles.segOption}>
            הנעדר אותר
          </Radio>
          <Radio value="stopped" className={`${styles.segOption} ${styles.segStop}`}>
            הפסק חיפוש
          </Radio>
        </div>
      </RadioGroup>
      {way === null && form.error && (
        <p className={styles.error} role="alert">
          {form.error}
        </p>
      )}
      {way === 'located' && <EndLocatedForm {...form} />}
      {way === 'stopped' && (
        <StopMissionForm
          busy={form.busy}
          error={form.error}
          offline={form.offline}
          inField={form.inField}
          onStop={onStop}
          onEdit={form.onEdit}
        />
      )}
    </>
  );
}
