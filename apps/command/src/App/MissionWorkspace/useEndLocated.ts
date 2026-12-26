import { canEndMissionLocated } from '@trace/domain';
import type { LngLat } from '@trace/geo';
import type { EndMissionLocatedBody, Mission, Sos, StopMissionBody } from '@trace/schemas';
import { useCallback, useState } from 'react';
import type { PlaceMode } from '../../map/PlacePicker';
import { endLocatedErrorMessage } from '../../mission/endLocatedErrorMessage';
import { pauseErrorMessage } from '../../mission/pauseErrorMessage';
import { endErrorMessage } from '../../mission/errorMessage';
import {
  useEndMissionLocated,
  useEndParticipation,
  useMissionPause,
  useParticipants,
  useSosList,
  useStopMission,
} from '../../mission/missionQueries';

const activeSenders = (list: Sos[] | undefined) =>
  (list ?? []).filter((sos) => sos.status === 'active').map((sos) => sos.sender.name);

/** Ending the mission, as "the missing person was located" (UC-C16) or by stopping the search (UC-C17), from the mission control panel. */
export function useEndLocated(mission: Mission, online: boolean) {
  const end = useEndMissionLocated(mission.id);
  const stop = useStopMission(mission.id);
  const pause = useMissionPause(mission.id, 'pause');
  const resume = useMissionPause(mission.id, 'resume');
  const participants = useParticipants(mission.id);
  const endParticipation = useEndParticipation(mission.id);
  /** Searchers who have not ended their activity: the server refuses to end the mission while any remain (decision 102). */
  const inField = (participants.data ?? []).filter((participant) => participant.status !== 'ended');
  const sos = useSosList(mission.id);
  /** Whose SOS is still active: the mission cannot end until it is closed (#800). */
  const sosActive = activeSenders(sos.data);
  const [point, setPoint] = useState<LngLat | null>(null);
  /** The commander chose "הנעדר אותר": only then is the place a found spot on the map and a click sets it. */
  const [locating, setLocating] = useState(false);
  const [mode, setMode] = useState<PlaceMode>('map');
  const [error, setError] = useState<string | null>(null);
  const setWay = useCallback((way: 'located' | 'stopped') => setLocating(way === 'located'), []);
  const open = canEndMissionLocated(mission.status);
  // While an SOS is active the ways to end are greyed and explain it themselves (#800): the chosen way and an earlier
  // failure are forgotten, so neither is back once the SOS is closed.
  if (sosActive.length > 0 && (locating || error !== null)) {
    setLocating(false);
    setError(null);
  }
  /** Ends the activity of everyone still in the field, then runs `finish`; a failure shows its message and stops. */
  const clearFieldThen = async (finish: () => void) => {
    setError(null);
    try {
      // Asked again now: nobody's activity is ended for an end the server would refuse.
      if (activeSenders((await sos.refetch({ throwOnError: true })).data).length > 0) return;
    } catch (e) {
      setError(endLocatedErrorMessage(e));
      return;
    }
    try {
      // Without the list in hand (still loading) the searchers in the field are not known: fetch it, never assume nobody is.
      const current = participants.data ?? (await participants.refetch()).data ?? [];
      for (const participant of current.filter((p) => p.status !== 'ended')) {
        await endParticipation.mutateAsync({ missionId: mission.id, participantId: participant.id });
      }
    } catch (e) {
      setError(endErrorMessage(e));
      return;
    }
    finish();
  };

  return {
    point,
    locating,
    setWay,
    setPoint,
    mode,
    setMode,
    error,
    clearError: () => setError(null),
    inField: inField.map((participant) => participant.name),
    sosActive,
    offline: !online,
    busy: endParticipation.isPending || end.isPending || stop.isPending || pause.isPending || resume.isPending,
    /** A click on the map sets the place while the form asks for one. */
    placesOnMap: open && locating && mode === 'map' && !end.isPending && !stop.isPending,
    end: (body: EndMissionLocatedBody) =>
      void clearFieldThen(() => end.mutate(body, { onError: (e) => setError(endLocatedErrorMessage(e)) })),
    pause: () => {
      setError(null);
      pause.mutate(undefined, { onError: (e) => setError(pauseErrorMessage(e)) });
    },
    resume: () => {
      setError(null);
      resume.mutate(undefined, { onError: (e) => setError(pauseErrorMessage(e)) });
    },
    stop: (body: StopMissionBody) =>
      void clearFieldThen(() =>
        stop.mutate(body, { onError: (e) => setError(endLocatedErrorMessage(e, 'סיבת ההפסקה אינה תקינה.')) }),
      ),
  };
}
