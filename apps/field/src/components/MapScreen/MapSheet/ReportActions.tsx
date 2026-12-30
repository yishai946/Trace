import { useRouter } from 'expo-router';
import { openScreen } from '../../../navigation/navigate';
import { routes } from '../../../navigation/routes';
import { Button } from '../../Button';
import { ButtonRow } from './ButtonRow';

/**
 * "תצפית בנעדר" and "דיווח שטח", each one tap away (UC-F09, UC-F10, #1144). `main` while searching, where they are what
 * the searcher does next; in a pause they stay quiet beside the main action.
 */
export function ReportActions({ main = false }: { main?: boolean }) {
  const router = useRouter();
  return (
    <ButtonRow>
      <Button
        label="תצפית בנעדר"
        variant={main ? 'primary' : 'secondary'}
        size="lg"
        stacked={main}
        block
        icon="sighting"
        onPress={() => openScreen(router, routes.sighting)}
      />
      <Button
        label="דיווח שטח"
        size="lg"
        stacked={main}
        block
        icon="plus"
        onPress={() => openScreen(router, routes.report)}
      />
    </ButtonRow>
  );
}
