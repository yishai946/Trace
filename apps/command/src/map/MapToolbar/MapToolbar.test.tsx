import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MapToolbar } from '.';

const base = {
  tool: 'select' as const,
  onToolChange: vi.fn(),
  terrain: { hillshade: true, contours: true, terrain3d: false },
  onTerrainChange: vi.fn(),
};

describe('MapToolbar', () => {
  it('has no add-sighting tool: adding is done from the map "+" menu', () => {
    render(<MapToolbar {...base} />);
    expect(screen.queryByRole('button', { name: 'הוסף תצפית' })).toBeNull();
  });

  it('keeps selection, drawing and the terrain layers', () => {
    render(<MapToolbar {...base} />);
    for (const name of ['בחירה', 'ציור פוליגון', 'הצללת תבליט', 'קווי גובה', 'תלת-ממד']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });
});
