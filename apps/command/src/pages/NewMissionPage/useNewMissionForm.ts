import type { LngLat } from '@trace/geo';
import { emptyMissionMapData } from '@trace/map';
import { useMemo, useRef, useState } from 'react';
import { ApiRequestError } from '../../api';
import { useAdminCreateMission } from '../../admin/adminQueries';
import { useWarnBeforeUnload } from '../../hooks/useWarnBeforeUnload';
import type { MapFocus } from '../../map/MissionMap';
import { ageError } from '../../mission/missingPersonForm';
import { useProfileRun } from './PersonStep/ProfileCard/useProfileRun';
import { emptyForm, hasUnsavedChanges, missingItems, toCreateBody, type NewMissionForm } from './newMissionForm';

export type PointKind = 'lkp' | 'rally';
export type StepNumber = 1 | 2 | 3;

interface Input {
  /** Without a connection, a mission cannot be created (UC-C01). */
  online: boolean;
}

/**
 * The new-mission flow (UC-C02): what was typed, the step it is on, the point a click on the map sets now, and creating
 * the mission. Only the points, the time of the last sighting and the commander are needed to open it.
 */
export function useNewMissionForm({ online }: Input) {
  const [form, setForm] = useState<NewMissionForm>(emptyForm);
  const [photo, setPhoto] = useState<File | null>(null);
  const [commanderId, setCommanderId] = useState('');
  const [step, setStep] = useState<StepNumber>(1);
  // The point the next click on the map sets: the last known point first, then the rally point.
  const [active, setActive] = useState<PointKind | null>('lkp');
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const create = useAdminCreateMission();
  // A second click lands before `isPending` has re-rendered the button, so the send is remembered here.
  const sending = useRef(false);
  // The questionnaire lives here, not in its card, so its answers survive a move between the steps.
  const profileRun = useProfileRun(form.age.trim() && !ageError(form.age) ? Number(form.age) : null);
  const unsaved = !create.data && (profileRun.answered > 0 || hasUnsavedChanges(form, photo, commanderId));
  useWarnBeforeUnload(unsaved);

  const update = (changes: Partial<NewMissionForm>) => setForm((current) => ({ ...current, ...changes }));

  const setPoint = (kind: PointKind, point: LngLat) => {
    const next = { ...form, [kind]: point };
    update(kind === 'lkp' ? { lkp: point } : { rally: point });
    // Done with this point: the other one is next, if it is not set yet.
    const other: PointKind = kind === 'lkp' ? 'rally' : 'lkp';
    setActive(next[other] ? null : other);
  };

  const missing = missingItems(form, commanderId);
  const mapData = useMemo(
    () => ({
      ...emptyMissionMapData,
      lkp: form.lkp ? { id: 'lkp', position: form.lkp, time: form.lkpObservedAt.slice(11, 16) } : null,
      rally: form.rally,
    }),
    [form.lkp, form.lkpObservedAt, form.rally],
  );

  const submit = () => {
    if (missing.length > 0 || !online || sending.current) return;
    sending.current = true;
    const done = () => (sending.current = false);
    create.mutate({ body: { ...toCreateBody(form), commanderId }, photo }, { onSettled: done });
  };

  const failure =
    create.error instanceof ApiRequestError && create.error.code === 'NETWORK_ERROR'
      ? 'אין חיבור לשרת. המסע לא נוצר.'
      : create.error
        ? 'המסע לא נוצר. בדקו את הפרטים ונסו שוב.'
        : null;

  return {
    form,
    update,
    photo,
    setPhoto,
    commanderId,
    setCommanderId,
    step,
    goTo: setStep,
    active,
    setActive,
    setPoint,
    focus,
    setFocus,
    mapData,
    missing,
    submit,
    failure,
    unsaved,
    profileRun,
    creating: create.isPending,
    created: create.data ?? null,
  };
}
