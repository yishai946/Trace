import { useState } from 'react';
import { useSession } from '../../../state/session';

/**
 * Whether the sheet is shrunk. An error or a notice opens it again, so none stays hidden behind the handle; shrinking
 * it closes the assignment notice, which would otherwise hold it open.
 */
export function useSheetCollapse(failed: boolean) {
  const notice = useSession((s) => s.assignmentNotice);
  const dismissNotice = useSession((s) => s.dismissAssignmentNotice);
  const [wantsCollapsed, setCollapsed] = useState(false);
  const collapsed = wantsCollapsed && !notice && !failed;
  const toggle = () => {
    if (!collapsed) dismissNotice();
    setCollapsed(!collapsed);
  };
  return { collapsed, toggle, notice, dismissNotice };
}
