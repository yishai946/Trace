import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChoiceList } from '.';
import { TestProviders } from '../../test/providers';

const options = [
  { value: 'a', label: 'אלף' },
  { value: 'b', label: 'בית' },
] as const;

describe('ChoiceList', () => {
  it('ticks several choices as checkboxes and unticks one', () => {
    const onChange = vi.fn();
    render(<ChoiceList label="מיומנויות" options={options} selected={['a']} onChange={onChange} />, {
      wrapper: TestProviders,
    });
    expect(screen.getByRole('group', { name: 'מיומנויות' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'אלף' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'בית' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'בית' }));
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b']);
    fireEvent.click(screen.getByRole('checkbox', { name: 'אלף' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('picks one choice as radios, with "not given" to clear it', () => {
    const onChange = vi.fn();
    render(<ChoiceList single label="כושר" options={options} selected={['b']} onChange={onChange} />, {
      wrapper: TestProviders,
    });
    expect(screen.getByRole('radiogroup', { name: 'כושר' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'בית' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'לא צוין' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'אלף' }));
    expect(onChange).toHaveBeenLastCalledWith(['a']);
    fireEvent.click(screen.getByRole('radio', { name: 'לא צוין' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });
});
