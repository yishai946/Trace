import { themes } from '@trace/design';
import { render, screen } from '@testing-library/react';
import { Text } from 'react-native';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthLayout } from '.';
import { ltr } from '../../i18n/rtl';
import { usePreferences } from '../../state/preferences';
import { TestProviders } from '../../test/providers';

afterEach(() => usePreferences.setState(usePreferences.getInitialState()));

const layout = (
  <AuthLayout
    heading="מה מספר הטלפון שלך?"
    lead="נשלח אליך קוד"
    step={{ number: 1, name: 'טלפון' }}
    footer={<Text>פעולה</Text>}
  >
    <Text>שדה</Text>
  </AuthLayout>
);

describe('AuthLayout', () => {
  it('asks the question as a heading, with a line under it', () => {
    render(layout, { wrapper: TestProviders });
    expect(screen.getByRole('heading', { name: 'מה מספר הטלפון שלך?' })).toBeInTheDocument();
    expect(screen.getByText('נשלח אליך קוד')).toBeInTheDocument();
  });

  it('shows the app name and how far the sign-in is', () => {
    render(layout, { wrapper: TestProviders });
    expect(screen.getByText(ltr('TRACE Field'))).toBeInTheDocument();
    expect(screen.getByLabelText('שלב 1 מתוך 2, טלפון')).toBeInTheDocument();
  });

  it.each([
    [1, ['accent', 'surfaceRaised']],
    [2, ['accent', 'accent']],
  ] as const)('fills the progress up to step %i', (number, fills) => {
    usePreferences.setState({ themePreference: 'night' });
    render(
      <AuthLayout heading="כותרת" step={{ number, name: 'שלב' }} footer={<Text>פעולה</Text>}>
        <Text>שדה</Text>
      </AuthLayout>,
      { wrapper: TestProviders },
    );
    const { color } = themes.night;
    screen
      .getAllByTestId('auth-segment')
      .forEach((segment, i) => expect(segment).toHaveStyle({ backgroundColor: color[fills[i] ?? 'accent'] }));
  });

  it.each(['night', 'day'] as const)('paints the surface in %s', (id) => {
    usePreferences.setState({ themePreference: id });
    render(layout, { wrapper: TestProviders });
    expect(screen.getByTestId('auth-layout')).toHaveStyle({ backgroundColor: themes[id].color.surface });
  });

  it('names no step on a screen that comes after the sign-in', () => {
    render(
      <AuthLayout heading="איך קוראים לך?" footer={<Text>פעולה</Text>}>
        <Text>שדה</Text>
      </AuthLayout>,
      { wrapper: TestProviders },
    );
    expect(screen.queryByLabelText(/שלב/)).toBeNull();
  });
});
