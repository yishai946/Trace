import type { MissionMapData } from '@trace/map';
import type { MissionMapProps } from '.';
import { useLatestRef } from './useLatestRef';

type Callbacks = Pick<
  MissionMapProps,
  'onPolygonSelect' | 'onDraftSelect' | 'onEditChange' | 'onMapClick' | 'onPointSelect'
> & { data: MissionMapData; onLkpPick?: (id: string | null) => void };

/** Latest props for the map callbacks that are registered once. */
export function useMapCallbackRefs({ data, ...callbacks }: Callbacks) {
  return {
    dataRef: useLatestRef(data),
    onSelectRef: useLatestRef(callbacks.onPolygonSelect),
    onDraftSelectRef: useLatestRef(callbacks.onDraftSelect),
    onEditChangeRef: useLatestRef(callbacks.onEditChange),
    onMapClickRef: useLatestRef(callbacks.onMapClick),
    onPointSelectRef: useLatestRef(callbacks.onPointSelect),
    onLkpPickRef: useLatestRef(callbacks.onLkpPick),
  };
}
