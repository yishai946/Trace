interface Undoable {
  canUndo: () => boolean;
  undo: () => boolean;
}

/** Escape while drawing: removes the last point; with no point left, ends the drawing tool. */
export function escapeDrawing(draw: Undoable, onExit: () => void): void {
  if (draw.canUndo()) draw.undo();
  else onExit();
}
