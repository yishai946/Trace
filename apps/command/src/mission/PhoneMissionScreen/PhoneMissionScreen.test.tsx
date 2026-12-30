import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PhoneMissionScreen } from '.';
import { arrivalsOf } from '../arrivals';
import {
  mission,
  participants,
  polygonA,
  polygonB,
  reportFinding,
  reportLocated,
  reports,
  sosActive,
  sosClosed,
} from '../fixtures';

const SCREENS = {
  polygons: <div>מסך אזורי החיפוש</div>,
  reports: <div>מסך הדיווחים</div>,
  sightings: <div>מסך התצפיות</div>,
  messages: <div>מסך ההודעות</div>,
  notifications: <div>מסך ההתראות</div>,
  details: <div>מסך פרטי המסע</div>,
  timeline: <div>מסך ציר הזמן</div>,
};

const renderMore: Parameters<typeof PhoneMissionScreen>[0]['renderMore'] = (rows) => (
  <div>
    מסך עוד
    {rows.map(({ label, onOpen }) => (
      <button key={label} onClick={onOpen}>
        {label}
      </button>
    ))}
  </div>
);

/** Opens a row of "עוד", which holds what has no room in the bar. */
function openFromMore(label: string) {
  fireEvent.click(screen.getByRole('button', { name: 'עוד' }));
  fireEvent.click(screen.getByRole('button', { name: label }));
}

type Props = Parameters<typeof PhoneMissionScreen>[0];

/** Holds which screen is showing, the way the console does. */
function Harness(props: Props) {
  const [view, setView] = useState<Parameters<Props['onScreenChange']>[0]>(props.screen);
  // The searchers are a view of the console that the phone shows as the sheet's tab over the map.
  return (
    <PhoneMissionScreen
      {...props}
      screen={view === 'searchers' ? 'map' : view}
      searchersRequested={view === 'searchers' || props.searchersRequested}
      onScreenChange={setView}
    />
  );
}

function renderScreen(props: Partial<Props> = {}) {
  const onJoinOpenChange = vi.fn();
  const onOpenReport = vi.fn();
  const onOpenSos = vi.fn();
  const view = render(
    <Harness
      mission={mission}
      missions={[mission]}
      connection={{ state: 'up', label: 'זמין', detail: 'מחובר לשרת. המפה מתעדכנת בזמן אמת.' }}
      onSelectMission={vi.fn()}
      onShowAll={vi.fn()}
      joinOpen={false}
      onJoinOpenChange={onJoinOpenChange}
      notice={null}
      participants={participants}
      participantsFailed={false}
      polygons={[polygonA, polygonB]}
      workspace={<div>המפה</div>}
      renderSearch={(close) => <button onClick={close}>בחר מקום</button>}
      screen="map"
      onScreenChange={vi.fn()}
      reports={reports}
      reportsFailed={false}
      onOpenReport={onOpenReport}
      sos={[sosClosed]}
      sosFailed={false}
      sosAlertFailed={false}
      onRetrySos={vi.fn()}
      onOpenSos={onOpenSos}
      screens={SCREENS}
      renderMore={renderMore}
      arrivals={{ banner: [], unseenReports: 2, unseenSightings: 0, onOpen: vi.fn(), onDismiss: vi.fn() }}
      {...props}
    />,
  );
  return { onJoinOpenChange, onOpenReport, onOpenSos, ...view };
}

const newReport = arrivalsOf({ reports: [reportFinding], sightings: [], seen: new Set() });

