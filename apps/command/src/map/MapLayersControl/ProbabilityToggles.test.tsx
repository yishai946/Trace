import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MapLayersControl } from '.';

const view = { heat: true, containment: true, opacity: 0.7 };

const renderControl = (
  onChange = vi.fn(),
  probability = view,
  onDetails?: () => void,
  calculation: { onRecalculate?: () => void; recalculating?: boolean } = {},
) => {
  render(
    <MapLayersControl
      view={{ base: 'map', color: 'bw' }}
      onChange={vi.fn()}
      themeId="day"
      satelliteTile={undefined}
      terrain={{ hillshade: true, contours: true, terrain3d: false }}
      onTerrainChange={vi.fn()}
      probability={{ view: probability, onChange, onDetails, ...calculation }}
    />,
  );
  fireEvent.mouseEnter(screen.getByRole('button', { name: /שכבות/ }).parentElement as Element);
};

describe('the probability layers in MapLayersControl', () => {
  it('turns the heat off and keeps the Containment lines', () => {
    const onChange = vi.fn();
    renderControl(onChange);
    fireEvent.click(screen.getByRole('checkbox', { name: 'מפת הסתברות' }));
    expect(onChange).toHaveBeenCalledWith({ heat: false, containment: true, opacity: 0.7 });
  });

  it('turns the Containment lines off on their own', () => {
    const onChange = vi.fn();
    renderControl(onChange);
    fireEvent.click(screen.getByRole('checkbox', { name: 'גבולות הסתברות' }));
    expect(onChange).toHaveBeenCalledWith({ heat: true, containment: false, opacity: 0.7 });
  });

  it('sets the opacity, and the slider is off with the heat', () => {
    const onChange = vi.fn();
    renderControl(onChange);
    const slider = screen.getByRole('slider');
    fireEvent.change(slider, { target: { value: '0.4' } });
    expect(onChange).toHaveBeenCalledWith({ ...view, opacity: 0.4 });
  });

  it('disables the slider when the heat is off', () => {
    renderControl(vi.fn(), { ...view, heat: false });
    expect(screen.getByRole('slider')).toBeDisabled();
  });

  it('asks for the details of the calculation beside the heat, and closes so as not to cover them', () => {
    const onDetails = vi.fn();
    renderControl(vi.fn(), view, onDetails);
    fireEvent.click(screen.getByRole('button', { name: 'פרטי החישוב' }));
    expect(onDetails).toHaveBeenCalledOnce();
    expect(screen.queryByRole('group', { name: 'שכבות מפה' })).toBeNull();
  });

  it('calculates again beside the heat, and closes so the map is seen', () => {
    const onRecalculate = vi.fn();
    renderControl(vi.fn(), view, undefined, { onRecalculate });
    fireEvent.click(screen.getByRole('button', { name: 'חשב מחדש' }));
    expect(onRecalculate).toHaveBeenCalledOnce();
    expect(screen.queryByRole('group', { name: 'שכבות מפה' })).toBeNull();
  });

  it('does not ask again while a calculation runs', () => {
    renderControl(vi.fn(), view, undefined, { onRecalculate: vi.fn(), recalculating: true });
    expect(screen.getByRole('button', { name: 'חשב מחדש' })).toBeDisabled();
  });

  it('offers no details while there is no map to explain', () => {
    renderControl();
    expect(screen.queryByRole('button', { name: 'פרטי החישוב' })).toBeNull();
  });

  it('shows no probability layers where the map has none', () => {
    render(
      <MapLayersControl
        view={{ base: 'map', color: 'bw' }}
        onChange={vi.fn()}
        themeId="day"
        satelliteTile={undefined}
        terrain={{ hillshade: true, contours: true, terrain3d: false }}
        onTerrainChange={vi.fn()}
      />,
    );
    fireEvent.mouseEnter(screen.getByRole('button', { name: /שכבות/ }).parentElement as Element);
    expect(screen.queryByRole('checkbox', { name: 'מפת הסתברות' })).toBeNull();
  });
});
