import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { participants } from '../../mission/fixtures';
import type { SafetyWarning } from '../../mission/safetyWarnings';
import { PageAlerts } from './PageAlerts';

const warning: SafetyWarning = {
  key: `outside:${participants[0]?.id}`,
  title: 'מחפש מחוץ לפוליגון',
  participantId: participants[0]?.id ?? null,
  callsign: 4,
  name: 'דנה כהן',
  message: 'מחוץ לפוליגון, 120 מ׳ מהגבול',
  since: '2026-10-03T12:00:00.000Z',
};
const base = {
  sos: { data: [], isError: false, refetch: vi.fn() },
  onOpenSos: vi.fn(),
  arrivals: { banner: [], toasts: [] } as never,
  status: 'active' as const,
  warnings: [warning],
  onOpenSearcher: vi.fn(),
};

describe('PageAlerts: safety warnings (UC-S04)', () => {
  it.each(['searchers', 'reports', 'timeline', 'messages'] as const)('shows a warning on the %s page', (view) => {
    render(<PageAlerts {...base} view={view} sos={base.sos as never} />);
    expect(screen.getByRole('alert', { name: 'אזהרה: מחפש מחוץ לפוליגון' })).toBeInTheDocument();
  });

  it('opens the searcher of the warning', () => {
    const onOpenSearcher = vi.fn();
    render(<PageAlerts {...base} view="searchers" sos={base.sos as never} onOpenSearcher={onOpenSearcher} />);
    fireEvent.click(screen.getByRole('button', { name: 'פתח' }));
    expect(onOpenSearcher).toHaveBeenCalledWith(participants[0]?.id);
  });

  it('leaves the map to float its own warnings', () => {
    render(<PageAlerts {...base} view="map" sos={base.sos as never} />);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
