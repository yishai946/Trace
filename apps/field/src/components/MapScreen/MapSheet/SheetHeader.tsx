import { spacing } from '@trace/design';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { openScreen } from '../../../navigation/navigate';
import { routes } from '../../../navigation/routes';
import { Button } from '../../Button';
import { SheetToggle } from '../SheetToggle';

interface SheetHeaderProps {
  collapsed: boolean;
  onToggle: () => void;
  /** Beside the map there is nothing to shrink. */
  side: boolean;
  /** Without a mission loaded, the missing person's details have nowhere to open. */
  hasMission: boolean;
}

/**
 * The top of the map sheet: its handle and, beside it, the missing person's details, one tap away for the whole mission
 * (UC-F04, decision 33). Outside the scrolling body, so it is never cut off, and it takes no height of its own.
 */
export function SheetHeader({ collapsed, onToggle, side, hasMission }: SheetHeaderProps) {
  const router = useRouter();
  return (
    <View style={styles.row}>
      <View style={styles.handle}>
        <SheetToggle hidden={side} collapsed={collapsed} onToggle={onToggle} />
      </View>
      {hasMission ? (
        <Button label="פרטי נעדר מלאים" variant="ghost" onPress={() => openScreen(router, routes.missingPerson)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4 },
  handle: { flex: 1 },
});
