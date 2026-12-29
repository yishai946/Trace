import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PointRow } from '.';

describe('PointRow', () => {
  it('shows the label, its detail, the coordinates latitude first, and the button', () => {
    render(<PointRow label="מיקום היעד" detail="עפולה" point={[35.28909, 32.60756]} action={<button>שינוי</button>} />);
    expect(screen.getByText('מיקום היעד')).toBeInTheDocument();
    expect(screen.getByText('עפולה')).toBeInTheDocument();
    expect(screen.getByText('32.60756, 35.28909')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByRole('button', { name: 'שינוי' })).toBeInTheDocument();
  });

  it('says when no point is set', () => {
    render(<PointRow label="מיקום היעד" point={null} />);
    expect(screen.getByText('לא נקבע')).toBeInTheDocument();
  });
});
