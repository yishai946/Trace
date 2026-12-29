/**
 * Mobile values the Trace Console design system does not define yet, taken from the Field wireframes (`Fm*`). Each
 * one is still a gap (the token generator does not emit `letterSpacing`, for example); do not add values here without listing them as a gap in the Pull Request.
 */
export const pendingTokens = {
  /** The stepper of the assigned task, from Fm01 `.tcx-step__sep`: the 16px separator between steps. */
  stepSeparatorW: 16,
  /** Field redesign, sign-in: one segment of the progress bar. */
  authProgressW: 28,
  authProgressH: 4,
  /** Fm02 `.tcx-scan`: the corner marks sit 18px from the edge of the QR frame. */
  scanCornerInset: 18,
  /** Fm02 join code input: letter spacing of the code (Trace Console `code` type style, 2.4px). */
  joinCodeSpacing: 2.4,
  /** Fm10 `.tcx-report`: the open text of a report card has a 1.4 line height. */
  reportTextLeading: 1.4,
  /** The phone layout on a wider screen (an iPad, a browser): the widest the screens grow, centred; the sides stay empty. */
  phoneColumnMaxW: 560,
  /** The mission sheet beside the map on a tablet in landscape: about a phone's width. */
  mapSidePanelW: 360,
} as const;
