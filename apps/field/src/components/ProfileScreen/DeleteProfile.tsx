import { spacing, typography } from '@trace/design';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { Button } from '../Button';

/** "מחק את הפרופיל", asked once more before every field is deleted, here and at the commander's (UC-F18). */
export function DeleteProfile({ onDelete }: { onDelete: () => void }) {
  const { color } = useTheme().theme;
  const [asking, setAsking] = useState(false);
  if (!asking) return <Button label="מחק את הפרופיל" variant="ghost" block onPress={() => setAsking(true)} />;
  return (
    <View accessibilityRole="alert" style={styles.confirm}>
      <Text style={[typography.body, { color: color.ink }]}>למחוק את כל הפרטים? גם המנהל לא יראה אותם יותר.</Text>
      <View style={styles.buttons}>
        <Button
          label="מחק"
          variant="primary"
          onPress={() => {
            setAsking(false);
            onDelete();
          }}
        />
        <Button label="ביטול" onPress={() => setAsking(false)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  confirm: { gap: spacing.space4 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.space4 },
});
