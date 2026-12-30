import { spacing } from '@trace/design';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { goBackOr } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { sosSendFailure } from '../../sos/sendFailure';
import { Button } from '../Button';
import { Notice } from '../Notice';
import { OutOfSight } from '../OutOfSight';
import { Screen } from '../Screen';
import { SosActivation } from '../SosActivation';
import { SosActive } from '../SosActive';
import { SosCalls } from '../SosCalls';
import { sosHeader } from './sosHeader';
import { useSosScreen } from './useSosScreen';

/**
 * Fm12: the SOS screen (UC-F13). It shows the activation view, or the active SOS with a way to close it. `overForm`: opened
 * on top of a report form, so no tab bar is under it.
 */
export function SosScreen({ overForm = false }: { overForm?: boolean }) {
  const router = useRouter();
  const screen = useSosScreen();
  const { callsign, fix, list, sending, close, active, polygonName, endedNote, failure } = screen;

  return (
    <Screen
      {...sosHeader(active, failure !== null, polygonName)}
      leading={<Button label="חזרה" icon="back" variant="ghost" onPress={() => goBackOr(router, routes.map)} />}
      tabbed={!overForm}
      sos={false}
      // While active, or after a failed send, the calls move up into the screen, where they are part of its order.
      footer={active || failure ? undefined : <SosCalls layout="row" />}
    >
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
            calls={<SosCalls layout="active" />}
          />
        ) : null}
        {!active || screen.held ? (
          <OutOfSight hidden={Boolean(active)}>
            <SosActivation
              callsign={callsign}
              fix={fix}
              sending={sending}
              failure={failure}
              calls={<SosCalls layout="urgent" />}
              endedNote={endedNote}
              onDismissFailure={screen.dismissFailure}
              onActivate={screen.send}
              onHeldChange={screen.setHeld}
            />
          </OutOfSight>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ stack: { gap: spacing.space6 } });
