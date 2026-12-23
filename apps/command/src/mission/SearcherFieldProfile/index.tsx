import { FITNESS_LABELS, SAR_EXPERIENCE_LABELS, SEARCHER_EQUIPMENT_LABELS, SEARCHER_SKILL_LABELS } from '@trace/domain';
import type { SearcherFieldProfile as Profile } from '@trace/schemas';
import { useId, type ReactNode } from 'react';
import styles from './SearcherFieldProfile.module.css';

interface SearcherFieldProfileProps {
  /** Null while the searcher filled in nothing. */
  profile: Profile | null;
}

/** The facts the searcher filled in, in the order of the Field form; a field left empty is left out. */
function factsOf(profile: Profile): { term: string; value: ReactNode; wide?: boolean }[] {
  const facts: { term: string; value: ReactNode; wide?: boolean }[] = [];
  if (profile.fitness) facts.push({ term: 'כושר גופני', value: FITNESS_LABELS[profile.fitness] });
  if (profile.experience) facts.push({ term: 'ניסיון בחיפוש והצלה', value: SAR_EXPERIENCE_LABELS[profile.experience] });
  if (profile.skills.length > 0)
    facts.push({
      term: 'מיומנויות',
      value: profile.skills.map((s) => SEARCHER_SKILL_LABELS[s]).join(', '),
      wide: true,
    });
  if (profile.equipment.length > 0)
    facts.push({
      term: 'ציוד',
      value: profile.equipment.map((e) => SEARCHER_EQUIPMENT_LABELS[e]).join(', '),
      wide: true,
    });
  if (profile.organization) facts.push({ term: 'ארגון / יחידה', value: profile.organization, wide: true });
  if (profile.links.length > 0)
    facts.push({
      term: 'קישורים',
      wide: true,
      // Shown as links and never fetched by Trace (UC-F18); a new tab, with no opener and no referrer.
      value: (
        <ul className={styles.links}>
          {profile.links.map((link, i) => (
            <li key={i}>
              <a href={link} target="_blank" rel="noopener noreferrer" dir="ltr">
                {link}
              </a>
            </li>
          ))}
        </ul>
      ),
    });
  if (profile.note) facts.push({ term: 'הערה', value: profile.note, wide: true });
  return facts;
}

/** What the searcher told about themselves for assignment (UC-F18), under their details in the searcher panel. */
export function SearcherFieldProfile({ profile }: SearcherFieldProfileProps) {
  const titleId = useId();
  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <h3 id={titleId} className={styles.title}>
        פרופיל המחפש
      </h3>
      {profile ? (
        <dl className={styles.facts}>
          {factsOf(profile).map((fact) => (
            <div key={fact.term} className={fact.wide ? styles.wide : undefined}>
              <dt>{fact.term}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className={styles.empty}>המחפש עוד לא מילא פרופיל</p>
      )}
    </section>
  );
}
