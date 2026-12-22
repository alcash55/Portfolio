import { NODE_H, NODE_W, type Drawn, type Point, type PlacedNode } from './diagramTypes';

const BADGE_R = 11;
/** Candidate spots along an edge for its number badge, best first. */
const BADGE_SPOTS = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.2, 0.8, 0.14, 0.86] as const;
const BADGE_GAP = 6;
const NODE_CLEARANCE = 4;
const HEAD_CLEARANCE = 16;
const EXIT_BADGE_DX = 24;
const EXIT_BADGE_DY = -18;

/** What a badge has to stay clear of. */
interface Crowd {
  /** The edge the badge belongs to. */
  readonly self: Drawn;
  readonly placed: readonly Point[];
  readonly nodes: readonly PlacedNode[];
  readonly drawn: readonly Drawn[];
}

function pointOn(curve: Drawn['curve'], t: number): Point {
  const { a, b, c1, c2 } = curve;
  if (!c1 || !c2) return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
    y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
  };
}

function distanceToBadge(c: Point, placed: readonly Point[]): number | null {
  for (const p of placed) {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < 2 * BADGE_R + BADGE_GAP) return d;
  }
  return null;
}

function distanceToNode(c: Point, nodes: readonly PlacedNode[]): number | null {
  for (const n of nodes) {
    const dx = Math.max(n.x - c.x, 0, c.x - (n.x + NODE_W));
    const dy = Math.max(n.y - c.y, 0, c.y - (n.y + NODE_H));
    const d = Math.hypot(dx, dy);
    if (d < BADGE_R + NODE_CLEARANCE) return d;
  }
  return null;
}

function touchesArrowhead(c: Point, drawn: readonly Drawn[]): boolean {
  return drawn.some(
    (o) =>
      o.edge.kind === 'link' &&
      Math.hypot(c.x - o.curve.b.x, c.y - o.curve.b.y) < BADGE_R + HEAD_CLEARANCE,
  );
}

/** Null when the spot is clear, otherwise how far the nearest thing is (smaller is worse). */
function crowding(c: Point, crowd: Crowd): number | null {
  const badge = distanceToBadge(c, crowd.placed);
  if (badge !== null) return badge;
  const node = distanceToNode(c, crowd.nodes);
  if (node !== null) return node;
  if (touchesArrowhead(c, crowd.drawn)) return 0;
  const g = crowd.self;
  if (g.edge.kind === 'exit' && c.x > g.curve.b.x - BADGE_R) return 0;
  return null;
}

function spotFor(g: Drawn, t: number): Point {
  return g.edge.kind === 'exit'
    ? { x: g.curve.a.x + EXIT_BADGE_DX, y: g.curve.a.y + EXIT_BADGE_DY }
    : pointOn(g.curve, t);
}

/** The first clear spot along the edge, or the least crowded one when none is clear. */
function bestSpot(crowd: Crowd): Point | null {
  const g = crowd.self;
  let best: Point | null = null;
  let bestScore = -1;
  for (const t of BADGE_SPOTS) {
    const c = spotFor(g, t);
    const score = crowding(c, crowd);
    if (score === null) return c;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

/** Pass two of the layout: places each number badge where it clears the others, the nodes and the arrowheads. */
export function placeBadges(
  drawn: readonly Drawn[],
  nodes: readonly PlacedNode[],
): Map<Drawn, Point> {
  const placed: Point[] = [];
  const badges = new Map<Drawn, Point>();
  for (const g of drawn) {
    if (g.number === null) continue;
    const best = bestSpot({ self: g, placed, nodes, drawn });
    if (best) {
      badges.set(g, best);
      placed.push(best);
    }
  }
  return badges;
}
