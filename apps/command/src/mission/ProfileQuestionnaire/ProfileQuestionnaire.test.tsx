import type { ProfileQuestionnaire } from '@trace/schemas';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { emptyProfileFields } from '../missingPersonForm';
import { Question } from './Question';
import { Review } from './Review';

const facts = { mobility: 'limited', travelDirection: 'ne', destination: 'המעיין' } as const;
const state: ProfileQuestionnaire = {
  categories: [
    { value: 'hiker', probability: 0.5 },
    { value: 'runner', probability: 0.3 },
  ],
  next: { id: 'destination', text: 'האם ידוע לאן התכוון להגיע?', kind: 'text', options: [] },
  stopReason: null,
  judged: true,
  facts,
};

describe('Question', () => {
  it('shows the best category so far, and takes a typed answer or a skip', () => {
    const onAnswer = vi.fn();
    render(<Question state={state} pending={false} onAnswer={onAnswer} onFinish={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('כרגע: מטייל (50%)');
    fireEvent.click(screen.getByRole('button', { name: 'דלג' }));
    expect(onAnswer).toHaveBeenLastCalledWith({ questionId: 'destination', text: null });
    fireEvent.change(screen.getByRole('textbox', { name: 'יעד' }), { target: { value: ' הכפר ' } });
    fireEvent.click(screen.getByRole('button', { name: 'הבא' }));
    expect(onAnswer).toHaveBeenLastCalledWith({ questionId: 'destination', text: 'הכפר' });
  });

  it('does not show a best guess that is noise', () => {
    render(
      <Question
        state={{ ...state, categories: [{ value: 'hiker', probability: 0.03 }] }}
        pending={false}
        onAnswer={vi.fn()}
        onFinish={vi.fn()}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('עוד אין מספיק מידע לקטגוריה');
  });

  it('lets the commander stop, and is off while a step is running', () => {
    const onFinish = vi.fn();
    render(<Question state={state} pending onAnswer={vi.fn()} onFinish={onFinish} />);
    expect(screen.getByRole('button', { name: 'דלג' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'סיים עכשיו' }));
    expect(onFinish).not.toHaveBeenCalled();
  });
});

describe('Review', () => {
  it('starts from the best category and the facts, and approves what was corrected', () => {
    const onApprove = vi.fn();
    render(<Review state={state} current={emptyProfileFields} onApprove={onApprove} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /רץ/ }));
    fireEvent.click(screen.getByRole('button', { name: 'אשר והוסף לטופס' }));
    expect(onApprove).toHaveBeenCalledWith({
      lpbCategory: 'runner',
      mobility: 'limited',
      travelDirection: 'ne',
      destination: 'המעיין',
    });
  });

  it('says there is too little to judge when nothing was judged', () => {
    render(
      <Review
        state={{ ...state, categories: [], judged: false }}
        current={emptyProfileFields}
        onApprove={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('אין מספיק מידע');
  });
});

describe('Review of an existing profile', () => {
  it('keeps the saved values the questionnaire did not set', () => {
    const onApprove = vi.fn();
    const empty: ProfileQuestionnaire = {
      ...state,
      categories: [],
      judged: false,
      facts: { mobility: null, travelDirection: null, destination: null },
    };
    const current = { ...emptyProfileFields, lpbCategory: 'hiker', mobility: 'limited', destination: 'המעיין' };
    render(<Review state={empty} current={current} onApprove={onApprove} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'אשר והוסף לטופס' }));
    expect(onApprove).toHaveBeenCalledWith({
      lpbCategory: 'hiker',
      mobility: 'limited',
      travelDirection: '',
      destination: 'המעיין',
    });
  });
});
