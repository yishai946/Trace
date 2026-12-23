import { maptilerProvider } from '@trace/map';
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mission } from '../../../mission/fixtures';
import { ThemeProvider } from '../../../theme/theme';
import type { ConsoleNav } from '../useConsoleNav';
import type { ConsoleNotifications } from '../useConsoleNotifications';
import { AppBar } from '.';

const nav = { openMission: vi.fn(), openSearcher: vi.fn() };
const notifications = { unreadCount: 2, pageOpen: false, openPage: vi.fn() };

function renderBar(open: typeof mission | undefined) {
  render(
    <ThemeProvider>
      <AppBar
        mission={open}
        missions={open ? [open] : []}
        nav={nav as unknown as ConsoleNav}
        provider={maptilerProvider('test')}
        onPlaceFound={vi.fn()}
        notifications={notifications as unknown as ConsoleNotifications}
        connection={{ state: 'up', label: 'זמין', detail: 'מחובר לשרת' }}
        profileMenu={<button type="button">פרופיל</button>}
        warnings={[]}
      />
    </ThemeProvider>,
  );
}

describe('AppBar', () => {
  beforeEach(() => {
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })) as never;
  });

  it('puts the personal tools in their own group, apart from the brand, the mission and the search', () => {
    renderBar(mission);
    const bar = screen.getByRole('banner');
    const tools = within(bar).getByRole('group', { name: 'כלים אישיים' });

    expect(within(tools).getByRole('button', { name: /ערכת צבעים/ })).toBeInTheDocument();
    expect(within(tools).getByRole('button', { name: 'התראות, 2 שלא נקראו' })).toBeInTheDocument();
    expect(within(tools).getByRole('status', { name: /זמין/ })).toBeInTheDocument();
    expect(within(tools).getByRole('button', { name: 'פרופיל' })).toBeInTheDocument();

    expect(within(tools).queryByText('Trace')).toBeNull();
    expect(within(tools).queryByRole('button', { name: 'חיפוש מקום' })).toBeNull();
    expect(within(bar).getByRole('button', { name: 'חיפוש מקום' })).toBeInTheDocument();
    expect(within(bar).getByText('Trace')).toBeInTheDocument();
    expect(within(tools).queryByText(mission.name)).toBeNull();
  });

  it('keeps the two groups without a mission: the brand, and the color scheme, connection and profile', () => {
    renderBar(undefined);
    const tools = screen.getByRole('group', { name: 'כלים אישיים' });
    expect(within(tools).getByRole('button', { name: /ערכת צבעים/ })).toBeInTheDocument();
    expect(within(tools).getByRole('button', { name: 'פרופיל' })).toBeInTheDocument();
    expect(within(tools).queryByRole('button', { name: /התראות/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'חיפוש מקום' })).toBeNull();
    expect(within(tools).queryByText('Trace')).toBeNull();
  });
});
