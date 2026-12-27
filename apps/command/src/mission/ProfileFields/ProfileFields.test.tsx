import type { MapProvider } from '@trace/map';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileFields, NO_CATEGORY_NOTICE } from '.';
import { emptyProfileFields, type ProfileFormFields } from '../missingPersonForm';

const onValues = vi.fn<(values: ProfileFormFields) => void>();
const latest = () => onValues.mock.lastCall?.[0];

function Harness({
  initial = emptyProfileFields,
  readOnly = false,
  inferredGround = null,
  provider,
}: {
  initial?: ProfileFormFields;
  readOnly?: boolean;
  inferredGround?: string | null;
  provider?: MapProvider;
}) {
  const [values, setValues] = useState(initial);
  const change = (changes: Partial<ProfileFormFields>) => {
    const next = { ...values, ...changes };
    setValues(next);
    onValues(next);
  };
  return (
    <ProfileFields
      values={values}
      onChange={change}
      readOnly={readOnly}
      inferredGround={inferredGround}
      provider={provider}
    />
  );
}

describe('ProfileFields (UC-C21)', () => {
  beforeEach(() => onValues.mockClear());

  it('says there is no recommendation while the category is unknown', () => {
    render(<Harness />);
    expect(screen.getByRole('note')).toHaveTextContent(NO_CATEGORY_NOTICE);
  });

  it('searches the categories by their Hebrew name and keeps the one chosen', async () => {
    render(<Harness />);
    const box = screen.getByRole('combobox', { name: 'קטגוריית נעדר' });
    act(() => box.focus());
    fireEvent.change(box, { target: { value: 'מטייל' } });
    expect(screen.queryByRole('option', { name: 'מלקט' })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('option', { name: 'מטייל' }));
    expect(latest()?.lpbCategory).toBe('hiker');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('clears the category with "לא ידוע"', async () => {
    render(<Harness initial={{ ...emptyProfileFields, lpbCategory: 'hiker' }} />);
    const box = screen.getByRole('combobox', { name: 'קטגוריית נעדר' });
    expect(box).toHaveValue('מטייל');
    fireEvent.focus(box);
    fireEvent.click(screen.getByRole('button', { name: /קטגוריית נעדר|▾/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'לא ידוע' }));
    expect(latest()?.lpbCategory).toBe('');
    expect(screen.getByRole('note')).toBeInTheDocument();
  });

  it('chooses the ground and mobility; direction, destination and experience are not asked here', async () => {
    render(<Harness />);
    const choose = async (label: string, option: string) => {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(label) }));
      fireEvent.click(await screen.findByRole('option', { name: option }));
    };
    await choose('סוג שטח', 'אקלים יבש, הררי');
    await choose('ניידות', 'מוגבלת');
    expect(latest()).toMatchObject({ terrainType: 'dry-mountain', mobility: 'limited' });
    for (const name of ['ניסיון', 'כיוון הליכה ידוע', 'יעד ידוע']) {
      expect(screen.queryByRole('button', { name: new RegExp(name) })).not.toBeInTheDocument();
      expect(screen.queryByRole('textbox', { name })).not.toBeInTheDocument();
    }
  });

  it('says the ground type comes from the last known point while none is chosen', () => {
    render(<Harness inferredGround="אקלים ממוזג, הררי (הפרש גובה 240 מ׳ בסביבה)" />);
    expect(screen.getByText('לפי ה־LKP: אקלים ממוזג, הררי (הפרש גובה 240 מ׳ בסביבה)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /סוג שטח/ })).toHaveTextContent('אוטומטי לפי ה־LKP');
  });

  it('shows a saved direction and destination so they can be corrected, and nothing when they are not set', () => {
    const { unmount } = render(
      <Harness initial={{ ...emptyProfileFields, travelDirection: 'ne', destination: 'המעיין' }} />,
    );
    expect(screen.getByRole('textbox', { name: 'יעד ידוע' })).toHaveValue('המעיין');
    expect(screen.getByRole('button', { name: /כיוון הליכה ידוע/ })).toBeInTheDocument();
    unmount();
  });

  it('shows the profile of an ended mission without letting it change', () => {
    render(<Harness readOnly initial={{ ...emptyProfileFields, lpbCategory: 'hiker', destination: 'המעיין' }} />);
    expect(screen.getByRole('combobox', { name: 'קטגוריית נעדר' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'קטגוריית נעדר' })).toHaveValue('מטייל');
  });

  describe('the destination location (#945)', () => {
    const provider = {} as MapProvider;
    const named = { ...emptyProfileFields, destination: 'המעיין' };

    it('offers no location without a map provider or a destination', () => {
      const { unmount } = render(<Harness initial={named} />);
      expect(screen.queryByRole('region', { name: 'מיקום היעד' })).not.toBeInTheDocument();
      unmount();
      render(<Harness provider={provider} />);
      expect(screen.queryByRole('region', { name: 'מיקום היעד' })).not.toBeInTheDocument();
    });

    it('says the destination has no location yet, and that a location makes it a direction, our estimate', () => {
      render(<Harness initial={named} provider={provider} />);
      const region = screen.getByRole('region', { name: 'מיקום היעד' });
      expect(region).toHaveTextContent('לא נקבע');
      expect(region).toHaveTextContent('הגזירה היא הערכה שלנו');
    });

    it('sets the location from typed coordinates and removes it', () => {
      render(<Harness initial={named} provider={provider} />);
      fireEvent.click(screen.getByRole('tab', { name: 'קואורדינטות' }));
      fireEvent.change(screen.getByRole('textbox', { name: 'קו רוחב' }), { target: { value: '31.7' } });
      fireEvent.change(screen.getByRole('textbox', { name: 'קו אורך' }), { target: { value: '35.2' } });
      fireEvent.blur(screen.getByRole('textbox', { name: 'קו אורך' }));
      expect(latest()?.destinationPosition).toEqual([35.2, 31.7]);
      fireEvent.click(screen.getByRole('button', { name: 'הסר את מיקום היעד' }));
      expect(latest()?.destinationPosition).toBeNull();
    });

    it('shows a saved location of an ended mission without letting it change', () => {
      render(<Harness readOnly initial={{ ...named, destinationPosition: [35.2, 31.7] }} provider={provider} />);
      expect(screen.getByRole('region', { name: 'מיקום היעד' })).toHaveTextContent('31.7');
      expect(screen.queryByRole('button', { name: 'הסר את מיקום היעד' })).not.toBeInTheDocument();
      expect(screen.queryByRole('tab', { name: 'קואורדינטות' })).not.toBeInTheDocument();
    });
  });
});
