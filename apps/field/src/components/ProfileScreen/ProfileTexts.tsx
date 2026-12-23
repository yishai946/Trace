import {
  isProfileLink,
  SEARCHER_ORGANIZATION_MAX,
  SEARCHER_PROFILE_LINKS_MAX,
  SEARCHER_PROFILE_NOTE_MAX,
} from '@trace/domain';
import type { SearcherFieldProfile } from '@trace/schemas';
import { useState } from 'react';
import { TextField } from '../TextField';

type Texts = Pick<SearcherFieldProfile, 'organization' | 'links' | 'note'>;

export interface ProfileTextsProps {
  profile: SearcherFieldProfile;
  /** Called when a field is left with a changed value: the texts to keep. */
  onSave: (texts: Texts) => void;
}

const LINK_ERROR = 'קישור צריך להתחיל ב-https://';

const padLinks = (links: readonly string[]) =>
  Array.from({ length: SEARCHER_PROFILE_LINKS_MAX }, (_, i) => links[i] ?? '');

/**
 * The free-text part of the profile (UC-F18): organization, up to three links and a note. A field is saved when the
 * searcher leaves it, not on every letter. A link that is not https stays in its field with an error and is not saved.
 */
export function ProfileTexts({ profile, onSave }: ProfileTextsProps) {
  const [organization, setOrganization] = useState(profile.organization ?? '');
  const [links, setLinks] = useState(() => padLinks(profile.links));
  const [note, setNote] = useState(profile.note ?? '');
  const [linkErrors, setLinkErrors] = useState<(string | null)[]>([]);

  const save = () => {
    const filled = links.map((link) => link.trim());
    setLinkErrors(filled.map((link) => (link && !isProfileLink(link) ? LINK_ERROR : null)));
    const next: Texts = {
      organization: organization.trim() || null,
      links: filled.filter((link) => link && isProfileLink(link)),
      note: note.trim() || null,
    };
    const unchanged =
      next.organization === profile.organization &&
      next.note === profile.note &&
      next.links.join('\n') === profile.links.join('\n');
    if (!unchanged) onSave(next);
  };

  return (
    <>
      <TextField
        label="ארגון / יחידה"
        value={organization}
        onChangeText={setOrganization}
        onBlur={save}
        maxLength={SEARCHER_ORGANIZATION_MAX}
      />
      {links.map((link, i) => (
        <TextField
          key={i}
          label={`קישור ${i + 1}`}
          value={link}
          onChangeText={(text) => setLinks((all) => all.map((old, j) => (j === i ? text : old)))}
          onBlur={save}
          error={linkErrors[i]}
          ltr
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="https://"
        />
      ))}
      <TextField
        label="הערה"
        value={note}
        onChangeText={setNote}
        onBlur={save}
        multiline
        maxLength={SEARCHER_PROFILE_NOTE_MAX}
      />
    </>
  );
}
