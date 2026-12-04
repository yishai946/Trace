import { typography } from '@trace/design';
import { Text } from 'react-native';
import { useTheme } from '../../theme';

/** Under the join form, why "אשר והצטרף" is still disabled. */
export function JoinHint({ show, checking }: { show: boolean; checking: boolean }) {
  const { color } = useTheme().theme;
  if (!show) return null;
  return (
    <Text style={[typography.caption, { color: color.inkSecondary, textAlign: 'center' }]}>
      {checking ? 'בודק את הקוד…' : 'יש להזין קוד הצטרפות תקין או לסרוק קוד QR כדי להצטרף.'}
    </Text>
  );
}
