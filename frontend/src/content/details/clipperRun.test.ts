import { describe, expect, it } from 'vitest';
import { clipperRun } from './clipperRun';

describe('the Clipper run', () => {
  const ids = clipperRun.phases.flatMap((phase) => phase.steps.map((step) => step.id));

  it('gives each of its twelve steps its own id', () => {
    expect(ids).toHaveLength(12);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('skips and rewords only steps that exist, and never both for one step', () => {
    for (const { id, skips, says } of clipperRun.routes) {
      const reworded = Object.keys(says);
      for (const step of [...skips, ...reworded]) expect(ids, `route ${id}`).toContain(step);
      expect(
        reworded.filter((step) => skips.includes(step)),
        `route ${id}`,
      ).toEqual([]);
    }
  });
});
