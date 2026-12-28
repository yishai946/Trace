import type { Participant } from '@trace/schemas';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { participants } from '../fixtures';
import { UnassignButton } from '.';

const press = (change: Partial<Participant>) => {
  const onUnassign = vi.fn();
  const [first] = participants;
  if (!first) throw new Error('No fixture searcher');
  const searcher: Participant = { ...first, status: 'assigned', offline: false, ...change };
  render(
    <UnassignButton participant={searcher} onUnassign={onUnassign}>
      הסר מהאזור
    </UnassignButton>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'הסר מהאזור' }));
  return { onUnassign, searcher };
};

describe('UnassignButton (decision 136)', () => {
  it('takes a waiting searcher off at once', () => {
    const { onUnassign, searcher } = press({ taskStatus: 'ready' });
    expect(onUnassign).toHaveBeenCalledWith(searcher.id);
  });

  it('asks first in the middle of a search', () => {
    const { onUnassign, searcher } = press({ taskStatus: 'searching' });
    expect(onUnassign).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'הסר מהאזור' }));
    expect(onUnassign).toHaveBeenCalledWith(searcher.id);
  });

  it('is disabled for an offline searcher', () => {
    const { onUnassign } = press({ offline: true, taskStatus: 'searching' });
    expect(screen.getByRole('button', { name: 'הסר מהאזור' })).toBeDisabled();
    expect(onUnassign).not.toHaveBeenCalled();
  });
});
