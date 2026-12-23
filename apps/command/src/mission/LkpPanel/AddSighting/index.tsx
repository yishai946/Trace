import { isLkpCandidate } from '@trace/domain';
import type { LngLat } from '@trace/geo';
import type { CreateSightingBody, SightingSource } from '@trace/schemas';
import { useState } from 'react';
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { Button } from '../../../components/Button';
import { CloseIcon } from '../../../components/icons';
import { nowLocal, toCreateBody, validate, type SightingFormErrors } from '../sightingForm';
import styles from './AddSighting.module.css';
import { LastSeenCompare } from './LastSeenCompare';
import type { LkpSide } from './Side';
import { PickSpot } from './PickSpot';
import { SightingFields } from './SightingFields';
import { observedAtFor, type WhenId } from './whenOptions';

interface AddSightingProps {
  /** The spot the commander clicked on the map; null until they do. */
  position: LngLat | null;
  /** Where the last-seen point is now, to compare a newer sighting with it. */
  current: LkpSide | null;
  busy: boolean;
  /** Why the last save failed, if it did. */
  error: string | null;
  /** `asLkp`: the sighting becomes the last-seen point once saved, if it is newer than the current one. */
  onSubmit: (body: CreateSightingBody, asLkp: boolean) => void;
  onCancel: () => void;
  /** A field changed. */
  onEdit: () => void;
}

/**
 * The add-sighting form (decision 61) as one dialog over the map. The spot is picked on the map first, with the dialog
 * out of the way, and can be picked again until the sighting is saved. Time is a chip (now, a few minutes ago) or an
 * exact entry; a chip is resolved when the sighting is saved. A sighting newer than the last-seen point asks, in a
 * side-by-side comparison, whether it becomes the new one.
 */
export function AddSighting({ position, current, busy, error, onSubmit, onCancel, onEdit }: AddSightingProps) {
  /** Picking the spot on the map: the dialog waits until a click gives a spot other than `from`. */
  const [picking, setPicking] = useState<{ from: LngLat | null } | null>(position ? null : { from: null });
  const [source, setSource] = useState<SightingSource | null>(null);
  const [when, setWhen] = useState<WhenId>('now');
  const [exact, setExact] = useState(nowLocal);
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<SightingFormErrors>({});
  /** The sighting waiting for the answer to "make it the last-seen point?". */
  const [asking, setAsking] = useState<CreateSightingBody | null>(null);
  // A click on the map ends the picking, so the dialog comes back with the new spot.
  if (picking && position && position !== picking.from) setPicking(null);
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setErrors({});
      onEdit();
    };

  const submit = () => {
    const form = { source, position, observedAt: observedAtFor(when, exact), description };
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const body = toCreateBody(form);
    const newer = isLkpCandidate(
      { observedAt: new Date(body.observedAt), lkpDecision: null },
      current ? new Date(current.observedAt) : null,
    );
    if (newer) setAsking(body);
    else onSubmit(body, false);
  };

  if (picking || !position) {
    return <PickSpot hasSpot={!!position} onBack={() => setPicking(null)} onCancel={onCancel} />;
  }
  return (
    <>
      <ModalOverlay
        className={styles.overlay}
        isOpen
        isDismissable={false}
        onOpenChange={(open) => !open && onCancel()}
      >
        <Modal className={styles.modal}>
          <Dialog className={styles.dialog} aria-label="תצפית חדשה">
            <div className={styles.head}>
              <Heading slot="title" className={styles.title}>
                תצפית חדשה
              </Heading>
              <Button variant="icon" aria-label="סגור" isDisabled={busy} onPress={onCancel}>
                <CloseIcon />
              </Button>
            </div>
            <form
              className={styles.form}
              aria-label="תצפית חדשה"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <div className={styles.body}>
                <SightingFields
                  position={position}
                  source={source}
                  when={when}
                  resolved={observedAtFor(when, exact)}
                  exact={exact}
                  description={description}
                  errors={errors}
                  onChangeSpot={() => setPicking({ from: position })}
                  onSource={edit(setSource)}
                  onWhen={edit(setWhen)}
                  onExact={edit(setExact)}
                  onDescription={edit(setDescription)}
                />
                {error && (
                  <p role="alert" className={styles.error}>
                    {error}
                  </p>
                )}
              </div>
              <div className={styles.foot}>
                <Button type="submit" variant="primary" isDisabled={busy || !source}>
                  שמור תצפית
                </Button>
                <Button onPress={onCancel} isDisabled={busy}>
                  בטל
                </Button>
              </div>
            </form>
          </Dialog>
        </Modal>
      </ModalOverlay>
      {asking && (
        <LastSeenCompare
          current={current}
          next={{ observedAt: asking.observedAt, position: asking.position }}
          busy={busy}
          error={error}
          onAccept={() => onSubmit(asking, true)}
          onKeep={() => onSubmit(asking, false)}
          onBack={() => setAsking(null)}
        />
      )}
    </>
  );
}