describe('PhoneMissionScreen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('moves the map controls down by the height the alerts really take', () => {
    let resize = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private report: ResizeObserverCallback) {}
        observe(target: Element) {
          resize = () => {
            const entry = { target, borderBoxSize: [{ blockSize: 180, inlineSize: 300 }] };
            act(() => this.report([entry as unknown as ResizeObserverEntry], this as unknown as ResizeObserver));
          };
        }
        disconnect() {}
      },
    );
    renderScreen({ sos: [sosActive] });
    resize();
    const stage = screen.getByText('המפה').parentElement;
    expect(stage?.style.getPropertyValue('--map-overlay-top')).toBe('calc(180px + var(--space-4))');
  });

  it('opens a searcher from the searchers tab of the sheet', () => {
    const onOpenSearcher = vi.fn();
    renderScreen({ onOpenSearcher });
    fireEvent.click(screen.getByRole('link', { name: 'מחפשים' }));
    fireEvent.click(screen.getByRole('button', { name: /דנה כהן/ }));
    expect(onOpenSearcher).toHaveBeenCalledWith(participants[0]!.id);
  });

  it('opens the search areas screen from the tab bar and marks it, and the board brings the map back', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('link', { name: 'אזורים' }));
    expect(screen.getByText('מסך אזורי החיפוש')).toBeInTheDocument();
    expect(screen.queryByText('המפה')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'אזורים' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByRole('link', { name: 'לוח' }));
    expect(screen.getByText('המפה')).toBeInTheDocument();
  });

  it('opens "עוד" from the bar, with no tab marked, and the board brings the map back', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'עוד' }));
    expect(screen.getByText('מסך עוד')).toBeInTheDocument();
    expect(screen.queryByText('המפה')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { current: 'page' })).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'לוח' }));
    expect(screen.getByText('המפה')).toBeInTheDocument();
  });

  it('shows the sheet’s searchers tab when the searchers are asked for, e.g. from a Timeline link', () => {
    renderScreen({ searchersRequested: true });
    expect(screen.getByRole('link', { name: 'מחפשים' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows the Timeline screen with its tab marked', () => {
    renderScreen({ screen: 'timeline' });
    expect(screen.getByText('מסך ציר הזמן')).toBeInTheDocument();
    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('ציר זמן');
  });

  it('opens the mission details from "עוד", with no tab marked, and the board brings the map back', () => {
    renderScreen();
    openFromMore('פרטי מסע');
    expect(screen.getByText('מסך פרטי המסע')).toBeInTheDocument();
    expect(screen.queryByText('המפה')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { current: 'page' })).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'לוח' }));
    expect(screen.getByText('המפה')).toBeInTheDocument();
  });

  it('shows the map, a compact bar, the sheet and the tab bar', () => {
    renderScreen();
    expect(screen.getByText('המפה')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /מסע: נועם אברהם, פעיל/ })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'זמין. מחובר לשרת. המפה מתעדכנת בזמן אמת.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'עוד' })).toBeInTheDocument();
    // The bar has no room for these on a phone (#805): they are rows of "עוד".
    expect(screen.queryByRole('button', { name: /קוד הצטרפות|חיפוש מקום|פרטי מסע/ })).not.toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'תצוגה' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'ניווט ראשי' })).toBeInTheDocument();
  });

  it('opens the searchers tab from the tab bar', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('link', { name: 'מחפשים' }));
    expect(screen.getByRole('tab', { name: 'מחפשים 2', selected: true })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'מחפשים' })).toHaveAttribute('aria-current', 'page');
  });

  it('follows a tab chosen in the sheet in the tab bar', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('tab', { name: 'מחפשים 2' }));
    expect(screen.getByRole('link', { name: 'מחפשים' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByRole('tab', { name: 'דיווחים 2' }));
    expect(screen.getByRole('link', { name: 'דיווחים, 2 חדשים' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'לוח' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText('מסך הדיווחים')).not.toBeInTheDocument();
  });

  it('expands the sheet on alerts from the board item after it was collapsed', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'הקטנת הגיליון' }));
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'לוח' }));
    expect(screen.getByRole('tab', { name: 'התראות', selected: true })).toBeInTheDocument();
  });

  it('opens the place search over the map from "עוד", and closes it without choosing a place', () => {
    const { onJoinOpenChange } = renderScreen({ joinOpen: true });
    openFromMore('חיפוש מקום');
    expect(screen.getByText('המפה')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'בחר מקום' })).toBeInTheDocument();
    expect(onJoinOpenChange).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByRole('button', { name: 'סגור חיפוש' }));
    expect(screen.queryByRole('button', { name: 'בחר מקום' })).not.toBeInTheDocument();
  });

  it('opens the join code over the map from "עוד", in place of the search', () => {
    const { onJoinOpenChange } = renderScreen();
    openFromMore('חיפוש מקום');
    openFromMore('קוד הצטרפות');
    expect(screen.getByText('המפה')).toBeInTheDocument();
    expect(onJoinOpenChange).toHaveBeenLastCalledWith(true);
    expect(screen.queryByRole('button', { name: 'בחר מקום' })).not.toBeInTheDocument();
  });

  it('closes the search once a place is chosen', () => {
    renderScreen();
    openFromMore('חיפוש מקום');
    fireEvent.click(screen.getByRole('button', { name: 'בחר מקום' }));
    expect(screen.queryByRole('button', { name: 'בחר מקום' })).not.toBeInTheDocument();
  });

  it('shows a notice as an alert', () => {
    renderScreen({ notice: 'המסע נוצר, אבל התמונה לא נשמרה.', reports: [reportFinding] });
    expect(screen.getByRole('alert')).toHaveTextContent('המסע נוצר, אבל התמונה לא נשמרה.');
  });

  it('PM1: the reports item shows the Reports screen in place of the map', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('link', { name: 'דיווחים, 2 חדשים' }));
    expect(screen.getByText('מסך הדיווחים')).toBeInTheDocument();
    expect(screen.queryByText('המפה')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'דיווחים, 2 חדשים' })).toHaveAttribute('aria-current', 'page');
  });

  it('PM2: from the Reports screen, the board and searchers items go back to the map', () => {
    renderScreen({ screen: 'reports' });
    fireEvent.click(screen.getByRole('link', { name: 'לוח' }));
    expect(screen.getByText('המפה')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'התראות', selected: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'דיווחים, 2 חדשים' }));
    fireEvent.click(screen.getByRole('link', { name: 'מחפשים' }));
    expect(screen.getByText('המפה')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'מחפשים 2', selected: true })).toBeInTheDocument();
  });

  it('PM3: shows the critical alert compact on the map, and not on the Reports screen', () => {
    const { onOpenReport, unmount } = renderScreen();
    const alert = screen.getByRole('alert', { name: 'התראה קריטית' });
    expect(alert).toHaveAttribute('data-compact');
    expect(alert.textContent).not.toContain('הדיווח אינו סוגר את המסע');
    fireEvent.click(within(alert).getByRole('button', { name: 'פתח' }));
    expect(onOpenReport).toHaveBeenCalledWith(reportLocated.id);
    unmount();

    renderScreen({ reports: [reportFinding] });
    expect(screen.queryByRole('alert', { name: 'התראה קריטית' })).not.toBeInTheDocument();
  });

  it('PM3: no alert on the Reports screen', () => {
    renderScreen({ screen: 'reports' });
    expect(screen.queryByRole('alert', { name: 'התראה קריטית' })).not.toBeInTheDocument();
  });

  it('PM11: warns compact about a searcher outside the polygon, opens them, and not on the Reports screen', () => {
    const [first] = participants as [(typeof participants)[number]];
    const outside = [
      {
        participantId: first.id,
        callsign: first.callsign,
        name: first.name,
        polygonName: polygonA.name,
        meters: 80,
        since: '2026-10-03T13:55:00.000Z',
      },
    ];
    const warnings = [
      {
        key: 'outside',
        title: 'מחפש מחוץ לפוליגון',
        participantId: first.id,
        callsign: first.callsign,
        name: first.name,
        message: 'מחוץ לאזור, 80 מ׳ מהגבול',
        since: null,
      },
    ];
    const onOpenSearcher = vi.fn();
    renderScreen({ outside, warnings, onOpenSearcher });
    const alert = screen.getByRole('alert', { name: 'אזהרה: מחפש מחוץ לפוליגון' });
    expect(within(alert).getByText(/80 מ׳ מהגבול/)).toBeInTheDocument();
    fireEvent.click(within(alert).getByRole('button', { name: 'פתח' }));
    expect(onOpenSearcher).toHaveBeenCalledWith(first.id);
    fireEvent.click(screen.getByRole('link', { name: 'דיווחים, 2 חדשים' }));
    expect(screen.queryByRole('alert', { name: 'אזהרה: מחפש מחוץ לפוליגון' })).toBeNull();
  });

  it('PM4: a row in the sheet opens its report', () => {
    const { onOpenReport } = renderScreen();
    fireEvent.click(screen.getByRole('tab', { name: 'דיווחים 2' }));
    fireEvent.click(screen.getByRole('link', { name: /כפפה אפורה ליד השביל/ }));
    expect(onOpenReport).toHaveBeenCalledWith(reportFinding.id);
  });

  it('PM5: a located report that arrives shows the alert', () => {
    const view = renderScreen({ reports: [reportFinding] });
    expect(screen.queryByRole('alert', { name: 'התראה קריטית' })).not.toBeInTheDocument();
    view.rerender(
      <Harness
        mission={mission}
        missions={[mission]}
        connection={{ state: 'up', label: 'זמין', detail: 'מחובר לשרת. המפה מתעדכנת בזמן אמת.' }}
        onSelectMission={vi.fn()}
        onShowAll={vi.fn()}
        joinOpen={false}
        onJoinOpenChange={vi.fn()}
        notice={null}
        participants={participants}
        participantsFailed={false}
        polygons={[polygonA, polygonB]}
        workspace={<div>המפה</div>}
        renderSearch={() => null}
        screen="map"
        onScreenChange={vi.fn()}
        reports={reports}
        reportsFailed={false}
        onOpenReport={vi.fn()}
        sos={[]}
        sosFailed={false}
        sosAlertFailed={false}
        onRetrySos={vi.fn()}
        onOpenSos={vi.fn()}
        screens={SCREENS}
        renderMore={renderMore}
      />,
    );
    expect(screen.getByRole('alert', { name: 'התראה קריטית' })).toBeInTheDocument();
  });

  it('keeps the Reports tab marked on the Sightings screen, which has no tab of its own', () => {
    renderScreen({ screen: 'sightings' });
    expect(screen.getByText('מסך התצפיות')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^דיווחים/ })).toHaveAttribute('aria-current', 'page');
  });

  it('PM6: shows no critical alert once the mission ended', () => {
    renderScreen({ mission: { ...mission, status: 'ended_stopped' } });
    expect(screen.queryByRole('alert', { name: 'התראה קריטית' })).not.toBeInTheDocument();
  });

  it('PM7: shows the SOS alert compact, above the critical report alert, and opens the SOS', () => {
    const { onOpenSos } = renderScreen({ sos: [sosActive] });
    const alerts = screen.getAllByRole('alert').map((a) => a.getAttribute('aria-label'));
    expect(alerts).toEqual(['התראת SOS', 'התראה קריטית']);
    const alert = screen.getByRole('alert', { name: 'התראת SOS' });
    expect(alert).toHaveAttribute('data-compact');
    fireEvent.click(within(alert).getByRole('button', { name: 'פתח' }));
    expect(onOpenSos).toHaveBeenCalledOnce();
  });

  it('PM8: the SOS alert stays in an ended mission, because safety continues', () => {
    renderScreen({ sos: [sosActive], mission: { ...mission, status: 'ended_located' } });
    expect(screen.getByRole('alert', { name: 'התראת SOS' })).toBeInTheDocument();
    expect(screen.queryByRole('alert', { name: 'התראה קריטית' })).not.toBeInTheDocument();
  });

  it('PM9: the Timeline item shows the Timeline screen in place of the map, with the active count, and has no alert', () => {
    renderScreen({ sos: [sosActive] });
    fireEvent.click(screen.getByRole('link', { name: 'ציר זמן, קריאת SOS פעילה אחת' }));
    expect(screen.getByText('מסך ציר הזמן')).toBeInTheDocument();
    expect(screen.queryByText('המפה')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert', { name: 'התראת SOS' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ציר זמן, קריאת SOS פעילה אחת' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByRole('link', { name: 'לוח' }));
    expect(screen.getByText('המפה')).toBeInTheDocument();
  });

  it('PM10: the Messages item shows the Messages screen in place of the map, with no alert', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('link', { name: 'הודעות' }));
    expect(screen.getByText('מסך ההודעות')).toBeInTheDocument();
    expect(screen.queryByText('המפה')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert', { name: 'התראה קריטית' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'הודעות' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByRole('link', { name: 'לוח' }));
    expect(screen.getByText('המפה')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /התראות/, selected: true })).toBeInTheDocument();
  });

  describe('SOS alert on every screen', () => {
    it('stays above the Reports and Messages screens while an SOS is active', () => {
      renderScreen({ sos: [sosActive], screen: 'reports' });
      expect(screen.getByRole('alert', { name: 'התראת SOS' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('link', { name: /הודעות/ }));
      expect(screen.getByRole('alert', { name: 'התראת SOS' })).toBeInTheDocument();
      expect(screen.getByText('מסך ההודעות')).toBeInTheDocument();
    });

    it('is not repeated on the Timeline screen, which pins it', () => {
      renderScreen({ sos: [sosActive], screen: 'timeline' });
      expect(screen.queryByRole('alert', { name: 'התראת SOS' })).toBeNull();
    });

    it('says the state is unknown when the SOS failed to load, on the map and on other screens', () => {
      const onRetrySos = vi.fn();
      const { unmount } = renderScreen({ sos: undefined, sosFailed: true, sosAlertFailed: true, onRetrySos });
      fireEvent.click(screen.getByRole('button', { name: 'נסה שוב' }));
      expect(onRetrySos).toHaveBeenCalledOnce();
      expect(screen.getByRole('link', { name: 'ציר זמן, המצב לא ידוע' })).toBeInTheDocument();
      unmount();
      renderScreen({ sos: undefined, sosFailed: true, sosAlertFailed: true, screen: 'messages' });
      expect(screen.getByRole('alert', { name: 'מצב SOS לא ידוע' })).toBeInTheDocument();
    });
  });

  it('shows no unknown SOS alert with no connection, and keeps the "?" on the tab', () => {
    const { unmount } = renderScreen({ sos: undefined, sosFailed: true });
    expect(screen.queryByRole('alert', { name: 'מצב SOS לא ידוע' })).toBeNull();
    expect(screen.getByRole('link', { name: 'ציר זמן, המצב לא ידוע' })).toBeInTheDocument();
    unmount();
    renderScreen({ sos: undefined, sosFailed: true, screen: 'messages' });
    expect(screen.queryByRole('alert', { name: 'מצב SOS לא ידוע' })).toBeNull();
  });

  it('keeps a known SOS on screen with no connection', () => {
    renderScreen({ sos: [sosActive], sosFailed: true });
    expect(screen.getByRole('alert', { name: 'התראת SOS' })).toBeInTheDocument();
  });

  describe('new reports and sightings on every screen', () => {
    const feed = { banner: newReport, unseenReports: 1, unseenSightings: 0, onOpen: vi.fn(), onDismiss: vi.fn() };

    it('shows the banner on the Messages and Timeline screens, and opens the arrival from it', () => {
      renderScreen({ arrivals: feed, screen: 'messages' });
      expect(screen.getByRole('alert', { name: /^חדש: דיווח/ })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'פתח' }));
      expect(feed.onOpen).toHaveBeenCalledWith(newReport[0]);
      fireEvent.click(screen.getByRole('link', { name: /ציר זמן/ }));
      expect(screen.getByRole('alert', { name: /^חדש: דיווח/ })).toBeInTheDocument();
    });

    it('does not announce what the Reports screen already lists', () => {
      renderScreen({ arrivals: feed, screen: 'reports' });
      expect(screen.queryByRole('alert', { name: /^חדש:/ })).toBeNull();
    });
  });

  describe('mission control (Cm13)', () => {
    const control = (over: { open?: boolean; canEnd?: boolean } = {}) => ({
      open: false,
      canEnd: true,
      ...over,
      onOpenChange: vi.fn(),
    });

    it('PM-C1: opens the mission control from the bar and closes the join code and the search', () => {
      const ctl = control();
      const { onJoinOpenChange } = renderScreen({ control: ctl });
      openFromMore('חיפוש מקום');
      expect(screen.getByRole('button', { name: 'בחר מקום' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'בקרת מסע', expanded: false }));
      expect(ctl.onOpenChange).toHaveBeenCalledWith(true);
      expect(onJoinOpenChange).toHaveBeenCalledWith(false);
      expect(screen.queryByRole('button', { name: 'בחר מקום' })).not.toBeInTheDocument();
    });

    it('PM-C2: closes the open mission control from the bar', () => {
      const ctl = control({ open: true });
      renderScreen({ control: ctl });
      fireEvent.click(screen.getByRole('button', { name: 'בקרת מסע', expanded: true }));
      expect(ctl.onOpenChange).toHaveBeenCalledWith(false);
    });

    it('PM-C3: opening the join code or the search closes the mission control', () => {
      const ctl = control({ open: true });
      renderScreen({ control: ctl });
      openFromMore('קוד הצטרפות');
      expect(ctl.onOpenChange).toHaveBeenLastCalledWith(false);
      ctl.onOpenChange.mockClear();
      openFromMore('חיפוש מקום');
      expect(ctl.onOpenChange).toHaveBeenLastCalledWith(false);
    });

    it('PM-C4: the critical alert opens the mission control to verify and end the mission', () => {
      const ctl = control();
      renderScreen({ control: ctl });
      const alert = screen.getByRole('alert', { name: 'התראה קריטית' });
      fireEvent.click(within(alert).getByRole('button', { name: 'אמת וסיים מסע…' }));
      expect(ctl.onOpenChange).toHaveBeenCalledWith(true);
    });

    it('PM-C5: no finish action on the alert when the mission cannot be ended now', () => {
      renderScreen({ control: control({ canEnd: false }) });
      const alert = screen.getByRole('alert', { name: 'התראה קריטית' });
      expect(within(alert).queryByRole('button', { name: 'אמת וסיים מסע…' })).not.toBeInTheDocument();
    });

    it('PM-C6: no mission control button without the control', () => {
      renderScreen();
      expect(screen.queryByRole('button', { name: 'בקרת מסע' })).not.toBeInTheDocument();
    });
  });

  describe('notifications', () => {
    const popup = {
      id: 'joined:1',
      missionId: mission.id,
      kind: 'joined' as const,
      severity: 'info' as const,
      title: 'מחפש הצטרף למסע',
      detail: '09 מיכל פרץ',
      occurredAt: '2026-10-03T13:58:10.000Z',
      target: { view: 'searchers' as const },
    };
    const notifications = (toasts: (typeof popup)[], unreadCount = toasts.length) => ({
      unreadCount,
      onOpenPage: vi.fn(),
      popups: { toasts, onOpen: vi.fn(), onDismiss: vi.fn(), onOpenPage: vi.fn() },
    });

    it('shows the bell in the top bar with the unread count, and it opens the notifications', () => {
      const n = notifications([], 2);
      renderScreen({ notifications: n });
      fireEvent.click(screen.getByRole('button', { name: 'התראות, 2 שלא נקראו' }));
      expect(n.onOpenPage).toHaveBeenCalledOnce();
    });

    it('shows no bell without notifications', () => {
      renderScreen();
      expect(screen.queryByRole('button', { name: /התראות/ })).not.toBeInTheDocument();
    });

    it('shows a popup over the map, and opens or closes it', () => {
      const n = notifications([popup]);
      renderScreen({ notifications: n });
      expect(screen.getByRole('status', { name: 'התראה חדשה' })).toHaveTextContent('מחפש הצטרף למסע');
      const toast = within(screen.getByRole('status', { name: 'התראה חדשה' }));
      fireEvent.click(toast.getByRole('button', { name: 'פתח' }));
      expect(n.popups.onOpen).toHaveBeenCalledWith(popup);
      fireEvent.click(toast.getByRole('button', { name: 'סגור התראה' }));
      expect(n.popups.onDismiss).toHaveBeenCalledWith('joined:1');
    });

    it('shows the notifications screen with no tab marked, and popups above other screens', () => {
      renderScreen({ screen: 'notifications', notifications: notifications([popup]) });
      expect(screen.getByText('מסך ההתראות')).toBeInTheDocument();
      expect(screen.getByRole('status', { name: 'התראה חדשה' })).toHaveTextContent('מחפש הצטרף למסע');
      for (const item of within(screen.getByRole('navigation', { name: 'ניווט ראשי' })).getAllByRole('link')) {
        expect(item).not.toHaveAttribute('aria-current');
      }
    });
  });
});
