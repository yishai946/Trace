import type { LngLat } from '@trace/geo';
import type { CreateSightingBody, SightingSource } from '@trace/schemas';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/Button';
import { PanelHead } from '../PanelHead';
import panel from '../LkpPanel.module.css';
import styles from './AddSighting.module.css';
import { DetailsStep } from './DetailsStep';
import { PlaceStep } from './PlaceStep';
import { nowLocal, MESSAGES, toCreateBody, validate, type SightingFormErrors } from '../sightingForm';
import { observedAtFor, type WhenId } from './whenOptions';

interface AddSightingProps {
  /** The spot the commander clicked on the map; null until they do. */
  position: LngLat | null;
  /** The sighting becomes the last-seen point once saved, if it is newer than the current one. */
  asLkp?: boolean;
  busy: boolean;
  /** Why the last save failed, if it did. */
  error: string | null;
  onSubmit: (body: CreateSightingBody) => void;
  onCancel: () => void;
  /** A field changed. */
  onEdit: () => void;
  onClose: () => void;
}

/**
 * The add-sighting flow (decision 61) as two steps: the spot on the map, then who saw it, when and a description.
 * Time is a chip (now, a few minutes ago) or an exact entry; a chip is resolved when the sighting is saved.
 */
export function AddSighting({
  position,
  asLkp = false,
  busy,
  error,
  onSubmit,
  onCancel,
  onEdit,
  onClose,
}: AddSightingProps) {
  const [step, setStep] = useState<'place' | 'details'>('place');
  const [source, setSource] = useState<SightingSource | null>(null);
  const [when, setWhen] = useState<WhenId>('now');
  const [exact, setExact] = useState(nowLocal);
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<SightingFormErrors>({});
  const bodyRef = useRef<HTMLDivElement>(null);
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setErrors({});
      onEdit();
    };

  const submit = () => {
    if (step === 'place') {
      setErrors(position ? {} : { position: MESSAGES.position });
      if (position) setStep('details');
      return;
    }
    const form = { source, position, observedAt: observedAtFor(when, exact), description };
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length === 0) onSubmit(toCreateBody(form));
  };
  const details = step === 'details' && position;

  // A new step replaces the view the focus was in, so the focus moves into the new one.
  useEffect(() => bodyRef.current?.focus(), [step]);

  return (
    <aside className={panel.panel} aria-label="נראה לאחרונה ותצפיות">
      <PanelHead
        title={asLkp ? 'נקודה אחרונה שנראה חדשה' : 'תצפית חדשה'}
        subtitle={details ? 'שלב 2 מתוך 2 · פרטים' : 'שלב 1 מתוך 2 · מיקום'}
        onBack={details ? () => setStep('place') : onCancel}
        onClose={onClose}
      />
      <form
        className={styles.form}
        aria-label={asLkp ? 'נקודה אחרונה שנראה חדשה' : 'תצפית חדשה'}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className={styles.steps} aria-hidden="true">
          <span data-on="true" />
          <span data-on={details ? 'true' : undefined} />
        </div>
        <div className={styles.body} ref={bodyRef} tabIndex={-1}>
          {details ? (
            <DetailsStep
              position={position}
              asLkp={asLkp}
              source={source}
              when={when}
              resolved={observedAtFor(when, exact)}
              exact={exact}
              description={description}
              errors={errors}
              onChangeSpot={() => setStep('place')}
              onSource={edit(setSource)}
              onWhen={edit(setWhen)}
              onExact={edit(setExact)}
              onDescription={edit(setDescription)}
            />
          ) : (
            <PlaceStep position={position} error={errors.position} />
          )}
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
        </div>
        <div className={styles.foot}>
          <Button type="submit" variant="primary" isDisabled={busy || (details ? !source : !position)}>
            {details ? (asLkp ? 'שמור כנקודה אחרונה שנראה' : 'שמור תצפית') : 'המשך'}
          </Button>
          <Button onPress={onCancel} isDisabled={busy}>
            בטל
          </Button>
        </div>
      </form>
    </aside>
  );
}
