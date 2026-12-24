import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SearcherSlot } from '.';
import { participants } from '../../../mission/fixtures';

const panel = {
  searcher: participants[0]!,
  historical: false,
  polygonName: null,
  coveredSquareMeters: 0,
  coverageFailed: false,
  retryCoverage: vi.fn(),
};

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>פתח</button>
      <SearcherSlot
        panel={{ ...panel, searcher: open ? panel.searcher : null }}
        taken={false}
        onClose={() => setOpen(false)}
        onShow={vi.fn()}
      />
    </>
  );
}

const open = () => {
  const opener = screen.getByRole('button', { name: 'פתח' });
  opener.focus();
  fireEvent.click(opener);
  return opener;
};

describe('SearcherSlot', () => {
  it('takes focus when it opens', () => {
    render(<Harness />);
    open();
    expect(document.activeElement).toBe(screen.getByRole('group', { name: panel.searcher.name }));
  });

  it('closes on Escape and gives the focus back to what opened it', () => {
    render(<Harness />);
    const opener = open();
    fireEvent.keyDown(screen.getByRole('button', { name: 'סגור' }), { key: 'Escape' });
    expect(screen.queryByRole('region', { name: 'פרטי מחפש' })).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('gives the focus back when the close button is pressed', () => {
    render(<Harness />);
    const opener = open();
    const close = screen.getByRole('button', { name: 'סגור' });
    close.focus();
    fireEvent.click(close);
    expect(document.activeElement).toBe(opener);
  });

  it('shows nothing while a polygon panel holds the slot', () => {
    render(<SearcherSlot panel={panel} taken onClose={vi.fn()} onShow={vi.fn()} />);
    expect(screen.queryByRole('region', { name: 'פרטי מחפש' })).toBeNull();
  });
});
