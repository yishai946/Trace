/** Stands in a virtual `<ul>` for the items that are not drawn, so the scrollbar measures the whole list. */
export function SpacerItem({ height }: { height: number }) {
  if (height <= 0) return null;
  return <li aria-hidden="true" style={{ height }} />;
}
