import { fireEvent, render, screen } from '@testing-library/react';
import { Button, DialogTrigger } from 'react-aria-components';
import { describe, expect, it, vi } from 'vitest';
import { ModalDialog } from '.';

const escape = () => fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

describe('ModalDialog', () => {
  it('is named by its title and closes by Escape', () => {
    const onClose = vi.fn();
    render(
      <ModalDialog isOpen title="החלפת מנהל" onClose={onClose}>
        תוכן
      </ModalDialog>,
    );
    expect(screen.getByRole('dialog', { name: 'החלפת מנהל' })).toHaveTextContent('תוכן');
    escape();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('can be an alert that only its own buttons close', () => {
    render(
      <ModalDialog isOpen label="SOS חדש" role="alertdialog" layer="alert" isDismissable={false} keepOnEscape>
        תוכן
      </ModalDialog>,
    );
    const dialog = screen.getByRole('alertdialog', { name: 'SOS חדש' });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(dialog).toBeInTheDocument();
  });

  it('opens from a trigger and gives its content the way to close it', () => {
    render(
      <DialogTrigger>
        <Button>פתח</Button>
        <ModalDialog label="חלון">{(close) => <Button onPress={close}>סגור</Button>}</ModalDialog>
      </DialogTrigger>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'פתח' }));
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
