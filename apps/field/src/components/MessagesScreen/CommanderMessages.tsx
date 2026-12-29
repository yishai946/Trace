import { spacing, typography } from '@trace/design';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAlerts } from '../../alerts';
import { urgentFirst } from '../../messages/messageList';
import { useMissionMessages } from '../../messages/useMissionMessages';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { MessageCard } from '../MessageCard';

/** The commander's messages, what waits for a confirmation first and then newest first (UC-F12). The channel is one way: there is no reply. */
export function CommanderMessages() {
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
  // `loading` or `error` only while nothing was read yet: a refresh in the background keeps the list.
  const waiting = list.length === 0 && messages.isPending;
  const failed = list.length === 0 && messages.isError;

  return (
    <>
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
          {urgentFirst(list).map((message) => (
            <MessageCard key={message.id} message={message} />
          ))}
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.space5 },
  message: { gap: spacing.space5, alignItems: 'flex-start' },
});
