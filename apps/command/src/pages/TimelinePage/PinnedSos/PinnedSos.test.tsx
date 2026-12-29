import { ltr } from '@trace/domain';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PinnedSos, type PinnedSosProps } from '.';
import { participants, sosActive, sosClosed, sosList } from '../../../mission/fixtures';

function renderPinned(props: Partial<PinnedSosProps> = {}) {
  const onClose = vi.fn();
  render(
    <PinnedSos
      sos={sosList}
      loadFailed={false}
      onRetry={vi.fn()}
      participants={participants}
      onClose={onClose}
      closingId={null}
      error={null}
      {...props}
    />,
  );
  return { onClose };
}

describe('PinnedSos', () => {
  it('shows the active SOS first with its sender, polygon, message, location and recipients', () => {
    renderPinned();
    const card = screen.getByRole('article', { name: 'SOS פעיל של דנה כהן' });
    expect(within(card).getByText('04')).toBeTruthy();
    expect(card.textContent).toContain('ואדי צפוני');
    expect(within(card).getByText('נפלתי, כאב ברגל')).toBeTruthy();
    expect(card.textContent).toContain('31.7733');
    expect(card.textContent).toContain(`דיוק ${ltr('±8')} מ׳`);
    expect(card.textContent).toContain('נשלחה למנהל ול-3 מחפשים');
    expect(within(card).getByText('16:58', { selector: 'time' })).toBeTruthy();
  });

  it('calls the sender with a tel link to their phone', () => {
    renderPinned();
    expect(screen.getByRole('link', { name: 'התקשר לדנה כהן' })).toHaveAttribute('href', 'tel:+972526114085');
  });

  it('shows no call link when the sender is not in the pool', () => {
    renderPinned({ participants: [] });
    expect(screen.queryByRole('link', { name: /התקשר/ })).toBeNull();
  });

  it('shows only the active SOS: the closed ones are rows of the list', () => {
    renderPinned({ sos: [sosActive, sosClosed] });
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });

  it('shows nothing when no SOS is active', () => {
    renderPinned({ sos: [sosClosed] });
    expect(screen.queryByRole('region', { name: 'SOS פעיל' })).toBeNull();
  });

  it('tells the commander who gets the closing update', () => {
    renderPinned();
    fireEvent.click(screen.getByRole('button', { name: 'סגור SOS…' }));
    const dialog = screen.getByRole('dialog', { name: 'אישור סגירת SOS של דנה כהן' });
    expect(dialog.textContent).toContain('דנה כהן ו-3 מחפשים בפוליגון ואדי צפוני יקבלו עדכון');
  });

  it('names only the sender when the SOS went to nobody else', () => {
    renderPinned({ sos: [{ ...sosActive, recipientCount: 0 }] });
    fireEvent.click(screen.getByRole('button', { name: 'סגור SOS…' }));
    expect(screen.getByRole('dialog').textContent).toContain('דנה כהן יקבל עדכון סגירה.');
  });

  it('closes the SOS only after the commander confirms', () => {
    const { onClose } = renderPinned();
    fireEvent.click(screen.getByRole('button', { name: 'סגור SOS…' }));
    expect(onClose).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog', { name: 'אישור סגירת SOS של דנה כהן' });
    expect(dialog.textContent).toContain('לסגור את ה-SOS של דנה כהן?');
    fireEvent.click(within(dialog).getByRole('button', { name: 'סגור SOS' }));
    expect(onClose).toHaveBeenCalledWith(sosActive.id);
  });

  it('does not close when the commander cancels', () => {
    const { onClose } = renderPinned();
    fireEvent.click(screen.getByRole('button', { name: 'סגור SOS…' }));
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('shows the close as pending and blocks it', () => {
    renderPinned({ closingId: sosActive.id });
    expect(screen.getByRole('button', { name: 'סוגר…' })).toBeDisabled();
  });

  it('blocks closing without a connection', () => {
    renderPinned({ onClose: undefined });
    expect(screen.getByRole('button', { name: 'סגור SOS…' })).toBeDisabled();
  });

  it('shows the failure to close', () => {
    renderPinned({ error: 'אין חיבור לשרת. ה-SOS לא נסגר.' });
    expect(screen.getByRole('alert').textContent).toContain('אין חיבור לשרת');
  });

  it('says when the SOS are loading or could not be loaded, with a retry', () => {
    const onRetry = vi.fn();
    const props = { sos: undefined, onRetry, participants: [], closingId: null, error: null };
    const { rerender } = render(<PinnedSos {...props} loadFailed={false} />);
    expect(screen.getByText('טוען קריאות SOS…')).toBeTruthy();
    rerender(<PinnedSos {...props} loadFailed />);
    expect(screen.getByRole('alert').textContent).toContain('לא ניתן לטעון את קריאות ה-SOS');
    fireEvent.click(screen.getByRole('button', { name: 'נסה שוב' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('says the state is unknown when a reload fails over SOS that were all closed', () => {
    renderPinned({ sos: [sosClosed], loadFailed: true });
    expect(screen.getByRole('alert').textContent).toContain('לא ניתן לטעון את קריאות ה-SOS');
  });

  it('counts several active SOS above the cards', () => {
    renderPinned({ sos: [sosActive, { ...sosActive, id: sosClosed.id }] });
    expect(screen.getByText('2 קריאות SOS פעילות')).toBeInTheDocument();
  });
});
