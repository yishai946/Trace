import {
  SuggestionProviderError,
  type ProfileSuggestionProvider,
  type RawSuggestion,
  type SuggestionRequest,
} from '../modules/profileSuggestion/provider';

/** A suggestion provider for tests: says what `answer` holds, or fails when `fail` is set, and keeps what it was sent. */
export function createFakeSuggestionProvider() {
  const state: { answer: RawSuggestion; fail: boolean; requests: SuggestionRequest[] } = {
    answer: { lpbCategory: [], terrainType: [], mobility: [] },
    fail: false,
    requests: [],
  };
  const provider: ProfileSuggestionProvider = {
    suggest: async (request) => {
      state.requests.push(request);
      if (state.fail) throw new SuggestionProviderError('fake provider is down');
      return state.answer;
    },
  };
  return {
    provider,
    get answer() {
      return state.answer;
    },
    set answer(value: RawSuggestion) {
      state.answer = value;
    },
    get fail() {
      return state.fail;
    },
    set fail(value: boolean) {
      state.fail = value;
    },
    requests: state.requests,
  };
}
