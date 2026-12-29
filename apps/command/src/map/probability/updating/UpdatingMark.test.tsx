import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UpdatingMark } from './UpdatingMark';

describe('UpdatingMark', () => {
  it('says in words what it stands for, to a screen reader', () => {
    render(<UpdatingMark />);
    expect(screen.getByRole('status')).toHaveTextContent('מחשב מפה מעודכנת');
  });

  it('can say it is a split being calculated, not the map', () => {
    render(<UpdatingMark label="מחשב חלוקה לאזורי חיפוש" />);
    expect(screen.getByRole('status')).toHaveTextContent('מחשב חלוקה לאזורי חיפוש');
    expect(screen.getByRole('status')).not.toHaveTextContent('מפה מעודכנת');
  });
});
