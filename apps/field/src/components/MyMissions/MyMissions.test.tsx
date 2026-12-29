import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MyMissions, type MyMissionsProps } from '.';
import { active, ACTIVE_ID, endedLocated } from '../../history/fixtures';
import { assigned } from '../../reports/fixtures';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

function show() {
  const props: MyMissionsProps = {
    onBack: vi.fn(),
    onOpenMission: vi.fn(),
    onOpenHistory: vi.fn(),
    onJoin: vi.fn(),
    onOpenProfile: vi.fn(),
  };
  render(<MyMissions {...props} />, { wrapper: TestProviders });
  return props;
}

beforeEach(() => {
  useSession.setState({ ...useSession.getInitialState(), restored: true, token: 'tok' });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/polygons')) return json([]);
      return url.endsWith(`/missions/${ACTIVE_ID}`) ? json(active) : json([active, endedLocated]);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('MyMissions', () => {
  it('shows the current mission, which opens it, and joining another', async () => {
    useSession.setState({ missionId: ACTIVE_ID, participation: assigned });
    const props = show();
    fireEvent.click(await screen.findByRole('button', { name: /מסע 0412.*פעיל/ }));
    fireEvent.click(screen.getByRole('button', { name: 'הצטרף למסע אחר' }));
    fireEvent.click(screen.getByRole('button', { name: 'הפרופיל שלי' }));
    fireEvent.click(screen.getByRole('button', { name: 'חזרה' }));
    expect(props.onOpenMission).toHaveBeenCalledOnce();
    expect(props.onJoin).toHaveBeenCalledOnce();
    expect(props.onOpenProfile).toHaveBeenCalledOnce();
    expect(props.onBack).toHaveBeenCalledOnce();
  });

  it('with no mission shows only the history, which opens, and joining', async () => {
    const props = show();
    fireEvent.click(await screen.findByRole('button', { name: /מסע 0371/ }));
    expect(props.onOpenHistory).toHaveBeenCalledWith(endedLocated.id);
    expect(screen.queryByText('עכשיו')).toBeNull();
    expect(screen.getByRole('button', { name: 'הצטרף למסע' })).toBeTruthy();
  });
});
