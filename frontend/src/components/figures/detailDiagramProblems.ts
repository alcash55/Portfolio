import type { Diagram, HomePoint } from '~/content/projects';
import {
  layoutDiagram,
  NODE_H,
  NODE_W,
  type DiagramLayout,
  type PlacedEdge,
} from './diagramLayout';
import {
  endProblems,
  nodeProblems,
  onBorder,
  show,
  strictlyInside,
  textWidth,
  type EdgeContext,
  type Shape,
} from './geometryShared';

const DETAIL_PAD = 2;
const DETAIL_LABEL = 17;
const DETAIL_SUB = 14;
const STUB_LABEL = 14;
const CANVAS_MARGIN = 12;

function numbersOf(path: string): number[] {
  return (path.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
}

type ExitEdge = Extract<PlacedEdge, { kind: 'exit' }>;

/** An exit edge starts on a node and ends in open space, with its label inside the canvas. */
function exitProblems(
  ctx: EdgeContext,
  { edge, width }: { edge: ExitEdge; width: number },
): string[] {
  const { name, index: i, shapes } = ctx;
  const nums = numbersOf(edge.path);
  const start: HomePoint = { x: nums.at(0) ?? NaN, y: nums.at(1) ?? NaN };
  const end: HomePoint = { x: nums.at(-2) ?? NaN, y: nums.at(-1) ?? NaN };
  const out: string[] = [];
  if (!shapes.some((s) => onBorder(start, s.box))) {
    out.push(`${name}: edge ${i} starts at ${show(start)}, which is on no node`);
  }
  const hit = shapes.find((s) => strictlyInside(end, s.box));
  if (hit) out.push(`${name}: exit edge ${i} ends inside node "${hit.id}"`);
  const right = edge.label.x + textWidth(edge.label.text, STUB_LABEL);
  if (right > width - CANVAS_MARGIN) {
    out.push(`${name}: the "${edge.label.text}" label runs past the canvas`);
  }
  return out;
}

function detailEdgeProblems(ctx: EdgeContext, layout: DiagramLayout): string[] {
  const edge = layout.edges[ctx.index];
  if (!edge) return [];
  if (edge.kind === 'exit') return exitProblems(ctx, { edge, width: layout.width });
  const nums = numbersOf(edge.path);
  const start: HomePoint = { x: nums.at(0) ?? NaN, y: nums.at(1) ?? NaN };
  const end: HomePoint = { x: nums.at(-2) ?? NaN, y: nums.at(-1) ?? NaN };
  return endProblems(ctx, { start, end }).out;
}

export function detailDiagramProblems(name: string, diagram: Diagram): string[] {
  const layout = layoutDiagram(diagram);
  const shapes: Shape[] = layout.nodes.map((n) => ({
    id: n.id,
    box: { x: n.x, y: n.y, w: NODE_W, h: NODE_H },
    pad: DETAIL_PAD,
    labels: n.lines.map((line) => ({
      text: line.text,
      size: line.role === 'label' ? DETAIL_LABEL : DETAIL_SUB,
      x: line.x,
      anchor: 'start',
      y: line.y,
    })),
  }));
  const edgeProblems = layout.edges.flatMap((_, index) =>
    detailEdgeProblems({ name, index, shapes }, layout),
  );
  return [...nodeProblems(name, shapes), ...edgeProblems];
}
