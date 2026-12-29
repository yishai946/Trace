import type { LngLat } from '@trace/geo';
import type { MissionPolygon, SightingSource } from '@trace/schemas';
import { useRef, useState } from 'react';
import { useCurrentFix } from '../../location/useCurrentFix';
import { uuidv7 } from '../../outbox/uuidv7';
import { clockOf, placeOf, toSighting, type DraftErrors, type LocationMode } from '../../sightings/draft';
import { submitSighting } from '../../sightings/submit';
import { describePlace } from './describePlace';

export type SightingStatus =
  'idle' | 'sending' | 'sent' | 'pending' | 'retrying' | 'rejected' | 'invalid' | 'save-failed';

interface Input {
  missionId: string;
  polygons: MissionPolygon[];
  /** The searcher's own polygon; a point outside it is marked. */
  assignedPolygonId: string | null;
}

/** What was sent, as it was at that moment: the phone's position goes on moving after. */
export interface SentSighting {
  source: SightingSource;
  place: string;
  clock: string;
  description: string | null;
}

/** The sighting form (UC-F10): what was entered, where it was seen, and sending it or keeping it on the phone. */
export function useSightingDraft({ missionId, polygons, assignedPolygonId }: Input) {
  const [source, setSource] = useState<SightingSource>('self');
  const [mode, setMode] = useState<LocationMode>('mine');
  const [picked, setPicked] = useState<LngLat | null>(null);
  // Null until the searcher types a time: "now" is the moment of sending, however long the form was open.
  const [clock, setClock] = useState<string | null>(null);
  // A time the searcher typed is theirs to lose; one the form put there is not.
  const [timeTyped, setTimeTyped] = useState(false);
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<DraftErrors>({});
  const [status, setStatus] = useState<SightingStatus>('idle');
  const [sent, setSent] = useState<SentSighting | null>(null);

  const fix = useCurrentFix();
  const position = mode === 'mine' ? (fix.fix?.position ?? null) : picked;
  const placed = position ? placeOf(position, polygons, assignedPolygonId) : null;
  const meta = describePlace({ position, placed, mode, locating: fix.state === 'locating' });

  const putClock = (text: string, typed: boolean) => {
    setClock(text);
    setTimeTyped(typed);
    setErrors((e) => ({ ...e, clock: undefined }));
  };
  const dirty = Boolean(description.trim()) || source !== 'self' || picked !== null || timeTyped;

  const pick = (point: LngLat) => {
    setPicked(point);
    setMode('map');
    setErrors((e) => ({ ...e, position: undefined }));
  };

  // State updates are not instant, so a second press in the same moment is stopped here.
  const sending = useRef(false);

  const submit = async () => {
    if (sending.current) return;
    const now = new Date();
    const seenAt = clock ?? clockOf(now);
    const result = toSighting({ source, position, clock: seenAt, description }, { now, id: uuidv7() });
    if ('errors' in result) return setErrors(result.errors);
    setErrors({});
    sending.current = true;
    setStatus('sending');
    setSent({ source, place: meta, clock: seenAt, description: result.sighting.description });
    try {
      const delivery = await submitSighting({ missionId, sighting: result.sighting });
      setStatus(delivery);
    } catch {
      setStatus('save-failed');
    } finally {
      sending.current = false;
    }
  };

  return {
    source,
    setSource,
    mode,
    setMode,
    clock,
    putClock,
    dirty,
    description,
    setDescription,
    errors,
    status,
    sent,
    outsideOwn: !!placed?.outsideOwn,
    position,
    meta,
    pick,
    submit,
  };
}
