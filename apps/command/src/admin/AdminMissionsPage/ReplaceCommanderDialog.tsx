import type { AdminMissionItem } from '@trace/schemas';
import { Dialog, DialogTrigger, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { Button } from '../../components/Button';
import { ReplaceCommanderForm } from './ReplaceCommanderForm';
import styles from './AdminMissionsPage.module.css';

/** A row's button that opens the replacement of the mission's commander (decision 122). */
export function ReplaceCommanderDialog({ mission, isDisabled }: { mission: AdminMissionItem; isDisabled: boolean }) {
  return (
    <DialogTrigger>
      <Button size="sm" isDisabled={isDisabled} aria-label={`החלפת מנהל: ${mission.name}`}>
        החלפת מנהל…
      </Button>
      <ModalOverlay className={styles.overlay} isDismissable>
        <Modal className={styles.modal}>
          <Dialog className={styles.dialog}>
            {({ close }) => (
              <>
                <Heading slot="title" className={styles.dialogTitle}>
                  {`החלפת מנהל: ${mission.name}`}
                </Heading>
                <ReplaceCommanderForm mission={mission} onClose={close} />
              </>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}
