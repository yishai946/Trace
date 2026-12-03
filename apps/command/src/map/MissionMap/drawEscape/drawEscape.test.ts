import { describe, expect, it, vi } from 'vitest';
import { escapeDrawing } from '.';

describe('escapeDrawing', () => {
  it('removes the last point while there is one to remove', () => {
    const draw = { canUndo: () => true, undo: vi.fn() };
    const onExit = vi.fn();
    escapeDrawing(draw, onExit);
    expect(draw.undo).toHaveBeenCalledOnce();
    expect(onExit).not.toHaveBeenCalled();
  });

  it('leaves the drawing tool when nothing is left to remove', () => {
    const draw = { canUndo: () => false, undo: vi.fn() };
    const onExit = vi.fn();
    escapeDrawing(draw, onExit);
    expect(draw.undo).not.toHaveBeenCalled();
    expect(onExit).toHaveBeenCalledOnce();
  });
});
