import type { FieldPermissions } from '../../permissions/devicePermissions';
import type { PermissionsHook } from '../../permissions/usePermissions';
import { ChecklistRow } from './ChecklistRow';
import { GrantButton } from './GrantButton';

/** Location (also with the screen off), notifications, and the camera, which is optional (decisions 73 and 85). */
export function PermissionRows({
  permissions,
  grant,
}: {
  permissions: FieldPermissions;
  grant: PermissionsHook['grant'];
}) {
  const { location, backgroundLocation, push, camera } = permissions;
  const located = location === 'granted' && backgroundLocation === 'granted';
  // Background location asks for the foreground one first; a refused foreground is opened in the settings itself.
  const missing = location === 'blocked' ? 'location' : 'backgroundLocation';
  return (
    <>
      <ChecklistRow
        label="מיקום, גם כשהמסך כבוי"
        done={located}
        action={<GrantButton name="מיקום" state={permissions[missing]} onPress={() => void grant(missing)} />}
      />
      <ChecklistRow
        label="התראות"
        done={push === 'granted'}
        action={<GrantButton name="התראות" state={push} onPress={() => void grant('push')} />}
      />
      <ChecklistRow
        label="מצלמה לתמונות בדיווח"
        note="רשות"
        openIcon="camera"
        done={camera === 'granted'}
        action={<GrantButton name="מצלמה" state={camera} onPress={() => void grant('camera')} />}
      />
    </>
  );
}
