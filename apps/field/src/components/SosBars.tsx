import { ActiveSosBar } from './ActiveSosBar';
import { UndeliveredSosBar } from './UndeliveredSosBar';

/** Above the tab bar: the searcher's SOS while it is active, or that it was not delivered. */
export function SosBars() {
  return (
    <>
      <ActiveSosBar />
      <UndeliveredSosBar />
    </>
  );
}
