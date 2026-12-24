import { maptilerProvider } from '@trace/map';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlaceSearch } from '.';

const provider = maptilerProvider('test');
const geocoded = {
  features: [{ id: 'f1', text: 'נחל עמוד', place_name: 'נחל עמוד, ישראל', center: [35.5, 32.9] }],
};

describe('PlaceSearch', () => {
  afterEach(() => vi.restoreAllMocks());

  it('clears the field after a result is chosen, so coming back to the map does not move it again', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(geocoded));
    const onSelect = vi.fn();
    render(<PlaceSearch provider={provider} onSelect={onSelect} />);
    const input = screen.getByRole('combobox', { name: 'חיפוש מקום' });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'נחל' } });
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.click(await screen.findByRole('option', { name: /נחל עמוד/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(input).toHaveValue(''));
    expect(screen.queryByText('לא נמצאו מקומות')).not.toBeInTheDocument();
  });

  it('says no places were found only for a text that matched none', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ features: [] }));
    render(<PlaceSearch provider={provider} onSelect={vi.fn()} />);
    const input = screen.getByRole('combobox', { name: 'חיפוש מקום' });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'xyz' } });
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(await screen.findByText('לא נמצאו מקומות')).toBeInTheDocument();
  });
});
