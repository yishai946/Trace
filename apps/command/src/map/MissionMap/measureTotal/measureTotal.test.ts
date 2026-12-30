// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMeasureTotal } from './index';

// Read as text: Vitest does not load the CSS of a CSS module.
const styles = readFileSync(join(import.meta.dirname, 'measureTotal.module.css'), 'utf8');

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

describe('createMeasureTotal styles', () => {
  it('leaves the position of the marker element to the map', () => {
    const root = /\.root \{([^}]*)\}/.exec(styles)?.[1];
    expect(root).toBeDefined();
    expect(root).not.toMatch(/position/);
  });

  it('gives the total and the delete action a full touch target for a finger', () => {
    const coarse = styles.slice(styles.indexOf('@media (pointer: coarse)'));
    expect(coarse).toMatch(/\.total,\s*\.delete \{\s*min-height: var\(--touch-target\);/);
  });
});

describe('createMeasureTotal placement', () => {
  const rect = (top: number) =>
    ({ top, bottom: top + 30, left: 0, right: 60, width: 60, height: 30, x: 0, y: top }) as DOMRect;

  function openWithin(mapTop: number, tooltipTop: number) {
    const map = document.createElement('div');
    map.getBoundingClientRect = () => rect(mapTop);
    const total = createMeasureTotal({ length: '300 מ׳', onDelete: () => {}, container: () => map });
    map.append(total.element);
    document.body.append(map);
    const tooltip = () => total.element.querySelector('[role="group"]');
    total.element.querySelector('button')?.click();
    const shown = tooltip();
    if (shown instanceof HTMLElement) shown.getBoundingClientRect = () => rect(tooltipTop);
    // The placement is measured once the tooltip is in the page: close and open again to measure with the mock.
    total.element.querySelector('button')?.click();
    total.element.querySelector('button')?.click();
    return tooltip();
  }

  it('opens above the total when there is room', () => {
    expect(openWithin(0, 40)?.getAttribute('data-placement')).toBe('top');
  });

  it('opens below the total when the top of the map would cut it', () => {
    expect(openWithin(100, 80)?.getAttribute('data-placement')).toBe('bottom');
  });
});
