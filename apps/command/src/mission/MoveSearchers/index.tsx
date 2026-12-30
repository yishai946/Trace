import type { MissionPolygon, Participant } from '@trace/schemas';
import { DialogTrigger } from 'react-aria-components';
import { Button } from '../../components/Button';
import { ModalDialog } from '../../components/ModalDialog';
import { MoveForm } from './MoveForm';

/**
 * "העבר מחפשים…": the commander chooses where each searcher of an area goes, and confirms in the window (decision 140).
 * Nothing changes for a searcher until they confirm on their phone.
 */
export function MoveSearchers({
  polygon,
  polygons,
  assigned,
}: {
  polygon: MissionPolygon;
  polygons: readonly MissionPolygon[];
  assigned: Participant[];
}) {
  return (
    <DialogTrigger>
      <Button size="sm">העבר מחפשים…</Button>
      <ModalDialog title={`העברת מחפשים מאזור ${polygon.name}`}>
        {(close) => <MoveForm polygon={polygon} polygons={polygons} assigned={assigned} onDone={close} />}
      </ModalDialog>
    </DialogTrigger>
  );
}
