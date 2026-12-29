import { useLocalSearchParams, useRouter } from 'expo-router';

export type MessagesView = 'messages' | 'alerts';

/**
 * Which side of the messages tab shows. Kept in the tab's address, so opening the tab for a message (a pop-up, a
 * tapped push) lands on the commander's messages.
 */
export function useMessagesView(): { view: MessagesView; showView: (view: MessagesView) => void } {
  const router = useRouter();
  const { view } = useLocalSearchParams<{ view?: string }>();
  return { view: view === 'alerts' ? 'alerts' : 'messages', showView: (next) => router.setParams({ view: next }) };
}
