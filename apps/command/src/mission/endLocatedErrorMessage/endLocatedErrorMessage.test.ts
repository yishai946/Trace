import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '../../api';
import { endLocatedErrorMessage } from '.';

describe('endLocatedErrorMessage', () => {
  it('names the searchers still in the field', () => {
    const error = new ApiRequestError(409, 'SEARCHERS_IN_FIELD', 'x', { searchers: [{ callsign: 4, name: 'נועה' }] });
    expect(endLocatedErrorMessage(error)).toContain('נועה');
    expect(endLocatedErrorMessage(error)).not.toContain('(4)');
  });
});
