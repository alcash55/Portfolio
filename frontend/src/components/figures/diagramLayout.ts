import type { Diagram, DiagramNode } from '~/content/projects';
import { placeBadges } from './placeBadges';
import { drawEdge } from './diagramEdges';
import {
  NODE_H,
  NODE_W,
  type Drawn,
  type Flow,
  type DiagramLayout,
  type PlacedEdge,
  type PlacedEdgeBase,
  type PlacedNode,
  type TextLine,
} from './diagramTypes';

export { NODE_H, NODE_W };
export type { DiagramLayout, Flow, PlacedEdge, PlacedNode, TextLine };

const PITCH = 266;
const MARGIN = 24;
const WRAP_AT = 21;

export function wrapLabel(label: string, max: number = WRAP_AT): readonly string[] {
  if (label.length <= max) return [label];
  const at = label.lastIndexOf(' ', max);
  if (at < 1) return [label];
  return [label.slice(0, at), label.slice(at + 1)];
}

function placeNode(node: DiagramNode): PlacedNode {
  const x = node.col * PITCH;
  const y = node.y;
  const lx = x + 16;
  const wrapped = wrapLabel(node.label);
  let lines: TextLine[];
  const first = wrapped.at(0);
  const second = wrapped.at(1);
  if (first !== undefined && second !== undefined) {
    lines = [
      { text: first, role: 'label', x: lx, y: y + 31 },
      { text: second, role: 'label', x: lx, y: y + 52 },
    ];
  } else if (node.sub) {
    lines = [
      { text: node.label, role: 'label', x: lx, y: y + 32 },
      { text: node.sub, role: 'sub', x: lx, y: y + 53 },
    ];
  } else {
    lines = [{ text: node.label, role: 'label', x: lx, y: y + 42 }];
  }
  return { id: node.id, x, y, planned: node.planned, lines };
}

/** The text beside an exit arrow. */
const EXIT_LABEL = 'The build';
const EXIT_LABEL_DX = 10;
const EXIT_LABEL_DY = 5;

function placedEdge(g: Drawn, badge: PlacedEdgeBase['badge']): PlacedEdge {
  const base: PlacedEdgeBase = {
    path: g.path,
    head: g.head,
    planned: g.edge.kind === 'link' && g.edge.planned === true,
    number: g.number,
    order: g.order,
    badge,
  };
  if (g.edge.kind === 'exit') {
    return {
      ...base,
      kind: 'exit',
      label: { x: g.curve.b.x + EXIT_LABEL_DX, y: g.curve.b.y + EXIT_LABEL_DY, text: EXIT_LABEL },
    };
  }
  return { ...base, kind: 'link' };
}

function flowsOf(drawn: readonly Drawn[]): Flow[] {
  const flows: Flow[] = [];
  for (const g of drawn) {
    if (g.number !== null && g.edge.text !== null) {
      flows.push({ number: g.number, text: g.edge.text, planned: g.edge.planned === true });
    }
  }
  return flows;
}

/**
 * Ports the comp's two-pass layout. Pass one fixes every edge's geometry. Pass
 * two places each number badge where it clears the others, the nodes and the
 * arrowheads, because a badge on an edge must stay readable on a crowded row.
 */
export function layoutDiagram(diagram: Diagram): DiagramLayout {
  const nodes = diagram.nodes.map(placeNode);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const find = (id: string): PlacedNode => {
    const found = byId.get(id);
    if (!found) throw new Error(`Diagram edge points at unknown node "${id}"`);
    return found;
  };

  let maxX = Math.max(...nodes.map((n) => n.x + NODE_W));
  let maxY = Math.max(...nodes.map((n) => n.y + NODE_H));
  let count = 0;
  const drawn: Drawn[] = [];

  for (const edge of diagram.edges) {
    const numbered = edge.text !== null;
    if (numbered) count += 1;
    const geometry = drawEdge(edge, find);
    maxX = Math.max(maxX, geometry.reachX);
    maxY = Math.max(maxY, geometry.reachY);
    const { curve, path, head } = geometry;
    drawn.push({ edge, curve, path, head, number: numbered ? count : null, order: count - 1 });
  }

  const badges = placeBadges(drawn, nodes);
  const edges = drawn.map((g) => placedEdge(g, badges.get(g) ?? null));

  const width = maxX + MARGIN;
  const height = maxY + MARGIN;
  return {
    width,
    height,
    viewBox: `${-MARGIN / 2} ${-MARGIN / 2} ${width} ${height}`,
    nodes,
    edges,
    flows: flowsOf(drawn),
  };
}
