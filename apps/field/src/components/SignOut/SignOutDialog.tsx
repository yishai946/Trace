import { typography } from '@trace/design';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { useSignOut } from '../../auth';
import { routes } from '../../navigation/routes';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { FullScreenDialog } from '../FullScreenDialog';
import { Screen } from '../Screen';

export type SignOutState = 'active' | 'unsent' | 'confirm';

const WORDS: Record<SignOutState, { heading: string; text: string; stay: string; leave: string | null }> = {
  active: {
    heading: 'אתה באמצע מסע',
    text: 'כדי להתנתק צריך קודם לסיים פעילות (עוד ← סיימתי פעילות). עד אז המעקב, הדיווחים וה-SOS ממשיכים לעבוד.',
    stay: 'הבנתי',
    leave: null,
  },
  unsent: {
    heading: 'יש נתונים שעוד לא נשלחו',
    text: 'דיווחים או עדכונים ממתינים בטלפון לקליטה. התנתקות תמחק אותם, והם לא יגיעו למנהל.',
    stay: 'להישאר מחובר',
    leave: 'התנתק ומחק',
  },
  confirm: {
    heading: 'להתנתק?',
    text: 'בכניסה הבאה תצטרך קוד SMS. ההיסטוריה והפרופיל שלך נשמרים.',
    stay: 'להישאר מחובר',
    leave: 'התנתק',
  },
};

/** What signing out means now, asked once more before anything is forgotten. */
export function SignOutDialog({ state, onClose }: { state: SignOutState; onClose: () => void }) {
  const { color } = useTheme().theme;
  const router = useRouter();
  const signOut = useSignOut();
  const [leaving, setLeaving] = useState(false);
  const { heading, text, stay, leave } = WORDS[state];

  const confirm = async () => {
    setLeaving(true);
    await signOut();
    // Nothing of this searcher stays underneath to go back to.
    if (router.canDismiss()) router.dismissAll();
    router.replace(routes.login);
  };

  return (
    <FullScreenDialog onRequestClose={onClose} accessibilityViewIsModal aria-label="התנתקות">
      <Screen
        title="התנתקות"
        leading={<Button label="חזרה" icon="back" variant="ghost" disabled={leaving} onPress={onClose} />}
        onOpenSos={onClose}
        footer={
          <>
            <Button label={stay} variant="primary" size="xl" block disabled={leaving} onPress={onClose} />
            {leave ? (
              <Button
                label={leave}
                variant="dangerOutline"
                size="xl"
                block
                disabled={leaving}
                onPress={() => void confirm()}
              />
            ) : null}
          </>
        }
      >
        <Text accessibilityRole="header" style={[typography.fieldHeading, { color: color.ink }]}>
          {heading}
        </Text>
        <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>{text}</Text>
      </Screen>
    </FullScreenDialog>
  );
}
