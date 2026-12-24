import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useWideWindow } from '../../orientation/useWideWindow';
import { routes } from '../../navigation/routes';
import { useTheme } from '../../theme';
import { pendingTokens } from '../../theme/pending';
import { Splash } from '../Splash';

/** The app's screens in the theme's colours, under the splash until it is done. */
export function ThemedStack() {
  const { themeId, theme } = useTheme();
  const [splashDone, setSplashDone] = useState(false);
  const pathname = usePathname();
  // The mission map is the one screen that uses a tablet's whole width.
  const wideMap = useWideWindow() && pathname === routes.map;
  return (
    <>
      <StatusBar style={themeId === 'night' ? 'light' : 'dark'} />
      {/* Hidden from VoiceOver and TalkBack while the splash covers it, so nothing behind it can be focused. */}
      <View style={[styles.sides, { backgroundColor: theme.color.surfaceSunken }]}>
        <View
          testID="app-column"
          style={[styles.stack, !wideMap && styles.column]}
          accessibilityElementsHidden={!splashDone}
          importantForAccessibility={splashDone ? 'auto' : 'no-hide-descendants'}
        >
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.color.surface } }}>
            <Stack.Screen name="report" options={{ presentation: 'modal' }} />
            <Stack.Screen name="report-edit" options={{ presentation: 'modal' }} />
            <Stack.Screen name="sighting" options={{ presentation: 'modal' }} />
            <Stack.Screen name="missing-person" options={{ presentation: 'modal' }} />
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
