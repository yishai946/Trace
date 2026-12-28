import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UpdatingMark } from './UpdatingMark';

describe('UpdatingMark', () => {
  it('says in words what it stands for, to a screen reader', () => {
    render(<UpdatingMark />);
    expect(screen.getByRole('status')).toHaveTextContent('מחשב מפה מעודכנת');
  });
});
