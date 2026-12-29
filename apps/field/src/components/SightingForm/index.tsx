import type { Mission, MissionPolygon } from '@trace/schemas';
import { toMissionArea } from '../../mission/missionArea';
import { CancelDraft } from '../CancelDraft';
import { Screen } from '../Screen';
import { SegmentedChoice } from '../SegmentedChoice';
import { SosButton } from '../SosButton';
import { TextField } from '../TextField';
import { describePerson } from './describePerson';
import { SightingFooter } from './SightingFooter';
import { SightingLocation } from './SightingLocation';
import { SightingOutcome } from './SightingOutcome';
import { SightingTime } from './SightingTime';
import { useSightingDraft } from './useSightingDraft';

const sources = [
  { value: 'self', label: 'אני ראיתי' },
  { value: 'witness', label: 'עד ראייה' },
] as const;

const TITLE = 'תצפית בנעדר';

export interface SightingFormProps {
  missionId: string;
  mission: Mission | undefined;
  polygons: MissionPolygon[];
  /** The searcher's own polygon, drawn selected on the map. */
  assignedPolygonId: string | null;
  onCancel: () => void;
  /** The searcher leaves the screen that says what became of the sighting: back to the map. */
  onDone: () => void;
}

/**
 * Fm09: the searcher reports a sighting of the missing person (UC-F10): who saw them, where, when and a short
 * description. It is kept on the phone and sent at once, or when the connection returns, and appears on the
 * commander's map. Whether it becomes the LKP is the commander's decision.
 */
export function SightingForm({ missionId, mission, polygons, assignedPolygonId, onCancel, onDone }: SightingFormProps) {
  const draft = useSightingDraft({ missionId, polygons, assignedPolygonId });
  const {
    source,
    setSource,
    mode,
    setMode,
    clock,
    setClock,
    description,
    setDescription,
    errors,
    setErrors,
    position,
    meta,
  } = draft;
  const area = toMissionArea(polygons, mission, assignedPolygonId);
  const { status, sent } = draft;

  // Once it left the form there is nothing to edit: what was sent is shown read-only, as after a report.
  if (sent && status !== 'idle' && status !== 'sending' && status !== 'save-failed') {
    const source = sources.find((option) => option.value === sent.source)?.label ?? '';
    return <SightingOutcome title={TITLE} status={status} sent={sent} source={source} onDone={onDone} />;
  }

  return (
    <Screen
      title={TITLE}
      subtitle={describePerson(mission)}
      action={<SosButton />}
      leading={<CancelDraft dirty={Boolean(description.trim())} disabled={status === 'sending'} onCancel={onCancel} />}
      footer={<SightingFooter status={status} onSubmit={() => void draft.submit()} />}
    >
      <SegmentedChoice label="מקור התצפית" options={sources} value={source} onChange={setSource} />
      <SightingLocation
        mode={mode}
        onModeChange={setMode}
        position={position}
        outside={draft.outsideOwn}
        meta={meta}
        area={area}
        onPick={draft.pick}
        error={errors.position}
      />
      <SightingTime
        clock={clock}
        error={errors.clock}
        onChange={(text) => {
          setClock(text);
          setErrors((e) => ({ ...e, clock: undefined }));
        }}
      />
      <TextField
        label="מה ראית?"
        placeholder="לבוש, כיוון הליכה, מצב"
        multiline
        maxLength={2000}
        value={description}
        onChangeText={setDescription}
      />
    </Screen>
  );
}
