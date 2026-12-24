import { size, spacing } from '@trace/design';

/** The space a floating notice (top) or the reports button (bottom) takes over the map: a control and its margin. */
const OVER_MAP = size.controlHLg + spacing.space6 * 2;

/**
 * The space left around the mission area when the camera frames it. On the mission map (with controls) the notice
 * floats at the top, the reports button at the bottom and the control column at the end (left, in Hebrew), so the area
 * keeps clear of them and its labels stay visible.
 */
export function framePadding(overlays: boolean) {
  const even = spacing.space7;
  return {
    top: overlays ? OVER_MAP : even,
    bottom: overlays ? OVER_MAP : even,
    left: overlays ? size.touchTarget + spacing.space6 * 2 : even,
    right: even,
  };
}
