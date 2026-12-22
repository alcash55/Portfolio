import type { HomeDiagram, HomePoint } from '~/content/projects';
import { layoutHomeDiagram, type HomeChip, type HomePlacedNode } from './homeDiagramLayout';
import {
  boxOf,
  DESCENT,
  endProblems,
  inside,
  nodeProblems,
  overlaps,
  strictlyInside,
  textWidth,
  type EdgeContext,
  type Shape,
} from './geometryShared';

const HOME_PAD = 2;
const HOME_LABEL = 16;
const HOME_SUB = 15;
const CHIP_PAD = 2;

interface NodeContext {
  readonly name: string;
  readonly node: HomePlacedNode;
  readonly parent: Shape;
}

function chipProblems({ name, node, parent }: NodeContext, chip: HomeChip): string[] {
  const out: string[] = [];
  const box = boxOf(chip);
  if (!inside(box, parent.box)) {
    out.push(`${name}: chip "${chip.text}" sticks out of "${node.id}"`);
  }
  for (const other of node.chips.slice(node.chips.indexOf(chip) + 1)) {
    if (overlaps(box, boxOf(other))) {
      out.push(`${name}: chips "${chip.text}" and "${other.text}" overlap`);
    }
  }
  const need = textWidth(chip.text, HOME_SUB);
  if (need > chip.w - 2 * CHIP_PAD) {
    out.push(
      `${name}: chip text "${chip.text}" is clipped: it needs ${Math.round(need)} units and the chip leaves ${chip.w - 2 * CHIP_PAD}`,
    );
  }
  return out;
}

/** Text in a node that holds chips sits above them. */
function textAboveChips({ name, node }: NodeContext): string[] {
  if (node.chips.length === 0) return [];
  const chipTop = Math.min(...node.chips.map((c) => c.y));
  return node.lines
    .filter((line) => line.y + HOME_SUB * DESCENT > chipTop)
    .map((line) => `${name}: label "${line.text}" in "${node.id}" runs into the chips`);
}

function nodeChipProblems(ctx: NodeContext): string[] {
  return [...ctx.node.chips.flatMap((chip) => chipProblems(ctx, chip)), ...textAboveChips(ctx)];
}

function diagonalProblems(ctx: EdgeContext, points: readonly HomePoint[]): string[] {
  return points.slice(1).flatMap((p, k) => {
    const q = points.at(k);
    const diagonal = q !== undefined && p.x !== q.x && p.y !== q.y;
    return diagonal
      ? [
          `${ctx.name}: edge ${ctx.index} has a diagonal segment, which the rounded corners cannot draw`,
        ]
      : [];
  });
}

function homeEdgeProblems(ctx: EdgeContext, points: readonly HomePoint[]): string[] {
  const start = points.at(0);
  const end = points.at(-1);
  const before = points.at(-2);
  if (!start || !end || !before) return [];
  const { out, to } = endProblems(ctx, { start, end });
  if (to && strictlyInside(before, to.box)) {
    out.push(`${ctx.name}: edge ${ctx.index} reaches "${to.id}" from inside it`);
  }
  return [...out, ...diagonalProblems(ctx, points)];
}

export function homeDiagramProblems(diagram: HomeDiagram): string[] {
  const name = diagram.key;
  const layout = layoutHomeDiagram(diagram);
  const shapes: Shape[] = layout.nodes.map((n) => ({
    id: n.id,
    box: boxOf(n),
    pad: HOME_PAD,
    labels: n.lines.map((line) => ({
      text: line.text,
      size: line.role === 'label' ? HOME_LABEL : HOME_SUB,
      x: line.x,
      anchor: 'middle',
      y: line.y,
    })),
  }));
  const chips = layout.nodes.flatMap((node, ni) => {
    const parent = shapes[ni];
    return parent ? nodeChipProblems({ name, node, parent }) : [];
  });
  const edges = diagram.edges.flatMap((edge, index) =>
    homeEdgeProblems({ name, index, shapes }, edge.points),
  );
  return [...nodeProblems(name, shapes), ...chips, ...edges];
}
