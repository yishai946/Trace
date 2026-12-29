import { startSearchBlockers } from '@trace/domain';
import { useOfflinePackage } from '../../../../offline/useOfflinePackage';
import { usePermissions } from '../../../../permissions/usePermissions';

/**
 * What still blocks Start Search (UC-F03 decision 85, UC-F06 decision 73), and how to grant a missing permission.
 * `blockers` is null until the phone says what it allows, so no permission is claimed missing before that.
 */
export function useStartBlockers() {
  const { savedParts } = useOfflinePackage();
  const { permissions, grant } = usePermissions();
  const blockers = permissions
    ? startSearchBlockers(savedParts, {
        location: permissions.location === 'granted',
        backgroundLocation: permissions.backgroundLocation === 'granted',
        push: permissions.push === 'granted',
      })
    : null;
  return { blockers, grant };
}
