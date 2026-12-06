import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useMapTool } from './useMapTool';

const line: [number, number][] = [
  [35, 31],
  [35, 31.01],
];

function measured() {
  const hook = renderHook(() => useMapTool(undefined));
  act(() => hook.result.current.changeTool('measure'));
  act(() => hook.result.current.drawCallbacks.onMeasureRef.current?.(line));
  return hook;
}

describe('useMapTool measurement', () => {
  it('keeps the line on the map after it is finished, until it is deleted', () => {
    const { result } = measured();
    act(() => result.current.drawCallbacks.onMeasureFinishRef.current?.());
    expect(result.current.tool).toBe('select');
    expect(result.current.measureKept).toBe(true);
    expect(result.current.measurePoints).toEqual(line);
    act(() => result.current.clearMeasure());
    expect(result.current.measureKept).toBe(false);
    expect(result.current.measurePoints).toEqual([]);
  });

  it('drops a line that was cancelled before it was finished', () => {
    const { result } = measured();
    act(() => result.current.changeTool('select'));
    expect(result.current.measurePoints).toEqual([]);
    expect(result.current.measureKept).toBe(false);
  });

  it('keeps a finished line while another tool is used, and replaces it when measuring again', () => {
    const { result } = measured();
    act(() => result.current.drawCallbacks.onMeasureFinishRef.current?.());
    act(() => result.current.changeTool('polygon'));
    expect(result.current.measurePoints).toEqual(line);
    act(() => result.current.changeTool('measure'));
    expect(result.current.measurePoints).toEqual([]);
    expect(result.current.measureKept).toBe(false);
  });
});
