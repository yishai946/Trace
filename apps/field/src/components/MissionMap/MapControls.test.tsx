import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../theme';
import { MapControls } from './MapControls';

/** jsdom lays nothing out: tells the view its height the way React Native Web does. */
const layOut = (node: HTMLElement, height: number) => {
  const onLayout: unknown = Reflect.get(node, '__reactLayoutHandler');
  if (typeof onLayout !== 'function') throw new Error('the view has no onLayout');
  act(() => {
    Reflect.apply(onLayout, undefined, [{ nativeEvent: { layout: { x: 0, y: 0, width: 375, height } } }]);
  });
};

describe('MapControls', () => {
  it('centres on the searcher and returns to the area', () => {
    const onCenterOnMe = vi.fn();
    const onShowArea = vi.fn();
    render(<MapControls onCenterOnMe={onCenterOnMe} onShowArea={onShowArea} locateError={null} />, {
      wrapper: ThemeProvider,
    });
    fireEvent.click(screen.getByRole('button', { name: 'מרכז אליי' }));
    fireEvent.click(screen.getByRole('button', { name: 'חזור לפוליגון' }));
    expect(onCenterOnMe).toHaveBeenCalledOnce();
    expect(onShowArea).toHaveBeenCalledOnce();
  });

  it('hides "חזור לפוליגון" while the map has no area, and tells why the phone could not be located', () => {
    render(<MapControls onCenterOnMe={vi.fn()} onShowArea={null} locateError="אין הרשאת מיקום" />, {
      wrapper: ThemeProvider,
    });
    expect(screen.queryByRole('button', { name: 'חזור לפוליגון' })).toBeNull();
    expect(screen.getByText('אין הרשאת מיקום')).toBeInTheDocument();
  });

  it('opens the map sources from its own button, only where there is a map that has them', () => {
    const onAttribution = vi.fn();
    const props = { onCenterOnMe: vi.fn(), onShowArea: null, locateError: null };
    const { rerender } = render(<MapControls {...props} onAttribution={onAttribution} />, { wrapper: ThemeProvider });
    fireEvent.click(screen.getByRole('button', { name: 'מקורות המפה' }));
    expect(onAttribution).toHaveBeenCalledOnce();
    rerender(<MapControls {...props} />);
    expect(screen.queryByRole('button', { name: 'מקורות המפה' })).toBeNull();
  });

  it('stands in a row on a short map, so the notice at the top never covers "מרכז אליי" (#1145)', () => {
    render(<MapControls onCenterOnMe={vi.fn()} onShowArea={vi.fn()} locateError={null} />, { wrapper: ThemeProvider });
    const column = screen.getByRole('button', { name: 'מרכז אליי' }).parentElement;
    expect(column).not.toHaveStyle({ flexDirection: 'row' });
    layOut(screen.getByTestId('map-controls'), 200);
    expect(column).toHaveStyle({ flexDirection: 'row' });
    layOut(screen.getByTestId('map-controls'), 420);
    expect(column).not.toHaveStyle({ flexDirection: 'row' });
  });
});
