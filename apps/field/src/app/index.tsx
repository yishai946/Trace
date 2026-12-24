import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useStartRoute } from '../auth';
import { useTheme } from '../theme';

/** Decides where the app opens (UC-F01): sign-in, the name on first sign-in, or the app. The splash covers the wait. */
export default function Index() {
  const href = useStartRoute();
  const router = useRouter();
  // Back to the screen when it is already open under this one (a join link over the join screen), otherwise in place
  // of this gate: a second copy would stack up. Only while the gate is on top, so it never takes away a screen that a
  // tapped notification opened over it.
  useFocusEffect(
    useCallback(() => {
      if (href) router.dismissTo(href);
    }, [href, router]),
  );
  const { color } = useTheme().theme;
  return (
    <View style={[styles.wait, { backgroundColor: color.surface }]}>
      <ActivityIndicator color={color.inkMuted} accessibilityLabel="טוען" />
    </View>
  );
}

const styles = StyleSheet.create({
  wait: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
