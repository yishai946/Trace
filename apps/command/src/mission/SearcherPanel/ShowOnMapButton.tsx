import type { Participant } from '@trace/schemas';
import { Button } from '../../components/Button';
import { PinIcon } from '../../components/icons';
import { Tip } from '../../components/Tip';

/** "הצג במפה": centers the map on the searcher. Left out without a handler or a known position. */
export function ShowOnMapButton({ searcher, onShow }: { searcher: Participant; onShow?: () => void }) {
  if (!onShow || !searcher.position) return null;
  return (
    <Tip label="הצג במפה">
      <Button variant="icon" aria-label="הצג במפה" onPress={onShow}>
        <PinIcon />
      </Button>
    </Tip>
  );
}
