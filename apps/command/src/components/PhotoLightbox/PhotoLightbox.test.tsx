import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PhotoLightbox } from '.';

const renderPhoto = () => render(<PhotoLightbox src="/api/photo?v=1" alt="תמונת הדיווח" />);

describe('PhotoLightbox', () => {
  it('shows the photo as a button that enlarges it, not as a link to a browser tab', () => {
    renderPhoto();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'תמונת הדיווח' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'תמונת הדיווח' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens the photo large in a dialog over the screen', () => {
    renderPhoto();
    fireEvent.click(screen.getByRole('button', { name: 'תמונת הדיווח' }));
    const dialog = screen.getByRole('dialog', { name: 'תמונת הדיווח' });
    expect(dialog.querySelector('img')).toHaveAttribute('src', '/api/photo?v=1');
  });

  it('closes with the close button and with Escape', () => {
    renderPhoto();
    fireEvent.click(screen.getByRole('button', { name: 'תמונת הדיווח' }));
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'תמונת הדיווח' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
