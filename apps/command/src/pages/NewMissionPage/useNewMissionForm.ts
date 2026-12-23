import type { LngLat } from '@trace/geo';
import { emptyMissionMapData } from '@trace/map';
import type { Mission } from '@trace/schemas';
import { useMemo, useState, type FormEvent } from 'react';
import { ApiRequestError } from '../../api';
import { focusField } from '../../hooks/focusField';
import type { MapFocus } from '../../map/MissionMap';
import { useCreateMission } from '../../mission/missionQueries';
import { emptyForm, toCreateBody, validate, type FormErrors, type NewMissionForm } from './newMissionForm';
import type { PlaceMode } from './PointPicker';

export type PointKind = 'lkp' | 'rally';

/** The point whose "map" way is open and that map clicks go to; with both open, the one chosen last. */
function mapTarget(modes: Record<PointKind, PlaceMode>, last: PointKind): PointKind | null {
  if (modes[last] === 'map') return last;
  const other: PointKind = last === 'lkp' ? 'rally' : 'lkp';
  return modes[other] === 'map' ? other : null;
}

interface Input {
  /** Without a connection, a mission cannot be created (UC-C01). */
  online: boolean;
  onCreated: (mission: Mission, photoFailed: boolean) => void;
}

/** The new-mission form (UC-C02): what was typed, where its two points are, and creating the mission. */
export function useNewMissionForm({ online, onCreated }: Input) {
  const [form, setForm] = useState<NewMissionForm>(emptyForm);
  const [photo, setPhoto] = useState<File | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [modes, setModes] = useState<Record<PointKind, PlaceMode>>({ lkp: 'map', rally: 'search' });
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const create = useCreateMission();

  // The two points choose their way independently; a map click goes to one of them: the one asked for last.
  const [lastOnMap, setLastOnMap] = useState<PointKind>('lkp');
  const placing = mapTarget(modes, lastOnMap);

  const update = (changes: Partial<NewMissionForm>) => {
    const next = { ...form, ...changes };
    setForm(next);
    // Once the commander has tried to create, the marks follow what they fix.
    if (Object.keys(errors).length > 0) setErrors(validate(next));
  };

  const setMode = (kind: PointKind, mode: PlaceMode) => {
    setModes((current) => ({ ...current, [kind]: mode }));
    if (mode === 'map') setLastOnMap(kind);
  };

  const setPoint = (kind: PointKind, point: LngLat) => update(kind === 'lkp' ? { lkp: point } : { rally: point });

  const mapData = useMemo(
    () => ({
      ...emptyMissionMapData,
      lkp: form.lkp ? { id: 'lkp', position: form.lkp, time: form.lkpObservedAt.slice(11, 16) } : null,
      rally: form.rally,
    }),
    [form.lkp, form.lkpObservedAt, form.rally],
  );

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) focusField(e.currentTarget);
    if (Object.keys(found).length > 0 || !online) return;
    create.mutate(
      { body: toCreateBody(form), photo },
      { onSuccess: ({ mission, photoFailed }) => onCreated(mission, photoFailed) },
    );
  };

  const failure =
    create.error instanceof ApiRequestError && create.error.code === 'NETWORK_ERROR'
      ? 'אין חיבור לשרת. המסע לא נוצר.'
      : create.error
        ? 'המסע לא נוצר. בדקו את הפרטים ונסו שוב.'
        : null;

  return {
    form,
    photo,
    setPhoto,
    errors,
    modes,
    focus,
    setFocus,
    placing,
    activateMap: setLastOnMap,
    mapData,
    failure,
    creating: create.isPending,
    update,
    setMode,
    setPoint,
    submit,
  };
}
