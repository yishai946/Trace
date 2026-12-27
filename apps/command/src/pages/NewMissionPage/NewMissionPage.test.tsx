import type { LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NewMissionPage, type NewMissionPageProps } from '.';
import { MESSAGES } from './newMissionForm';
import { PHOTO_ERROR } from '../../components/PhotoPicker';
import { COORDS_ERROR } from './PointPicker';

const CLICKED: LngLat = [35.1335, 31.7835];

// The map needs WebGL; a stand-in reports a click at a fixed place while a point is being placed.
vi.mock('../../map/MissionMap', () => ({
  MissionMap: ({ onMapClick }: { onMapClick?: (point: LngLat) => void }) => (
    <button type="button" disabled={!onMapClick} onClick={() => onMapClick?.(CLICKED)}>
      לחיצה על המפה
    </button>
  ),
}));

const provider = {} as MapProvider;

const ronit = { id: '11111111-1111-4111-8111-111111111111', name: 'רונית לוי', email: 'r@x.il', activeMissions: 1 };
const created = { id: 'm9', name: 'נועם אברהם', status: 'active', joinCode: 'AB-123', commanderId: ronit.id };
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** The API: the commanders to pick from, and the answer to the admin's create call. */
function mockApi() {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (_url, init) => (init?.method === 'POST' ? reply(created, 201) : reply([ronit])));
}

/** The admin picks the commander who will run the mission. */
async function pickCommander() {
  fireEvent.click(await screen.findByRole('button', { name: /בחרו מנהל מסע/ }));
  fireEvent.click(await screen.findByRole('option', { name: /רונית לוי/ }));
}

function renderPage(props: Partial<NewMissionPageProps> = {}) {
  if (!vi.isMockFunction(globalThis.fetch)) mockApi();
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const onCreated = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <NewMissionPage provider={provider} themeId="night" online onCancel={() => {}} onCreated={onCreated} {...props} />
    </QueryClientProvider>,
  );
  return { onCreated };
}

const points = () => within(screen.getByRole('group', { name: 'נראה לאחרונה ונקודת כינוס' }));
const rallySection = () => within(points().getByRole('region', { name: 'נקודת כינוס' }));
const createButton = () => screen.getByRole('button', { name: 'צור מסע' });

const lkpSection = () => within(points().getByRole('region', { name: 'נראה לאחרונה' }));

/** The LKP follows map clicks when the screen opens. `withTime` fills its date and time with the current moment. */
function placeLkpOnMap(withTime = true) {
  fireEvent.click(screen.getByRole('button', { name: 'לחיצה על המפה' }));
  if (!withTime) return;
  // Arrow up on each empty segment (day, month, year, hour, minute) takes the current value.
  for (const segment of lkpSection().getAllByRole('spinbutton')) fireEvent.keyDown(segment, { key: 'ArrowUp' });
}

function placeRallyOnMap() {
  fireEvent.click(rallySection().getByRole('tab', { name: 'מפה' }));
  fireEvent.click(screen.getByRole('button', { name: 'לחיצה על המפה' }));
}

