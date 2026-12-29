import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import { themes } from '@trace/design';
import type { Mission, OwnParticipation } from '@trace/schemas';
import { QueryClient } from '@tanstack/react-query';
import { Linking } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WaitingForAssignment } from '.';
import { formatTime } from '../../mission/missionArea';
import { missionKeys } from '../../mission/queries';
import { usePreferences } from '../../state/preferences';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

vi.mock('../../permissions/devicePermissions', () => ({
  readPermissions: async () => ({ location: 'granted', backgroundLocation: 'granted', push: 'granted', camera: 'ask' }),
  requestPermission: async () => {},
}));

const mission: Mission = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'מסע 0412',
  status: 'active',
  joinCode: 'K7-4Q2',
  commander: { name: 'ישי', phoneNumber: null },
  missingPerson: {
    name: 'נועם אברהם',
    age: 74,
    disappearedAt: '2026-10-03T11:20:00+03:00',
    description: 'מעיל חום, כובע צמר אפור, מקל הליכה',
    additionalInfo: null,
    profile: EMPTY_MISSION_PROFILE,
    photoUrl: null,
  },
  rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
  lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' },
  located: null,
  stopped: null,
  createdAt: '2026-11-06T10:00:00.000Z',
  updatedAt: '2026-11-06T10:00:00.000Z',
};
const participation: OwnParticipation = {
  id: '00000000-0000-4000-8000-000000000002',
  callsign: 7,
  status: 'available',
  polygonId: null,
  taskStatus: null,
};
const profile = { id: '6f1c5b3e-8d0a-4e57-9a43-0b0f5a1a2c11', phone: '+972523401187', name: 'דנה כהן' };

beforeEach(() => {
  useSession.setState({ ...useSession.getInitialState(), token: 't1', restored: true });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(profile), { headers: { 'content-type': 'application/json' } })),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  usePreferences.setState(usePreferences.getInitialState());
});

const onOpenDetails = vi.fn();
const renderScreen = (m: Mission = mission) =>
  render(<WaitingForAssignment mission={m} participation={participation} onOpenDetails={onOpenDetails} />, {
    wrapper: TestProviders,
  });

describe('WaitingForAssignment', () => {
  it('tells the searcher they wait, with their callsign and name', async () => {
    renderScreen();
    const status = within(screen.getByLabelText('סטטוס שיבוץ'));

    expect(screen.getByRole('heading', { name: 'מסע 0412, נועם אברהם' })).toBeInTheDocument();
    expect(status.getByText('ממתין לשיבוץ מהמנהל')).toBeInTheDocument();
    expect(status.getByText('07')).toBeInTheDocument();
    expect(status.getByText('זמין')).toBeInTheDocument();
    expect(await status.findByText('דנה כהן')).toBeInTheDocument();
  });

  it('says their location is not tracked yet (#1138)', () => {
    renderScreen();
    expect(screen.getByText('מעקב המיקום כבוי')).toBeInTheDocument();
  });

  it('shows the permissions the searcher needs before Start Search (Fm03)', async () => {
    renderScreen();
    expect(await screen.findByRole('heading', { name: 'הרשאות' })).toBeInTheDocument();
  });

  it('shows the missing person, the LKP and the rally point', () => {
    renderScreen();
    const person = within(screen.getByLabelText('פרטי הנעדר'));
    const map = within(screen.getByRole('img', { name: 'מפת המסע' }));

    expect(person.getByText(/נועם אברהם, .*74/)).toBeInTheDocument();
    expect(
      person.getByText(new RegExp(`נעלם .*${formatTime(mission.missingPerson.disappearedAt!)}`)),
    ).toBeInTheDocument();
    expect(person.getByText('מעיל חום, כובע צמר אפור, מקל הליכה')).toBeInTheDocument();
    expect(map.getByText(`נראה לאחרונה ${formatTime(mission.lkp!.observedAt)}`)).toBeInTheDocument();
    expect(map.getByText('כינוס')).toBeInTheDocument();
  });

  it('opens the full details of the missing person', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'פרטי נעדר מלאים' }));
    expect(onOpenDetails).toHaveBeenCalled();
  });

  it('copes with a mission that has few details', () => {
    renderScreen({
      ...mission,
      lkp: null,
      missingPerson: { ...mission.missingPerson, name: null, age: null, disappearedAt: null, description: null },
    });

    expect(screen.getByRole('heading', { name: 'מסע 0412' })).toBeInTheDocument();
    expect(screen.getByText('שם הנעדר לא הוזן')).toBeInTheDocument();
    expect(screen.queryByText(/נראה לאחרונה/)).toBeNull();
  });

  it.each(['night', 'day'] as const)('works in %s', (id) => {
    usePreferences.setState({ themePreference: id });
    renderScreen();

    expect(screen.getByTestId('screen')).toHaveStyle({ backgroundColor: themes[id].color.surface });
    expect(screen.getByLabelText('סטטוס שיבוץ')).toHaveStyle({ backgroundColor: themes[id].color.surfaceSunken });
  });

  it('offers a call to the commander (Fm04, UC-F14) that opens the dialer', async () => {
    const open = vi.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const withPhone: Mission = { ...mission, commander: { name: 'ישי', phoneNumber: '+972501234567' } };
    useSession.setState({ missionId: mission.id });
    const client = new QueryClient();
    client.setQueryData(missionKeys.mission(mission.id), withPhone);
    render(<WaitingForAssignment mission={withPhone} participation={participation} onOpenDetails={onOpenDetails} />, {
      wrapper: ({ children }) => <TestProviders client={client}>{children}</TestProviders>,
    });

    fireEvent.click(await screen.findByRole('button', { name: 'התקשר למנהל' }));
    expect(open).toHaveBeenCalledWith('tel:+972501234567');
  });

  it('shows no call button while the commander has no phone', async () => {
    renderScreen();
    await screen.findByText('דנה כהן');
    expect(screen.queryByRole('button', { name: 'התקשר למנהל' })).not.toBeInTheDocument();
  });
});
