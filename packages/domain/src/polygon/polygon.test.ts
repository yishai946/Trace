import { describe, expect, it } from 'vitest';
import { polygonDisplayStatus, polygonStatusChange } from '.';

describe('polygonStatusChange', () => {
  it('lets a polygon be Completed from any other status, at any Coverage', () => {
    expect(polygonStatusChange('unassigned', 'completed')).toBe('allowed');
    expect(polygonStatusChange('active', 'completed')).toBe('allowed');
  });

  it('lets a Completed polygon return to Active', () => {
    expect(polygonStatusChange('completed', 'active')).toBe('allowed');
  });

  it('refuses Active for a polygon that was never Completed', () => {
    expect(polygonStatusChange('unassigned', 'active')).toBe('refused');
  });

  it('does nothing when the polygon is already there', () => {
    expect(polygonStatusChange('completed', 'completed')).toBe('unchanged');
    expect(polygonStatusChange('active', 'active')).toBe('unchanged');
  });
});

describe('polygonDisplayStatus', () => {
  it('keeps completed whatever the assignment', () => {
    expect(polygonDisplayStatus('completed', 0)).toBe('completed');
    expect(polygonDisplayStatus('completed', 2)).toBe('completed');
  });

  it('is active while someone is assigned and unassigned otherwise, whatever the stored status', () => {
    expect(polygonDisplayStatus('active', 0)).toBe('unassigned');
    expect(polygonDisplayStatus('unassigned', 1)).toBe('active');
    expect(polygonDisplayStatus('active', 3)).toBe('active');
    expect(polygonDisplayStatus('unassigned', 0)).toBe('unassigned');
  });
});
