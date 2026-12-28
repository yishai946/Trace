import type { LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NewMissionPage, type NewMissionPageProps } from '.';

const CLICKED: LngLat = [35.1335, 31.7835];

// The map needs WebGL; a stand-in reports a click at a fixed place while a point is being placed.
vi.mock('../../map/MissionMap', () => ({
  MissionMap: ({ onMapClick }: { onMapClick?: (point: LngLat) => void }) => (
    <button type="button" disabled={!onMapClick} onClick={() => onMapClick?.(CLICKED)}>
      לחיצה על המפה
    </button>
  ),
}));

const ronit = { id: '11111111-1111-4111-8111-111111111111', name: 'רונית לוי', email: 'r@x.il', activeMissions: 1 };
const created = { id: 'm9', name: 'מסע', status: 'active', joinCode: 'AB-123', commanderId: ronit.id };
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** The API: the commanders to pick from, the ground type, and the answer to the create call. */
function mockApi() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    if (init?.method === 'POST') return reply(created, 201);
    if (String(url).includes('ground-type')) return reply({ inferred: null, reason: null });
    return reply([ronit]);
  });
}

function renderPage(props: Partial<NewMissionPageProps> = {}) {
  if (!vi.isMockFunction(globalThis.fetch)) mockApi();
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } });
  const onCreated = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <NewMissionPage
        provider={{} as MapProvider}
        themeId="night"
        online
        onCancel={() => {}}
        onCreated={onCreated}
        {...props}
      />
    </QueryClientProvider>,
  );
  return { onCreated };
}

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const map = () => screen.getByRole('button', { name: 'לחיצה על המפה' });

/** Both points on the map and the time of the last sighting, ready for the second step. */
function placePointsAndTime() {
  fireEvent.click(map());
  fireEvent.click(map());
  press('עכשיו');
}

