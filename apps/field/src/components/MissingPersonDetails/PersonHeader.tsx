import { spacing, typography } from '@trace/design';
import type { Mission } from '@trace/schemas';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ltr } from '../../i18n/rtl';
import { useTheme } from '../../theme';
import { MissingPersonPhoto } from '../MissingPersonPhoto';

interface PersonHeaderProps {
  person: Mission['missingPerson'];
  /** The details are the copy saved on the phone. */
  fromPhone: boolean;
}

/** The photo beside the name and age, so what to look for stays on the first screen; a tap shows the photo in full. */
export function PersonHeader({ person, fromPhone }: PersonHeaderProps) {
  const { color } = useTheme().theme;
  const [enlarged, setEnlarged] = useState(false);
  return (
    <View style={enlarged ? styles.stacked : styles.row}>
      {person.photoUrl ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={enlarged ? 'הקטן את התמונה' : 'הגדל את התמונה'}
          onPress={() => setEnlarged(!enlarged)}
          style={enlarged ? undefined : styles.photo}
        >
          <MissingPersonPhoto url={person.photoUrl} large fromPhone={fromPhone} />
        </Pressable>
      ) : null}
      <View style={enlarged ? undefined : styles.text}>
        <Text accessibilityRole="header" style={[typography.fieldHeading, { color: color.ink }]}>
          {person.name ?? 'שם הנעדר לא הוזן'}
        </Text>
        {person.age === null ? null : (
          <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>{`גיל ${ltr(person.age)}`}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.space7 },
  stacked: { gap: spacing.space6 },
  // About a third of the width, whatever the phone.
  photo: { flex: 1 },
  text: { flex: 2, gap: spacing.space2 },
});
