import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { SosQuickMessages } from '.';
import { ThemeProvider } from '../../theme';

function Harness({ initial = '', maxLength = 500, disabled = false }) {
  const [message, setMessage] = useState(initial);
  return (
    <>
      <SosQuickMessages value={message} onChange={setMessage} maxLength={maxLength} disabled={disabled} />
      <output>{message}</output>
    </>
  );
}

const view = (props: Parameters<typeof Harness>[0] = {}) => render(<Harness {...props} />, { wrapper: ThemeProvider });
const chip = (name: string) => screen.getByRole('button', { name });
const message = () => screen.getByRole('status').textContent;

describe('SosQuickMessages', () => {
  it('offers the four ready messages', () => {
    view();
    for (const name of ['נפלתי', 'נפצעתי', 'איבדתי כיוון', 'צריך מים']) expect(chip(name)).toBeInTheDocument();
  });

  it('fills the empty message and marks the chosen one', () => {
    view();
    fireEvent.click(chip('נפלתי'));
    expect(message()).toBe('נפלתי');
    expect(chip('נפלתי')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('נפצעתי')).toHaveAttribute('aria-pressed', 'false');
  });

  it('takes a chosen message back on a second press', () => {
    view();
    fireEvent.click(chip('נפלתי'));
    fireEvent.click(chip('נפלתי'));
    expect(message()).toBe('');
  });

  it('replaces another ready message', () => {
    view({ initial: 'נפלתי' });
    fireEvent.click(chip('צריך מים'));
    expect(message()).toBe('צריך מים');
  });

  it('never loses what the searcher typed: it adds after it, once', () => {
    view({ initial: 'ליד הנחל' });
    fireEvent.click(chip('נפצעתי'));
    fireEvent.click(chip('נפצעתי'));
    expect(message()).toBe('ליד הנחל, נפצעתי');
  });

  it('leaves the message as it is when adding would pass the allowed length', () => {
    view({ initial: 'ליד הנחל', maxLength: 10 });
    fireEvent.click(chip('נפצעתי'));
    expect(message()).toBe('ליד הנחל');
  });

  it('does nothing while the SOS is being sent', () => {
    view({ disabled: true });
    expect(chip('נפלתי')).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(chip('נפלתי'));
    expect(message()).toBe('');
  });
});
