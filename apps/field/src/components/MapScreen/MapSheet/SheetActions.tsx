import { spacing } from '@trace/design';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { openScreen } from '../../../navigation/navigate';
import { routes } from '../../../navigation/routes';
import { Button } from '../../Button';

/** The searcher's two main actions, always in reach at the foot of the sheet. */
export function SheetActions({ assigned }: { assigned: boolean }) {
  const router = useRouter();
  return (
    <View style={styles.actions}>
      <View style={styles.action}>
        <Button
          label="דיווח"
          // One primary action per area: Start Search while assigned.
          variant={assigned ? 'secondary' : 'primary'}
          size="lg"
          block
          icon="plus"
          onPress={() => openScreen(router, routes.report)}
        />
      </View>
      <View style={styles.action}>
        <Button label="תצפית" size="lg" block icon="sighting" onPress={() => openScreen(router, routes.sighting)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.space4 },
  action: { flex: 1 },
});
