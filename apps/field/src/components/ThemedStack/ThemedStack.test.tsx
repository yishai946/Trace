import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ThemedStack } from '.';
import { pendingTokens } from '../../theme/pending';
import { TestProviders } from '../../test/providers';

vi.mock('expo-router', () => {
  const Stack = () => <div role="main">screens</div>;
  Stack.Screen = () => null;
  return { Stack };
});
vi.mock('expo-status-bar', () => ({ StatusBar: () => null }));
vi.mock('../Splash', () => ({ Splash: () => null }));

describe('ThemedStack', () => {
  it('keeps the phone layout in a centred column on a wide screen', () => {
    render(<ThemedStack />, { wrapper: TestProviders });
    const column = screen.getByTestId('app-column');
    expect(getComputedStyle(column).maxWidth).toBe(`${pendingTokens.phoneColumnMaxW}px`);
    expect(screen.getByRole('main')).toBeInTheDocument();
  });
});
