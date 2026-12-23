import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import type { Mission } from '@trace/schemas';
import { useEffect, useRef } from 'react';
import { RallyPointCard } from '.';
import { useRallyPointEdit } from './useRallyPointEdit';

interface RallyPointSectionProps {
  mission: Mission;
  provider: MapProvider;
  themeId: ThemeId;
  /** Connected to the server: without it the point cannot be changed. */
  online: boolean;
}

/** The rally point card of the mission details, with the editing state that belongs to it (UC-C05). */
export function RallyPointSection({ mission, provider, themeId, online }: RallyPointSectionProps) {
  const rally = useRallyPointEdit(mission, online);
  // Editing, and a point chosen but not confirmed, do not outlive the card.
  const stopEditing = useRef(rally.stopEditing);
  useEffect(() => {
    stopEditing.current = rally.stopEditing;
  });
  useEffect(() => () => stopEditing.current(), []);
  return (
    <RallyPointCard
      provider={provider}
      themeId={themeId}
      point={mission.rallyPoint.coordinates}
      editing={rally.editing}
      onEdit={rally.startEditing}
      onDoneEditing={rally.stopEditing}
      mode={rally.mode}
      onModeChange={rally.setMode}
      onChange={rally.change}
      pending={rally.pending}
      onConfirm={rally.confirm}
      onCancelChange={rally.cancel}
      busy={rally.busy}
      error={rally.error}
      saved={rally.saved}
      blocked={rally.blocked}
    />
  );
}
