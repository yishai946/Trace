import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ActiveWarnings } from '.';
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

describe('ActiveWarnings', () => {
  it('shows nothing without closed warnings', () => {
    const { container } = render(<ActiveWarnings warnings={[]} onOpen={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('counts the warnings and lists them on demand', () => {
    const onOpen = vi.fn();
    render(<ActiveWarnings warnings={[warning]} onOpen={onOpen} />);
    expect(screen.queryByText('אין GPS', { exact: false })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'אזהרות פעילות · 1' }));
    expect(screen.getByText('אין GPS', { exact: false })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'פתח את נועה' }));
    expect(onOpen).toHaveBeenCalledWith(warning.participantId);
  });
});
