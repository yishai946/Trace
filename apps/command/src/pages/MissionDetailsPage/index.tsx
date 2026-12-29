import type { MapProvider } from '@trace/map';
import type { ThemeId } from '@trace/design';
import type { Mission } from '@trace/schemas';
import type { ReactNode } from 'react';
import { Form } from 'react-aria-components';
import { JoinCodePanel } from '../../mission/JoinCodePanel';
import { DescriptionCard } from './DescriptionCard';
import { DetailsHead } from './DetailsHead';
import { DetailsNotices } from './DetailsNotices';
import { LocationsTile } from './LocationsTile';
import { MissionFacts } from './MissionFacts';
import { PersonCard } from './PersonCard';
import { ProfileCard } from './ProfileCard';
import { RecentChanges, type RecentChangesProps } from './RecentChanges';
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
  /** The mission control (pause, end the mission), in the strip at the top; it needs the mission's actions, so the caller builds it. */
  control?: ReactNode;
  /** The rally point card (UC-C05), in the locations tile; it edits through the mission, so the caller builds it. */
  rally?: ReactNode;
  /** The name field takes focus when the page opens; off when the page was opened to reach the mission control. */
  focusName?: boolean;
  /** The map and its theme: with them the locations tile shows a small map and the destination is set by a click on a map, a place search or coordinates. */
  map?: { provider: MapProvider; themeId: ThemeId };
}

/**
 * The mission and missing-person details, editable while the mission runs (UC-C03), as a bento grid ("פרטי מסע ונעדר:
 * bento"): a head with the save, a strip with the state and the mission control, and three columns of tiles sized by
 * their content: the person and description; the profile and rally point; the join code and the recent changes.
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
      <Form className={styles.main} aria-label="פרטי מסע ונעדר" onSubmit={details.submit} validationBehavior="aria">
        <div className={styles.top}>
          <DetailsHead
            readOnly={readOnly}
            canSave={details.canSave}
            saving={save.isPending}
            changed={changed}
            onReset={details.reset}
            notify={notify}
            onNotify={setNotify}
          />
          <DetailsNotices
            readOnly={readOnly}
            online={online}
            saveError={save.error}
            photoFailed={details.photoFailed}
            saved={details.saved}
          />
          <MissionFacts mission={mission} commanderName={commanderName} searcherCount={searcherCount}>
            {control}
          </MissionFacts>
        </div>
        <div className={styles.scroll}>
          <div className={styles.bento}>
            <div className={styles.col}>
              <PersonCard
                form={form}
                errors={errors}
                readOnly={readOnly}
                update={update}
                autoFocus={!readOnly && focusName}
                photo={{ photo, onChange: choosePhoto, currentUrl: mission.missingPerson.photoUrl, readOnly }}
              />
              <DescriptionCard form={form} readOnly={readOnly} update={update} />
            </div>
            <div className={styles.col}>
              <ProfileCard
                mission={mission}
                form={form}
                readOnly={readOnly}
                online={online}
                caseText={[form.description, form.additionalInfo].filter((part) => part.trim()).join('\n')}
                update={update}
              />
              <LocationsTile
                mission={mission}
                form={form}
                readOnly={readOnly}
                update={update}
                map={map}
                rally={rally}
              />
            </div>
            <div className={styles.col}>
              <JoinCodePanel mission={mission} compact />
              <RecentChanges {...changes} onOpenTimeline={onOpenTimeline} />
            </div>
          </div>
        </div>
      </Form>
    </div>
  );
}
