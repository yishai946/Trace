/** A click on the row itself, not on a control in it, nor one bubbling up from a menu or dialog (those render elsewhere). */
export function isRowClick(event: React.MouseEvent<HTMLElement>): boolean {
  const { target, currentTarget } = event;
  return (
    target instanceof Element &&
    currentTarget.contains(target) &&
    !target.closest('button, a, input, label, [role="menu"], [role="dialog"]')
  );
}
