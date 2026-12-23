import type { LngLat } from '@trace/geo';

interface Handlers {
  control: { placesOnMap: boolean; setPoint: (point: LngLat) => void };
  sighting: { adding: unknown; place: (point: LngLat) => void };
  controlOpen: boolean;
}

/**
 * What a click on the map does: it sets where the missing person was found while the mission control
 * asks for one, else it places the new sighting. Undefined when nothing takes a click.
 */
export function useMapClick({ control, sighting, controlOpen }: Handlers) {
  if (controlOpen && control.placesOnMap) return control.setPoint;
  return sighting.adding ? sighting.place : undefined;
}
