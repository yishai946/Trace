import { useEffect, useState } from 'react';
import { useLiveFix } from '../../location/useLiveFix';
import { useMissionPolygons } from '../../mission/queries';
import { endedSentence, ownActiveSos, ownClosedSos, sosLocationOf } from '../../sos/sosList';
import { sosSendFailure } from '../../sos/sendFailure';
import { undeliveredError, useActivateSos } from '../../sos/useActivateSos';
import { useCloseSos } from '../../sos/useCloseSos';
import { useMissionSos } from '../../sos/useMissionSos';
import { useSession } from '../../state/session';

/** What the SOS screen shows and can do: the searcher's own SOS, the last send and close, and the held button. */
export function useSosScreen() {
  const participation = useSession((s) => s.participation);
  const list = useMissionSos();
  const polygons = useMissionPolygons();
  const fix = useLiveFix();
  const activate = useActivateSos();
  const close = useCloseSos();

  const active = ownActiveSos(list.data ?? [], participation?.id);
  const closed = ownClosedSos(list.data ?? [], participation?.id);
  const activeId = active?.id;
  const { reset: resetClose } = close;
  // A close failure belongs to the SOS it happened on, not to the next one.
  useEffect(() => resetClose(), [activeId, resetClose]);
  const polygonName = polygons.data?.find((p) => p.id === participation?.polygonId)?.name ?? null;
  const endedNote = endedSentence(closed);
  const failure = sosSendFailure(undeliveredError(activate, list.data, participation?.id));
  // The SOS often turns active while the finger is still on the button. Removing it then made Android lose the next
  // tap anywhere (#644), so it stays mounted until the finger lifts.
  const [held, setHeld] = useState(false);

  const send = (message: string) => activate.mutate({ message, location: sosLocationOf(fix) });
  return {
    callsign: participation?.callsign ?? null,
    fix,
    list,
    activate,
    close,
    active,
    polygonName,
    endedNote,
    failure,
    held,
    setHeld,
    send,
  };
}
