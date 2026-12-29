import { size, spacing } from '@trace/design';

/** The space the notice at the top takes over the map, with its margins. */
const NOTICE = size.controlHTile + spacing.space5 * 2;

/**
 * The space left around the mission area when the camera frames it. On the mission map (with controls) the notice
 * floats at the top and the control column at the end (left, in Hebrew), so the area keeps clear of them and its labels
 * stay visible.
 */
export function framePadding(overlays: boolean) {
  const even = spacing.space7;
  return {
    top: overlays ? NOTICE : even,
    bottom: even,
    left: overlays ? size.touchTarget + spacing.space5 * 2 + spacing.space1 * 2 : even,
    right: even,
  };
}
