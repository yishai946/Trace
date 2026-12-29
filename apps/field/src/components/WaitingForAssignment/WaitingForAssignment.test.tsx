import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import { themes } from '@trace/design';
import type { Mission, OwnParticipation } from '@trace/schemas';
import { QueryClient } from '@tanstack/react-query';
import { Linking } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WaitingForAssignment } from '.';
import { formatTime } from '../../mission/missionArea';
import { NOT_UP_TO_DATE } from '../../mission/mapWarning';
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
beforeEach(() => {
  useSession.setState({ ...useSession.getInitialState(), token: 't1', restored: true });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { headers: { 'content-type': 'application/json' } })),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  usePreferences.setState(usePreferences.getInitialState());
});

const renderScreen = (props: { m?: Mission; notUpToDate?: boolean; unassigned?: boolean } = {}) => {
  const { m = mission, ...rest } = props;
  return render(<WaitingForAssignment mission={m} participation={participation} {...rest} />, {
    wrapper: TestProviders,
  });
};

describe('WaitingForAssignment', () => {
  it('tells the searcher they wait, with their call sign named (#1143)', () => {
    renderScreen();
    const status = within(screen.getByLabelText('סטטוס שיבוץ'));

    expect(status.getByRole('heading', { name: 'ממתין לשיבוץ' })).toBeInTheDocument();
    expect(status.getByText('קריאה')).toBeInTheDocument();
    expect(status.getByText('07')).toBeInTheDocument();
  });

  it('has the map with the LKP and the rally point under the top bar', () => {
    renderScreen();
    const map = within(screen.getByRole('img', { name: 'מפת המסע' }));

    expect(screen.getByText('SOS')).toBeInTheDocument();
    expect(screen.getByText('מעקב המיקום כבוי')).toBeInTheDocument();
    expect(map.getByText(`נראה לאחרונה ${formatTime(mission.lkp!.observedAt)}`)).toBeInTheDocument();
    expect(map.getByText('כינוס')).toBeInTheDocument();
  });

  it('shows what to have ready before a search', async () => {
    renderScreen();
    expect(screen.getByRole('heading', { name: 'מוכן לצאת?' })).toBeInTheDocument();
    expect(await screen.findByText('התראות')).toBeInTheDocument();
  });

  it('says the commander took them off the area', () => {
    renderScreen({ unassigned: true });
    expect(screen.getByText('המנהל הסיר אותך מהאזור.')).toBeInTheDocument();
  });

  it('says the mission is the saved copy', () => {
    renderScreen({ notUpToDate: true });
    expect(screen.getByText(NOT_UP_TO_DATE)).toBeInTheDocument();
  });

  it('copes with a mission that has no LKP', () => {
    renderScreen({ m: { ...mission, lkp: null } });
    expect(screen.queryByText(/נראה לאחרונה/)).toBeNull();
  });

  it.each(['night', 'day'] as const)('works in %s', (id) => {
    usePreferences.setState({ themePreference: id });
    renderScreen();

    expect(screen.getByTestId('screen')).toHaveStyle({ backgroundColor: themes[id].color.surface });
    expect(screen.getByTestId('waiting-sheet')).toHaveStyle({ backgroundColor: themes[id].color.surface });
  });

  it('offers a call to the commander (Fm04, UC-F14) that opens the dialer', async () => {
    const open = vi.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const withPhone: Mission = { ...mission, commander: { name: 'ישי', phoneNumber: '+972501234567' } };
    useSession.setState({ missionId: mission.id });
    const client = new QueryClient();
    client.setQueryData(missionKeys.mission(mission.id), withPhone);
    render(<WaitingForAssignment mission={withPhone} participation={participation} />, {
      wrapper: ({ children }) => <TestProviders client={client}>{children}</TestProviders>,
    });

    fireEvent.click(await screen.findByRole('button', { name: 'התקשר למנהל' }));
    expect(open).toHaveBeenCalledWith('tel:+972501234567');
  });

  it('shows no call button while the commander has no phone', () => {
    renderScreen();
    expect(screen.queryByRole('button', { name: 'התקשר למנהל' })).not.toBeInTheDocument();
  });
});
