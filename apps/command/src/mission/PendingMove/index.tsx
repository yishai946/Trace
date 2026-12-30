import type { MissionPolygon, MoveOrder } from '@trace/schemas';
import { Button } from '../../components/Button';
import { moveStatusText } from '../moveView';
import styles from './PendingMove.module.css';

/** A searcher's move that is not done: waiting for their confirmation, or failed, with the way to take it off. */
export function PendingMove({
  order,
  polygons,
  busy,
  onCancel,
}: {
  order: MoveOrder;
  polygons: readonly MissionPolygon[];
  busy: boolean;
  onCancel?: (moveId: string) => void;
}) {
  return (
    <span className={order.status === 'failed' ? styles.failed : styles.pending}>
      <span role="status">{moveStatusText(order, polygons)}</span>
      {onCancel && (
        <Button size="sm" isDisabled={busy} onPress={() => onCancel(order.id)}>
          {order.status === 'failed' ? 'הבנתי' : 'בטל העברה'}
        </Button>
      )}
    </span>
  );
}
