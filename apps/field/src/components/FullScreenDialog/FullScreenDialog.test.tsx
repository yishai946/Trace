import { render } from '@testing-library/react';
import { useEffect } from 'react';
import type * as ReactNative from 'react-native';
import { StatusBar, Text, type ModalProps } from 'react-native';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FullScreenDialog } from '.';
import { usePreferences } from '../../state/preferences';
import { ThemeProvider } from '../../theme';

const shown = {} as Parameters<NonNullable<ModalProps['onShow']>>[0];
// The web Modal counts as shown when its fade ends, which jsdom never reports.
vi.mock('react-native', async (original) => ({
  ...(await original<typeof ReactNative>()),
  Modal: ({ children, onShow }: ModalProps) => {
    useEffect(() => {
      void onShow?.(shown);
    }, [onShow]);
    return children;
  },
}));
afterEach(() => {
  usePreferences.setState(usePreferences.getInitialState());
  vi.restoreAllMocks();
});

describe('FullScreenDialog', () => {
  it.each([
    ['day', 'dark-content'],
    ['night', 'light-content'],
  ] as const)('sets readable status bar icons in the %s theme once it is shown (#1210)', (theme, style) => {
    const setBarStyle = vi.spyOn(StatusBar, 'setBarStyle');
    usePreferences.setState({ themePreference: theme });
    render(
      <ThemeProvider>
        <FullScreenDialog>
          <Text>שאלה</Text>
        </FullScreenDialog>
      </ThemeProvider>,
    );
    expect(setBarStyle).toHaveBeenLastCalledWith(style);
  });
});
