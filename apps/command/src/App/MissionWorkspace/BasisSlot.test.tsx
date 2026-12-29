import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { probabilityInfoOf } from '../../map/probability';
import { BasisSlot } from './BasisSlot';

describe('BasisSlot', () => {
  it('takes the focus into the details and closes by their button', () => {
    const onClose = vi.fn();
    render(<BasisSlot info={probabilityInfoOf(undefined, undefined, true)} onClose={onClose} />);
    expect(screen.getByRole('region', { name: 'פרטי החישוב' }).parentElement).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes by Escape and leaves the focus on the map', () => {
    const onClose = vi.fn();
    render(
      <>
        <canvas className="maplibregl-canvas" tabIndex={0} data-testid="map" />
        <BasisSlot info={probabilityInfoOf(undefined, undefined, true)} onClose={onClose} />
      </>,
    );
    fireEvent.keyDown(screen.getByRole('region', { name: 'פרטי החישוב' }), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.getByTestId('map')).toHaveFocus();
  });
});
