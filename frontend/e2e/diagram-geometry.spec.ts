import { DETAILS } from '../src/content/projects';
import { DIAGRAM_SLUGS, diagramOf } from '../src/test/diagramOf';
import { expect, test } from './fixtures';

// The unit run checks the diagram data with an estimate of text width. This runs
// in the browser, on the drawing a visitor sees, and measures the real text.

/**
 * Units of air a label must keep from the border of its node. The widest sub line,
 * "Scans PR commits for secrets", leaves 3, so 2 flags text that touches the border
 * and not copy that is merely snug.
 */
const BREATHING_ROOM = 2;
const TOUCH = 0.5;

interface Measured {
  readonly nodes: number;
  readonly edges: number;
  readonly problems: string[];
}

function pageUrl(slug: (typeof DIAGRAM_SLUGS)[number]): string {
  return `/${DETAILS[slug].kind === 'project' ? 'projects' : 'experience'}/${slug}`;
}

/** Runs in the page. Reads each svg, and returns a sentence for everything wrong with it. */
function measure(args: { svgSelector: string; room: number; touch: number }): Measured {
  const { svgSelector, room, touch } = args;
  const problems: string[] = [];
  let nodes = 0;
  let edges = 0;
  type Box = { x: number; y: number; w: number; h: number };
  type Named = { id: string; box: Box };
  const boxOf = (rect: Element): Box => ({
    x: Number(rect.getAttribute('x')),
    y: Number(rect.getAttribute('y')),
    w: Number(rect.getAttribute('width')),
    h: Number(rect.getAttribute('height')),
  });
  const onBorder = (point: { x: number; y: number }, b: Box): boolean => {
    const { x, y } = point;
    const withinX = x >= b.x - touch && x <= b.x + b.w + touch;
    const withinY = y >= b.y - touch && y <= b.y + b.h + touch;
    const near = (edge: number, v: number) => Math.abs(v - edge) <= touch;
    return (
      (withinY && (near(b.x, x) || near(b.x + b.w, x))) ||
      (withinX && (near(b.y, y) || near(b.y + b.h, y)))
    );
  };

  const checkText = (text: SVGTextElement, node: { name: string; item: Named }) => {
    const { box } = node.item;
    const t = text.getBBox();
    const clipped =
      t.x < box.x + room ||
      t.x + t.width > box.x + box.w - room ||
      t.y < box.y ||
      t.y + t.height > box.y + box.h;
    if (!clipped) return;
    problems.push(
      `${node.name}: "${text.textContent}" is clipped by "${node.item.id}" (text ${Math.round(t.x)} to ${Math.round(t.x + t.width)}, node ${box.x} to ${box.x + box.w})`,
    );
  };

  const checkChip = (chip: Element, node: { name: string; item: Named }) => {
    const chipRect = chip.querySelector(':scope > rect');
    if (!chipRect) return;
    const { box } = node.item;
    const c = boxOf(chipRect);
    if (c.x < box.x || c.y < box.y || c.x + c.w > box.x + box.w || c.y + c.h > box.y + box.h) {
      problems.push(`${node.name}: a chip sticks out of "${node.item.id}"`);
    }
    const t = chip.querySelector<SVGTextElement>('text');
    const tb = t?.getBBox();
    if (t && tb && (tb.x < c.x + room || tb.x + tb.width > c.x + c.w - room)) {
      problems.push(`${node.name}: chip text "${t.textContent}" is clipped by its chip`);
    }
  };

  const checkNode = (g: Element, name: string): Named | null => {
    nodes += 1;
    const rect = g.querySelector(':scope > rect');
    if (!rect) return null;
    const label = g.querySelector(':scope > text')?.textContent ?? `node ${nodes}`;
    const item = { id: label, box: boxOf(rect) };
    const node = { name, item };
    g.querySelectorAll<SVGTextElement>(':scope > text').forEach((text) => checkText(text, node));
    g.querySelectorAll(':scope > g').forEach((chip) => checkChip(chip, node));
    return item;
  };

  const checkOverlaps = (boxes: Named[], name: string) => {
    boxes.forEach((a, i) => {
      boxes.slice(i + 1).forEach((b) => {
        const apart =
          a.box.x >= b.box.x + b.box.w ||
          b.box.x >= a.box.x + a.box.w ||
          a.box.y >= b.box.y + b.box.h ||
          b.box.y >= a.box.y + a.box.h;
        if (!apart) problems.push(`${name}: "${a.id}" overlaps "${b.id}"`);
      });
    });
  };

  // The line of each edge is the first path in its group. A stub that leaves the diagram has no end node.
  const checkEdge = (g: Element, ctx: { name: string; boxes: Named[] }) => {
    edges += 1;
    const d = g.querySelector('path')?.getAttribute('d') ?? '';
    const n = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    const start = { x: n.at(0) ?? NaN, y: n.at(1) ?? NaN };
    const end = { x: n.at(-2) ?? NaN, y: n.at(-1) ?? NaN };
    if (!ctx.boxes.some((b) => onBorder(start, b.box))) {
      problems.push(`${ctx.name}: an edge starts at ${start.x},${start.y}, which is on no node`);
    }
    const leaves = g.querySelector(':scope > text') !== null;
    if (!leaves && !ctx.boxes.some((b) => onBorder(end, b.box))) {
      problems.push(`${ctx.name}: an edge ends at ${end.x},${end.y}, which is on no node`);
    }
  };

  for (const svg of document.querySelectorAll(svgSelector)) {
    const name = svg.closest('section')?.id || location.pathname;
    // The drawing is groups with no names. A node is a group with its own rect, an edge is a group
    // with a path and no rect. Top-level nodes only: a chip is a node inside a node, and is
    // checked on its own.
    const groups = [...svg.querySelectorAll(':scope > g')];
    const nodeGroups = groups.filter((g) => g.querySelector(':scope > rect'));
    const edgeGroups = groups.filter(
      (g) => !g.querySelector(':scope > rect') && g.querySelector(':scope > path'),
    );
    const boxes = nodeGroups.flatMap((g) => checkNode(g, name) ?? []);
    checkOverlaps(boxes, name);
    edgeGroups.forEach((g) => checkEdge(g, { name, boxes }));
  }
  return { nodes, edges, problems };
}

test.describe('diagrams as drawn', () => {
  test('the three home diagrams fit their nodes and chips, and every edge meets a node', async ({
    page,
  }) => {
    await page.goto('/');
    const result = await page.evaluate(measure, {
      svgSelector: 'svg[role="img"]',
      room: BREATHING_ROOM,
      touch: TOUCH,
    });
    expect(result.nodes, 'nodes found').toBeGreaterThan(10);
    expect(result.edges, 'edges found').toBeGreaterThan(10);
    expect(result.problems).toEqual([]);
  });

  test.describe('on a wide screen', () => {
    // The detail diagram is hidden below 960px, where the numbered list stands in for it.
    test.use({ viewport: { width: 1280, height: 900 } });
    for (const slug of DIAGRAM_SLUGS) {
      test(`${slug} fits its nodes, and every edge meets a node`, async ({ page }) => {
        await page.goto(pageUrl(slug));
        await page.evaluate(() => document.fonts.ready);
        const result = await page.evaluate(measure, {
          svgSelector: 'svg[role="img"]',
          room: BREATHING_ROOM,
          touch: TOUCH,
        });
        expect(result.nodes, 'nodes found').toBe(diagramOf(slug).nodes.length);
        expect(result.edges, 'edges found').toBe(diagramOf(slug).edges.length);
        expect(result.problems).toEqual([]);
      });
    }
  });
});
