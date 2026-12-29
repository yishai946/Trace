import { useOwnCriticalAcks } from '../../messages/criticalAck';
import { countNeedingAttention } from '../../messages/messageList';
import { useMissionMessages } from '../../messages/useMissionMessages';
import { unreadCount, useNotificationCenter } from '../../notifications/center';
import { CallCommanderButton } from '../CallCommanderButton';
import { useCallCommander } from '../CallCommanderButton/useCallCommander';
import { NotificationList } from '../NotificationList';
import { Screen } from '../Screen';
import { SegmentedChoice } from '../SegmentedChoice';
import { CommanderMessages } from './CommanderMessages';
import { useMessagesView } from './useMessagesView';

const counted = (label: string, count: number) => (count > 0 ? `${label} (${count})` : label);

/** Fm11: the messages tab, with the commander's messages (UC-F12) and the mission's notifications. */
export function MessagesScreen() {
  const { view, showView } = useMessagesView();
  const confirmed = useOwnCriticalAcks();
  const unreadMessages = countNeedingAttention(useMissionMessages().data ?? [], confirmed);
  const unreadAlerts = useNotificationCenter(unreadCount);
  const fromCommander = view === 'messages';
  // The button shows nothing without a phone, and then there is no footer to draw around it.
  const { call } = useCallCommander();

  return (
    <Screen
      title="הודעות"
      subtitle={fromCommander ? "מהמנהל, בלי מענה בצ'אט" : 'התראות במסע הזה'}
      tabbed
      footer={fromCommander && call ? <CallCommanderButton size="xl" /> : undefined}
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
