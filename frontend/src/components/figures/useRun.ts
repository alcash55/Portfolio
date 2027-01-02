import { useEffect, useState } from 'react';
import type { RunDiagram, RunRoute, RunStep } from '~/content/projects';
import { useHydrated } from '../shell/useHydrated';
import { prefersReducedMotion } from './hooks';

/** How long the dot spends on a step, travel included. Long enough to read its sentence. */
export const STEP_MS = 3200;

export interface Run {
  readonly route: RunRoute;
  readonly step: RunStep | undefined;
  /** Counts from 1, over the steps this route uses. */
  readonly position: number;
  readonly total: number;
  /** What the button shows. It stays true while the figure is off screen. */
  readonly wantsPlay: boolean;
  toggle(): void;
  choose(route: RunRoute): void;
}

function firstRoute(routes: readonly RunRoute[]): RunRoute {
  const first = routes.at(0);
  if (!first) throw new Error('A run diagram needs at least one route');
  return first;
}

export function useRun({ phases, routes }: RunDiagram, inView: boolean): Run {
  const [route, setRoute] = useState(() => firstRoute(routes));
  const [index, setIndex] = useState(0);
  // Null until the visitor presses the button. Then their choice beats the motion setting.
  const [choice, setChoice] = useState<boolean | null>(null);
  const hydrated = useHydrated();

  const steps = phases.flatMap((phase) => phase.steps).filter((s) => !route.skips.includes(s.id));
  const total = steps.length;
  const wantsPlay = choice ?? !(hydrated && prefersReducedMotion());
  const playing = wantsPlay && inView;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setIndex((index + 1) % total), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, index, total, route]);

  return {
    route,
    step: steps[index],
    position: index + 1,
    total,
    wantsPlay,
    toggle: () => setChoice(!wantsPlay),
    choose: (next) => {
      setRoute(next);
      setIndex(0);
    },
  };
}
