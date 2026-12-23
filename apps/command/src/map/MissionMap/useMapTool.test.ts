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

describe('useMapTool restarting', () => {
  it('starts a new run when measuring is chosen while already measuring', () => {
    const { result } = measured();
    const run = result.current.measureRun;
    act(() => result.current.changeTool('measure'));
    expect(result.current.measureRun).toBe(run + 1);
    expect(result.current.measurePoints).toEqual([]);
  });

  it('keeps the same delete function across renders', () => {
    const { result, rerender } = measured();
    const first = result.current.clearMeasure;
    rerender();
    expect(result.current.clearMeasure).toBe(first);
  });
});

describe('useMapTool memory', () => {
  const finish = (key: string) => {
    const hook = renderHook(() => useMapTool(undefined, key));
    act(() => hook.result.current.changeTool('measure'));
    act(() => hook.result.current.drawCallbacks.onMeasureRef.current?.(line));
    act(() => hook.result.current.drawCallbacks.onMeasureFinishRef.current?.());
    return hook;
  };

  it('brings a finished line back when the map is mounted again', () => {
    finish('mission-1').unmount();
    const { result } = renderHook(() => useMapTool(undefined, 'mission-1'));
    expect(result.current.measureKept).toBe(true);
    expect(result.current.measurePoints).toEqual(line);
  });

  it('does not bring back a line that was deleted, or one of another mission', () => {
    const first = finish('mission-2');
    act(() => first.result.current.clearMeasure());
    first.unmount();
    expect(renderHook(() => useMapTool(undefined, 'mission-2')).result.current.measureKept).toBe(false);
    finish('mission-3').unmount();
    expect(renderHook(() => useMapTool(undefined, 'mission-4')).result.current.measurePoints).toEqual([]);
  });

  it('does not keep a line that was not finished', () => {
    const hook = renderHook(() => useMapTool(undefined, 'mission-5'));
    act(() => hook.result.current.changeTool('measure'));
    act(() => hook.result.current.drawCallbacks.onMeasureRef.current?.(line));
    hook.unmount();
    expect(renderHook(() => useMapTool(undefined, 'mission-5')).result.current.measurePoints).toEqual([]);
  });
});
