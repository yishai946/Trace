import { canEditMissionDetails } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import { useState, type FormEvent } from 'react';
import { useUpdateMissionDetails } from '../../mission/missionQueries';
import {
  fromMission,
  isChanged,
  toUpdateBody,
  validate,
  type DetailsErrors,
  type MissionDetailsForm,
} from './missionDetailsForm';

interface Input {
  mission: Mission;
  /** Without a connection, nothing can be saved. */
  online: boolean;
}

/** The mission details form (UC-C03): what was typed, what is wrong with it, and saving it with the new photo. */
export function useMissionDetailsForm({ mission, online }: Input) {
  // Read once at open: a change that arrives later does not overwrite what the commander is typing.
  const [form, setForm] = useState<MissionDetailsForm>(() => fromMission(mission));
  const [photo, setPhoto] = useState<File | null>(null);
  const [errors, setErrors] = useState<DetailsErrors>({});
  const [saved, setSaved] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  // The commander marks a change as significant (decision 34); the searchers are told by default, and the commander can switch it off.
  const [notify, setNotify] = useState(true);
  // The details were saved with the notice and only the photo is left to retry: the notice must not go out twice.
  const [notified, setNotified] = useState(false);
  const save = useUpdateMissionDetails(mission.id);

  const readOnly = !canEditMissionDetails(mission.status);
  const changed = isChanged(form, mission) || photo !== null;
  const canSave = online && !readOnly && changed && !save.isPending;

  const update = (changes: Partial<MissionDetailsForm>) => {
    const next = { ...form, ...changes };
    setForm(next);
    setSaved(false);
    setPhotoFailed(false);
    setNotified(false);
    // Once the commander has tried to save, the marks follow what they fix.
    if (Object.keys(errors).length > 0) setErrors(validate(next));
  };

  const choosePhoto = (file: File | null) => {
    setPhoto(file);
    setSaved(false);
    setPhotoFailed(false);
  };

  /** "בטל שינויים": back to the mission as saved, the chosen photo and the marks included. */
  const reset = () => {
    setForm(fromMission(mission));
    setPhoto(null);
    setErrors({});
    setSaved(false);
    setPhotoFailed(false);
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    // A form of a dialog (ending the mission) inside the page's tree reports its own submit here as well.
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0 || !canSave) return;
    save.mutate(
      { body: toUpdateBody(form, notify && !notified), photo },
      {
        onSuccess: (result) => {
          setSaved(!result.photoFailed);
          setPhotoFailed(result.photoFailed);
          setNotified(true);
          // What was adopted went with this save; a value chosen again later is the commander's own.
          setForm((current) => ({ ...current, adopted: undefined }));
          if (!result.photoFailed) setPhoto(null);
        },
      },
    );
  };

  return {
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
    reset,
    submit,
  };
}
