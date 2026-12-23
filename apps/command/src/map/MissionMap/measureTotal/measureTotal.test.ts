// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMeasureTotal } from './index';

function setup() {
  const onDelete = vi.fn();
  const total = createMeasureTotal({ length: '1.25 ק״מ', onDelete });
  document.body.append(total.element);
  const button = (name: RegExp) =>
    [...total.element.querySelectorAll('button')].find((b) =>
      name.test(b.getAttribute('aria-label') ?? b.textContent ?? ''),
    );
  const totalButton = () => button(/סה״כ/);
  const deleteButton = () => button(/^מחק/);
  return { total, onDelete, totalButton, deleteButton };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('createMeasureTotal', () => {
  it('shows the total without a delete action until it is pressed', () => {
    const { totalButton, deleteButton } = setup();
    expect(totalButton()?.textContent).toBe('סה״כ 1.25 ק״מ');
    expect(totalButton()?.getAttribute('aria-expanded')).toBe('false');
    expect(deleteButton()).toBeUndefined();
  });

  it('opens a tooltip with a delete action above the total, without deleting', () => {
    const { totalButton, deleteButton, onDelete } = setup();
    totalButton()?.click();
    expect(onDelete).not.toHaveBeenCalled();
    expect(totalButton()?.getAttribute('aria-expanded')).toBe('true');
    expect(deleteButton()?.textContent).toBe('מחק');
    expect(document.activeElement).toBe(deleteButton());
  });

  it('deletes the measurement from the tooltip', () => {
    const { totalButton, deleteButton, onDelete } = setup();
    totalButton()?.click();
    deleteButton()?.click();
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it('closes on Escape without deleting, and gives the focus back to the total', () => {
    const { totalButton, deleteButton, onDelete } = setup();
    totalButton()?.click();
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(deleteButton()).toBeUndefined();
    expect(totalButton()?.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(totalButton());
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('keeps an Escape it closed from the drawing tools', () => {
    const { totalButton } = setup();
    totalButton()?.click();
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.activeElement?.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
  });

  it('closes on a press outside it without deleting', () => {
    const { totalButton, deleteButton, onDelete } = setup();
    totalButton()?.click();
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(deleteButton()).toBeUndefined();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('stays open on a press inside it', () => {
    const { totalButton, deleteButton } = setup();
    totalButton()?.click();
    deleteButton()?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(deleteButton()).toBeDefined();
  });

  it('toggles closed on a second press of the total', () => {
    const { totalButton, deleteButton } = setup();
    totalButton()?.click();
    totalButton()?.click();
    expect(deleteButton()).toBeUndefined();
  });

  it('keeps presses on it from reaching the map under it', () => {
    const { total, totalButton } = setup();
    const container = document.createElement('div');
    container.append(total.element);
    document.body.append(container);
    const onMapClick = vi.fn();
    container.addEventListener('click', onMapClick);
    container.addEventListener('pointerdown', onMapClick);
    totalButton()?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    totalButton()?.click();
    expect(onMapClick).not.toHaveBeenCalled();
  });

  it('stops listening to the page once disposed', () => {
    const { total, totalButton, deleteButton } = setup();
    totalButton()?.click();
    total.dispose();
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(deleteButton()).toBeDefined();
  });
});
