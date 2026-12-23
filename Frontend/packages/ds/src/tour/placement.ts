export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const EDGE = 16;
const GAP = 14;
const INSET = 10;

/**
 * Where the step card goes beside its spot (B-512): under it when there's room, else over it, else kept on screen; its
 * start edge just inside the spot's, or its end edge on the spot's when that would run off the screen. Right to left
 * mirrors it.
 */
export function placeCard(
  spot: Box,
  card: { width: number; height: number },
  view: { width: number; height: number },
  rtl = false,
  obstacles: readonly Box[] = []
): { top: number; left: number } {
  const right = spot.left + spot.width;
  const bottom = spot.top + spot.height;
  const maxLeft = Math.max(EDGE, view.width - EDGE - card.width);

  let left = rtl ? right - INSET - card.width : spot.left + INSET;
  if (!rtl && left > maxLeft) left = right - card.width;
  if (rtl && left < EDGE) left = spot.left;
  left = Math.min(Math.max(left, EDGE), maxLeft);

  let top: number;
  if (bottom + GAP + card.height <= view.height - EDGE) top = bottom + GAP;
  else if (spot.top - GAP - card.height >= EDGE)
    top = spot.top - GAP - card.height;
  else top = view.height - EDGE - card.height;
  top = Math.max(EDGE, top);

  const preferred = { top, left };
  if (!obstacles.length) return preferred;

  const clearance = 8;
  const maxTop = Math.max(EDGE, view.height - EDGE - card.height);
  const columns = [left, EDGE, maxLeft];
  const rows = [top, EDGE, maxTop];
  for (const box of obstacles) {
    columns.push(box.left - card.width - clearance, box.left + box.width + clearance);
    rows.push(box.top - card.height - clearance, box.top + box.height + clearance);
  }

  let best = preferred;
  let distance = Infinity;
  for (const x of columns) {
    if (x < EDGE || x > maxLeft) continue;
    for (const y of rows) {
      if (y < EDGE || y > maxTop) continue;
      const offset = Math.hypot(x - left, y - top);
      if (offset >= distance) continue;
      const overlaps = obstacles.some((box) =>
        x < box.left + box.width + clearance && x + card.width + clearance > box.left &&
        y < box.top + box.height + clearance && y + card.height + clearance > box.top
      );
      if (!overlaps) {
        best = { top: y, left: x };
        distance = offset;
      }
    }
  }
  return best;
}
