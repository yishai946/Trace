import { radius, size, spacing, typography } from '@trace/design';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '../../theme';
import { FieldError } from '../FieldError';

export interface TextFieldProps extends Omit<TextInputProps, 'style' | 'accessibilityLabel'> {
  /** Shown above the input and read as its name. */
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  /** The one message under the field; marks it invalid. It never blocks another try. */
  error?: string | null;
  /** Latin values such as a phone number: written left to right (`.tc-input--ltr`). */
  ltr?: boolean;
  /** The one field of a screen that asks one question, such as the phone number at sign-in. */
  big?: boolean;
  /** The taller text area of the field report (Fm08). Only with `multiline`. */
  tall?: boolean;
}

/** Trace Console TextField for React Native: a label above an input, with its error under it. */
export function TextField({
  label,
  error,
  ltr = false,
  big = false,
  tall = false,
  editable,
  multiline,
  ...props
}: TextFieldProps) {
  const { color } = useTheme().theme;
  return (
    <View style={styles.field}>
      <Text importantForAccessibility="no" aria-hidden style={[typography.fieldMeta, { color: color.inkSecondary }]}>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        aria-invalid={!!error}
        editable={editable}
        multiline={multiline}
        placeholderTextColor={color.inkMuted}
        style={[
          styles.input,
          big ? typography.fieldHeading : typography.fieldBody,
          {
            // Not faded while it is being sent: it must stay readable in the sun.
            color: editable === false ? color.inkSecondary : color.ink,
            backgroundColor: color.surfaceSunken,
            borderColor: error ? color.warning : color.borderField,
          },
          big && styles.big,
          multiline && styles.multiline,
          multiline && tall && styles.tall,
          ltr && styles.ltr,
        ]}
        {...props}
      />
      {error ? <FieldError message={error} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.space2 },
  input: {
    minHeight: size.controlHXl,
    paddingHorizontal: spacing.space5,
    borderWidth: 1,
    borderRadius: radius.radiusMd,
  },
  big: { minHeight: size.controlHXxl },
  // A text area (Fm09): taller than a single line, text from the top.
  multiline: { minHeight: size.textareaMinH, paddingVertical: spacing.space4, textAlignVertical: 'top' },
  // The report's text area (Fm08) is taller than the sighting's (Fm09).
  tall: { minHeight: size.textareaLgMinH },
  // The page is right to left, so the end of the field is its right edge (`.tc-input--ltr`). RN has no `end` alignment.
  ltr: { writingDirection: 'ltr', textAlign: 'right' },
});
