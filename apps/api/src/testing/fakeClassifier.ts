import {
  ClassifierError,
  type CategoryClassifier,
  type CategoryRequest,
} from '../modules/profileQuestionnaire/classifier';

/**
 * A category classifier for tests: says what `answer` holds (by default an even split is not returned: set it), or
 * fails when `fail` is set, and keeps what it was sent.
 */
export function createFakeClassifier() {
  const state: { answer: Record<string, number>; fail: boolean; requests: CategoryRequest[] } = {
    answer: {},
    fail: false,
    requests: [],
  };
  const classifier: CategoryClassifier = {
    classify: async (request) => {
      state.requests.push(request);
      if (state.fail) throw new ClassifierError('fake classifier is down');
      return state.answer;
    },
  };
  return {
    classifier,
    get answer() {
      return state.answer;
    },
    set answer(value: Record<string, number>) {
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
