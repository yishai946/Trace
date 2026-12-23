import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ActiveWarningsMenu } from './ActiveWarningsMenu';
import type { SafetyWarning } from '../safetyWarnings';

const warning: SafetyWarning = {
  key: 'gps:1',
  title: 'GPS לא זמין',
  participantId: '00000000-0000-4000-8000-000000000001',
  callsign: 1,
  name: 'נועה',
  message: 'אין GPS',
  since: null,
};

describe('ActiveWarningsMenu', () => {
  it('shows nothing without closed warnings', () => {
    const { container } = render(<ActiveWarningsMenu warnings={[]} onOpen={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('is a counted button that opens the list, and opens a searcher from it', () => {
    const onOpen = vi.fn();
    render(<ActiveWarningsMenu warnings={[warning]} onOpen={onOpen} />);
    expect(screen.queryByText('אין GPS', { exact: false })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'אזהרות פעילות · 1' }));
    expect(screen.getByText('אין GPS', { exact: false })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'פתח את נועה' }));
    expect(onOpen).toHaveBeenCalledWith(warning.participantId);
  });
});
