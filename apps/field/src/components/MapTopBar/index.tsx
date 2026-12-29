import { spacing } from '@trace/design';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme';
import { DIAL_FAILED, useCallCommander } from '../CallCommanderButton/useCallCommander';
import { MapStatusLine } from '../MapStatusLine';
import { Notice } from '../Notice';
import { SosButton } from '../SosButton';
import { RoundCallButton } from './RoundCallButton';

/** The bar above the map: SOS, a call to the commander, and whether the searcher's location reaches them. */
export function MapTopBar() {
  const { color } = useTheme().theme;
  const { call, failed } = useCallCommander();
  return (
    <View style={[styles.bar, { backgroundColor: color.surface, borderBottomColor: color.border }]}>
      <View style={styles.row}>
        <SosButton large />
        {call ? <RoundCallButton onPress={call} /> : null}
        <MapStatusLine />
      </View>
      {failed ? (
        <Notice icon="alert" tone="warn" live>
          {DIAL_FAILED}
        </Notice>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { gap: spacing.space4, padding: spacing.space5, borderBottomWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4 },
});
