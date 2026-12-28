import type { LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DestinationPoint } from './DestinationPoint';

interface Value {
  destination: string;
  destinationPosition: LngLat | null;
}
const onValue = vi.fn<(value: Value) => void>();
const latest = () => onValue.mock.lastCall?.[0];
const provider = {} as MapProvider;

function Harness({ initial, readOnly = false }: { initial: Value; readOnly?: boolean }) {
  const [value, setValue] = useState(initial);
  return (
    <DestinationPoint
      provider={provider}
      themeId="night"
      name={value.destination}
      point={value.destinationPosition}
      onChange={(changes) => {
        const next = { ...value, ...changes, destinationPosition: changes.destinationPosition };
        const merged = { ...next, destination: changes.destination ?? value.destination };
        setValue(merged);
        onValue(merged);
      }}
      readOnly={readOnly}
      near={[35.1, 31.7]}
    />
  );
}

describe('DestinationPoint (#945)', () => {
  const named: Value = { destination: 'המעיין', destinationPosition: null };
  const region = () => screen.getByRole('region', { name: 'מיקום היעד' });

  it('says there is no location when none is set, and offers the map', () => {
    render(<Harness initial={{ destination: '', destinationPosition: null }} />);
    expect(region()).toHaveTextContent('לא נקבע');
    expect(screen.getByRole('button', { name: 'בחירת היעד על המפה' })).toBeInTheDocument();
  });

  it('keeps a name saved as text, and offers it as the search text', () => {
    render(<Harness initial={named} />);
    expect(region()).toHaveTextContent('המעיין');
    expect(screen.getByRole('combobox', { name: 'חיפוש מקום להיעד' })).toHaveValue('המעיין');
  });

  it('sets the location from typed coordinates, keeps the name, and removes the destination', () => {
    render(<Harness initial={named} />);
    fireEvent.click(screen.getByRole('tab', { name: 'קואורדינטות' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'קו רוחב' }), { target: { value: '31.7' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'קו אורך' }), { target: { value: '35.2' } });
    fireEvent.blur(screen.getByRole('textbox', { name: 'קו אורך' }));
    expect(latest()).toMatchObject({ destinationPosition: [35.2, 31.7], destination: 'המעיין' });
    fireEvent.click(screen.getByRole('button', { name: 'הסר את היעד' }));
    expect(latest()).toMatchObject({ destinationPosition: null, destination: '' });
  });

  it('shows a saved location of an ended mission without letting it change', () => {
    render(<Harness readOnly initial={{ ...named, destinationPosition: [35.2, 31.7] }} />);
    expect(region()).toHaveTextContent('31.7');
    expect(screen.queryByRole('button', { name: 'הסר את היעד' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'בחירת היעד על המפה' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'קואורדינטות' })).not.toBeInTheDocument();
  });
});
