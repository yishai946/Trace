import { useRef } from 'react';
import type { ThemeId } from '@trace/design';
import type { LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import { Steps } from '../../components/Steps';
import { useAdminCommanders } from '../../admin/adminQueries';
import { MissionMap } from '../../map/MissionMap';
import { CreatedPanel } from './CreatedPanel';
import { LeaveButton } from './LeaveButton';
import { LocationStep } from './LocationStep';
import styles from './NewMissionPage.module.css';
import { OpenStep } from './OpenStep';
import { PanelFooter } from './PanelFooter';
import { PersonStep } from './PersonStep';
import { STEP_NAMES, hasPersonDetails, locationMissing, missionName } from './newMissionForm';
import { useNewMissionForm } from './useNewMissionForm';

/** Where the map opens before a point is placed: Jerusalem. */
const DEFAULT_CENTER: LngLat = [35.2137, 31.7683];

export interface NewMissionPageProps {
  provider: MapProvider;
  themeId: ThemeId;
  /** Without a connection the mission cannot be created (UC-C01). */
  online: boolean;
  onCancel: () => void;
  /** The admin is done with the created mission and goes back to the list. */
  onCreated: (mission: { id: string }, photoFailed: boolean) => void;
}

/** Shows a found place in the part of the map the panel (on the right) leaves clear; on a phone it covers it all. */
function clearOfPanel(panel: HTMLElement | null): [number, number] | undefined {
  const width = panel?.offsetWidth ?? 0;
  return width > 0 && width < window.innerWidth * 0.8 ? [-width / 2, 0] : undefined;
}

/** The new-mission screen (UC-C02): three steps, where, who, and who runs it, over the map. */
export function NewMissionPage({ provider, themeId, online, onCancel, onCreated }: NewMissionPageProps) {
  const flow = useNewMissionForm({ online });
  const commanders = useAdminCommanders();
  const { form, step, created } = flow;
  const placing = step === 1 ? flow.active : null;
  const commanderName = commanders.data?.find((c) => c.id === flow.commanderId)?.name ?? '';
  const stepMissing = locationMissing(form);
  const panel = useRef<HTMLElement>(null);
  return (
    <>
      <MissionMap
        provider={provider}
        themeId={themeId}
        data={flow.mapData}
        initialView={{ center: DEFAULT_CENTER, zoom: 12 }}
        focus={flow.focus}
        onMapClick={placing ? (point) => flow.setPoint(placing, point) : undefined}
      />
      <section ref={panel} className={styles.panel} aria-label="מסע חדש">
        <div className={styles.head}>
          <LeaveButton
            isDisabled={flow.creating}
            confirm={flow.unsaved}
            onLeave={created ? () => onCreated(created.mission, created.photoFailed) : onCancel}
          />
          <h2 className={styles.title}>
            מסע חדש
            {form.personName.trim() && <span className={styles.titleName}> · {form.personName.trim()}</span>}
          </h2>
        </div>
        {created ? (
          <CreatedPanel
            name={missionName(form)}
            joinCode={created.mission.joinCode}
            commanderName={commanderName}
            photoFailed={created.photoFailed}
            onDone={() => onCreated(created.mission, created.photoFailed)}
          />
        ) : (
          <>
            <div className={styles.stepsBar}>
              <Steps steps={STEP_NAMES} current={step} label="שלבי יצירת מסע" />
            </div>
            <div className={styles.body} data-step={step}>
              {step === 1 && (
                <LocationStep
                  provider={provider}
                  form={form}
                  active={flow.active}
                  onActivate={flow.setActive}
                  onPoint={flow.setPoint}
                  onPlaceFound={(place) => flow.setFocus({ center: place.center, offset: clearOfPanel(panel.current) })}
                  onTime={(lkpObservedAt) => flow.update({ lkpObservedAt })}
                />
              )}
              {step === 2 && (
                <PersonStep
                  form={form}
                  photo={flow.photo}
                  lkp={form.lkp}
                  onChange={flow.update}
                  onPhoto={flow.setPhoto}
                  profileRun={flow.profileRun}
                />
              )}
              {step === 3 && (
                <OpenStep
                  form={form}
                  photo={flow.photo}
                  commanderId={flow.commanderId}
                  onCommander={flow.setCommanderId}
                  onEdit={flow.goTo}
                />
              )}
            </div>
            <PanelFooter
              step={step}
              missing={flow.missing}
              locationMissing={stepMissing}
              hasDetails={hasPersonDetails(form, flow.photo)}
              online={online}
              creating={flow.creating}
              failure={flow.failure}
              onBack={() => flow.goTo(step === 3 ? 2 : 1)}
              onNext={() => flow.goTo(step === 1 ? 2 : 3)}
              onCreate={flow.submit}
            />
          </>
        )}
      </section>
    </>
  );
}
