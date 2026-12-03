import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MapNotices } from './MapNotices';

const base = { measurePoints: [], editing: false, satelliteFailed: false, locationFailed: false };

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
});
