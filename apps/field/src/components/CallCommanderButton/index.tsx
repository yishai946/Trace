import { Button, type ButtonProps } from '../Button';
import { Notice } from '../Notice';
import { DIAL_FAILED, useCallCommander } from './useCallCommander';

/** "התקשר למנהל" (UC-F14): the regular dialer with the commander's phone. Nothing shows while there is no phone. */
export function CallCommanderButton({ size = 'lg', variant }: Pick<ButtonProps, 'size' | 'variant'>) {
  const { call, failed } = useCallCommander();
  if (!call) return null;

  return (
    <>
      {failed ? (
        <Notice icon="alert" tone="warn" live>
          {DIAL_FAILED}
        </Notice>
      ) : null}
      <Button label="התקשר למנהל" size={size} variant={variant} block icon="phone" onPress={call} />
    </>
  );
}
