/** Gives the map the focus, after a control floating on it takes itself away. */
export const focusMap = () => document.querySelector<HTMLElement>('.maplibregl-canvas')?.focus();
