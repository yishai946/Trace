import { MISSION_STATUSES } from '@trace/domain';
import { useDateParam, useQueryParam } from '../../navigation/queryParams';
import type { Filters } from './MissionFilters';

/** The missions list's filters, kept in the address. */
export function useFilterParams(): [Filters, (filters: Filters) => void] {
  const [status, setStatus] = useQueryParam('status');
  const [commanderId, setCommanderId] = useQueryParam('commander');
  const [from, setFrom] = useDateParam('from');
  const [to, setTo] = useDateParam('to');
  const filters: Filters = {
    status: MISSION_STATUSES.find((s) => s === status) ?? '',
    commanderId: commanderId ?? '',
    from,
    to,
  };
  return [
    filters,
    (next) => {
      setStatus(next.status);
      setCommanderId(next.commanderId);
      setFrom(next.from);
      setTo(next.to);
    },
  ];
}
