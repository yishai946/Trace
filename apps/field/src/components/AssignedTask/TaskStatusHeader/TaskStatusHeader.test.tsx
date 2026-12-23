import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TaskStatusHeader } from '.';
import { TestProviders } from '../../../test/providers';
import { taskState } from '../taskState';

const show = (status: string | null, missionPaused = false) =>
  render(
    <TaskStatusHeader
      state={taskState(status, 'ואדי')}
      status={status}
      missionPaused={missionPaused}
      meta="3 מחפשים בפוליגון"
    />,
    {
      wrapper: TestProviders,
    },
  );

describe('TaskStatusHeader', () => {
  it('says where the searcher is in the flow, what is happening now and what comes next', () => {
    show('searching');
    expect(screen.getByLabelText('שלב 3 מתוך 4, חיפוש')).toBeInTheDocument();
    expect(screen.getByText('המסלול שלך נרשם והמנהל רואה אותך על המפה.')).toBeInTheDocument();
    expect(screen.getByText('מצאתם משהו? אפשר לדווח. צריך הפסקה? אפשר להשהות.')).toBeInTheDocument();
    expect(screen.getByText('3 מחפשים בפוליגון')).toBeInTheDocument();
  });

  it('does not say the commander sees the searcher on the map while the phone has no connection', () => {
    render(
      <TaskStatusHeader
        state={taskState('searching', 'ואדי', { offline: true })}
        status="searching"
        missionPaused={false}
        meta={null}
      />,
      { wrapper: TestProviders },
    );
    expect(screen.queryByText(/המנהל רואה אותך/)).toBeNull();
    expect(screen.getByText(/המנהל רואה את המיקום האחרון/)).toBeInTheDocument();
  });

  it('says the route is not recorded when the GPS is lost, whatever the connection', () => {
    render(
      <TaskStatusHeader
        state={taskState('searching', 'ואדי', { offline: true, gpsLost: true })}
        status="searching"
        missionPaused={false}
        meta={null}
      />,
      { wrapper: TestProviders },
    );
    expect(screen.getByText(/המסלול לא נרשם/)).toBeInTheDocument();
    expect(screen.queryByText(/יישלח כשהחיבור יחזור/)).toBeNull();
  });

  it('says a personal pause and that tracking is off', () => {
    show('paused');
    expect(screen.getByLabelText('שלב 3 מתוך 4, חיפוש')).toBeInTheDocument();
    expect(screen.getByText('החיפוש מושהה. מעקב המיקום כבוי עד לחידוש החיפוש.')).toBeInTheDocument();
  });

  it('puts an assigned searcher at the preparation step', () => {
    show('ready');
    expect(screen.getByLabelText('שלב 2 מתוך 4, הכנה')).toBeInTheDocument();
    expect(screen.getByText(/התחל חיפוש/)).toBeInTheDocument();
  });

  it('says the mission is paused instead of the personal state, with no now and next lines', () => {
    show('searching', true);
    expect(screen.getByText('המסע מושהה')).toBeInTheDocument();
    expect(screen.queryByText('עכשיו')).not.toBeInTheDocument();
  });

  it('leaves the words of a finished search to its screen', () => {
    show('finished');
    expect(screen.getByLabelText('שלב 4 מתוך 4, סיום')).toBeInTheDocument();
    expect(screen.queryByText(/עכשיו/)).not.toBeInTheDocument();
  });
});
