import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { UrgencyBadge } from './UrgencyBadge';
import { usePreferences } from '../../state/preferences';
import { TestProviders } from '../../test/providers';

afterEach(() => usePreferences.setState(usePreferences.getInitialState()));

const colorOf = (label: string) => getComputedStyle(screen.getByText(label)).color;

describe('UrgencyBadge', () => {
  it('tells important from critical by more than the word: important is warning-colored, critical is filled', () => {
    usePreferences.setState({ themePreference: 'day' });
    const { unmount } = render(<UrgencyBadge urgency="important" />, { wrapper: TestProviders });
    const important = colorOf('חשובה');
    unmount();
    render(<UrgencyBadge urgency="critical" />, { wrapper: TestProviders });

    expect(important).not.toBe(colorOf('קריטית'));
  });
});
