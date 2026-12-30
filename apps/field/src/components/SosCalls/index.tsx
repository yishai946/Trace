import { spacing } from '@trace/design';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMission } from '../../mission/queries';
import { dial, EMERGENCY_NUMBER } from '../../phone';
import { Button } from '../Button';
import { CallCommanderButton } from '../CallCommanderButton';
import { Notice } from '../Notice';

/**
 * `row`: side by side under the hold button. `active`: the commander first, as the one who runs the SOS.
 * `urgent`: the SOS reached no one, so emergency services come first and are the biggest (UC-F13, decision 24).
 */
export type SosCallsLayout = 'row' | 'active' | 'urgent';

/**
 * Fm12: the commander and emergency services, always on the SOS screen (UC-F14, decision 79).
 * Both go through the regular dialer, so they work with no connection.
 */
export function SosCalls({ layout }: { layout: SosCallsLayout }) {
  const [failed, setFailed] = useState(false);
  const row = layout === 'row';
  // Without the commander's phone there is no first half, and the emergency call takes the whole row.
  const hasCommander = Boolean(useMission().data?.commander.phoneNumber);
  const emergency = (
    <View style={row ? styles.half : null}>
      <Button
        label={`חירום ${EMERGENCY_NUMBER}`}
        accessibilityLabel={`התקשר לחירום ${EMERGENCY_NUMBER}`}
        variant="danger"
        size={layout === 'urgent' ? 'xl' : 'lg'}
        block
        icon="phone"
        onPress={() => void dial(EMERGENCY_NUMBER).then((opened) => setFailed(!opened))}
      />
    </View>
  );
  const commander = hasCommander ? (
    <View style={row ? styles.half : null}>
      <CallCommanderButton size={row ? 'lg' : 'xl'} variant={layout === 'active' ? 'primary' : undefined} />
    </View>
  ) : null;
  return (
    <View style={styles.stack}>
      {failed ? (
        <Notice icon="alert" tone="warn" live>
          {`לא ניתן לפתוח את החייגן. אפשר להתקשר ידנית לשירותי החירום (${EMERGENCY_NUMBER}).`}
        </Notice>
      ) : null}
      <View style={row ? styles.row : styles.stack}>
        {layout === 'urgent' ? emergency : commander}
        {layout === 'urgent' ? commander : emergency}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.space4 },
  row: { flexDirection: 'row', gap: spacing.space4 },
  half: { flex: 1 },
});
