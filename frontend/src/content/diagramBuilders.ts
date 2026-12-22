import type { DiagramEdge, DiagramNode, HomeEdge, HomeNode, Side } from './detailTypes';

export function node(spec: Omit<DiagramNode, 'planned'> & { planned?: boolean }): DiagramNode {
  return { ...spec, planned: spec.planned ?? false };
}

interface LinkSpec {
  readonly from: string;
  readonly fromSide: Side;
  readonly to: string;
  readonly toSide: Side;
  readonly text: string | null;
  readonly fromAt?: number;
  readonly toAt?: number;
  readonly planned?: boolean;
}

export function link(spec: LinkSpec): DiagramEdge {
  return { kind: 'link', ...spec };
}

interface ExitSpec {
  readonly from: string;
  readonly fromSide: Side;
  readonly text: string;
}

export function exit(spec: ExitSpec): DiagramEdge {
  return { kind: 'exit', ...spec };
}

interface BoxSpec extends Omit<HomeNode, 'sub'> {
  readonly sub?: readonly string[];
}

export function box(spec: BoxSpec): HomeNode {
  return { ...spec, sub: spec.sub ?? [] };
}

/** Corners are authored as [x, y] pairs to keep the diagram data compact. */
type Corner = readonly [x: number, y: number];

export function path(...corners: Corner[]): HomeEdge {
  return { points: corners.map(([x, y]) => ({ x, y })) };
}
