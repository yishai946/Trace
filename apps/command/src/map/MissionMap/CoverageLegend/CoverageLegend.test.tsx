import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CoverageLegend } from './index';

describe('CoverageLegend', () => {
  it('explains the heat in words, so color is not the only cue', () => {
    render(<CoverageLegend />);
    const legend = screen.getByRole('group', { name: 'מקרא כיסוי' });
    expect(legend.textContent).toMatch(/מחפש אחד/);
    expect(legend.textContent).toMatch(/4 מחפשים ומעלה/);
    expect(legend.textContent).toMatch(/אדום יותר/);
  });
});
