import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { MapView } from '@trace/map';
import { MapLayersControl } from '.';

const open = () => fireEvent.mouseEnter(screen.getByRole('button', { name: /שכבות/ }).parentElement as Element);
const tile = 'https://tiles.example/13/4897/3300.jpg';

const renderControl = (view: MapView = { base: 'map', color: 'bw' }, onChange = vi.fn(), satelliteTile = tile) =>
  render(
    <MapLayersControl
      view={view}
      onChange={onChange}
      themeId="day"
      satelliteTile={satelliteTile}
      terrain={{ hillshade: true, contours: true, terrain3d: false }}
      onTerrainChange={vi.fn()}
    />,
  );

describe('MapLayersControl', () => {
  it('offers satellite on the tile over a map, and a click switches to it', () => {
    const onChange = vi.fn();
    renderControl({ base: 'map', color: 'color' }, onChange);
    fireEvent.click(screen.getByRole('button', { name: 'שכבות: עבור ללוויין' }));
    expect(onChange).toHaveBeenCalledWith({ base: 'satellite', color: 'color' });
  });

  it('offers the map back over satellite', () => {
    const onChange = vi.fn();
    renderControl({ base: 'satellite', color: 'bw' }, onChange);
    fireEvent.click(screen.getByRole('button', { name: 'שכבות: עבור לשחור־לבן' }));
    expect(onChange).toHaveBeenCalledWith({ base: 'map', color: 'bw' });
  });

  it('offers colored, black and white and satellite as one choice', () => {
    renderControl({ base: 'map', color: 'color' });
    open();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'צבעונית' })).toHaveProperty('checked', true);
  });

  it('switches to satellite', () => {
    const onChange = vi.fn();
    renderControl({ base: 'map', color: 'color' }, onChange);
    open();
    fireEvent.click(screen.getByRole('radio', { name: 'לוויין' }));
    expect(onChange).toHaveBeenCalledWith({ base: 'satellite', color: 'color' });
  });

  it('switches from satellite back to a map style', () => {
    const onChange = vi.fn();
    renderControl({ base: 'satellite', color: 'color' }, onChange);
    open();
    fireEvent.click(screen.getByRole('radio', { name: 'שחור־לבן' }));
    expect(onChange).toHaveBeenCalledWith({ base: 'map', color: 'bw' });
  });

  it('offers no satellite when the provider has none', () => {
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
    open();
    expect(screen.getByRole('radio', { name: 'לוויין' })).toHaveProperty('disabled', true);
  });
});

describe('MapLayersControl terrain layers', () => {
  const terrain = { hillshade: true, contours: false, terrain3d: false };

  it('offers hillshade, contours and 3D as toggles in the panel', () => {
    const onTerrainChange = vi.fn();
    render(
      <MapLayersControl
        view={{ base: 'map', color: 'color' }}
        onChange={vi.fn()}
        themeId="day"
        satelliteTile={tile}
        terrain={terrain}
        onTerrainChange={onTerrainChange}
      />,
    );
    open();
    expect(screen.getByRole('checkbox', { name: 'הצללת תבליט' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'קווי גובה' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'קווי גובה' }));
    expect(onTerrainChange).toHaveBeenCalledWith({ ...terrain, contours: true });
  });
});

describe('MapLayersControl keyboard', () => {
  const tileButton = () => screen.getByRole('button', { name: /שכבות/ });
  const panel = () => screen.queryByRole('group', { name: 'שכבות מפה' });

  it('shows the panel in the top layer, where no map edge or dialog cuts it', () => {
    const shown: Element[] = [];
    Object.assign(HTMLElement.prototype, {
      showPopover(this: Element) {
        shown.push(this);
      },
    });
    renderControl();

    act(() => tileButton().focus());

    expect(shown).toEqual([panel()]);
    Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
  });

  it('opens beside the focused tile without taking the focus from it', () => {
    renderControl();
    act(() => tileButton().focus());
    expect(panel()).toBeInTheDocument();
    expect(tileButton()).toHaveFocus();
  });

  it('puts the panel right after the tile, so Tab goes on into it and past it', () => {
    renderControl();
    act(() => tileButton().focus());
    expect(tileButton().parentElement).toContainElement(panel());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('stays open when a press on its own text leaves the focus on the container around it', () => {
    renderControl();
    document.body.firstElementChild?.setAttribute('tabindex', '-1');
    const container = document.body.firstElementChild;
    act(() => tileButton().focus());
    act(() => {
      if (container instanceof HTMLElement) container.focus();
    });
    expect(container).toHaveFocus();
    expect(panel()).toBeInTheDocument();
  });

  it('closes when the focus moves on to the rest of the screen', () => {
    renderControl();
    const elsewhere = document.body.appendChild(document.createElement('button'));
    act(() => tileButton().focus());
    act(() => elsewhere.focus());
    expect(panel()).not.toBeInTheDocument();
    elsewhere.remove();
  });

  it('closes on Escape from inside the panel and stays closed, with the focus on the tile', () => {
    renderControl();
    act(() => tileButton().focus());
    const choice = screen.getByRole('radio', { name: 'שחור־לבן' });
    act(() => choice.focus());
    fireEvent.keyDown(choice, { key: 'Escape' });
    expect(panel()).not.toBeInTheDocument();
    expect(tileButton()).toHaveFocus();
  });
});
