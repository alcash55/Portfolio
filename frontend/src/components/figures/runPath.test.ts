import { describe, expect, it } from 'vitest';
import { runPath, toKeyframes } from './runPath';

const frame = { width: 1000, turnY: 200 };
const path = (from: { x: number; y: number }, to: { x: number; y: number }) =>
  runPath({ from, to, ...frame });

describe('runPath', () => {
  it('goes straight along a row and straight down a column', () => {
    expect(path({ x: 40, y: 60 }, { x: 280, y: 60 })).toHaveLength(2);
    expect(path({ x: 16, y: 60 }, { x: 16, y: 400 })).toHaveLength(2);
  });

  it('follows the line around the edge to reach the next row, never cutting across', () => {
    const points = path({ x: 760, y: 60 }, { x: 40, y: 280 });
    expect(points.at(0)).toEqual({ x: 760, y: 60 });
    expect(points.at(-1)).toEqual({ x: 40, y: 280 });
    expect(Math.max(...points.map((p) => p.x))).toBe(999);
    expect(Math.min(...points.map((p) => p.x))).toBe(1);
    // Every point left of the last station and right of the first is on the turn line.
    const between = points.filter((p) => p.x > 60 && p.x < 740);
    expect(between.every((p) => p.y === frame.turnY)).toBe(true);
  });
});

describe('toKeyframes', () => {
  it('spaces the points by distance, so the dot keeps one speed', () => {
    const frames = toKeyframes([
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 10 },
    ]);
    expect(frames.map((f) => f.offset)).toEqual([0, 0.75, 1]);
    expect(frames.at(-1)?.transform).toBe('translate(30px, 10px)');
  });
});
