import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MapLayersControl } from '.';

const view = { heat: true, containment: true, opacity: 0.7 };

const renderControl = (onChange = vi.fn(), probability = view) => {
  render(
    <MapLayersControl
      view={{ base: 'map', color: 'bw' }}
      onChange={vi.fn()}
      themeId="day"
      satelliteTile={undefined}
      terrain={{ hillshade: true, contours: true, terrain3d: false }}
      onTerrainChange={vi.fn()}
      probability={{ view: probability, onChange }}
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
    fireEvent.click(screen.getByRole('checkbox', { name: 'קווי Containment' }));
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
