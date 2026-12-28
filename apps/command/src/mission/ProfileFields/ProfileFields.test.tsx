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
      destinationMap={provider ? { provider, themeId: 'night', near: [35.1, 31.7] } : undefined}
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

  it('shows a saved direction so it can be corrected, and nothing when none is set', () => {
    const { unmount } = render(<Harness initial={{ ...emptyProfileFields, travelDirection: 'ne' }} />);
    expect(screen.getByRole('button', { name: /כיוון הליכה ידוע/ })).toBeInTheDocument();
    unmount();
    render(<Harness />);
    expect(screen.queryByRole('button', { name: /כיוון הליכה ידוע/ })).not.toBeInTheDocument();
  });

  it('shows the profile of an ended mission without letting it change', () => {
    render(<Harness readOnly initial={{ ...emptyProfileFields, lpbCategory: 'hiker', destination: 'המעיין' }} />);
    expect(screen.getByRole('combobox', { name: 'קטגוריית נעדר' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'קטגוריית נעדר' })).toHaveValue('מטייל');
  });

  describe('the destination location (#945)', () => {
    const provider = {} as MapProvider;
    const named = { ...emptyProfileFields, destination: 'המעיין' };
    const region = () => screen.getByRole('region', { name: 'מיקום היעד' });

    it('has no separate destination text field, and offers the location only with a map', () => {
      const { unmount } = render(<Harness initial={named} />);
      expect(screen.queryByRole('region', { name: 'מיקום היעד' })).not.toBeInTheDocument();
      expect(screen.queryByRole('textbox', { name: 'יעד ידוע' })).not.toBeInTheDocument();
      unmount();
      render(<Harness initial={named} provider={provider} />);
      expect(screen.queryByRole('textbox', { name: 'יעד ידוע' })).not.toBeInTheDocument();
    });

    it('is reachable without a saved name, says there is no location, and explains nothing', () => {
      render(<Harness provider={provider} />);
      expect(region()).toHaveTextContent('לא נקבע');
      expect(region()).not.toHaveTextContent('מכוון את המפה');
      expect(screen.getByRole('button', { name: 'בחירת היעד על המפה' })).toBeInTheDocument();
    });

    it('keeps a name saved as text, and offers it as the search text', () => {
      render(<Harness initial={named} provider={provider} />);
      expect(region()).toHaveTextContent('המעיין');
      expect(screen.getByRole('combobox', { name: 'חיפוש מקום להיעד' })).toHaveValue('המעיין');
    });

    it('sets the location from typed coordinates, keeps the name, and removes the destination', () => {
      render(<Harness initial={named} provider={provider} />);
      fireEvent.click(screen.getByRole('tab', { name: 'קואורדינטות' }));
      fireEvent.change(screen.getByRole('textbox', { name: 'קו רוחב' }), { target: { value: '31.7' } });
      fireEvent.change(screen.getByRole('textbox', { name: 'קו אורך' }), { target: { value: '35.2' } });
      fireEvent.blur(screen.getByRole('textbox', { name: 'קו אורך' }));
      expect(latest()).toMatchObject({ destinationPosition: [35.2, 31.7], destination: 'המעיין' });
      fireEvent.click(screen.getByRole('button', { name: 'הסר את היעד' }));
      expect(latest()).toMatchObject({ destinationPosition: null, destination: '' });
    });

    it('shows a saved location of an ended mission without letting it change', () => {
      render(<Harness readOnly initial={{ ...named, destinationPosition: [35.2, 31.7] }} provider={provider} />);
      expect(region()).toHaveTextContent('31.7');
      expect(screen.queryByRole('button', { name: 'הסר את היעד' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'בחירת היעד על המפה' })).not.toBeInTheDocument();
      expect(screen.queryByRole('tab', { name: 'קואורדינטות' })).not.toBeInTheDocument();
    });
  });
});
