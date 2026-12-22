import type { DiagramEdge, Side } from '~/content/projects';
import { NODE_H, NODE_W, type Curve, type PlacedNode, type Point } from './diagramTypes';

const STUB_LEN = 70;
const STUB_LABEL_ROOM = 110;
const HEAD_LEN = 10;
const HEAD_HALF = 6;
const MIN_REACH = 20;
const OPPOSITE_REACH_SHARE = 0.5;
const SAME_SIDE_REACH = 48;
const CORNER_REACH = 40;
/** How far a loop bulges past its anchors, as a share of the control reach. */
const LOOP_BULGE = 0.75;

interface Vec {
  readonly dx: number;
  readonly dy: number;
}

const DIR: Readonly<Record<Side, Vec>> = {
  r: { dx: 1, dy: 0 },
  l: { dx: -1, dy: 0 },
  t: { dx: 0, dy: -1 },
  b: { dx: 0, dy: 1 },
};

/** Where an edge meets a node: a side, and how far along it (0 to 1, the middle by default). */
interface Port {
  readonly side: Side;
  readonly at: number | undefined;
}

function anchor(node: PlacedNode, { side, at }: Port): Point {
  const o = at ?? 0.5;
  switch (side) {
    case 'r':
      return { x: node.x + NODE_W, y: node.y + NODE_H * o };
    case 'l':
      return { x: node.x, y: node.y + NODE_H * o };
    case 't':
      return { x: node.x + NODE_W * o, y: node.y };
    case 'b':
      return { x: node.x + NODE_W * o, y: node.y + NODE_H };
    default: {
      const never: never = side;
      return never;
    }
  }
}

/** One edge's geometry, and how far it pushes the canvas past the nodes. Zero means no push. */
export interface EdgeGeometry {
  readonly curve: Curve;
  readonly path: string;
  readonly head: string;
  readonly reachX: number;
  readonly reachY: number;
}

function exitGeometry(from: Point): EdgeGeometry {
  const b = { x: from.x + STUB_LEN, y: from.y };
  return {
    curve: { a: from, b, c1: null, c2: null },
    path: `M${from.x} ${from.y}L${b.x} ${b.y}`,
    head: `M${b.x - HEAD_LEN} ${b.y - HEAD_HALF}L${b.x} ${b.y}L${b.x - HEAD_LEN} ${b.y + HEAD_HALF}`,
    reachX: b.x + STUB_LABEL_ROOM,
    reachY: 0,
  };
}

/** The ends of a link: where it starts and finishes, and the direction it leaves and arrives in. */
interface Ends {
  readonly from: Point;
  readonly to: Point;
  readonly out: Vec;
  readonly into: Vec;
}

function isStraight({ from, to, out, into }: Ends): boolean {
  return (
    (Math.abs(from.x - to.x) < 1 && out.dx === 0 && into.dx === 0) ||
    (Math.abs(from.y - to.y) < 1 && out.dy === 0 && into.dy === 0)
  );
}

function controlReach({ from, to, out, into }: Ends): number {
  const opposite = out.dx === -into.dx && out.dy === -into.dy;
  const same = out.dx === into.dx && out.dy === into.dy;
  if (opposite) {
    return Math.max(
      MIN_REACH,
      OPPOSITE_REACH_SHARE * Math.abs(out.dx ? to.x - from.x : to.y - from.y),
    );
  }
  return same ? SAME_SIDE_REACH : CORNER_REACH;
}

function arrowHead(to: Point, into: Vec): string {
  const px = -into.dy;
  const py = into.dx;
  return (
    `M${to.x + into.dx * HEAD_LEN + px * HEAD_HALF} ${to.y + into.dy * HEAD_LEN + py * HEAD_HALF}` +
    `L${to.x} ${to.y}` +
    `L${to.x + into.dx * HEAD_LEN - px * HEAD_HALF} ${to.y + into.dy * HEAD_LEN - py * HEAD_HALF}`
  );
}

function linkGeometry(ends: Ends): EdgeGeometry {
  const { from, to, out, into } = ends;
  const head = arrowHead(to, into);
  if (isStraight(ends)) {
    return {
      curve: { a: from, b: to, c1: null, c2: null },
      path: `M${from.x} ${from.y}L${to.x} ${to.y}`,
      head,
      reachX: 0,
      reachY: 0,
    };
  }
  const reach = controlReach(ends);
  const c1 = { x: from.x + out.dx * reach, y: from.y + out.dy * reach };
  const c2 = { x: to.x + into.dx * reach, y: to.y + into.dy * reach };
  const bulge = reach * LOOP_BULGE;
  return {
    curve: { a: from, b: to, c1, c2 },
    path: `M${from.x} ${from.y}C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${to.x} ${to.y}`,
    head,
    // A loop under the nodes needs room below them, and one around the right edge
    // would be clipped by the viewBox.
    reachY: out.dy === 1 && into.dy === 1 ? Math.max(from.y, to.y) + bulge : 0,
    reachX: out.dx === 1 && into.dx === 1 ? Math.max(from.x, to.x) + bulge : 0,
  };
}

export function drawEdge(edge: DiagramEdge, find: (id: string) => PlacedNode): EdgeGeometry {
  const from = anchor(find(edge.from), { side: edge.fromSide, at: edge.fromAt });
  if (edge.kind === 'exit') return exitGeometry(from);
  const to = anchor(find(edge.to), { side: edge.toSide, at: edge.toAt });
  return linkGeometry({ from, to, out: DIR[edge.fromSide], into: DIR[edge.toSide] });
}
