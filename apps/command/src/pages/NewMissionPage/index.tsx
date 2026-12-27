import type { ThemeId } from '@trace/design';
import type { LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import { Form } from 'react-aria-components';
import { Button } from '../../components/Button';
import { DateTimeField } from '../../components/DateTimeField';
import { BackIcon } from '../../components/icons';
import { MissionMap } from '../../map/MissionMap';
import styles from './NewMissionPage.module.css';
import { missionName } from './newMissionForm';
import { AssignCommander } from './AssignCommander';
import { CreateFooter } from './CreateFooter';
import { MissingPersonFields } from './MissingPersonFields';
import { useNewMissionForm } from './useNewMissionForm';
import { MissionNameTitle } from './MissionNameTitle';
import { PointPicker } from './PointPicker';
import { ProfileSection } from './ProfileSection';

/** Where the map opens before a point is placed: Jerusalem. */
const DEFAULT_CENTER: LngLat = [35.2137, 31.7683];

export interface NewMissionPageProps {
  provider: MapProvider;
  themeId: ThemeId;
  /** Without a connection the mission cannot be created (UC-C01). */
  online: boolean;
  onCancel: () => void;
  /** An admin creates the mission and picks its commander (UC-C02). */
  admin?: boolean;
  /** The mission was created. `photoFailed` when it was created without the chosen photo. */
  onCreated: (mission: { id: string }, photoFailed: boolean) => void;
}

/** The new-mission screen (UC-C02, wireframe Cd03): mission and missing-person details, LKP and rally point. */
export function NewMissionPage({ provider, themeId, online, admin = false, onCancel, onCreated }: NewMissionPageProps) {
  const {
    form,
    commanderId,
    setCommanderId,
    photo,
    setPhoto,
    errors,
    modes,
    focus,
    setFocus,
    placing,
    activateMap,
    mapData,
    failure,
    creating,
    update,
    setMode,
    setPoint,
    submit,
  } = useNewMissionForm({ online, admin, onCreated });
  return (
    <>
      <MissionMap
        provider={provider}
        themeId={themeId}
        data={mapData}
        initialView={{ center: DEFAULT_CENTER, zoom: 12 }}
        focus={focus}
        onMapClick={placing ? (point) => setPoint(placing, point) : undefined}
      />

      <Form className={styles.details} aria-label="פרטי מסע חדש" onSubmit={submit} validationBehavior="aria">
        <div className={styles.head}>
          <Button variant="icon" aria-label="חזרה לרשימת המסעות" onPress={onCancel}>
            <BackIcon />
          </Button>
          <MissionNameTitle
            name={missionName(form)}
            onRename={(name) => update({ name: name === form.personName.trim() ? '' : name })}
          />
        </div>

        <div className={styles.scroll}>
          {admin && <AssignCommander value={commanderId} onChange={setCommanderId} />}
          <MissingPersonFields form={form} errors={errors} photo={photo} onPhoto={setPhoto} onChange={update} />
          <ProfileSection form={form} onChange={update} />
          <div className={styles.points} aria-label="נראה לאחרונה ונקודת כינוס" role="group">
            <PointPicker
              provider={provider}
              title="נראה לאחרונה"
              pointName="נקודת הנראה לאחרונה"
              point={form.lkp}
              status={form.lkp ? { label: 'הוגדר', tone: 'ok' } : { label: 'חובה, לא הוגדר', tone: 'warn' }}
              mode={modes.lkp}
              mapActive={placing === 'lkp'}
              onActivateMap={() => activateMap('lkp')}
              onModeChange={(mode) => setMode('lkp', mode)}
              onChange={(point) => setPoint('lkp', point)}
              onPlaceFound={(place) => setFocus({ center: place.center })}
              error={errors.lkp}
            >
              {form.lkp && (
                <DateTimeField
                  label="תאריך ושעה שבהם נראה (חובה)"
                  value={form.lkpObservedAt}
                  onChange={(lkpObservedAt) => update({ lkpObservedAt })}
                  isInvalid={!!errors.lkpObservedAt}
                  errorMessage={errors.lkpObservedAt}
                />
              )}
            </PointPicker>
            <PointPicker
              provider={provider}
              title="נקודת כינוס"
              pointName="נקודת הכינוס"
              point={form.rally}
              status={form.rally ? { label: 'הוגדרה', tone: 'ok' } : { label: 'חובה, לא הוגדרה', tone: 'warn' }}
              mode={modes.rally}
              mapActive={placing === 'rally'}
              onActivateMap={() => activateMap('rally')}
              onModeChange={(mode) => setMode('rally', mode)}
              onChange={(point) => setPoint('rally', point)}
              onPlaceFound={(place) => setFocus({ center: place.center })}
              error={errors.rally}
            />
          </div>
        </div>

        <CreateFooter
          form={form}
          errors={errors}
          needsCommander={admin && !commanderId}
          online={online}
          failure={failure}
          creating={creating}
          onCancel={onCancel}
        />
      </Form>
    </>
  );
}
