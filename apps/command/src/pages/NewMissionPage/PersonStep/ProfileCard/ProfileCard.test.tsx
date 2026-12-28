import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyProfileFields, type ProfileFormFields } from '../../../../mission/missingPersonForm';
import { ProfileCard } from '.';
import { useProfileRun } from './useProfileRun';

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const asking = {
  categories: [{ value: 'hiker', probability: 0.4 }],
  next: { id: 'activity', text: 'מה הנעדר עשה?', kind: 'choice', options: [{ id: 'hike', label: 'טיול רגלי' }] },
  stopReason: null,
  judged: true,
  facts: { mobility: null, travelDirection: null, destination: null },
};
const review = { ...asking, next: null, stopReason: 'confident', categories: [{ value: 'hiker', probability: 0.9 }] };

function Harness() {
  const [profile, setProfile] = useState<ProfileFormFields>(emptyProfileFields);
  const run = useProfileRun(34);
  return <ProfileCard profile={profile} run={run} lkp={null} onChange={(c) => setProfile((p) => ({ ...p, ...c }))} />;
}

const renderCard = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <Harness />
    </QueryClientProvider>,
  );

describe('ProfileCard', () => {
  afterEach(() => vi.restoreAllMocks());

  it('asks one question at a time, sends age and answers, and keeps the approved category', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(reply(asking))
      .mockResolvedValueOnce(reply(review));
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'התחלת שאלון' }));
    expect(await screen.findByText('מה הנעדר עשה?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'טיול רגלי' }));
    fireEvent.click(await screen.findByRole('button', { name: 'אישור הפרופיל' }));
    expect(await screen.findByText('נקבע')).toBeInTheDocument();
    const sent = JSON.parse(String(fetch.mock.calls[1]?.[1]?.body));
    expect(sent).toEqual({ answers: [{ questionId: 'activity', optionId: 'hike' }], age: 34 });
  });

  it('says so when an answer fails, keeps the question and offers a category by hand', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(reply(asking))
      .mockResolvedValueOnce(reply({ error: 'x' }, 503));
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'התחלת שאלון' }));
    fireEvent.click(await screen.findByRole('button', { name: 'טיול רגלי' }));
    expect(await screen.findByText(/הסיווג האוטומטי לא זמין/)).toBeInTheDocument();
    expect(screen.getByText('מה הנעדר עשה?')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'קטגוריה (ידני)' })).toBeInTheDocument();
  });

  it('offers a manual category and a retry when the classifier is down', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(reply({ error: 'x' }, 503));
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'התחלת שאלון' }));
    expect(await screen.findByText(/הסיווג האוטומטי לא זמין/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ניסיון חוזר' })).toBeInTheDocument();
  });
});
