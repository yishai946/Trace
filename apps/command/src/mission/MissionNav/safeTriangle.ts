export interface Point {
  x: number;
  y: number;
}

/** The parts of a `DOMRect` the triangle needs. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** A little room above and below the submenu, so a path that grazes its corner still counts. */
const SLACK = 8;

const side = (p: Point, a: Point, b: Point) => (p.x - b.x) * (a.y - b.y) - (a.x - b.x) * (p.y - b.y);

/**
 * The "safe triangle" of a hover submenu: whether `point` lies between `apex`, where the pointer left the row, and the
 * edge of the submenu that faces it. A pointer in it is on its way to the submenu, whatever rows it crosses.
 */
export function headingTo(point: Point, apex: Point, box: Box): boolean {
  const x = apex.x > (box.left + box.right) / 2 ? box.right : box.left;
  const top = { x, y: box.top - SLACK };
  const bottom = { x, y: box.bottom + SLACK };
  const sides = [side(point, apex, top), side(point, top, bottom), side(point, bottom, apex)];
  return !(sides.some((s) => s < 0) && sides.some((s) => s > 0));
}
