import { spacing } from '@trace/design';
import { StyleSheet, View } from 'react-native';
import { countNeedingAttention } from '../../messages/messageList';
import { useMissionMessages } from '../../messages/useMissionMessages';
import { unreadCount, useNotificationCenter } from '../../notifications/center';
import { CallCommanderButton } from '../CallCommanderButton';
import { Notice } from '../Notice';
import { NotificationList } from '../NotificationList';
import { Screen } from '../Screen';
import { SegmentedChoice } from '../SegmentedChoice';
import { CommanderMessages } from './CommanderMessages';
import { useMessagesView } from './useMessagesView';

const counted = (label: string, count: number) => (count > 0 ? `${label} (${count})` : label);

/** Fm11: the messages tab, with the commander's messages (UC-F12) and the mission's notifications. */
export function MessagesScreen() {
  const { view, showView } = useMessagesView();
  const unreadMessages = countNeedingAttention(useMissionMessages().data ?? []);
  const unreadAlerts = useNotificationCenter(unreadCount);
  const fromCommander = view === 'messages';

  return (
    <Screen
      title="הודעות"
      subtitle={fromCommander ? "מהמנהל, בלי מענה בצ'אט" : 'התראות במסע הזה'}
      tabbed
      footer={
        fromCommander ? (
          <View style={styles.footer}>
            <Notice icon="messages">
              הודעות חד-כיווניות מהמנהל, ללא מענה בצ'אט. הודעה שנשלחה כשהיית לא מקוון מופיעה כאן עם החיבור.
            </Notice>
            <CallCommanderButton />
          </View>
        ) : undefined
      }
    >
      <SegmentedChoice
        label="מה להציג"
        options={[
          { value: 'messages', label: counted('מהמנהל', unreadMessages) },
          { value: 'alerts', label: counted('התראות', unreadAlerts) },
        ]}
        value={view}
        onChange={showView}
      />
      {fromCommander ? <CommanderMessages /> : <NotificationList onShowMessages={() => showView('messages')} />}
    </Screen>
  );
}

const styles = StyleSheet.create({ footer: { gap: spacing.space4 } });
