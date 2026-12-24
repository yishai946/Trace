import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MissionNav } from '.';

describe('MissionNav', () => {
  it('shows the mission name and marks the current view', () => {
    render(<MissionNav missionName="מסע 0412" view="timeline" onNavigate={vi.fn()} />);

    expect(screen.getByRole('navigation', { name: 'ניווט מסע' }).textContent).toContain('מסע 0412');
    expect(screen.getByRole('link', { name: 'ציר זמן' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'מפה' }).getAttribute('aria-current')).toBeNull();
  });

  it('keeps a long mission name whole in a tooltip, since the label is cut to the menu width', () => {
    const name = 'חיפוש ארוך במיוחד של נועם אברהם באזור הרי ירושלים והסביבה הקרובה לעין כרם';
    render(<MissionNav missionName={name} view="map" onNavigate={vi.fn()} />);

    expect(screen.getByTitle(name)).toBeInTheDocument();
  });

  it('goes to the Timeline, and back to the map', () => {
    const onNavigate = vi.fn();
    const { rerender } = render(<MissionNav missionName="מסע 0412" view="map" onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole('link', { name: 'ציר זמן' }));
    expect(onNavigate).toHaveBeenLastCalledWith('timeline');

    rerender(<MissionNav missionName="מסע 0412" view="timeline" onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole('link', { name: 'מפה' }));
    expect(onNavigate).toHaveBeenLastCalledWith('map');
  });

  it('shows הודעות and marks it current when open', () => {
    const onNavigate = vi.fn();
    const { rerender } = render(<MissionNav missionName="מסע 0412" view="map" onNavigate={onNavigate} />);
    expect(screen.getByRole('link', { name: 'הודעות' }).getAttribute('aria-current')).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'הודעות' }));
    expect(onNavigate).toHaveBeenLastCalledWith('messages');

    rerender(<MissionNav missionName="מסע 0412" view="messages" onNavigate={onNavigate} />);
    expect(screen.getByRole('link', { name: 'הודעות' }).getAttribute('aria-current')).toBe('page');
  });

  it('shows דיווחים between the searchers and the messages, and opens it', () => {
    const onNavigate = vi.fn();
    render(<MissionNav missionName="מסע 0412" view="map" onNavigate={onNavigate} />);
    const names = screen.getAllByRole('link').map((link) => link.textContent);
    expect(names.slice(0, 8)).toEqual([
      'מפה',
      'אזורי חיפוש',
      'מחפשים',
      'דיווחים',
      'תצפיות',
      'הודעות',
      'SOS',
      'ציר זמן',
    ]);
    fireEvent.click(screen.getByRole('link', { name: 'דיווחים' }));
    expect(onNavigate).toHaveBeenLastCalledWith('reports');
  });

  it('opens the Sightings page from its own link', () => {
    const onNavigate = vi.fn();
    render(<MissionNav missionName="מסע 0412" view="map" onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole('link', { name: 'תצפיות' }));
    expect(onNavigate).toHaveBeenLastCalledWith('sightings');
    expect(screen.queryByRole('link', { name: 'נקודת כינוס' })).toBeNull();
  });

  it('shows a count only when it is above zero, and names it for screen readers', () => {
    const { rerender } = render(
      <MissionNav missionName="מסע 0412" view="map" onNavigate={vi.fn()} counts={{ reports: 3 }} />,
    );
    const link = screen.getByRole('link', { name: 'דיווחים, 3 חדשים' });
    expect(link.textContent).toContain('3');
    rerender(<MissionNav missionName="מסע 0412" view="map" onNavigate={vi.fn()} counts={{ reports: 0 }} />);
    expect(screen.getByRole('link', { name: 'דיווחים' }).textContent).toBe('דיווחים');
  });

  it('opens SOS and counts the active ones as active, not new', () => {
    const onNavigate = vi.fn();
    render(<MissionNav missionName="מסע 0412" view="map" onNavigate={onNavigate} counts={{ sos: 2 }} />);
    const link = screen.getByRole('link', { name: 'SOS, 2 פעילות' });
    expect(link.textContent).toContain('2');
    fireEvent.click(link);
    expect(onNavigate).toHaveBeenLastCalledWith('sos');
  });

  it('shows "?" on SOS when its state is not known', () => {
    render(<MissionNav missionName="מסע 0412" view="map" onNavigate={vi.fn()} counts={{ sos: null }} />);
    expect(screen.getByRole('link', { name: 'SOS, המצב לא ידוע' }).textContent).toContain('?');
  });

  it('opens the search areas page right after the map', () => {
    const onNavigate = vi.fn();
    render(<MissionNav missionName="מסע 0412" view="polygons" onNavigate={onNavigate} />);
    expect(screen.getByRole('link', { name: 'אזורי חיפוש' }).getAttribute('aria-current')).toBe('page');
    fireEvent.click(screen.getByRole('link', { name: 'אזורי חיפוש' }));
    expect(onNavigate).toHaveBeenLastCalledWith('polygons');
  });

  it('lists the details after the pages, with no rally point, control or join code tab, and opens them like pages', () => {
    const onNavigate = vi.fn();
    const { rerender } = render(<MissionNav missionName="מסע 0412" view="map" onNavigate={onNavigate} />);
    const names = screen.getAllByRole('link').map((link) => link.textContent);
    expect(names.slice(8)).toEqual(['פרטי מסע']);
    for (const [name, view] of [['פרטי מסע', 'details']] as const) {
      fireEvent.click(screen.getByRole('link', { name }));
      expect(onNavigate).toHaveBeenLastCalledWith(view);
      rerender(<MissionNav missionName="מסע 0412" view={view} onNavigate={onNavigate} />);
      expect(screen.getByRole('link', { name }).getAttribute('aria-current')).toBe('page');
      expect(screen.getByRole('link', { name: 'מפה' }).getAttribute('aria-current')).toBeNull();
    }
  });

  it('marks the details as the open page while the control or the join code view shows them', () => {
    const { rerender } = render(<MissionNav missionName="מסע 0412" view="control" onNavigate={vi.fn()} />);
    expect(screen.getByRole('link', { name: 'פרטי מסע' }).getAttribute('aria-current')).toBe('page');
    rerender(<MissionNav missionName="מסע 0412" view="join" onNavigate={vi.fn()} />);
    expect(screen.getByRole('link', { name: 'פרטי מסע' }).getAttribute('aria-current')).toBe('page');
  });

  it('collapses to icons: every link keeps its name and the toggle says what it does', () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <MissionNav
        missionName="מסע 0412"
        view="map"
        onNavigate={vi.fn()}
        collapsed={false}
        onToggleCollapsed={onToggle}
      />,
    );
    const collapse = screen.getByRole('button', { name: 'כיווץ התפריט' });
    expect(collapse.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(collapse);
    expect(onToggle).toHaveBeenCalledTimes(1);

    rerender(
      <MissionNav missionName="מסע 0412" view="map" onNavigate={vi.fn()} collapsed onToggleCollapsed={onToggle} />,
    );
    expect(screen.getByRole('button', { name: 'הרחבת התפריט' }).getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('link', { name: 'ציר זמן' })).toBeInTheDocument();
    expect(screen.getAllByRole('link').every((link) => link.getAttribute('aria-label'))).toBe(true);
    expect(screen.getByRole('navigation', { name: 'ניווט מסע' })).toHaveAttribute('data-collapsed', 'true');
  });
});
