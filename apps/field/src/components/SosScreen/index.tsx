import { spacing } from '@trace/design';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCurrentFix } from '../../location/useCurrentFix';
import { endedSentence, ownActiveSos, ownClosedSos, sosLocationOf } from '../../sos/sosList';
import { sosSendFailure } from '../../sos/sendFailure';
import { useActivateSos } from '../../sos/useActivateSos';
import { useCloseSos } from '../../sos/useCloseSos';
import { useMissionSos } from '../../sos/useMissionSos';
import { useMissionPolygons } from '../../mission/queries';
import { useSession } from '../../state/session';
import { Notice } from '../Notice';
import { OutOfSight } from '../OutOfSight';
import { Screen } from '../Screen';
import { SosActivation } from '../SosActivation';
import { SosActive } from '../SosActive';
import { SosCalls } from '../SosCalls';

/** Fm12: the SOS tab (UC-F13). It shows the activation view, or the active SOS with a way to close it. */
export function SosScreen() {
  const participation = useSession((s) => s.participation);
  const list = useMissionSos();
  const polygons = useMissionPolygons();
  const { fix } = useCurrentFix({ prompt: false });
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
  // The SOS often turns active while the finger is still on the button. Android then never reports the release of a
  // removed view, and the next tap anywhere is lost (#644), so the button stays mounted until the finger lifts.
  const [held, setHeld] = useState(false);

  const send = (message: string) => activate.mutate({ message, location: sosLocationOf(fix) });

  return (
    <Screen title="SOS" tabbed footer={<SosCalls />}>
      <View style={styles.stack}>
        {list.isError ? (
          <Notice icon="alert" tone="warn">
            לא הצלחנו לבדוק אם יש SOS פעיל. אפשר עדיין להפעיל SOS.
          </Notice>
        ) : null}
        {active ? (
          <SosActive
            sos={active}
            closing={close.isPending}
            closeFailure={sosSendFailure(close.error)}
            onClose={(onFailed) => close.mutate(active.id, { onError: onFailed })}
          />
        ) : null}
        {!active || held ? (
          <OutOfSight hidden={Boolean(active)}>
            <SosActivation
              callsign={participation?.callsign ?? null}
              polygonName={polygonName}
              fix={fix}
              sending={activate.isPending}
              failure={sosSendFailure(activate.error)}
              endedNote={endedNote}
              onActivate={send}
              onHeldChange={setHeld}
            />
          </OutOfSight>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ stack: { gap: spacing.space6 } });
