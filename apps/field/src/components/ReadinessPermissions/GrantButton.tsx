import type { PermissionState } from '../../permissions/devicePermissions';
import { Button } from '../Button';

interface GrantButtonProps {
  name: string;
  state: PermissionState;
  onPress: () => void;
}

/** "אשר", or the way to the phone settings once the searcher refused for good. */
export function GrantButton({ name, state, onPress }: GrantButtonProps) {
  const blocked = state === 'blocked';
  return (
    <Button
      label={blocked ? 'פתח הגדרות' : 'אשר'}
      accessibilityLabel={`${blocked ? 'פתח הגדרות עבור' : 'אשר'} ${name}`}
      size="sm"
      onPress={onPress}
    />
  );
}
