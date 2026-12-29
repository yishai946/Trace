import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NewAreaMenu } from '.';

const open = () => fireEvent.click(screen.getByRole('button', { name: 'אזור חדש' }));

describe('NewAreaMenu', () => {
  it.each([
    ['ציור ידני', 'draw'],
    ['חלוקה לאזורי חיפוש', 'divide'],
  ] as const)('starts "%s"', (label, kind) => {
    const actions = { draw: vi.fn(), divide: vi.fn() };
    render(<NewAreaMenu onDraw={actions.draw} onDivide={actions.divide} />);
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: label }));
    expect(actions[kind]).toHaveBeenCalledOnce();
  });

  it('cannot divide without a probability map, and says why', () => {
    render(<NewAreaMenu onDraw={vi.fn()} />);
    open();
    expect(screen.getByRole('menuitem', { name: 'חלוקה לאזורי חיפוש' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('זמין כשיש מפת הסתברות')).toBeTruthy();
  });

  it('waits without a connection', () => {
    render(<NewAreaMenu />);
    expect(screen.getByRole('button', { name: 'אזור חדש' })).toBeDisabled();
  });
});
