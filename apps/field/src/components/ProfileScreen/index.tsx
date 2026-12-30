import {
  FITNESS_LABELS,
  FITNESS_LEVELS,
  SAR_EXPERIENCE_LABELS,
  SAR_EXPERIENCE_LEVELS,
  SEARCHER_EQUIPMENT,
  SEARCHER_EQUIPMENT_LABELS,
  SEARCHER_SKILL_LABELS,
  SEARCHER_SKILLS,
} from '@trace/domain';
import { isSearcherProfileEmpty } from '@trace/domain';
import type { SearcherFieldProfile } from '@trace/schemas';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { useFieldProfile } from '../../profile/useFieldProfile';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { ChoiceList } from '../ChoiceList';
import { Notice } from '../Notice';
import { Screen } from '../Screen';
import { DeleteProfile } from './DeleteProfile';
import { ProfileChoice } from './ProfileChoice';
import { ProfileTexts } from './ProfileTexts';

const optionsOf = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
  values.map((value) => ({ value, label: labels[value] }));

const fitnessOptions = optionsOf(FITNESS_LEVELS, FITNESS_LABELS);
// Shorter than the shared label, so the four segments fit the width of a phone.
const experienceOptions = optionsOf(SAR_EXPERIENCE_LEVELS, {
  ...SAR_EXPERIENCE_LABELS,
  rescue_unit: 'ביחידת חילוץ',
});
const skillOptions = optionsOf(SEARCHER_SKILLS, SEARCHER_SKILL_LABELS);
const equipmentOptions = optionsOf(SEARCHER_EQUIPMENT, SEARCHER_EQUIPMENT_LABELS);

/**
 * "הפרופיל שלי" (UC-F18): what the searcher tells about themselves so the commander can assign them well. Nothing is
 * required, and each change is kept on the phone at once and reaches the commander when there is a connection.
 */
export function ProfileScreen({ onBack }: { onBack: () => void }) {
  const { color } = useTheme().theme;
  const { profile, failed, retry, save, remove } = useFieldProfile();
  // A new form after a deletion, so the text fields start empty.
  const [generation, setGeneration] = useState(0);
  // Set while a deletion replaces the form, so the old text fields cannot save their drafts back over it.
  const deleting = useRef(false);
  useEffect(() => {
    deleting.current = false;
  }, [generation]);

  const bar = {
    title: 'הפרופיל שלי',
    subtitle: 'כל השדות רשות, נשמר מיד',
    leading: <Button label="חזרה" icon="back" variant="ghost" onPress={onBack} />,
  };

  if (!profile && failed) {
    // Nothing on the phone and no connection: an empty form would replace the profile on the server.
    return (
      <Screen {...bar}>
        <Notice icon="wifiOff" tone="warn" live>
          אין חיבור, ולכן הפרופיל לא נטען. אפשר לנסות שוב כשתהיה קליטה.
        </Notice>
        <Button label="נסה שוב" onPress={() => void retry()} />
      </Screen>
    );
  }

  if (!profile) {
    return (
      <Screen {...bar}>
        <ActivityIndicator accessibilityLabel="טוען את הפרופיל" color={color.inkMuted} />
      </Screen>
    );
  }

  const change = (patch: Partial<SearcherFieldProfile>) => {
    if (!deleting.current) void save({ ...profile, ...patch });
  };

  return (
    <Screen {...bar}>
      <ProfileChoice
        label="כושר גופני"
        options={fitnessOptions}
        value={profile.fitness}
        onChange={(fitness) => change({ fitness })}
      />
      <ProfileChoice
        label="ניסיון בחיפוש והצלה"
        options={experienceOptions}
        value={profile.experience}
        onChange={(experience) => change({ experience })}
      />
      <ChoiceList
        label="מיומנויות"
        options={skillOptions}
        selected={profile.skills}
        onChange={(skills) => change({ skills })}
      />
      <ChoiceList
        label="ציוד"
        options={equipmentOptions}
        selected={profile.equipment}
        onChange={(equipment) => change({ equipment })}
      />
      <ProfileTexts key={generation} profile={profile} onSave={change} />
      {isSearcherProfileEmpty(profile) ? null : (
        <DeleteProfile
          onDelete={() => {
            deleting.current = true;
            setGeneration((n) => n + 1);
            void remove();
          }}
        />
      )}
    </Screen>
  );
}
