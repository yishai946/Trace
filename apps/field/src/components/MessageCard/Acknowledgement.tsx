import { useQueryClient } from '@tanstack/react-query';
import { confirmCritical, type CriticalAck } from '../../messages/criticalAck';
import { Button } from '../Button';
import { Notice } from '../Notice';

/** Under a critical message that waits for the searcher: the confirmation, or how far the one they gave has got. */
export function Acknowledgement({ messageId, pending }: { messageId: string; pending: CriticalAck | undefined }) {
  const queryClient = useQueryClient();
  if (!pending) {
    return (
      <Button
        label="קראתי ומאשר"
        variant="primary"
        size="xl"
        block
        icon="check"
        onPress={() => void confirmCritical(queryClient, messageId)}
      />
    );
  }
  if (!pending.failed) {
    return (
      <Notice icon="check" live>
        שולח את האישור למנהל...
      </Notice>
    );
  }
  return (
    <Notice icon="alert" tone="warn" live>
      אישרתם. האישור ממתין לשליחה ויישלח כשתהיה קליטה.
    </Notice>
  );
}
