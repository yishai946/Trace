import { radius, size, spacing, typography } from '@trace/design';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { apiBaseUrl } from '../api';
import { useSavedMission, useSavedPhotoUri } from '../offline/savedPackage';
import { useSession } from '../state/session';
import { useTheme } from '../theme';

/** The saved photo, when it is the one the mission points to: a photo saved for an older version must not show. */
function useSavedPhoto(url: string | null): string | null {
  const savedUri = useSavedPhotoUri().data;
  const savedFor = useSavedMission().data?.missingPerson.photoUrl;
  return savedFor === url ? (savedUri ?? null) : null;
}

/**
 * The missing person's photo, fetched with the searcher's token (members only, UC-F04). When it cannot be fetched
 * (no connection) the copy saved by the offline package shows. The wireframes' placeholder (`.tcx-ph`) stands in when
 * there is none.
 */
export function MissingPersonPhoto({
  url,
  large = false,
  fromPhone = false,
}: {
  url: string | null;
  large?: boolean;
  /** The mission shown is the saved copy: the saved photo goes with it, with no request to a server that is not there. */
  fromPhone?: boolean;
}) {
  const { color } = useTheme().theme;
  const token = useSession((s) => s.token);
  const [failed, setFailed] = useState(false);
  const saved = useSavedPhoto(url);
  const frame = large ? styles.large : styles.small;
  const alt = 'תמונת הנעדר';
  const showSaved = !!url && !!saved && (fromPhone || failed || !apiBaseUrl || !token);
  if (showSaved) {
    return <Image accessibilityLabel={alt} source={{ uri: saved }} resizeMode="cover" style={[frame, styles.image]} />;
  }
  // A mission without a photo shows no frame at all: an empty square with a caption says nothing.
  if (!url) return null;
  if (!apiBaseUrl || !token || failed) {
    return (
      <View
        style={[large ? styles.emptyLarge : styles.small, styles.placeholder, { backgroundColor: color.surfaceRaised }]}
      >
        <Text style={[typography.caption, { color: color.inkMuted }]}>תמונה</Text>
      </View>
    );
  }
  return (
    <Image
      accessibilityLabel={alt}
      source={{ uri: `${apiBaseUrl.replace(/\/$/, '')}${url}`, headers: { authorization: `Bearer ${token}` } }}
      onError={() => setFailed(true)}
      resizeMode="cover"
      style={[frame, styles.image]}
    />
  );
}

const styles = StyleSheet.create({
  small: { width: size.photoW, height: size.photoH },
  large: { alignSelf: 'stretch', aspectRatio: size.photoW / size.photoH },
  // No photo: a compact placeholder, not a full-width empty frame.
  emptyLarge: { alignSelf: 'stretch', height: size.photoH },
  image: { borderRadius: radius.radiusMd },
  placeholder: {
    borderRadius: radius.radiusMd,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: spacing.space2,
  },
});
