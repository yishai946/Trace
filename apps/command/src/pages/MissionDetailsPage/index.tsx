import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import type { Mission } from '@trace/schemas';
import type { ReactNode } from 'react';
import { Form } from 'react-aria-components';
import { DetailsHead } from './DetailsHead';
import { DetailsNotices } from './DetailsNotices';
import { DetailsSide } from './DetailsSide';
import { MissionFacts } from './MissionFacts';
import { NotifyRow } from './NotifyRow';
import { PersonCard } from './PersonCard';
import { ProfileCard } from './ProfileCard';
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
  /** The mission's Timeline, for "שינויים אחרונים". */
  changes: Omit<RecentChangesProps, 'onOpenTimeline'>;
  /** Closes the details and opens the Timeline view. */
  onOpenTimeline?: () => void;
  /** The mission control (pause, end the mission), at the top of the side panel; it needs the mission's actions, so the caller builds it. */
  control?: ReactNode;
  /** The rally point card (UC-C05), under the control; it edits through the mission, so the caller builds it. */
  rally?: ReactNode;
  /** The name field takes focus when the page opens; off when the page was opened to reach the mission control. */
  focusName?: boolean;
  /** The map of the destination's location in the profile: its place search and the dialog to click on. */
  map?: { provider: MapProvider; themeId: ThemeId };
}

/**
 * The mission and missing-person details, editable while the mission runs (UC-C03), as in the approved proposal
 * "פרטי מסע ונעדר: ניתוח והצעה": a head with the state and the save, a summary card, the person's card with the photo
 * beside it, "עדכן את המחפשים בשטח" under it, and the side panel.
 */
export function MissionDetailsPage({
  mission,
  commanderName,
  searcherCount,
  online,
  changes,
  onOpenTimeline,
  control,
  rally,
  focusName = true,
  map,
}: MissionDetailsPageProps) {
  const details = useMissionDetailsForm({ mission, online });
  const { form, photo, errors, notify, setNotify, save, readOnly, changed, update, choosePhoto } = details;

  return (
    <div className={styles.details}>
      {/* First in the DOM so that, in a narrow window where it is shown above the form, focus and reading order match. */}
      <DetailsSide mission={mission} control={control} rally={rally} changes={{ ...changes, onOpenTimeline }} />
      <Form className={styles.main} aria-label="פרטי מסע ונעדר" onSubmit={details.submit} validationBehavior="aria">
        <DetailsHead
          status={mission.status}
          readOnly={readOnly}
          canSave={details.canSave}
          saving={save.isPending}
          changed={changed}
          onReset={details.reset}
        />
        <DetailsNotices
          readOnly={readOnly}
          online={online}
          saveError={save.error}
          photoFailed={details.photoFailed}
          saved={details.saved}
        />
        <div className={styles.scroll}>
          <MissionFacts mission={mission} commanderName={commanderName} searcherCount={searcherCount} />
          <PersonCard
            form={form}
            errors={errors}
            readOnly={readOnly}
            update={update}
            autoFocus={!readOnly && focusName}
            photo={{ photo, onChange: choosePhoto, currentUrl: mission.missingPerson.photoUrl, readOnly }}
          />
          <ProfileCard
            mission={mission}
            form={form}
            readOnly={readOnly}
            online={online}
            caseText={[form.description, form.additionalInfo].filter((part) => part.trim()).join('\n')}
            update={update}
            map={map}
          />
          {!readOnly && <NotifyRow notify={notify} onChange={setNotify} disabled={save.isPending} />}
        </div>
      </Form>
    </div>
  );
}
