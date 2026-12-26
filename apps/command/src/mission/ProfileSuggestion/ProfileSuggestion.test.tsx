import type { ProfileSuggestion } from '@trace/schemas';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NOT_ENOUGH_MESSAGE, ProfileSuggestionPanel, SUGGESTION_NOTE } from '.';

const confident: ProfileSuggestion = {
  enoughInformation: true,
  lpbCategory: [{ value: 'hiker', probability: 0.8 }],
  terrainType: [{ value: 'dry-mountain', probability: 0.7 }],
  mobility: [],
};
const unsure: ProfileSuggestion = {
  enoughInformation: true,
  lpbCategory: [
    { value: 'hiker', probability: 0.4 },
    { value: 'dementia', probability: 0.3 },
    { value: 'hunter', probability: 0.2 },
  ],
  terrainType: [],
  mobility: [],
};

function renderPanel(suggestion: ProfileSuggestion) {
  const onAdopt = vi.fn();
  const onDismiss = vi.fn();
  render(<ProfileSuggestionPanel suggestion={suggestion} onAdopt={onAdopt} onDismiss={onDismiss} />);
  return { onAdopt, onDismiss };
}

describe('ProfileSuggestionPanel (UC-C22)', () => {
  it('is marked as a suggestion and shows the best value of each field with its probability', () => {
    renderPanel(confident);
    expect(screen.getByText(SUGGESTION_NOTE)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'אמץ קטגוריה: מטייל' })).toHaveTextContent('80%');
    expect(screen.getByRole('button', { name: 'אמץ סוג שטח: אקלים יבש, הררי' })).toHaveTextContent('70%');
    expect(screen.queryByText('ביטחון נמוך')).not.toBeInTheDocument();
    expect(screen.queryByText('ניידות')).not.toBeInTheDocument();
  });

  it('adopts one field and changes only it', () => {
    const { onAdopt } = renderPanel(confident);
    fireEvent.click(screen.getByRole('button', { name: 'אמץ קטגוריה: מטייל' }));
    expect(onAdopt).toHaveBeenCalledExactlyOnceWith({ lpbCategory: 'hiker' });
  });

  it('adopts every best value at once', () => {
    const { onAdopt } = renderPanel(confident);
    fireEvent.click(screen.getByRole('button', { name: 'אמץ הכל' }));
    expect(onAdopt).toHaveBeenCalledExactlyOnceWith({ lpbCategory: 'hiker', terrainType: 'dry-mountain' });
  });

  it('shows the three best options when the confidence is low', () => {
    const { onAdopt } = renderPanel(unsure);
    expect(screen.getByText('ביטחון נמוך')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^אמץ קטגוריה/ })).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'אמץ קטגוריה: דמנציה (אלצהיימר)' }));
    expect(onAdopt).toHaveBeenCalledWith({ lpbCategory: 'dementia' });
    expect(screen.queryByRole('button', { name: 'אמץ הכל' })).not.toBeInTheDocument();
  });

  it('says there is not enough information, and can be ignored', () => {
    const { onAdopt, onDismiss } = renderPanel({
      ...confident,
      enoughInformation: false,
      lpbCategory: [],
      terrainType: [],
    });
    expect(screen.getByRole('status')).toHaveTextContent(NOT_ENOUGH_MESSAGE);
    fireEvent.click(screen.getByRole('button', { name: 'התעלם' }));
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onAdopt).not.toHaveBeenCalled();
  });
});
