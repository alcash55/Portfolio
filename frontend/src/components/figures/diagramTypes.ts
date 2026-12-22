import type { DiagramEdge } from '~/content/projects';

// All numbers are in the diagram's own units, which the SVG viewBox scales.
export const NODE_W = 216;
export const NODE_H = 72;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface TextLine {
  readonly text: string;
  readonly role: 'label' | 'sub';
  readonly x: number;
  readonly y: number;
}

export interface PlacedNode {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly planned: boolean;
  readonly lines: readonly TextLine[];
}

export interface PlacedEdgeBase {
  readonly path: string;
  readonly head: string;
  readonly planned: boolean;
  /** The flow number, or null for an edge that shares the sentence before it. */
  readonly number: number | null;
  /** Position in the reveal stagger. An unnumbered edge reveals with the edge before it. */
  readonly order: number;
  readonly badge: Point | null;
}

export type PlacedEdge =
  | (PlacedEdgeBase & { readonly kind: 'link' })
  | (PlacedEdgeBase & {
      readonly kind: 'exit';
      readonly label: Point & { readonly text: string };
    });

export interface Flow {
  readonly number: number;
  readonly text: string;
  readonly planned: boolean;
}

export interface DiagramLayout {
  readonly width: number;
  readonly height: number;
  readonly viewBox: string;
  readonly nodes: readonly PlacedNode[];
  readonly edges: readonly PlacedEdge[];
  readonly flows: readonly Flow[];
}

export interface Curve {
  readonly a: Point;
  readonly b: Point;
  readonly c1: Point | null;
  readonly c2: Point | null;
}

/** Edge geometry before badges are placed, so badges can see every arrowhead. */
export interface Drawn {
  readonly edge: DiagramEdge;
  readonly curve: Curve;
  readonly path: string;
  readonly head: string;
  readonly number: number | null;
  readonly order: number;
}
