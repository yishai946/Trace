import { stroke } from '@trace/design';
import { render, screen } from '@testing-library/react';
import { Text } from 'react-native';
import { describe, expect, it } from 'vitest';
import { Card } from '.';
import { ThemeProvider } from '../../theme';

describe('Card', () => {
  it('shows its content with a thin border', () => {
    render(
      <Card testID="card">
        <Text>מעיל חום</Text>
      </Card>,
      { wrapper: ThemeProvider },
    );
    expect(screen.getByTestId('card')).toHaveTextContent('מעיל חום');
    expect(screen.getByTestId('card')).toHaveStyle({ borderWidth: `${stroke.strokeHairline}px` });
  });

  it('a card that asks for attention has a heavier border', () => {
    render(
      <Card testID="card" tone="danger">
        <Text>SOS לא נמסר</Text>
      </Card>,
      { wrapper: ThemeProvider },
    );
    expect(screen.getByTestId('card')).toHaveStyle({ borderWidth: `${stroke.strokeStrong}px` });
  });
});
