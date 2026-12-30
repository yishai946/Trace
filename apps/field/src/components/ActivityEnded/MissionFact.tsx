import type { Mission } from '@trace/schemas';
import { Card } from '../Card';
import { ActivityFacts } from '../ActivityFacts';
import { Fact } from '../ActivityFacts/Fact';

/** Which mission it was, by its name and the missing person, and what the searcher did in it. */
export function MissionFact({ mission }: { mission: Mission }) {
  const person = mission.missingPerson.name;
  return (
    <Card>
      <Fact label="מסע" value={person ? `${mission.name}, ${person}` : mission.name} />
      <ActivityFacts missionId={mission.id} />
    </Card>
  );
}
