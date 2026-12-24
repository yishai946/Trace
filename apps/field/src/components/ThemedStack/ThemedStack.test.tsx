import { render, screen } from '@testing-library/react';
import * as reactNative from 'react-native';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemedStack } from '.';
import { pendingTokens } from '../../theme/pending';
import { TestProviders } from '../../test/providers';

const route = vi.hoisted(() => ({ path: '/reports' }));
vi.mock('expo-router', () => {
  const Stack = () => <div role="main">screens</div>;
  Stack.Screen = () => null;
  return { Stack, usePathname: () => route.path };
});
vi.mock('expo-status-bar', () => ({ StatusBar: () => null }));
vi.mock('../Splash', () => ({ Splash: () => null }));

const windowIs = (width: number, height: number) =>
  vi.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width, height, scale: 1, fontScale: 1 });

const columnWidth = (path: string) => {
  route.path = path;
  render(<ThemedStack />, { wrapper: TestProviders });
  return getComputedStyle(screen.getByTestId('app-column')).maxWidth;
};

describe('ThemedStack', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lets the mission map use a landscape tablet, and keeps the other screens in the column', () => {
    windowIs(1280, 800);
    expect(columnWidth('/map')).not.toBe(`${pendingTokens.phoneColumnMaxW}px`);
  });

  it('keeps the other screens in the column on a landscape tablet', () => {
    windowIs(1280, 800);
    expect(columnWidth('/reports')).toBe(`${pendingTokens.phoneColumnMaxW}px`);
  });

  it('keeps the phone layout in a centred column on a wide screen', () => {
    render(<ThemedStack />, { wrapper: TestProviders });
    const column = screen.getByTestId('app-column');
    expect(getComputedStyle(column).maxWidth).toBe(`${pendingTokens.phoneColumnMaxW}px`);
    expect(screen.getByRole('main')).toBeInTheDocument();
  });
});
