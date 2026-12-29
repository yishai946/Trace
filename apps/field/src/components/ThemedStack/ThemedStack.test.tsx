import { act, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import * as reactNative from 'react-native';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemedStack } from '.';
import { useSession } from '../../state/session';
import { pendingTokens } from '../../theme/pending';
import { TestProviders } from '../../test/providers';

vi.mock('expo-router', () => {
  const Stack = ({ children }: { children: ReactNode }) => <div role="main">{children}</div>;
  Stack.Screen = ({ name }: { name: string }) => <span>{name}</span>;
  Stack.Protected = ({ guard, children }: { guard: boolean; children: ReactNode }) => (guard ? children : null);
  return { Stack };
});
vi.mock('expo-status-bar', () => ({ StatusBar: () => null }));
vi.mock('../Splash', () => ({ Splash: () => null }));

const windowIs = (width: number, height: number) =>
  vi.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width, height, scale: 1, fontScale: 1 });

const columnWidth = () => {
  render(<ThemedStack />, { wrapper: TestProviders });
  return getComputedStyle(screen.getByTestId('app-column')).maxWidth;
};

describe('ThemedStack', () => {
  afterEach(() => vi.restoreAllMocks());

  it('leaves a landscape tablet its whole width, so the map does not jump when a screen opens over it', () => {
    windowIs(1280, 800);
    expect(columnWidth()).not.toBe(`${pendingTokens.phoneColumnMaxW}px`);
  });

  it('keeps the phone layout in a centred column on a wide screen', () => {
    render(<ThemedStack />, { wrapper: TestProviders });
    const column = screen.getByTestId('app-column');
    expect(getComputedStyle(column).maxWidth).toBe(`${pendingTokens.phoneColumnMaxW}px`);
    expect(screen.getByRole('main')).toBeInTheDocument();
  });

  it('takes the report forms out of the history once the activity is over', () => {
    render(<ThemedStack />, { wrapper: TestProviders });
    expect(screen.getByText('sighting')).toBeInTheDocument();
    act(() => useSession.setState({ assignmentNotice: { kind: 'ended', polygonId: null } }));
    for (const name of ['report', 'report-edit', 'sighting']) expect(screen.queryByText(name)).toBeNull();
    // Joining again brings them back.
    act(() => useSession.setState(useSession.getInitialState()));
    expect(screen.getByText('sighting')).toBeInTheDocument();
  });
});
