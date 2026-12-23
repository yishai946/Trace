import type { Mission } from '@trace/schemas';
import type { ReactNode } from 'react';
import { Form } from 'react-aria-components';
import { DateTimeField } from '../../components/DateTimeField';
import { PhotoPicker } from '../../components/PhotoPicker';
import { TextField } from '../../components/TextField';
import { DetailsHead } from './DetailsHead';
import { DetailsNotices } from './DetailsNotices';
import { DetailsSide } from './DetailsSide';
import { MissionFacts } from './MissionFacts';
import { NotifyRow } from './NotifyRow';
import type { RecentChangesProps } from './RecentChanges';
import { useMissionDetailsForm } from './useMissionDetailsForm';
import styles from './MissionDetailsPage.module.css';

export interface MissionDetailsPageProps {
  mission: Mission;
  /** The signed-in commander: the only manager of their missions (spec §3). */
  commanderName: string;
  /** Searchers taking part now (participations not ended). */
  searcherCount: number;
  /** Without a connection, and a live map, nothing can be saved (UC-C03, decision 93). */
  online: boolean;
  onClose: () => void;
  /** The mission's Timeline, for "שינויים אחרונים". */
  changes: Omit<RecentChangesProps, 'onOpenTimeline'>;
  /** Closes the details and opens the Timeline view. */
  onOpenTimeline?: () => void;
  /** The mission control (pause, end the mission), at the top of the side column; it needs the mission's actions, so the caller builds it. */
  control?: ReactNode;
  /** The rally point card (UC-C05), under the control; it edits through the mission, so the caller builds it. */
  rally?: ReactNode;
  /** The name field takes focus when the page opens; off when the page was opened to reach the mission control. */
  focusName?: boolean;
}

/** The mission and missing-person details, editable while the mission runs (UC-C03, wireframe Cd05). */
export function MissionDetailsPage({
  mission,
  commanderName,
  searcherCount,
  online,
  onClose,
  changes,
  onOpenTimeline,
  control,
  rally,
  focusName = true,
}: MissionDetailsPageProps) {
  const {
    form,
    photo,
    errors,
    saved,
    photoFailed,
    notify,
    setNotify,
    save,
    readOnly,
    canSave,
    changed,
    update,
    choosePhoto,
    submit,
  } = useMissionDetailsForm({ mission, online });

  return (
    <div className={styles.details}>
      <Form className={styles.panel} aria-label="פרטי מסע ונעדר" onSubmit={submit} validationBehavior="aria">
        <DetailsHead
          readOnly={readOnly}
          canSave={canSave}
          saving={save.isPending}
          changed={changed}
          onClose={onClose}
        />

        <div className={styles.scroll}>
          <MissionFacts mission={mission} commanderName={commanderName} searcherCount={searcherCount} />

          <TextField
            label="שם / מזהה מסע"
            autoFocus={!readOnly && focusName}
            isReadOnly={readOnly}
            value={form.name}
            onChange={(name) => update({ name })}
            isInvalid={!!errors.name}
            errorMessage={errors.name}
          />

          <fieldset className={styles.person}>
            <legend className={styles.sectionTitle}>פרטי הנעדר</legend>
            <div className={styles.personGrid}>
              <PhotoPicker
                photo={photo}
                onChange={choosePhoto}
                currentUrl={mission.missingPerson.photoUrl}
                readOnly={readOnly}
              />
              <div className={styles.personFields}>
                <TextField
                  label="שם הנעדר"
                  isReadOnly={readOnly}
                  value={form.personName}
                  onChange={(personName) => update({ personName })}
                />
                <div className={styles.ageTime}>
                  <TextField
                    className={styles.age}
                    label="גיל"
                    ltr
                    inputMode="numeric"
                    isReadOnly={readOnly}
                    value={form.age}
                    onChange={(age) => update({ age })}
                    isInvalid={!!errors.age}
                    errorMessage={errors.age}
                  />
                  <DateTimeField
                    label="זמן היעלמות"
                    isReadOnly={readOnly}
                    value={form.disappearedAt}
                    onChange={(disappearedAt) => update({ disappearedAt })}
                  />
                </div>
                <TextField
                  label="תיאור / לבוש"
                  rows={3}
                  isReadOnly={readOnly}
                  value={form.description}
                  onChange={(description) => update({ description })}
                />
              </div>
            </div>
            <TextField
              label="מידע רלוונטי"
              rows={3}
              isReadOnly={readOnly}
              value={form.additionalInfo}
              onChange={(additionalInfo) => update({ additionalInfo })}
            />
          </fieldset>
          {!readOnly && <NotifyRow notify={notify} onChange={setNotify} disabled={save.isPending} />}
        </div>

        <DetailsNotices
          readOnly={readOnly}
          online={online}
          saveError={save.error}
          photoFailed={photoFailed}
          saved={saved}
        />
      </Form>
      <DetailsSide mission={mission} control={control} rally={rally} changes={{ ...changes, onOpenTimeline }} />
    </div>
  );
}
