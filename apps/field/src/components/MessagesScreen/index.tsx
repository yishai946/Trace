import { spacing, typography } from '@trace/design';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAlerts } from '../../alerts';
import { countNeedingAttention } from '../../messages/messageList';
import { newMessagesLabel } from '../../messages/newMessagesLabel';
import { useMissionMessages } from '../../messages/useMissionMessages';
import { useTheme } from '../../theme';
import { Badge } from '../Badge';
import { Button } from '../Button';
import { CallCommanderButton } from '../CallCommanderButton';
import { MessageCard } from '../MessageCard';
import { Notice } from '../Notice';
import { Screen } from '../Screen';

/** Fm11: the commander's messages, newest first (UC-F12). The channel is one way: there is no reply. */
export function MessagesScreen() {
  const { color } = useTheme().theme;
  const messages = useMissionMessages();
  // The messages are on this screen: their pop-ups have done their job, now and each time the tab is shown again,
  // and none is raised while it is in front (the tab stays mounted when the searcher leaves it).
  useFocusEffect(
    useCallback(() => {
      const { dismissKind, setMessagesOpen } = useAlerts.getState();
      setMessagesOpen(true);
      dismissKind('message');
      return () => setMessagesOpen(false);
    }, []),
  );
  const list = messages.data ?? [];
  const unread = countNeedingAttention(list);
  // `loading` or `error` only while nothing was read yet: a refresh in the background keeps the list.
  const waiting = list.length === 0 && messages.isPending;
  const failed = list.length === 0 && messages.isError;

  return (
    <Screen
      title="הודעות מהמנהל"
      tabbed
      action={unread > 0 ? <Badge tone="accent" label={newMessagesLabel(unread)} /> : undefined}
      footer={
        <View style={styles.footer}>
          <Notice icon="messages">
            הודעות חד-כיווניות מהמנהל, ללא מענה בצ'אט. הודעה שנשלחה כשהיית לא מקוון מופיעה כאן עם החיבור.
          </Notice>
          <CallCommanderButton />
        </View>
      }
    >
      {waiting ? (
        <Text role="status" accessibilityLiveRegion="polite" style={[typography.body, { color: color.inkSecondary }]}>
          טוען הודעות…
        </Text>
      ) : null}
      {failed ? (
        <View accessibilityRole="alert" style={styles.message}>
          <Text style={[typography.body, { color: color.ink }]}>לא ניתן לטעון את ההודעות</Text>
          <Button label="נסה שוב" onPress={() => void messages.refetch()} />
        </View>
      ) : null}
      {messages.isSuccess && list.length === 0 ? (
        <Text style={[typography.body, { color: color.inkSecondary }]}>עדיין לא התקבלו הודעות מהמנהל</Text>
      ) : null}
      {list.length > 0 ? (
        <View accessibilityLabel="רשימת הודעות" style={styles.list}>
          {list.map((message) => (
            <MessageCard key={message.id} message={message} />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: spacing.space4 },
  list: { gap: spacing.space5 },
  message: { gap: spacing.space5, alignItems: 'flex-start' },
});
