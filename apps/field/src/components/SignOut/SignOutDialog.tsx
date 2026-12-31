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

/** Long enough for the screens above the first one to be gone before it is replaced. */
const DISMISS_MS = 600;

const WORDS: Record<SignOutState, { heading: string; text: string; stay: string; leave: string | null }> = {
  active: {
    heading: 'אתה באמצע מסע',
    text: 'כדי לצאת מהחשבון צריך קודם לסיים פעילות (עוד ← סיימתי פעילות). עד אז המעקב, הדיווחים וה-SOS ממשיכים לעבוד.',
    stay: 'הבנתי',
    leave: null,
  },
  unsent: {
    heading: 'יש נתונים שעוד לא נשלחו',
    text: 'דיווחים, עדכונים או SOS עוד לא הגיעו למנהל. יציאה מהחשבון תמחק אותם מהטלפון.',
    stay: 'להישאר מחובר',
    leave: 'יציאה ומחיקה',
  },
  confirm: {
    heading: 'לצאת מהחשבון?',
    text: 'בכניסה הבאה תצטרך קוד SMS. ההיסטוריה והפרופיל שלך נשמרים.',
    stay: 'להישאר מחובר',
    leave: 'יציאה',
  },
};

/** What signing out means now, asked once more before anything is forgotten. */
export function SignOutDialog({ state, onClose }: { state: SignOutState; onClose: () => void }) {
  const { color } = useTheme().theme;
  const router = useRouter();
  const signOut = useSignOut();
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const { heading, text, stay, leave } = WORDS[state];

  const confirm = async () => {
    setLeaving(true);
    setFailed(false);
    try {
      await signOut();
    } catch {
      // The phone could not forget everything: the searcher stays, and can try again.
      setLeaving(false);
      setFailed(true);
      return;
    }
    // Nothing of this searcher stays underneath to go back to.
    if (router.canDismiss()) {
      router.dismissAll();
      // In one go with the replace below, Android can be left with a blank screen (#1294).
      await new Promise((resolve) => setTimeout(resolve, DISMISS_MS));
    }
    router.replace(routes.login);
  };

  return (
    <FullScreenDialog onRequestClose={onClose} accessibilityViewIsModal aria-label="יציאה מהחשבון">
      <Screen
        title="יציאה מהחשבון"
        // Over the tabs: an active or undelivered SOS is still said.
        form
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
        {failed ? (
          <Text accessibilityRole="alert" style={[typography.fieldMeta, { color: color.dangerInk }]}>
            היציאה נכשלה. אפשר לנסות שוב.
          </Text>
        ) : null}
      </Screen>
    </FullScreenDialog>
  );
}
