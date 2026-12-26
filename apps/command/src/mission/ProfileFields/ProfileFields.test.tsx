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
}: {
  initial?: ProfileFormFields;
  readOnly?: boolean;
}) {
  const [values, setValues] = useState(initial);
  const change = (changes: Partial<ProfileFormFields>) => {
    const next = { ...values, ...changes };
    setValues(next);
    onValues(next);
  };
  return <ProfileFields values={values} onChange={change} readOnly={readOnly} />;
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

  it('chooses the ground, experience, mobility and direction, and takes a destination', async () => {
    render(<Harness />);
    const choose = async (label: string, option: string) => {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(label) }));
      fireEvent.click(await screen.findByRole('option', { name: option }));
    };
    await choose('סוג שטח', 'אקלים יבש, הררי');
    await choose('ניסיון', 'מנוסה');
    await choose('ניידות', 'מוגבלת');
    await choose('כיוון הליכה ידוע', 'צפון־מזרח');
    fireEvent.change(screen.getByRole('textbox', { name: 'יעד ידוע' }), { target: { value: 'המעיין' } });
    expect(latest()).toMatchObject({
      terrainType: 'dry-mountain',
      experience: 'experienced',
      mobility: 'limited',
      travelDirection: 'ne',
      destination: 'המעיין',
    });
  });

  it('says experience is shown to the commander only', () => {
    render(<Harness />);
    expect(screen.getByText('מוצג למנהל, ואינו נכנס לחישוב.')).toBeInTheDocument();
  });

  it('shows the profile of an ended mission without letting it change', () => {
    render(<Harness readOnly initial={{ ...emptyProfileFields, lpbCategory: 'hiker', destination: 'המעיין' }} />);
    expect(screen.getByRole('combobox', { name: 'קטגוריית נעדר' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'קטגוריית נעדר' })).toHaveValue('מטייל');
    expect(screen.getByRole('textbox', { name: 'יעד ידוע' })).toHaveAttribute('readonly');
  });
});