describe('NewMissionPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('cannot create a mission until the LKP and rally point are set (decision 91)', async () => {
    renderPage();
    expect(createButton()).toBeDisabled();
    expect(screen.getByText('חובה, לא הוגדר')).toBeInTheDocument();
    expect(screen.getByText('חובה, לא הוגדרה')).toBeInTheDocument();
    placeLkpOnMap();
    expect(createButton()).toBeDisabled();
    placeRallyOnMap();
    expect(createButton()).toBeDisabled();
    await pickCommander();
    expect(createButton()).toBeEnabled();
    expect(rallySection().getByText('הוגדרה')).toBeInTheDocument();
  });

  it('names the mission after the missing person, and lets the commander rename it from the title', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: /מסע חדש/ })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'שם הנעדר' }), { target: { value: 'נועם אברהם' } });
    expect(screen.getByRole('heading', { name: /נועם אברהם/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /שם המסע/ }));
    const field = screen.getByRole('textbox', { name: 'שם המסע' });
    fireEvent.change(field, { target: { value: 'מסע 0412' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(screen.getByRole('heading', { name: /מסע 0412/ })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'שם הנעדר' }), { target: { value: 'נועם' } });
    expect(screen.getByRole('heading', { name: /מסע 0412/ })).toBeInTheDocument();
  });

  it('marks missing fields and does not send the form', async () => {
    const fetch = mockApi();
    renderPage();
    placeLkpOnMap();
    placeRallyOnMap();
    await pickCommander();
    fireEvent.click(createButton());
    expect(screen.getByText(MESSAGES.personName)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'שם הנעדר' })).toHaveAttribute('aria-invalid', 'true');
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('focuses the first field to fix, and marks the name as required', async () => {
    renderPage();
    expect(screen.getByRole('textbox', { name: 'שם הנעדר' })).toBeRequired();
    placeLkpOnMap();
    placeRallyOnMap();
    await pickCommander();
    fireEvent.click(createButton());
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'שם הנעדר' })).toHaveFocus());
  });

  it('marks the LKP date and time as required', () => {
    renderPage();
    placeLkpOnMap(false);
    expect(lkpSection().getByRole('group', { name: 'תאריך ושעה שבהם נראה (חובה)' })).toBeInTheDocument();
  });

  it('disables the create button and says why while the LKP time is empty', () => {
    renderPage();
    fireEvent.change(screen.getByRole('textbox', { name: 'שם הנעדר' }), { target: { value: 'נועם' } });
    placeLkpOnMap(false);
    placeRallyOnMap();
    expect(createButton()).toBeDisabled();
    expect(screen.getByText(MESSAGES.lkpObservedAt)).toBeInTheDocument();
  });

  it('says next to the create button which required fields are missing', async () => {
    renderPage();
    placeLkpOnMap();
    placeRallyOnMap();
    await pickCommander();
    expect(screen.queryByText(/יש להשלים או לתקן/)).not.toBeInTheDocument();
    fireEvent.click(createButton());
    const summary = screen.getByText(/יש להשלים או לתקן/);
    expect(summary).toHaveTextContent('שם הנעדר');
    expect(summary.closest('form')?.contains(createButton())).toBe(true);
    expect(summary.parentElement).toBe(createButton().closest('div')?.parentElement);
  });

  it('places the rally point by coordinates', async () => {
    renderPage();
    placeLkpOnMap();
    fireEvent.click(rallySection().getByRole('tab', { name: 'קואורדינטות' }));
    fireEvent.change(rallySection().getByRole('textbox', { name: 'קו רוחב' }), { target: { value: '31.7431' } });
    const lng = rallySection().getByRole('textbox', { name: 'קו אורך' });
    fireEvent.change(lng, { target: { value: '35.0127' } });
    fireEvent.blur(lng);
    await pickCommander();
    expect(createButton()).toBeEnabled();
  });

  it('refuses out-of-range coordinates and shows the point that is really set', () => {
    renderPage();
    placeLkpOnMap();
    placeRallyOnMap();
    fireEvent.click(rallySection().getByRole('tab', { name: 'קואורדינטות' }));
    const lat = rallySection().getByRole('textbox', { name: 'קו רוחב' });
    fireEvent.change(lat, { target: { value: '231.7' } });
    fireEvent.blur(lat);
    expect(rallySection().getByText(COORDS_ERROR)).toBeInTheDocument();
    expect(lat).toHaveValue(String(CLICKED[1]));
  });

  it('keeps the way of setting each point separate', () => {
    renderPage();
    const lkpMap = () => lkpSection().getByRole('tab', { name: 'מפה' });
    expect(lkpMap()).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(rallySection().getByRole('tab', { name: 'מפה' }));
    expect(lkpMap()).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(rallySection().getByRole('tab', { name: 'חיפוש' }));
    expect(lkpMap()).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(lkpSection().getByRole('tab', { name: 'קואורדינטות' }));
    expect(rallySection().getByRole('tab', { name: 'חיפוש' })).toHaveAttribute('aria-selected', 'true');
  });

  it('places only the point that is waiting for a map click, and the other can take over', () => {
    renderPage();
    placeRallyOnMap();
    expect(rallySection().getByText('הוגדרה')).toBeInTheDocument();
    expect(lkpSection().getByText('חובה, לא הוגדר')).toBeInTheDocument();
    expect(lkpSection().getByRole('tab', { name: 'מפה' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(lkpSection().getByRole('button', { name: 'הציבו על המפה את נקודת הנראה לאחרונה' }));
    fireEvent.click(screen.getByRole('button', { name: 'לחיצה על המפה' }));
    expect(lkpSection().getByText('הוגדר')).toBeInTheDocument();
    expect(rallySection().getByRole('button', { name: 'הציבו על המפה את נקודת הכינוס' })).toBeInTheDocument();
  });

  it('creates the mission and hands it over to be opened', async () => {
    const fetch = mockApi();
    const { onCreated } = renderPage();
    fireEvent.change(screen.getByRole('textbox', { name: 'שם הנעדר' }), { target: { value: 'נועם אברהם' } });
    placeLkpOnMap();
    placeRallyOnMap();
    await pickCommander();
    fireEvent.click(createButton());

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created, false));
    const [url, init] = fetch.mock.calls.find(([, call]) => call?.method === 'POST') ?? [];
    expect(url).toBe('/api/admin/missions');
    expect(JSON.parse(String(init?.body))).toMatchObject({
      name: 'נועם אברהם',
      commanderId: ronit.id,
      rallyPoint: { type: 'Point', coordinates: CLICKED },
      lkp: {
        position: { type: 'Point', coordinates: CLICKED },
        observedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/) as string,
      },
    });
  });

  it('creates a mission with no profile at all, and sends the profile that was chosen (UC-C21)', async () => {
    const fetch = mockApi();
    const { onCreated } = renderPage();
    const profile = within(screen.getByRole('group', { name: 'פרופיל התנהגותי' }));
    expect(profile.getByRole('note')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'שם הנעדר' }), { target: { value: 'נועם אברהם' } });
    fireEvent.click(profile.getByRole('button', { name: /ניידות/ }));
    fireEvent.click(screen.getByRole('option', { name: 'מוגבלת' }));
    placeLkpOnMap();
    placeRallyOnMap();
    await pickCommander();
    fireEvent.click(createButton());

    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    const body: unknown = JSON.parse(String(fetch.mock.calls.find(([, call]) => call?.method === 'POST')?.[1]?.body));
    expect(body).toMatchObject({
      missingPerson: { profile: { lpbCategory: null, mobility: 'limited', destination: null } },
    });
  });

  it('refuses a photo that is not a JPEG, PNG or WebP image', () => {
    renderPage();
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('No file input');
    const pdf = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [pdf] } });
    expect(screen.getByText(PHOTO_ERROR)).toBeInTheDocument();
  });

  it('blocks creating a mission while offline', () => {
    renderPage({ online: false });
    placeRallyOnMap();
    expect(createButton()).toBeDisabled();
    expect(screen.getByText(/אין חיבור לשרת/)).toBeInTheDocument();
  });
});
