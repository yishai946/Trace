import { spacing } from '@trace/design';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaInsetsContext, SafeAreaProvider } from 'react-native-safe-area-context';
import { describe, expect, it } from 'vitest';
import { Screen } from '.';
import { ThemeProvider } from '../../theme';
import { pendingTokens } from '../../theme/pending';

const HOME_INDICATOR = 34;

const client = new QueryClient();

function Providers({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: HOME_INDICATOR },
      }}
    >
      {/* The web provider measures the page (zero in jsdom); a phone with a home indicator reports its inset here. */}
      <SafeAreaInsetsContext.Provider value={{ top: 47, left: 0, right: 0, bottom: HOME_INDICATOR }}>
        <QueryClientProvider client={client}>
          <ThemeProvider>{children}</ThemeProvider>
        </QueryClientProvider>
      </SafeAreaInsetsContext.Provider>
    </SafeAreaProvider>
  );
}

describe('Screen', () => {
  it('names the screen with a heading', () => {
    render(
      <Screen title="המסעות שלי">
        <Text>תוכן</Text>
      </Screen>,
      { wrapper: Providers },
    );
    expect(screen.getByRole('heading', { name: 'המסעות שלי' })).toBeInTheDocument();
  });

  it('shows a second line under the title, outside the heading', () => {
    render(
      <Screen title="דיווחים" subtitle="מדרון דרומי">
        <Text>תוכן</Text>
      </Screen>,
      { wrapper: Providers },
    );
    expect(screen.getByRole('heading', { name: 'דיווחים' })).toBeInTheDocument();
    expect(screen.getByText('מדרון דרומי')).toBeInTheDocument();
  });

  it('puts the leading action before the title, then the end action', () => {
    render(
      <Screen title="דיווח חדש" leading={<Text>ביטול</Text>} action={<Text>עזרה</Text>}>
        <Text>תוכן</Text>
      </Screen>,
      { wrapper: Providers },
    );
    const bar = screen.getByRole('heading', { name: 'דיווח חדש' }).parentElement?.parentElement;
    expect(bar?.textContent).toBe('ביטולדיווח חדשעזרה');
  });

  it('keeps the footer above the home indicator', () => {
    render(
      <Screen title="כניסה" footer={<Text>אמת והמשך</Text>}>
        <Text>תוכן</Text>
      </Screen>,
      { wrapper: Providers },
    );
    expect(screen.getByTestId('screen-footer')).toHaveStyle({
      paddingBottom: `${spacing.space6 + HOME_INDICATOR}px`,
    });
  });

  it('leaves the bottom inset to the tab bar on mission screens', () => {
    render(
      <Screen title="דיווחים" tabbed footer={<Text>דיווח חדש</Text>}>
        <Text>תוכן</Text>
      </Screen>,
      { wrapper: Providers },
    );
    expect(screen.getByTestId('screen-footer')).toHaveStyle({ paddingBottom: `${spacing.space6}px` });
  });

  it('centers the end action in the bar, so a badge does not float above the title', () => {
    render(
      <Screen title="הודעות" action={<Text>הודעה חדשה</Text>}>
        <Text>תוכן</Text>
      </Screen>,
      { wrapper: Providers },
    );
    const bar = screen.getByRole('heading', { name: 'הודעות' }).parentElement;
    expect(screen.getByText('הודעה חדשה').parentElement).not.toBe(bar);
  });

  it('ends a screen without a footer above the home indicator, so nothing scrolls under it', () => {
    render(
      <Screen title="התראות">
        <Text>תוכן</Text>
      </Screen>,
      { wrapper: Providers },
    );
    expect(screen.getByTestId('screen-body')).toHaveStyle({ paddingBottom: `${HOME_INDICATOR}px` });
  });

  it('can hold content that fills the screen instead of scrolling', () => {
    render(
      <Screen title="דיווחים" scroll={false}>
        <Text>מפה</Text>
      </Screen>,
      { wrapper: Providers },
    );
    expect(screen.getByRole('heading', { name: 'דיווחים' })).toBeInTheDocument();
    expect(screen.getByText('מפה')).toBeInTheDocument();
  });
});

describe('Screen on a wide window', () => {
  it('keeps to a phone-wide column of its own', () => {
    render(
      <Screen title="x">
        <Text>y</Text>
      </Screen>,
      { wrapper: Providers },
    );
    expect(getComputedStyle(screen.getByTestId('phone-column')).maxWidth).toBe(`${pendingTokens.phoneColumnMaxW}px`);
  });
});
