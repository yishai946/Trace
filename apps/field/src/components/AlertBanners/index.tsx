import { size, spacing } from '@trace/design';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWithdrawOutsideAlert } from '../../mission/useWithdrawOutsideAlert';
import { useWithdrawPauseAlert } from '../../mission/useWithdrawPauseAlert';
import { useTheme } from '../../theme';
import { pendingTokens } from '../../theme/pending';
import { AlertCard } from './AlertCard';
import { useAlertCards } from './useAlertCards';

/**
 * The alerts the app raised while it is open, as one card that floats over the mission screens, so they never pile up
 * or push the screen down. It starts below the bar with the SOS circle and below the
 * notice at the top of the map. Each opens its screen when it has
 * one and can be closed, which brings up the next.
 */
export function AlertBanners() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [card, ...rest] = useAlertCards();
  useWithdrawPauseAlert();
  useWithdrawOutsideAlert();
  if (!card) return null;
  return (
    <View style={[styles.area, { top: insets.top + size.controlHTile * 2 + size.controlHLg }]} pointerEvents="box-none">
      <View style={[styles.card, { backgroundColor: theme.color.surface, boxShadow: theme.shadow.shadowPanel }]}>
        {/* A card of its own per alert, so a screen reader hears the next one as new. */}
        <AlertCard key={card.key} card={card} more={rest.length} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  area: { position: 'absolute', start: spacing.space5, end: spacing.space5, alignItems: 'center' },
  card: { width: '100%', maxWidth: pendingTokens.phoneColumnMaxW },
});