describe('NewMissionPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('starts on the first step: the last known point is set by the first click, the rally point by the second', () => {
    renderPage();
    expect(screen.getByRole('button', { name: /הבא: הנעדר/ })).toBeDisabled();
    expect(screen.getByText(/חסר: נקודת נראה לאחרונה/)).toBeInTheDocument();
    fireEvent.click(map());
    expect(screen.getByText(/חסר: שעת הנראה לאחרונה, נקודת כינוס/)).toBeInTheDocument();
    fireEvent.click(map());
    expect(map()).toBeDisabled();
  });

  it('moves on once the points and the time are set, and can skip the missing person', async () => {
    renderPage();
    placePointsAndTime();
    press(/הבא: הנעדר/);
    expect(screen.getByLabelText('שם הנעדר')).toBeInTheDocument();
    expect(map()).toBeDisabled();
    expect(screen.getByText(/לפני פתיחה עוד יידרש: מנהל מסע/)).toBeInTheDocument();
    press(/דלג לשיבוץ ופתיחה/);
    expect(await screen.findByRole('radio', { name: /רונית לוי/ })).toBeInTheDocument();
  });

  it('opens the mission for the chosen commander and shows its code', async () => {
    const fetch = mockApi();
    const { onCreated } = renderPage();
    placePointsAndTime();
    press(/הבא: הנעדר/);
    press(/דלג לשיבוץ ופתיחה/);
    expect(screen.getByRole('button', { name: 'צור מסע ופתח' })).toBeDisabled();
    fireEvent.click(await screen.findByRole('radio', { name: /רונית לוי/ }));
    expect(screen.getByText('הכול מוכן לפתיחה')).toBeInTheDocument();
    press('צור מסע ופתח');
    expect(await screen.findByText('AB-123')).toBeInTheDocument();
    const post = fetch.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(String(post?.[1]?.body)).toContain(ronit.id);
    fireEvent.click(screen.getAllByRole('button', { name: 'חזרה לרשימת המסעות' }).at(-1) as HTMLElement);
    expect(onCreated).toHaveBeenCalledOnce();
  });

  it('goes back to a step from the summary', async () => {
    renderPage();
    placePointsAndTime();
    press(/הבא: הנעדר/);
    press(/דלג לשיבוץ ופתיחה/);
    fireEvent.click((await screen.findAllByRole('button', { name: 'עריכה' }))[2] as HTMLElement);
    expect(screen.getByLabelText('שם הנעדר')).toBeInTheDocument();
  });

  const type = (label: string, value: string) => {
    const field = screen.getByLabelText(label);
    fireEvent.change(field, { target: { value } });
    fireEvent.blur(field);
  };

  it('sets a typed point only from the values typed for it', () => {
    renderPage();
    type('קו רוחב', '31.7');
    type('קו אורך', '35.1');
    expect(screen.getByLabelText('קו רוחב')).toHaveValue('');
    expect(screen.getByLabelText('קו אורך')).toHaveValue('');
    type('קו רוחב', '31.9');
    expect(screen.getByRole('region', { name: 'נקודת כינוס' })).not.toHaveTextContent('35.1');
    expect(screen.getByText(/נקודת כינוס$/, { selector: '[role="status"]' })).toBeInTheDocument();
    type('קו אורך', '35.3');
    expect(screen.getByRole('region', { name: 'נקודת כינוס' })).toHaveTextContent('31.9, 35.3');
  });

  it('empties the coordinate fields and their error when another point is chosen', () => {
    renderPage();
    type('קו רוחב', '100');
    type('קו אורך', '35.1');
    expect(screen.getByRole('alert')).toHaveTextContent('קואורדינטות לא תקינות');
    press(/^נקודת כינוס/);
    expect(screen.getByLabelText('קו רוחב')).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('names the point the search sets, and says when it only moves the map', () => {
    renderPage();
    expect(screen.getByRole('combobox', { name: 'חיפוש מקום לנקודת הנראה לאחרונה' })).toBeInTheDocument();
    fireEvent.click(map());
    expect(screen.getByRole('combobox', { name: 'חיפוש מקום לנקודת הכינוס' })).toBeInTheDocument();
    fireEvent.click(map());
    expect(screen.getByRole('combobox', { name: 'חיפוש מקום או כתובת' })).toBeInTheDocument();
    expect(screen.getByText('חיפוש מקום או כתובת (יזיז את המפה בלבד)')).toBeInTheDocument();
  });

  it('leaves at once when nothing was filled', () => {
    const onCancel = vi.fn();
    renderPage({ onCancel });
    press('חזרה לרשימת המסעות');
    expect(onCancel).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('asks before leaving a form with changes, and stays or leaves by the answer', () => {
    const onCancel = vi.fn();
    renderPage({ onCancel });
    fireEvent.click(map());
    press('חזרה לרשימת המסעות');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('לצאת בלי ליצור את המסע?');
    press('המשך מילוי');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();
    press('חזרה לרשימת המסעות');
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    press('חזרה לרשימת המסעות');
    press('צא ומחק');
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('cannot be left while the mission is being created, and leaves without asking once it was', async () => {
    let answer: (response: Response) => void = () => {};
    mockApi().mockImplementation(async (url, init) => {
      if (init?.method === 'POST') return new Promise<Response>((resolve) => (answer = resolve));
      return String(url).includes('ground-type') ? reply({ inferred: null, reason: null }) : reply([ronit]);
    });
    const onCancel = vi.fn();
    const { onCreated } = renderPage({ onCancel });
    placePointsAndTime();
    press(/הבא: הנעדר/);
    press(/דלג לשיבוץ ופתיחה/);
    fireEvent.click(await screen.findByRole('radio', { name: /רונית לוי/ }));
    press('צור מסע ופתח');
    await screen.findByRole('button', { name: 'יוצר מסע…' });
    expect(screen.getByRole('button', { name: 'חזרה לרשימת המסעות' })).toBeDisabled();
    answer(reply(created, 201));
    await screen.findByText('AB-123');
    fireEvent.click(screen.getAllByRole('button', { name: 'חזרה לרשימת המסעות' })[0] ?? document.body);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onCreated).toHaveBeenCalledOnce();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('sends one create request for two clicks before the button has changed', async () => {
    const fetch = mockApi().mockImplementation(async (url, init) => {
      if (init?.method === 'POST') return new Promise<Response>(() => {});
      return String(url).includes('ground-type') ? reply({ inferred: null, reason: null }) : reply([ronit]);
    });
    renderPage();
    placePointsAndTime();
    press(/הבא: הנעדר/);
    press(/דלג לשיבוץ ופתיחה/);
    fireEvent.click(await screen.findByRole('radio', { name: /רונית לוי/ }));
    act(() => {
      press('צור מסע ופתח');
      press('צור מסע ופתח');
    });
    await screen.findByRole('button', { name: 'יוצר מסע…' });
    expect(fetch.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
  });

  /** Whether the browser would ask before reloading or closing the tab now. */
  const warnsOnUnload = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

  it('warns before a reload once something was filled', () => {
    renderPage();
    expect(warnsOnUnload()).toBe(false);
    fireEvent.click(map());
    expect(warnsOnUnload()).toBe(true);
  });

  it('counts questionnaire answers that were not approved yet as changes', async () => {
    const asking = {
      categories: [{ value: 'hiker', probability: 0.4 }],
      next: { id: 'activity', text: 'מה הנעדר עשה?', kind: 'choice', options: [{ id: 'hike', label: 'טיול רגלי' }] },
      stopReason: null,
      judged: true,
      facts: { mobility: null, travelDirection: null, destination: null },
    };
    mockApi().mockImplementation(async (url, init) => {
      if (init?.method === 'POST') return reply(asking);
      return String(url).includes('ground-type') ? reply({ inferred: null, reason: null }) : reply([ronit]);
    });
    renderPage();
    placePointsAndTime();
    press(/הבא: הנעדר/);
    press('התחלת שאלון');
    fireEvent.click(await screen.findByRole('button', { name: 'טיול רגלי' }));
    await screen.findByText(/שאלה 2|מה הנעדר עשה/);
    await vi.waitFor(() => expect(warnsOnUnload()).toBe(true));
    press('חזרה');
    press(/הבא: הנעדר/);
    expect(screen.getByText(/שאלה 2 מתוך/)).toBeInTheDocument();
  });

  it('cannot open without a connection', async () => {
    renderPage({ online: false });
    expect(screen.getByText(/אין חיבור לשרת/)).toBeInTheDocument();
  });
});
