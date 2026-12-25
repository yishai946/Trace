import type { SearcherFit } from '@trace/domain';
import type { Participant } from '@trace/schemas';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { participants } from '../fixtures';
import { SuitedSearchers } from '.';

const [dana] = participants as [Participant];
const fit: SearcherFit = {
  score: 3,
  level: 'good',
  reasons: ['שטח תלול, כושר גבוה', 'POA גבוה, גשש', 'שטח פתוח, רחפן'],
  missing: [],
};

describe('SuitedSearchers', () => {
  it('lists the searchers with the two heaviest reasons', () => {
    render(<SuitedSearchers suited={[{ searcher: dana, fit }]} waiting={1} missing="" />);
    expect(screen.getByRole('heading', { name: 'מחפשים זמינים שמתאימים' })).toBeTruthy();
    expect(screen.getByText(dana.name)).toBeTruthy();
    expect(screen.getByText('שטח תלול, כושר גבוה · POA גבוה, גשש')).toBeTruthy();
  });

  it('says why the list is empty: nobody waits, or nobody suits', () => {
    const { rerender } = render(<SuitedSearchers suited={[]} waiting={0} missing="" />);
    expect(screen.getByText('אין מחפשים שממתינים לשיבוץ.')).toBeTruthy();
    rerender(<SuitedSearchers suited={[]} waiting={2} missing="" />);
    expect(screen.getByText('אין מחפש זמין שהפרופיל שלו מתאים במיוחד לאזור.')).toBeTruthy();
  });

  it('names the data the advice lacked', () => {
    render(<SuitedSearchers suited={[]} waiting={1} missing="אין נתוני שטח" />);
    expect(screen.getByText('אין נתוני שטח, ההתאמה לפי מה שיש.')).toBeTruthy();
  });
});
