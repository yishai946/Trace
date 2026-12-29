import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import { themes } from '@trace/design';
import type { Mission } from '@trace/schemas';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MissingPersonDetails } from '.';
import { formatDateTime } from '../../mission/missionArea';
import { usePreferences } from '../../state/preferences';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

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
    additionalInfo: 'סובל מבעיות זיכרון',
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

vi.mock('expo-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeEach(() => useSession.setState({ ...useSession.getInitialState(), token: 't1', restored: true }));
afterEach(() => usePreferences.setState(usePreferences.getInitialState()));

const onShowOnMap = vi.fn();
const renderDetails = (m: Mission = mission, onReportSighting?: () => void) =>
  render(<MissingPersonDetails mission={m} onShowOnMap={onShowOnMap} onReportSighting={onReportSighting} />, {
    wrapper: TestProviders,
  });

describe('MissingPersonDetails', () => {
  it('shows everything the commander entered, read-only', () => {
    renderDetails();

    expect(screen.getByRole('heading', { name: 'נועם אברהם' })).toBeInTheDocument();
    expect(screen.getByText(/74/)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(formatDateTime(mission.missingPerson.disappearedAt ?? '')))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(formatDateTime(mission.lkp?.observedAt ?? '')))).toBeInTheDocument();
    expect(screen.getByText('מעיל חום, כובע צמר אפור, מקל הליכה')).toBeInTheDocument();
    expect(screen.getByText('סובל מבעיות זיכרון')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('shows no empty frame with a caption when the mission has no photo', () => {
    renderDetails();

    expect(screen.queryByText('תמונה')).toBeNull();
  });

  it('leaves out what the commander did not enter', () => {
    const empty = { name: null, age: null, disappearedAt: null, description: null, additionalInfo: null };
    renderDetails({ ...mission, lkp: null, missingPerson: { ...mission.missingPerson, ...empty } });

    expect(screen.getByRole('heading', { name: 'שם הנעדר לא הוזן' })).toBeInTheDocument();
    expect(screen.getByText('המנהל עוד לא הוסיף פרטים על הנעדר.')).toBeInTheDocument();
    expect(screen.queryByText(/גיל/)).toBeNull();
    expect(screen.queryByText('לזהות לפי')).toBeNull();
    expect(screen.queryByRole('button', { name: 'הצג במפה' })).toBeNull();
  });

  it('puts what to recognise the person by before every other detail (#1139)', () => {
    renderDetails();
    const text = document.body.textContent;
    const order = ['לזהות לפי', 'נעלם', 'נראה לאחרונה', 'מידע נוסף'].map((label) => text.indexOf(label));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order[0]).toBeGreaterThan(-1);
  });

  it('says how long ago the person was last seen', () => {
    const observedAt = new Date(Date.now() - 3 * 3_600_000).toISOString();
    renderDetails({ ...mission, lkp: { position: { type: 'Point', coordinates: [35, 31] }, observedAt } });
    expect(screen.getByText('לפני 3 שע׳')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'הצג במפה' }));
    expect(onShowOnMap).toHaveBeenCalled();
  });

  it('offers a sighting only when the searcher can report one', () => {
    const onReportSighting = vi.fn();
    const { unmount } = renderDetails(mission, onReportSighting);
    fireEvent.click(screen.getByRole('button', { name: 'תצפית בנעדר' }));
    expect(onReportSighting).toHaveBeenCalled();
    unmount();
    renderDetails();
    expect(screen.queryByRole('button', { name: 'תצפית בנעדר' })).toBeNull();
  });

  it('shows the photo in full on a tap, and small again', () => {
    renderDetails({ ...mission, missingPerson: { ...mission.missingPerson, photoUrl: '/photo' } });
    fireEvent.click(screen.getByRole('button', { name: 'הגדל את התמונה' }));
    fireEvent.click(screen.getByRole('button', { name: 'הקטן את התמונה' }));
    expect(screen.getByRole('button', { name: 'הגדל את התמונה' })).toBeInTheDocument();
  });

  it.each(['night', 'day'] as const)('works in %s', (id) => {
    usePreferences.setState({ themePreference: id });
    renderDetails();
    expect(screen.getByTestId('screen')).toHaveStyle({ backgroundColor: themes[id].color.surface });
  });
});
