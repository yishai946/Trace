import styles from './measureTotal.module.css';

interface MeasureTotalInput {
  /** The formatted length of the whole line. */
  length: string;
  onDelete: () => void;
  /** The map's container: the tooltip opens below the total when the container's top edge would cut it. */
  container?: () => HTMLElement | null;
}

/** Presses on the total are its own: the map under it must not pan, select or place a point. */
const MAP_EVENTS = ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick'];

function button(className: string, text: string): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.textContent = text;
  return element;
}

/**
 * The total at the end of a finished measuring line (an HTML map marker). Pressing it opens a small tooltip above it
 * with the delete action, so a stray press does not remove the line; Escape or a press outside closes the tooltip.
 * Near the top of the map the tooltip opens below the total instead.
 * `dispose` removes the listeners it adds to the page.
 */
export function createMeasureTotal({ length, onDelete, container }: MeasureTotalInput) {
  const element = document.createElement('div');
  element.className = styles.root ?? '';
  for (const type of MAP_EVENTS) element.addEventListener(type, (e) => e.stopPropagation());

  const tooltipId = `measure-delete-${crypto.randomUUID()}`;
  const total = button(styles.total ?? '', `סה״כ ${length}`);
  total.setAttribute('aria-label', `סה״כ ${length}, פתיחת מחיקה`);
  total.setAttribute('aria-expanded', 'false');
  total.setAttribute('aria-controls', tooltipId);

  const tooltip = document.createElement('div');
  tooltip.id = tooltipId;
  tooltip.className = styles.tooltip ?? '';
  tooltip.setAttribute('role', 'group');
  tooltip.setAttribute('aria-label', 'מד מרחק');
  const remove = button(styles.delete ?? '', 'מחק');
  remove.setAttribute('aria-label', 'מחק מד מרחק');
  remove.addEventListener('click', onDelete);
  tooltip.append(remove);

  const onOutsidePress = (e: Event) => {
    if (e.target instanceof Node && element.contains(e.target)) return;
    close(false);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    // This Escape is the tooltip's: the drawing tools leave a handled one alone.
    e.preventDefault();
    close(true);
  };
  const open = () => {
    tooltip.dataset.placement = 'top';
    element.prepend(tooltip);
    const top = container?.()?.getBoundingClientRect().top;
    if (top !== undefined && tooltip.getBoundingClientRect().top < top) tooltip.dataset.placement = 'bottom';
    total.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', onOutsidePress, true);
    document.addEventListener('keydown', onKeyDown, true);
    remove.focus();
  };
  function close(returnFocus: boolean) {
    tooltip.remove();
    total.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onOutsidePress, true);
    document.removeEventListener('keydown', onKeyDown, true);
    if (returnFocus) total.focus();
  }
  total.addEventListener('click', () => (tooltip.isConnected ? close(false) : open()));
  element.append(total);

  return {
    element,
    dispose: () => {
      document.removeEventListener('pointerdown', onOutsidePress, true);
      document.removeEventListener('keydown', onKeyDown, true);
    },
  };
}
