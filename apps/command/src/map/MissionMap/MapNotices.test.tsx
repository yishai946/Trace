import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MapNotices } from './MapNotices';

const base = {
  onCancelMeasure: () => undefined,
  measurePoints: [],
  editing: false,
  crossing: false,
  satelliteFailed: false,
  locationFailed: false,
};

describe('MapNotices', () => {
  it('explains the rectangle and the circle', () => {
    const { rerender } = render(<MapNotices {...base} tool="rectangle" />);
    expect(screen.getByText(/הפינה הנגדית/)).toBeTruthy();
    rerender(<MapNotices {...base} tool="circle" />);
    expect(screen.getByText(/מרכז העיגול/)).toBeTruthy();
  });

  it('shows no drawing hint with the selection tool or while editing a boundary', () => {
    const { container, rerender } = render(<MapNotices {...base} tool="select" />);
    expect(container.textContent).toBe('');
    rerender(<MapNotices {...base} tool="circle" editing />);
    expect(container.textContent).toBe('');
  });

  it('says why a point was refused when the line would cross another', () => {
    const { rerender } = render(<MapNotices {...base} tool="polygon" />);
    expect(screen.queryByRole('status')).toBeNull();
    rerender(<MapNotices {...base} tool="polygon" crossing />);
    expect(screen.getByRole('status').textContent).toMatch(/חוצה/);
    expect(screen.queryByText(/לחץ על המפה להוספת נקודות/)).toBeNull();
  });
});
