// The way the dot travels. The line it follows is drawn in RunTrack with borders, so the turn
// here has the same radius and the same distance from the edges as the one there.

interface Point {
  readonly x: number;
  readonly y: number;
}

const TURN_RADIUS = 16;
/** The line is 2px wide and touches the edge of the track, so its middle is 1px in. */
const HALF_LINE = 1;

interface Trip {
  readonly from: Point;
  readonly to: Point;
  /** The width of the track. */
  readonly width: number;
  /** Where the line runs back from the end of one row to the start of the next. */
  readonly turnY: number;
}

function toward(from: Point, to: Point): Point {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const step = length === 0 ? 0 : Math.min(TURN_RADIUS, length / 2) / length;
  return { x: from.x + (to.x - from.x) * step, y: from.y + (to.y - from.y) * step };
}

/** Replaces a square corner with three points on its arc. */
function round(
  corner: Point,
  { before, after }: { before: Point; after: Point },
): readonly Point[] {
  const start = toward(corner, before);
  const end = toward(corner, after);
  const middle = {
    x: corner.x * 0.42 + (start.x + end.x) * 0.29,
    y: corner.y * 0.42 + (start.y + end.y) * 0.29,
  };
  return [start, middle, end];
}

/** Points from one station to the next: straight, or around the edge when the row changes. */
export function runPath({ from, to, width, turnY }: Trip): readonly Point[] {
  const sameLine = Math.abs(from.x - to.x) < 1 || Math.abs(from.y - to.y) < 1;
  if (sameLine) return [from, to];
  const right = width - HALF_LINE;
  const corners = [
    { x: right, y: from.y },
    { x: right, y: turnY },
    { x: HALF_LINE, y: turnY },
    { x: HALF_LINE, y: to.y },
  ];
  const rounded = corners.flatMap((corner, i) =>
    round(corner, { before: corners[i - 1] ?? from, after: corners[i + 1] ?? to }),
  );
  return [from, ...rounded, to];
}

export function translate({ x, y }: Point): string {
  return `translate(${x}px, ${y}px)`;
}

interface DotFrame extends Keyframe {
  readonly transform: string;
  readonly offset: number;
}

/** Spaces the points by distance, so the dot does not rush the long stretch. */
export function toKeyframes(points: readonly Point[]): DotFrame[] {
  let travelled = 0;
  const at = points.map((point, i) => {
    const last = points[i - 1] ?? point;
    travelled += Math.hypot(point.x - last.x, point.y - last.y);
    return travelled;
  });
  return points.map((point, i) => ({
    transform: translate(point),
    offset: travelled === 0 ? i / Math.max(1, points.length - 1) : (at[i] ?? 0) / travelled,
  }));
}
