import type { Mission } from '@trace/schemas';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MissionDetailsPage, type MissionDetailsPageProps } from '.';
import { NOT_IN_MAP_NOTE } from '../../mission/ProfileQuestionnaire';
import { eventSamples, lkpMovedEvent, mission as baseMission } from '../../mission/fixtures';
import { formatEventTime } from '../../mission/timelineEvent';
import { DETAILS_MESSAGES, PHOTO_SAVE_FAILED } from './missionDetailsForm';

// Shrinking needs a canvas; the stand-in keeps the file as it is.
vi.mock('../../components/PhotoPicker/shrinkPhoto', () => ({ shrinkPhoto: (file: File) => Promise.resolve(file) }));

const photoUrl = `/api/missions/${baseMission.id}/photo?v=1`;
const mission: Mission = {
  ...baseMission,
  missingPerson: { ...baseMission.missingPerson, description: 'מעיל חום' },
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const apiError = (status: number, code: string) => json({ error: { code, message: 'x' } }, status);

function renderPage(props: Partial<MissionDetailsPageProps> = {}) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const onOpenTimeline = vi.fn();
  const onRetry = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <MissionDetailsPage
        mission={mission}
        commanderName="רונית לוי"
        searcherCount={3}
        online
        changes={{ events: [], loadFailed: false, onRetry }}
        onOpenTimeline={onOpenTimeline}
        {...props}
      />
    </QueryClientProvider>,
  );
  return { onOpenTimeline, onRetry };
}

const saveButton = () => screen.getByRole('button', { name: 'שמור שינויים' });
const cancelButton = () => screen.getByRole('button', { name: 'בטל שינויים' });
const field = (name: string) => screen.getByRole('textbox', { name });
const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const chooseFile = (file = new File(['x'], 'photo.png', { type: 'image/png' })) => {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error('No file input');
  fireEvent.change(input, { target: { files: [file] } });
  return file;
};

// The ground type read is not what these tests count requests of.
vi.mock('../../mission/missionQueries', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  useGroundType: () => ({ data: { inferred: null, reason: null } }),
}));

