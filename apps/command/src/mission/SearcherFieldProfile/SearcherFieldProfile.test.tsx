import { render, screen, within } from '@testing-library/react';
import type { SearcherFieldProfile as Profile } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { SearcherFieldProfile } from '.';

const profile: Profile = {
  fitness: 'high',
  experience: 'rescue_unit',
  skills: ['navigation', 'search_dog'],
  equipment: ['radio'],
  organization: 'יחידת חילוץ גליל',
  links: ['https://example.org/unit'],
  note: 'מכיר את האזור',
  updatedAt: '2026-10-03T13:00:00.000Z',
};

const field = (name: string) => within(screen.getByText(name, { selector: 'dt' }).parentElement as HTMLElement);

describe('SearcherFieldProfile', () => {
  it('shows what the searcher told about themselves (UC-F18)', () => {
    render(<SearcherFieldProfile profile={profile} />);
    expect(screen.getByRole('region', { name: 'פרופיל המחפש' })).toBeTruthy();
    expect(field('כושר גופני').getByText('גבוה')).toBeTruthy();
    expect(field('ניסיון בחיפוש והצלה').getByText('חבר ביחידת חילוץ')).toBeTruthy();
    expect(field('מיומנויות').getByText('ניווט, כלב חיפוש')).toBeTruthy();
    expect(field('ציוד').getByText('מכשיר קשר')).toBeTruthy();
    expect(field('ארגון / יחידה').getByText('יחידת חילוץ גליל')).toBeTruthy();
    expect(field('הערה').getByText('מכיר את האזור')).toBeTruthy();
  });

  it('opens a link in a new tab without passing the page on', () => {
    render(<SearcherFieldProfile profile={profile} />);
    const link = screen.getByRole('link', { name: 'https://example.org/unit' });
    expect(link.getAttribute('href')).toBe('https://example.org/unit');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('leaves out the fields the searcher did not fill in', () => {
    render(
      <SearcherFieldProfile
        profile={{ ...profile, skills: [], equipment: [], links: [], note: null, organization: null }}
      />,
    );
    expect(screen.queryByText('מיומנויות')).toBeNull();
    expect(screen.queryByText('ציוד')).toBeNull();
    expect(screen.queryByText('קישורים')).toBeNull();
    expect(screen.queryByText('הערה')).toBeNull();
    expect(screen.getByText('גבוה')).toBeTruthy();
  });

  it('says so when the searcher filled in nothing', () => {
    render(<SearcherFieldProfile profile={null} />);
    expect(screen.getByText('המחפש עוד לא מילא פרופיל')).toBeTruthy();
  });
});
