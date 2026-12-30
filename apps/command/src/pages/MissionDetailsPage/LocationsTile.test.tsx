import type { MapProvider } from '@trace/map';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LocationsTile } from './LocationsTile';
import { fromMission } from './missionDetailsForm';
import { mission } from '../../mission/fixtures';

vi.mock('../../map/MissionMap', () => ({ MissionMap: () => <div data-testid="mini-map" /> }));

const map = { provider: {} as MapProvider, themeId: 'night' as const };
const form = fromMission(mission);

const renderTile = (props: Partial<Parameters<typeof LocationsTile>[0]> = {}) =>
  render(
    <LocationsTile
      mission={mission}
      form={form}
      readOnly={false}
      update={vi.fn()}
      map={map}
      rally={<section aria-label="נקודת כינוס" />}
      {...props}
    />,
  );

describe('LocationsTile', () => {
  it('shows a small map, the rally point card and a destination that is not set yet', () => {
    renderTile();
    expect(screen.getByTestId('mini-map')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'נקודת כינוס' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'יעד' })).toHaveTextContent('לא נקבע');
  });

  it('opens the destination editor with "הגדרה" and closes it with "סיום עריכה"', () => {
    renderTile();
    fireEvent.click(screen.getByRole('button', { name: 'הגדרה' }));
    expect(screen.getByRole('region', { name: 'מיקום היעד' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'סיום עריכה' }));
    expect(screen.queryByRole('region', { name: 'מיקום היעד' })).not.toBeInTheDocument();
  });

  it('shows a saved destination of an ended mission without a way to change it', () => {
    renderTile({ readOnly: true, form: { ...form, destinationPosition: [35.2, 31.7] } });
    expect(screen.getByRole('group', { name: 'יעד' })).toHaveTextContent('31.7');
    expect(screen.queryByRole('button', { name: 'שינוי' })).not.toBeInTheDocument();
  });

  it('names the destination beside its label', () => {
    renderTile({ form: { ...form, destination: 'עפולה', destinationPosition: [35.2, 31.7] } });
    expect(screen.getByRole('group', { name: 'יעד' })).toHaveTextContent('· עפולה');
  });

  it('has no tile without a map and a rally point card', () => {
    renderTile({ map: undefined, rally: undefined });
    expect(screen.queryByRole('group', { name: 'מיקומים' })).not.toBeInTheDocument();
  });
});
