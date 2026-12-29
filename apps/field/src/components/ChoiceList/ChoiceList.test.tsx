import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChoiceList } from '.';
import { TestProviders } from '../../test/providers';

const options = [
  { value: 'a', label: 'אלף' },
  { value: 'b', label: 'בית' },
] as const;

describe('ChoiceList', () => {
  it('shows every choice as a checkbox chip, and ticks and unticks them', () => {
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
});
