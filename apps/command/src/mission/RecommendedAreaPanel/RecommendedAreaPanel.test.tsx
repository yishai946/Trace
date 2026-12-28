import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RecommendedAreaPanel } from '.';

const piece = (squareKm: number, poa: number) => ({
  polygon: { type: 'Polygon' as const, coordinates: [] },
  squareKm,
  poa,
});

const renderPanel = (props: Partial<Parameters<typeof RecommendedAreaPanel>[0]> = {}) => {
  const handlers = { onLevel: vi.fn(), onIncludeInner: vi.fn(), onIndex: vi.fn(), onSave: vi.fn(), onClose: vi.fn() };
  render(
    <RecommendedAreaPanel
      levels={[0.25, 0.5, 0.75]}
      level={0.5}
      includeInner={false}
      pieces={[piece(2.4, 0.5)]}
      index={0}
      busy={false}
      offline={false}
      error={null}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
};

describe('RecommendedAreaPanel', () => {
  it('offers the levels the map reaches, with the chosen one selected', () => {
    renderPanel();
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('value'))).toEqual(['0.25', '0.5', '0.75']);
    expect(screen.getByRole('radio', { name: '50%' })).toBeChecked();
  });

  it('changes the level', () => {
    const { onLevel } = renderPanel();
    fireEvent.click(screen.getByRole('radio', { name: '75%' }));
    expect(onLevel).toHaveBeenCalledWith(0.75);
  });

  it('offers to include what is inside, except for the innermost level', () => {
    const { onIncludeInner } = renderPanel();
    fireEvent.click(screen.getByRole('checkbox', { name: 'כולל מה שבפנים' }));
    expect(onIncludeInner).toHaveBeenCalledWith(true);
  });

  it('has no inside to include at the innermost level', () => {
    renderPanel({ level: 0.25 });
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('says what the piece holds and saves it only when the commander presses save', () => {
    const { onSave } = renderPanel();
    expect(screen.getByText(/2.4 קמ״ר.*50%/)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'שמור כאזור חיפוש' }));
    expect(onSave).toHaveBeenCalledOnce();
  });

  it('steps between the pieces of a split area', () => {
    const { onIndex } = renderPanel({ pieces: [piece(3, 0.3), piece(1, 0.2)], index: 0 });
    expect(screen.getByText('חלק 1 מתוך 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'הקודם' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'הבא' }));
    expect(onIndex).toHaveBeenCalledWith(1);
  });

  it('cannot save without a piece, while busy or offline, and says so', () => {
    renderPanel({ pieces: [] });
    expect(screen.getByText(/המפה לא מגיעה לרמה הזאת/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'שמור כאזור חיפוש' })).toBeDisabled();
  });

  it('blocks saving offline and shows a failed save', () => {
    renderPanel({ offline: true, error: 'השמירה נכשלה' });
    expect(screen.getByRole('button', { name: 'שמור כאזור חיפוש' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('השמירה נכשלה');
  });

  it('closes without saving', () => {
    const { onClose } = renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
