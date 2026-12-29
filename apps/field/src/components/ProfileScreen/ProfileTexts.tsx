import {
  isProfileLink,
  SEARCHER_ORGANIZATION_MAX,
  SEARCHER_PROFILE_LINKS_MAX,
  SEARCHER_PROFILE_NOTE_MAX,
} from '@trace/domain';
import type { SearcherFieldProfile } from '@trace/schemas';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../Button';
import { TextField } from '../TextField';

type Texts = Pick<SearcherFieldProfile, 'organization' | 'links' | 'note'>;

export interface ProfileTextsProps {
  profile: SearcherFieldProfile;
  /** Called when a field is left with a changed value: the texts to keep. */
  onSave: (texts: Texts) => void;
}

const LINK_ERROR = 'קישור לא תקין: כתובת מלאה שמתחילה ב-https://';

/** How long after the last letter a text is saved, so leaving the screen mid-typing keeps it. */
const SAVE_AFTER_MS = 800;

const padLinks = (links: readonly string[]) =>
  Array.from({ length: SEARCHER_PROFILE_LINKS_MAX }, (_, i) => links[i] ?? '');

/**
 * The free-text part of the profile (UC-F18): organization, up to three links and a note. A field is saved when the
 * searcher stops typing for a moment or leaves it, not on every letter. A link that is not https stays in its field
 * with an error and is not saved; the same link twice is kept once.
 */
export function ProfileTexts({ profile, onSave }: ProfileTextsProps) {
  const [organization, setOrganization] = useState(profile.organization ?? '');
  const [links, setLinks] = useState(() => padLinks(profile.links));
  // One empty field to start with; the rest open on request.
  const [shownLinks, setShownLinks] = useState(() => Math.max(1, profile.links.length));
  const [note, setNote] = useState(profile.note ?? '');
  const [linkErrors, setLinkErrors] = useState<(string | null)[]>([]);

  const save = () => {
    const filled = links.map((link) => link.trim());
    setLinkErrors(filled.map((link) => (link && !isProfileLink(link) ? LINK_ERROR : null)));
    const next: Texts = {
      organization: organization.trim() || null,
      // While a link is invalid the saved links stay as they are: the PUT replaces the whole profile.
      links: filled.some((link) => link && !isProfileLink(link)) ? profile.links : [...new Set(filled.filter(Boolean))],
      note: note.trim() || null,
    };
    const unchanged =
      next.organization === profile.organization &&
      next.note === profile.note &&
      next.links.join('\n') === profile.links.join('\n');
    if (!unchanged) onSave(next);
  };

  // The newest `save`, for the timer and for leaving the screen.
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });
  const typed = useRef(false);
  useEffect(() => {
    if (!typed.current) return;
    const timer = setTimeout(() => latest.current(), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [organization, links, note]);
  useEffect(() => () => void (typed.current && latest.current()), []);
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      typed.current = true;
      set(value);
    };

  return (
    <>
      <TextField
        label="ארגון / יחידה"
        value={organization}
        onChangeText={edit(setOrganization)}
        onBlur={save}
        maxLength={SEARCHER_ORGANIZATION_MAX}
      />
      {links.slice(0, shownLinks).map((link, i) => (
        <TextField
          key={i}
          label={`קישור ${i + 1}`}
          value={link}
          onChangeText={edit((text: string) => setLinks((all) => all.map((old, j) => (j === i ? text : old))))}
          onBlur={save}
          error={linkErrors[i]}
          ltr
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="https://"
        />
      ))}
      {shownLinks < SEARCHER_PROFILE_LINKS_MAX ? (
        <Button
          label={`עוד קישור, עד ${SEARCHER_PROFILE_LINKS_MAX}`}
          icon="plus"
          size="sm"
          variant="ghost"
          onPress={() => setShownLinks((n) => n + 1)}
        />
      ) : null}
      <TextField
        label="הערה"
        value={note}
        onChangeText={edit(setNote)}
        onBlur={save}
        multiline
        maxLength={SEARCHER_PROFILE_NOTE_MAX}
      />
    </>
  );
}
