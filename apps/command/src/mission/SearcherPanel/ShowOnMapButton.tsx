import type { Participant } from '@trace/schemas';
import { Button } from '../../components/Button';

/** "הצג במפה": centers the map on the searcher. Left out without a handler or a known position. */
export function ShowOnMapButton({ searcher, onShow }: { searcher: Participant; onShow?: () => void }) {
  if (!onShow || !searcher.position) return null;
  return (
    <Button variant="secondary" onPress={onShow}>
      הצג במפה
    </Button>
  );
}
