import { radius, size, spacing, typography } from '@trace/design';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { apiBaseUrl } from '../../api';
import { useSession } from '../../state/session';
import { useTheme } from '../../theme';

/**
 * A report's photo thumbnail, fetched with the searcher's token (a report's photo is for those who may see the report,
 * decision 80). Nothing without a photo; the wireframe's placeholder (`.tcx-ph`) stands in when it cannot load (Fm10).
 */
export function ReportImage({ url }: { url: string | null }) {
  const { color } = useTheme().theme;
  const token = useSession((s) => s.token);
  const [failed, setFailed] = useState(false);
  if (!url) return null;
  if (!apiBaseUrl || !token || failed) {
    return (
      <View
        style={[styles.thumb, styles.placeholder, { backgroundColor: color.surfaceSunken, borderColor: color.border }]}
      >
        <Text style={[typography.caption, { color: color.inkMuted }]}>תמונה</Text>
      </View>
    );
  }
  return (
    <Image
      accessibilityLabel="תמונת הדיווח"
      source={{ uri: `${apiBaseUrl.replace(/\/$/, '')}${url}`, headers: { authorization: `Bearer ${token}` } }}
      onError={() => setFailed(true)}
      resizeMode="cover"
      style={[styles.thumb, styles.image]}
    />
  );
}

const styles = StyleSheet.create({
  thumb: { width: size.reportThumbH, height: size.reportThumbH },
  image: { borderRadius: radius.radiusMd },
  placeholder: {
    borderRadius: radius.radiusMd,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: spacing.space2,
  },
});
