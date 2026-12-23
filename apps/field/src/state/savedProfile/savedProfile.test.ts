import type { SearcherFieldProfile } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { clearSavedProfile, dismissProfileInvite, loadSavedProfile, saveProfileCopy } from '.';

const profile: SearcherFieldProfile = {
  fitness: 'high',
  experience: null,
  skills: ['drone'],
  equipment: [],
  organization: null,
  links: [],
  note: null,
  updatedAt: '2026-10-03T13:00:00.000Z',
};

describe('savedProfile', () => {
  it('knows nothing at first and shows the invitation', async () => {
    expect(await loadSavedProfile()).toEqual({ profile: null, inviteDismissed: false });
  });

  it('keeps the newest profile', async () => {
    void saveProfileCopy({ ...profile, fitness: 'low' });
    await saveProfileCopy(profile);
    expect(await loadSavedProfile()).toEqual({ profile, inviteDismissed: false });
  });

  it('remembers that the invitation was closed, apart from the profile', async () => {
    await saveProfileCopy(profile);
    await dismissProfileInvite();
    await saveProfileCopy({ ...profile, skills: [] });
    expect(await loadSavedProfile()).toEqual({ profile: { ...profile, skills: [] }, inviteDismissed: true });
  });

  it('forgets both at sign-out', async () => {
    await saveProfileCopy(profile);
    await dismissProfileInvite();
    await clearSavedProfile();
    expect(await loadSavedProfile()).toEqual({ profile: null, inviteDismissed: false });
  });
});
