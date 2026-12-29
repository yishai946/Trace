import type { AdminMissionItem } from '@trace/schemas';
import { ModalDialog } from '../../components/ModalDialog';
import { ReplaceCommanderForm } from './ReplaceCommanderForm';

interface ReplaceCommanderDialogProps {
  mission: AdminMissionItem;
  online: boolean;
  onClose: () => void;
}

/** The replacement of one mission's commander (decision 122). */
export function ReplaceCommanderDialog({ mission, online, onClose }: ReplaceCommanderDialogProps) {
  return (
    <ModalDialog isOpen title={`החלפת מנהל: ${mission.name}`} onClose={onClose}>
      <ReplaceCommanderForm mission={mission} online={online} onClose={onClose} />
    </ModalDialog>
  );
}
