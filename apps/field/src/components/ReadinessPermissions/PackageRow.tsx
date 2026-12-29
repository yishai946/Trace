import { typography } from '@trace/design';
import { Text } from 'react-native';
import { ltr } from '../../i18n/rtl';
import type { OfflinePackage } from '../../offline/useOfflinePackage';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Meter } from '../Meter';
import { ChecklistRow } from './ChecklistRow';

const REFUSED = 'ההורדה נכשלה. אפשר לנסות שוב.';
const CUT_OFF = 'ההורדה נקטעה. היא תמשיך כשהחיבור יחזור.';

/** The offline package as one line of the list (UC-F03): saved, downloading, or cut off with a way to try again. */
export function PackageRow({ status, progress, refused, retry }: OfflinePackage) {
  const { color } = useTheme().theme;
  if (status === 'ready') return <ChecklistRow done label="מפה ופרטי המסע שמורים בטלפון" />;
  if (status === 'checking') return <ChecklistRow done={false} openIcon="download" label="מפה ופרטי המסע" />;
  if (status === 'interrupted') {
    return (
      <ChecklistRow done={false} label="מפה ופרטי המסע" action={<Button label="נסה שוב" size="sm" onPress={retry} />}>
        <Text accessibilityLiveRegion="polite" style={[typography.caption, { color: color.inkSecondary }]}>
          {refused ? REFUSED : CUT_OFF}
        </Text>
      </ChecklistRow>
    );
  }
  return (
    <ChecklistRow done={false} openIcon="download" label={`מוריד מפה ופרטי המסע, ${ltr(`${progress.percent}%`)}`}>
      <Meter percent={progress.percent} label="התקדמות ההורדה" />
    </ChecklistRow>
  );
}
