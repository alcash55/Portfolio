import type { HomePoint } from '~/content/projects';

/**
 * Geometry checks shared by the detail diagrams and the home diagrams. Each check
 * returns a list of plain sentences, so a failing test says which diagram, which
 * node and by how much. An empty list means the drawing is sound.
 */

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface Label {
  readonly text: string;
  /** Font size in the diagram's own units. */
  readonly size: number;
  /** x of the text anchor, and which way the text runs from it. */
  readonly x: number;
  readonly anchor: 'start' | 'middle';
  /** Baseline. */
  readonly y: number;
}

export interface Shape {
  readonly id: string;
  readonly box: Box;
  readonly labels: readonly Label[];
  /** The gap to keep between the text and the node's left and right edge. */
  readonly pad: number;
}

/**
 * Average advance of one character as a share of the font size, for the site's
 * sans face (Geist) at weight 400 to 500. It is an estimate for a fast check in
 * the unit run, set at the low end of the long-phrase range (0.50 to 0.54 in
 * Chromium) so sound copy passes. Short words with wide letters measure up to 0.62,
 * so the browser check in e2e/diagram-geometry.spec.ts measures the real text and
 * has the last word.
 */
export const CHAR_EM = 0.5;
export const ASCENT = 0.75;
export const DESCENT = 0.25;
const TOUCH = 0.5;

export function textWidth(text: string, size: number): number {
  return text.length * size * CHAR_EM;
}

function span(label: Label): readonly [number, number] {
  const w = textWidth(label.text, label.size);
  return label.anchor === 'middle' ? [label.x - w / 2, label.x + w / 2] : [label.x, label.x + w];
}

export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function inside(inner: Box, outer: Box): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

export function onBorder(p: HomePoint, b: Box): boolean {
  const { x, y } = p;
  const withinX = x >= b.x - TOUCH && x <= b.x + b.w + TOUCH;
  const withinY = y >= b.y - TOUCH && y <= b.y + b.h + TOUCH;
  const near = (edge: number, value: number) => Math.abs(value - edge) <= TOUCH;
  return (
    (withinY && (near(b.x, x) || near(b.x + b.w, x))) ||
    (withinX && (near(b.y, y) || near(b.y + b.h, y)))
  );
}

export function strictlyInside(p: HomePoint, b: Box): boolean {
  return (
    p.x > b.x + TOUCH && p.x < b.x + b.w - TOUCH && p.y > b.y + TOUCH && p.y < b.y + b.h - TOUCH
  );
}

export function nodeProblems(name: string, shapes: readonly Shape[]): string[] {
  const out: string[] = [];
  shapes.forEach((a, i) => {
    shapes.slice(i + 1).forEach((b) => {
      if (overlaps(a.box, b.box)) out.push(`${name}: nodes "${a.id}" and "${b.id}" overlap`);
    });
    for (const label of a.labels) {
      const [left, right] = span(label);
      const edgeL = a.box.x + a.pad;
      const edgeR = a.box.x + a.box.w - a.pad;
      if (left < edgeL || right > edgeR) {
        // Centered text has room on both sides of its anchor, left-anchored text only to the right.
        const room =
          label.anchor === 'middle'
            ? 2 * Math.min(label.x - edgeL, edgeR - label.x)
            : edgeR - label.x;
        out.push(
          `${name}: label "${label.text}" in "${a.id}" is clipped: it needs ${Math.round(right - left)} units and the node leaves ${Math.round(room)}`,
        );
      }
      if (
        label.y - label.size * ASCENT < a.box.y ||
        label.y + label.size * DESCENT > a.box.y + a.box.h
      ) {
        out.push(
          `${name}: label "${label.text}" in "${a.id}" runs past the top or bottom of the node`,
        );
      }
    }
  });
  return out;
}

export function show(p: HomePoint): string {
  return `${p.x},${p.y}`;
}

export function boxOf(c: Box): Box {
  return { x: c.x, y: c.y, w: c.w, h: c.h };
}

export interface EdgeContext {
  readonly name: string;
  readonly index: number;
  readonly shapes: readonly Shape[];
}

interface Ends {
  readonly start: HomePoint;
  readonly end: HomePoint;
}

export interface EndProblems {
  readonly out: string[];
  readonly from: Shape | undefined;
  readonly to: Shape | undefined;
}

/** Both ends of an edge sit on a node, and they are not the same node. */
export function endProblems(ctx: EdgeContext, ends: Ends): EndProblems {
  const { name, index: i, shapes } = ctx;
  const out: string[] = [];
  const from = shapes.find((s) => onBorder(ends.start, s.box));
  const to = shapes.find((s) => onBorder(ends.end, s.box));
  if (!from) out.push(`${name}: edge ${i} starts at ${show(ends.start)}, which is on no node`);
  if (!to) out.push(`${name}: edge ${i} ends at ${show(ends.end)}, which is on no node`);
  if (from && to && from.id === to.id) {
    out.push(`${name}: edge ${i} starts and ends on "${from.id}"`);
  }
  return { out, from, to };
}