describe('MissionDetailsPage', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:new');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it('groups the mission and missing person fields under their own heading, with the photo beside them', () => {
    renderPage();
    const group = screen.getByRole('group', { name: 'פרטי הנעדר' });
    for (const name of ['שם המסע', 'שם הנעדר', 'גיל']) {
      expect(within(group).getByRole('textbox', { name })).toBeInTheDocument();
    }
    // The free-text fields are a tile of their own.
    const description = within(screen.getByRole('group', { name: 'תיאור' }));
    for (const name of ['תיאור ולבוש', 'מידע רלוונטי'])
      expect(description.getByRole('textbox', { name })).toBeInTheDocument();
    // Age, disappearance date and time each have their own label.
    expect(within(group).getByRole('group', { name: 'תאריך היעלמות' })).toBeInTheDocument();
    expect(within(group).getByRole('group', { name: 'שעה' })).toBeInTheDocument();
    const photo = within(group).getByRole('group', { name: 'תמונה' });
    expect(within(photo).getByRole('button', { name: 'הוסף תמונה' })).toBeInTheDocument();
    expect(photo).toHaveAttribute('title', 'התמונה מוצגת למחפשים בשטח.');
  });

  it('heads the page with its title, and the strip below it has the state and the summary of the mission', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'פרטי מסע ונעדר' })).toBeInTheDocument();
    const summary = screen.getByRole('region', { name: 'תקציר מסע' });
    const facts: [string, string][] = [
      ['מצב', 'פעיל'],
      ['מנהל מסע', 'רונית לוי'],
      ['מחפשים בשטח', '3 מחפשים'],
    ];
    for (const [label, value] of facts) {
      expect(within(summary).getByText(label).nextElementSibling).toHaveTextContent(value);
    }
    expect(within(summary).getByText('נפתח')).toBeInTheDocument();
  });

  it('counts one searcher in the field in the singular', () => {
    renderPage({ searcherCount: 1 });
    expect(within(screen.getByRole('region', { name: 'תקציר מסע' })).getByText('מחפש אחד')).toBeInTheDocument();
  });

  it('does not put focus in the name field when the page was opened to reach the mission control', () => {
    renderPage({ focusName: false });
    expect(screen.getByRole('textbox', { name: 'שם המסע' })).not.toHaveFocus();
  });

  it('puts focus in the name field when the details are opened', () => {
    renderPage();
    expect(screen.getByRole('textbox', { name: 'שם המסע' })).toHaveFocus();
  });

  it('shows the mission as saved', () => {
    renderPage();
    expect(field('שם המסע')).toHaveValue('מסע 0412');
    expect(field('שם הנעדר')).toHaveValue('נועם אברהם');
    expect(field('גיל')).toHaveValue('74');
    expect(field('תיאור ולבוש')).toHaveValue('מעיל חום');
    expect(screen.getByRole('region', { name: 'קוד הצטרפות' })).toBeInTheDocument();
  });

  it('shows the mission control the page was given above the join code', () => {
    renderPage({ control: <section aria-label="בקרת מסע" /> });
    expect(screen.getByRole('region', { name: 'בקרת מסע' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'קוד הצטרפות' })).toBeInTheDocument();
  });

  it('cannot save or cancel until something changes', () => {
    renderPage();
    expect(saveButton()).toBeDisabled();
    expect(cancelButton()).toBeDisabled();
    type('תיאור ולבוש', 'מעיל חום, כובע');
    expect(saveButton()).toBeEnabled();
    expect(cancelButton()).toBeEnabled();
    type('תיאור ולבוש', 'מעיל חום');
    expect(saveButton()).toBeDisabled();
    expect(cancelButton()).toBeDisabled();
  });

  it('saves the changes and says so', async () => {
    const saved = { ...mission, missingPerson: { ...mission.missingPerson, description: 'מעיל חום, כובע צמר' } };
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(saved));
    renderPage();
    type('תיאור ולבוש', 'מעיל חום, כובע צמר');
    fireEvent.click(saveButton());

    expect(await screen.findByText('השינויים נשמרו.')).toBeInTheDocument();
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`/api/missions/${mission.id}/details`);
    expect(init?.method).toBe('PUT');
    expect(JSON.parse(String(init?.body))).toEqual({
      name: 'מסע 0412',
      missingPerson: {
        name: 'נועם אברהם',
        age: 74,
        disappearedAt: null,
        description: 'מעיל חום, כובע צמר',
        additionalInfo: null,
        profile: {
          lpbCategory: null,
          terrainType: null,
          mobility: null,
          destination: null,
          destinationPosition: null,
          travelDirection: null,
        },
      },
      notifySearchers: true,
    });
  });

  it('shows the saved profile in a line and saves a changed one (UC-C21)', async () => {
    const profile = { ...mission.missingPerson.profile, lpbCategory: 'hiker', mobility: 'limited' as const };
    const withProfile = { ...mission, missingPerson: { ...mission.missingPerson, profile } };
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(withProfile));
    renderPage({ mission: withProfile });
    const card = within(screen.getByRole('group', { name: 'פרופיל התנהגותי' }));
    expect(card.getByText('מטייל · ניידות מוגבלת')).toBeInTheDocument();
    // The fields open with "עריכה"; a profile with a category starts as its line.
    expect(card.queryByRole('combobox', { name: 'קטגוריית נעדר' })).not.toBeInTheDocument();
    fireEvent.click(card.getByRole('button', { name: 'עריכה' }));
    expect(card.getByRole('combobox', { name: 'קטגוריית נעדר' })).toHaveValue('מטייל');
    expect(card.queryByRole('note')).not.toBeInTheDocument();

    fireEvent.click(card.getByRole('button', { name: /סוג שטח/ }));
    fireEvent.click(screen.getByRole('option', { name: 'עירוני' }));
    expect(saveButton()).toBeEnabled();
    fireEvent.click(saveButton());

    expect(await screen.findByText('השינויים נשמרו.')).toBeInTheDocument();
    const body: unknown = JSON.parse(String(fetch.mock.calls[0]?.[1]?.body));
    expect(body).toMatchObject({
      missingPerson: { profile: { lpbCategory: 'hiker', terrainType: 'urban', mobility: 'limited' } },
    });
  });

  describe('the profile questionnaire (UC-C22)', () => {
    const facts = { mobility: null, travelDirection: null, destination: null };
    const asking = {
      categories: [{ value: 'hiker', probability: 0.4 }],
      next: {
        id: 'activity',
        text: 'מה הנעדר עשה כשנעלם?',
        kind: 'choice',
        options: [{ id: 'hike', label: 'טיול רגלי' }],
      },
      stopReason: null,
      judged: true,
      facts,
    };
    const done = { ...asking, categories: [{ value: 'hiker', probability: 0.9 }], next: null, stopReason: 'confident' };
    const start = () => fireEvent.click(screen.getByRole('button', { name: 'שאלון פרופיל' }));
    const bodies = (fetch: { mock: { calls: unknown[][] } }) =>
      fetch.mock.calls.map(
        (call) =>
          JSON.parse(String((call[1] as RequestInit | undefined)?.body ?? '{}')) as {
            answers?: unknown[];
            finish?: boolean;
            text?: string;
          },
      );
    const answerOnServer = (finish: boolean) =>
      vi.spyOn(globalThis, 'fetch').mockImplementation((url: RequestInfo | URL, init?: RequestInit) => {
        if (!String(url).endsWith('/profile-questionnaire')) return Promise.resolve(json(mission));
        const body = JSON.parse(String(init?.body)) as { answers: unknown[] };
        return Promise.resolve(json(body.answers.length === 0 && !finish ? asking : done));
      });

    it('asks a question, takes the answer, and approving the result fills the form without saving', async () => {
      const fetch = answerOnServer(false);
      renderPage();
      type('תיאור ולבוש', 'מטייל מנוסה בן שבעים עם תרמיל קטן');
      start();

      const panel = within(await screen.findByRole('group', { name: 'שאלון פרופיל' }));
      expect(panel.getByText('מה הנעדר עשה כשנעלם?')).toBeInTheDocument();
      expect(bodies(fetch)[0]).toEqual({
        answers: [],
        text: 'מטייל מנוסה בן שבעים עם תרמיל קטן',
        finish: false,
      });
      fireEvent.click(panel.getByRole('button', { name: 'טיול רגלי' }));
      expect(await panel.findByRole('button', { name: 'אשר והוסף לטופס' })).toBeInTheDocument();
      expect(bodies(fetch)[1]?.answers).toEqual([{ questionId: 'activity', optionId: 'hike' }]);
      fireEvent.click(panel.getByRole('button', { name: 'אשר והוסף לטופס' }));
      await waitFor(() => expect(screen.queryByRole('group', { name: 'שאלון פרופיל' })).not.toBeInTheDocument());
      expect(screen.getByRole('combobox', { name: 'קטגוריית נעדר' })).toHaveValue('מטייל');
      expect(saveButton()).toBeEnabled();
      await waitFor(() => expect(bodies(fetch).at(-1)?.finish).toBe(true));
    });

    it('stops with "סיים עכשיו" and shows what there is, saying direction and destination are not in the map', async () => {
      answerOnServer(false);
      renderPage();
      start();
      const panel = within(await screen.findByRole('group', { name: 'שאלון פרופיל' }));
      fireEvent.click(panel.getByRole('button', { name: 'סיים עכשיו' }));
      expect(panel.getByText(NOT_IN_MAP_NOTE)).toBeInTheDocument();
      fireEvent.click(panel.getByRole('button', { name: 'בטל' }));
      expect(screen.queryByRole('group', { name: 'שאלון פרופיל' })).not.toBeInTheDocument();
    });

    it('reports an adopted value with the save that takes it, and not with a later one', async () => {
      const fetch = answerOnServer(false);
      renderPage();
      const sent = () => JSON.parse(String(fetch.mock.calls.at(-1)?.[1]?.body)) as { fromSuggestion?: string[] };
      const save = async () => {
        fireEvent.click(saveButton());
        await screen.findByText('השינויים נשמרו.');
      };
      start();
      const panel = within(await screen.findByRole('group', { name: 'שאלון פרופיל' }));
      fireEvent.click(panel.getByRole('button', { name: 'סיים עכשיו' }));
      fireEvent.click(panel.getByRole('button', { name: 'אשר והוסף לטופס' }));
      await save();
      expect(sent().fromSuggestion).toEqual(['lpbCategory']);

      type('תיאור ולבוש', 'מעיל חום');
      await save();
      expect(sent().fromSuggestion).toBeUndefined();
    });

    it('keeps the panel open and shows the error when recording the run fails', async () => {
      vi.spyOn(globalThis, 'fetch').mockImplementation((url: RequestInfo | URL, init?: RequestInit) => {
        const finish = (JSON.parse(String(init?.body ?? '{}')) as { finish?: boolean }).finish;
        if (!String(url).endsWith('/profile-questionnaire')) return Promise.resolve(json(mission));
        return Promise.resolve(finish ? apiError(503, 'SERVICE_UNAVAILABLE') : json(done));
      });
      renderPage();
      start();
      const panel = within(await screen.findByRole('group', { name: 'שאלון פרופיל' }));
      fireEvent.click(await panel.findByRole('button', { name: 'אשר והוסף לטופס' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('שירות השאלון לא זמין כרגע');
      expect(screen.getByRole('group', { name: 'שאלון פרופיל' })).toBeInTheDocument();
    });

    it('says so when the service is down, and the manual way still works', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(apiError(503, 'SERVICE_UNAVAILABLE'));
      renderPage();
      start();
      expect(await screen.findByRole('alert')).toHaveTextContent('שירות השאלון לא זמין כרגע');
      fireEvent.click(screen.getByRole('button', { name: /סוג שטח/ }));
      fireEvent.click(screen.getByRole('option', { name: 'עירוני' }));
      expect(saveButton()).toBeEnabled();
    });

    it('is off while offline and not offered for an ended mission', () => {
      renderPage({ online: false });
      expect(screen.getByRole('button', { name: 'שאלון פרופיל' })).toBeDisabled();
    });

    it('is not offered for an ended mission', () => {
      renderPage({ mission: { ...mission, status: 'ended_stopped' } });
      expect(screen.queryByRole('button', { name: 'שאלון פרופיל' })).not.toBeInTheDocument();
    });
  });

  it('tells the commander there is no recommendation while the category is unknown', () => {
    renderPage();
    const card = within(screen.getByRole('group', { name: 'פרופיל התנהגותי' }));
    expect(card.getByText('הקטגוריה לא ידועה')).toBeInTheDocument();
    expect(card.getByRole('note')).toHaveTextContent('בלי קטגוריה אין המלצה');
  });

  it('opens the profile fields with "עריכה" and closes them again, keeping what was chosen', () => {
    const profile = { ...mission.missingPerson.profile, lpbCategory: 'hiker' };
    renderPage({ mission: { ...mission, missingPerson: { ...mission.missingPerson, profile } } });
    const card = within(screen.getByRole('group', { name: 'פרופיל התנהגותי' }));
    const toggle = card.getByRole('button', { name: 'עריכה' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(card.getByRole('button', { name: 'סגור עריכה' })).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(card.getByRole('button', { name: 'סגור עריכה' }));
    expect(card.queryByRole('combobox', { name: 'קטגוריית נעדר' })).not.toBeInTheDocument();
  });

  it('starts with the profile fields open while no category is set', () => {
    renderPage();
    const card = within(screen.getByRole('group', { name: 'פרופיל התנהגותי' }));
    expect(card.getByRole('combobox', { name: 'קטגוריית נעדר' })).toBeInTheDocument();
  });

  it('shows the mission control in the strip and the rally point in the middle column', () => {
    renderPage({ control: <section aria-label="בקרת מסע" />, rally: <section aria-label="נקודת כינוס" /> });
    expect(
      within(screen.getByRole('region', { name: 'תקציר מסע' })).getByRole('region', { name: 'בקרת מסע' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'נקודת כינוס' })).toBeInTheDocument();
  });

  it('shows the profile of an ended mission and does not let it change', () => {
    const profile = { ...mission.missingPerson.profile, lpbCategory: 'hiker' };
    renderPage({
      mission: { ...mission, status: 'ended_stopped', missingPerson: { ...mission.missingPerson, profile } },
    });
    const card = within(screen.getByRole('group', { name: 'פרופיל התנהגותי' }));
    expect(card.getByText('מטייל')).toBeInTheDocument();
    expect(card.queryByRole('button', { name: 'עריכה' })).not.toBeInTheDocument();
    expect(card.queryByRole('combobox', { name: 'קטגוריית נעדר' })).not.toBeInTheDocument();
  });

  it('says there are unsaved changes only while there are', () => {
    renderPage();
    expect(screen.queryByText('יש שינויים שלא נשמרו')).not.toBeInTheDocument();
    type('תיאור ולבוש', 'מעיל חום, כובע');
    expect(screen.getByText('יש שינויים שלא נשמרו')).toBeInTheDocument();
    type('תיאור ולבוש', 'מעיל חום');
    expect(screen.queryByText('יש שינויים שלא נשמרו')).not.toBeInTheDocument();
  });

  it('blocks saving while offline', () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    renderPage({ online: false });
    type('תיאור ולבוש', 'מעיל חום, כובע');
    expect(saveButton()).toBeDisabled();
    expect(screen.getByText('אין חיבור לשרת. אפשר לשמור כשהחיבור יחזור.')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('marks a missing name and an impossible age, and sends nothing', () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    renderPage();
    type('שם המסע', '');
    type('גיל', '131');
    fireEvent.submit(screen.getByRole('form', { name: 'פרטי מסע ונעדר' }));
    expect(screen.getByText(DETAILS_MESSAGES.name)).toBeInTheDocument();
    expect(screen.getByText(DETAILS_MESSAGES.age)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('replaces the photo after saving the details', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(mission));
    renderPage({ mission: { ...mission, missingPerson: { ...mission.missingPerson, photoUrl } } });
    expect(screen.getByRole('img', { name: 'תמונת הנעדר' })).toHaveAttribute('src', photoUrl);
    expect(screen.getByRole('button', { name: 'החלף תמונה' })).toBeInTheDocument();
    const file = chooseFile();
    await waitFor(() => expect(saveButton()).toBeEnabled());
    fireEvent.click(saveButton());

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    const [first, second] = fetch.mock.calls;
    expect(first?.[0]).toBe(`/api/missions/${mission.id}/details`);
    expect(second?.[0]).toBe(`/api/missions/${mission.id}/photo`);
    expect(second?.[1]?.method).toBe('PUT');
    expect(second?.[1]?.body).toBe(file);
    expect(second?.[1]?.headers).toMatchObject({ 'content-type': 'image/png' });
  });

  it('adds a photo to a mission whose upload failed at creation', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(mission));
    renderPage();
    expect(screen.getByRole('button', { name: 'הוסף תמונה' })).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    chooseFile();
    await waitFor(() => expect(saveButton()).toBeEnabled());
    fireEvent.click(saveButton());
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(fetch.mock.calls[1]?.[0]).toBe(`/api/missions/${mission.id}/photo`);
  });

  it('says when the details were saved but the photo was not', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json(mission))
      .mockResolvedValueOnce(apiError(500, 'INTERNAL_ERROR'));
    renderPage();
    chooseFile();
    await waitFor(() => expect(saveButton()).toBeEnabled());
    fireEvent.click(saveButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(PHOTO_SAVE_FAILED);
    expect(saveButton()).toBeEnabled();
  });

  it.each([
    ['the mission ended', () => apiError(409, 'MISSION_ENDED'), 'המסע הסתיים. אי אפשר לשמור שינויים.'],
    ['the network fails', () => Promise.reject(new TypeError('fetch failed')), 'אין חיבור לשרת. השינויים לא נשמרו.'],
  ])('explains a failed save when %s', async (_name, answer, message) => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve().then(answer));
    renderPage();
    type('תיאור ולבוש', 'מעיל');
    fireEvent.click(saveButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('shows an ended mission read only', () => {
    renderPage({
      mission: { ...mission, status: 'ended_stopped', missingPerson: { ...mission.missingPerson, photoUrl } },
    });
    expect(screen.queryByRole('button', { name: 'שמור שינויים' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'בטל שינויים' })).not.toBeInTheDocument();
    expect(screen.queryByText('יש שינויים שלא נשמרו')).not.toBeInTheDocument();
    for (const name of ['שם המסע', 'שם הנעדר', 'גיל', 'תיאור ולבוש', 'מידע רלוונטי']) {
      expect(field(name)).toHaveAttribute('readonly');
    }
    expect(screen.getByText('המסע הסתיים. הפרטים לקריאה בלבד.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'החלף תמונה' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'הוסף תמונה' })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('form', { name: 'פרטי מסע ונעדר' })).getByRole('img', { name: 'תמונת הנעדר' }),
    ).toBeInTheDocument();
  });

  it('cancels the changes, the chosen photo included, without saving', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    renderPage();
    type('תיאור ולבוש', 'מעיל חום, כובע');
    type('שם הנעדר', 'נועם');
    chooseFile();
    await waitFor(() => expect(screen.getByRole('button', { name: 'הסר' })).toBeInTheDocument());
    fireEvent.click(cancelButton());
    expect(field('תיאור ולבוש')).toHaveValue('מעיל חום');
    expect(field('שם הנעדר')).toHaveValue('נועם אברהם');
    expect(screen.queryByRole('button', { name: 'הסר' })).not.toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    expect(screen.queryByText('יש שינויים שלא נשמרו')).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  describe('notifying the searchers', () => {
    const notify = () => screen.getByRole('checkbox', { name: 'עדכן את המחפשים בשטח' });

    it('offers it checked by default, in the head beside the save, saying what saving does', () => {
      renderPage();
      expect(notify()).toBeChecked();
      expect(within(screen.getByRole('group', { name: 'פרטי הנעדר' })).queryByRole('checkbox')).toBeNull();
      expect(notify()).toHaveAccessibleDescription('לאחר השמירה תישלח התראה לכל המחפשים, והשינוי יירשם בציר הזמן.');
      expect(notify().closest('[title]')).toHaveAttribute('title', expect.stringContaining('תישלח התראה'));
    });

    it('says what unchecking it does', () => {
      renderPage();
      fireEvent.click(notify());
      expect(notify()).toHaveAccessibleDescription(
        'השינוי יישמר ויופיע אצל המחפשים בשטח, בלי התראה ובלי רישום בציר הזמן.',
      );
    });

    it('sends the choice with the save, and stays as the commander left it', async () => {
      const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(mission));
      renderPage();
      type('תיאור ולבוש', 'מעיל חום, כובע');
      fireEvent.click(notify());
      expect(notify()).not.toBeChecked();
      fireEvent.click(saveButton());

      expect(await screen.findByText('השינויים נשמרו.')).toBeInTheDocument();
      expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toMatchObject({ notifySearchers: false });
      expect(notify()).not.toBeChecked();
    });

    it('does not resend the notice when only the photo is retried', async () => {
      const fetch = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(json(mission))
        .mockResolvedValueOnce(apiError(500, 'INTERNAL_ERROR'))
        .mockResolvedValue(json(mission));
      renderPage();
      chooseFile();
      await waitFor(() => expect(saveButton()).toBeEnabled());
      fireEvent.click(saveButton());
      expect(await screen.findByRole('alert')).toHaveTextContent(PHOTO_SAVE_FAILED);
      expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toMatchObject({ notifySearchers: true });
      expect(notify()).toBeChecked();

      fireEvent.click(saveButton());
      await waitFor(() => expect(fetch.mock.calls.length).toBeGreaterThanOrEqual(3));
      expect(JSON.parse(String(fetch.mock.calls[2]?.[1]?.body))).toMatchObject({ notifySearchers: false });
    });

    it('sends the notice again for a change made after the save', async () => {
      const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(mission));
      renderPage();
      type('תיאור ולבוש', 'מעיל חום, כובע');
      fireEvent.click(saveButton());
      expect(await screen.findByText('השינויים נשמרו.')).toBeInTheDocument();
      type('תיאור ולבוש', 'מעיל חום, כובע, צעיף');
      fireEvent.click(saveButton());
      await waitFor(() => expect(fetch.mock.calls.length).toBeGreaterThanOrEqual(2));
      expect(JSON.parse(String(fetch.mock.calls[1]?.[1]?.body))).toMatchObject({ notifySearchers: true });
    });

    it('does not by itself allow saving', () => {
      renderPage();
      fireEvent.click(notify());
      expect(saveButton()).toBeDisabled();
    });

    it('is not offered for an ended mission', () => {
      renderPage({ mission: { ...mission, status: 'ended_stopped' } });
      expect(screen.queryByRole('checkbox', { name: 'עדכן את המחפשים בשטח' })).not.toBeInTheDocument();
    });
  });

  describe('recent changes (Cd05)', () => {
    const region = () => screen.getByRole('region', { name: 'שינויים אחרונים' });
    const later = lkpMovedEvent;

    it('lists the significant changes, newest first, and leaves out the rest', () => {
      const events = [eventSamples['mission.created'], later, eventSamples['mission.details_changed']];
      renderPage({ changes: { events, loadFailed: false, onRetry: vi.fn() } });
      const items = within(region()).getAllByRole('listitem');
      expect(items).toHaveLength(2);
      expect(items[0]).toHaveTextContent('עודכנו: תיאור / לבוש, מידע רלוונטי');
      expect(items[1]).toHaveTextContent('נראה לאחרונה');
      for (const item of items) expect(item).toHaveTextContent('שינוי משמעותי');
      expect(within(region()).queryByText(/המסע נוצר/)).not.toBeInTheDocument();
    });

    it('leaves out the LKP set at creation, so a new mission has no changes yet', () => {
      renderPage({ changes: { events: [eventSamples['lkp.changed']], loadFailed: false, onRetry: vi.fn() } });
      expect(within(region()).getByText('אין עדיין שינויים משמעותיים במסע.')).toBeInTheDocument();
    });

    it('shows the date with the time when the changes span days', () => {
      const earlier = { ...later, occurredAt: '2026-10-01T12:00:00.000Z' };
      const events = [earlier, eventSamples['mission.details_changed']];
      renderPage({ changes: { events, loadFailed: false, onRetry: vi.fn() } });
      for (const event of events) {
        expect(within(region()).getByText(formatEventTime(event.occurredAt, true))).toBeInTheDocument();
      }
    });

    it('says when they could not be loaded', () => {
      renderPage({ changes: { events: undefined, loadFailed: true, onRetry: vi.fn() } });
      expect(within(region()).getByRole('alert')).toHaveTextContent('לא ניתן לטעון את השינויים מהשרת.');
    });

    it('retries after a failure', () => {
      const onRetry = vi.fn();
      renderPage({ changes: { events: undefined, loadFailed: true, onRetry } });
      fireEvent.click(within(region()).getByRole('button', { name: 'נסה שוב' }));
      expect(onRetry).toHaveBeenCalled();
    });

    it('says when the changes load', () => {
      renderPage({ changes: { events: undefined, loadFailed: false, onRetry: vi.fn() } });
      expect(within(region()).getByText('טוען שינויים…')).toBeInTheDocument();
    });

    it('says when there are none', () => {
      renderPage();
      expect(within(region()).getByText('אין עדיין שינויים משמעותיים במסע.')).toBeInTheDocument();
    });

    it('leads to the Timeline', () => {
      const { onOpenTimeline } = renderPage();
      fireEvent.click(within(region()).getByRole('link', { name: 'ציר זמן' }));
      expect(onOpenTimeline).toHaveBeenCalled();
    });

    it('offers no link to the Timeline where there is no such screen (the phone)', () => {
      renderPage({ onOpenTimeline: undefined });
      expect(within(region()).queryByRole('link', { name: 'ציר זמן' })).toBeNull();
    });
  });
});
