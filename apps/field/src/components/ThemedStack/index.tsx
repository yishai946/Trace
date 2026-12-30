import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useWideWindow } from '../../orientation/useWideWindow';
import { useActivityOver } from '../../state/useActivityOver';
import { statusBarStyle, useTheme } from '../../theme';
import { pendingTokens } from '../../theme/pending';
import { Splash } from '../Splash';

/** The app's screens in the theme's colours, under the splash until it is done. */
export function ThemedStack() {
  const { themeId, theme } = useTheme();
  const [splashDone, setSplashDone] = useState(false);
  // In a wide window each screen keeps its own column (PhoneColumn), so the mission map can use the whole width and
  // does not jump when another screen opens over it.
  const wide = useWideWindow();
  const over = useActivityOver();
  return (
    <>
      <StatusBar style={statusBarStyle(themeId)} />
      {/* Hidden from VoiceOver and TalkBack while the splash covers it, so nothing behind it can be focused. */}
      <View style={[styles.sides, { backgroundColor: theme.color.surfaceSunken }]}>
        <View
          testID="app-column"
          style={[styles.stack, !wide && styles.column]}
          accessibilityElementsHidden={!splashDone}
          importantForAccessibility={splashDone ? 'auto' : 'no-hide-descendants'}
        >
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.color.surface } }}>
            {/* Once the activity is over the forms leave the history, wherever they are in it (UC-C18, UC-F15). */}
            <Stack.Protected guard={!over}>
              <Stack.Screen name="report" options={{ presentation: 'modal' }} />
              <Stack.Screen name="report-edit" options={{ presentation: 'modal' }} />
              <Stack.Screen name="sighting" options={{ presentation: 'modal' }} />
            </Stack.Protected>
            {/* Above the modal forms; no swipe to dismiss, which would fight the hold on the SOS button. */}
            <Stack.Screen name="sos-over-form" options={{ presentation: 'fullScreenModal' }} />
          </Stack>
        </View>
      </View>
      {!splashDone && <Splash onDone={() => setSplashDone(true)} />}
    </>
  );
}

const styles = StyleSheet.create({
  // A tablet shows the phone layout in a centred column instead of stretching it over the whole width.
  sides: { flex: 1, alignItems: 'center' },
  stack: { flex: 1, width: '100%' },
  column: { maxWidth: pendingTokens.phoneColumnMaxW },
});
