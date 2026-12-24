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
 * (UC-F04, decision 33). Outside the scrolling body, so it is never cut off; under the map it takes no height of its own.
 */
export function SheetHeader({ collapsed, onToggle, side, hasMission }: SheetHeaderProps) {
  const router = useRouter();
  return (
    <View>
      <SheetToggle hidden={side} collapsed={collapsed} onToggle={onToggle} />
      {hasMission ? (
        // Over the end of the handle's row, so the handle stays centred; beside the map there is no handle.
        <View style={side ? styles.alone : styles.end}>
          <Button label="פרטי נעדר מלאים" variant="ghost" onPress={() => openScreen(router, routes.missingPerson)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  end: { position: 'absolute', end: 0, top: 0, bottom: 0, justifyContent: 'center' },
  alone: { alignItems: 'flex-end' },
});
