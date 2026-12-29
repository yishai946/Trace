import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinishActivityControls } from '.';
import { assigned } from '../../reports/fixtures';
import { useUndeliveredSos } from '../../sos/useUndeliveredSos';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const fix = vi.hoisted(() => ({ current: { state: 'locating', fix: null } as unknown }));
vi.mock('../../location/useCurrentFix', () => ({ useCurrentFix: () => fix.current }));
const push = vi.hoisted(() => vi.fn());
vi.mock('expo-router', () => ({ useRouter: () => ({ push }), usePathname: () => '/more' }));
vi.mock('../SosButton', () => ({ SosButton: () => null }));

const RALLY: [number, number] = [35.13, 31.78];
const at = (position: [number, number]) => ({ state: 'ready', fix: { position, accuracy: 5, at: 0 } });
const renderControls = (props: Partial<Parameters<typeof FinishActivityControls>[0]> = {}) =>
  render(
    <TestProviders>
      <FinishActivityControls rallyPoint={RALLY} pending={false} error={null} {...props} />
    </TestProviders>,
  );
const open = () => fireEvent.click(screen.getByRole('button', { name: 'סיימתי פעילות…' }));

beforeEach(() => {
  fix.current = at(RALLY);
});

describe('FinishActivityControls (UC-F15)', () => {
  it('asks to confirm, says what ending means, and finishes only after the confirmation', () => {
    const onFinish = vi.fn();
    renderControls({ onFinish });
    open();
    expect(onFinish).not.toHaveBeenCalled();
    expect(screen.getByText(/מעקב המיקום ייפסק/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'סיים פעילות' }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('warns without blocking when the searcher is far from the נקודת הכינוס', () => {
    fix.current = at([35.14, 31.78]);
    const onFinish = vi.fn();
    renderControls({ onFinish });
    open();
    expect(screen.getByText(/אתה 9\d0 מ׳ מנקודת הכינוס/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'סיים פעילות' }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('does not warn near the נקודת הכינוס', () => {
    renderControls({ onFinish: () => {} });
    open();
    expect(screen.queryByText(/מנקודת הכינוס\./)).not.toBeInTheDocument();
  });

  it('recommends the נקודת הכינוס, never blocks, when the position is unknown', () => {
    fix.current = { state: 'unavailable', fix: null };
    const onFinish = vi.fn();
    renderControls({ onFinish });
    open();
    expect(screen.getByText(/לא הצלחנו לקבוע את מיקומך/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'סיים פעילות' }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('does not wait for the position: the confirmation works while it is still being taken', () => {
    fix.current = { state: 'locating', fix: null };
    const onFinish = vi.fn();
    renderControls({ onFinish });
    open();
    expect(screen.getByRole('button', { name: 'סיים פעילות' })).toBeEnabled();
  });

  it('goes back with the back button too', () => {
    renderControls({ onFinish: () => {} });
    open();
    fireEvent.click(screen.getByRole('button', { name: 'חזרה' }));
    expect(screen.getByRole('button', { name: 'סיימתי פעילות…' })).toBeInTheDocument();
  });

  // The dialog covers the SOS screen, so it closes before that one opens (#1209).
  it('closes when the bar about an SOS that was not delivered is pressed', () => {
    useSession.setState({ participation: assigned });
    useUndeliveredSos.setState({ key: assigned.id, failure: 'offline' });
    renderControls({ onFinish: () => {} });
    open();
    fireEvent.click(screen.getByRole('link', { name: /ה-SOS לא נמסר/ }));
    expect(push).toHaveBeenCalledWith('/sos', { dangerouslySingular: true });
    expect(screen.queryByRole('dialog', { name: 'סיום פעילות' })).toBeNull();
    useUndeliveredSos.setState(useUndeliveredSos.getInitialState());
  });

  it('leads to the mission with "חזרה למסע" only', () => {
    const onBackToMission = vi.fn();
    renderControls({ onFinish: () => {}, onBackToMission });
    open();
    fireEvent.click(screen.getByRole('button', { name: 'חזרה' }));
    expect(onBackToMission).not.toHaveBeenCalled();
    open();
    fireEvent.click(screen.getByRole('button', { name: 'חזרה למסע' }));
    expect(onBackToMission).toHaveBeenCalledTimes(1);
  });

  it('goes back without finishing on cancel', () => {
    const onFinish = vi.fn();
    renderControls({ onFinish });
    open();
    fireEvent.click(screen.getByRole('button', { name: 'חזרה למסע' }));
    expect(screen.getByRole('button', { name: 'סיימתי פעילות…' })).toBeInTheDocument();
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('shows the confirmation in a dialog of its own, so its buttons are never below the fold', () => {
    renderControls({ onFinish: () => {} });
    open();
    const dialog = document.querySelector('[aria-modal="true"]');
    expect(dialog).not.toBeNull();
    expect(dialog).toContainElement(screen.getByRole('button', { name: 'חזרה למסע' }));
  });

  it('shows why it failed inside the dialog, which covers the screen behind it', () => {
    renderControls({ onFinish: () => {}, error: 'אין חיבור לשרת.' });
    open();
    expect(document.querySelector('[aria-modal="true"]')).toContainElement(screen.getByText('אין חיבור לשרת.'));
  });

  it('blocks a second tap while it is on its way and shows why it failed', () => {
    renderControls({ onFinish: () => {}, pending: true, error: 'אין חיבור לשרת.' });
    open();
    expect(screen.getByRole('button', { name: 'סיים פעילות' })).toBeDisabled();
    expect(screen.getByText('אין חיבור לשרת.')).toBeInTheDocument();
  });
});
