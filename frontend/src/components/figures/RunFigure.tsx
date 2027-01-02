import type { ReactElement } from 'react';
import type { RunDiagram } from '~/content/projects';
import { useInView } from './hooks';
import { RunControls } from './RunControls';
import { RunTrack } from './RunTrack';
import { useRun } from './useRun';

// The figure is taller than a phone screen, so a high share would never be reached there.
const SEEN = 0.1;

interface RunFigureProps {
  readonly run: RunDiagram;
  readonly title: string;
  readonly titleId: string;
}

/**
 * An automated run drawn as a line with a station per step. A dot travels the line while one
 * sentence says what the current step does. The server sends every step and the text version.
 */
export function RunFigure({ run: diagram, title, titleId }: RunFigureProps): ReactElement {
  const [ref, inView] = useInView<HTMLElement>(SEEN, { evenWithReducedMotion: true });
  const run = useRun(diagram, inView);
  return (
    <figure ref={ref} aria-labelledby={titleId} className="flex min-w-0 flex-col gap-[20px]">
      <h2 id={titleId}>{title}</h2>
      <RunControls routes={diagram.routes} run={run} />
      <RunTrack phases={diagram.phases} run={run} />
      <figcaption className="max-w-[72ch] leading-[1.55] text-ink-2">
        <b className="font-medium text-ink">Text version. </b>
        {diagram.alt}
      </figcaption>
    </figure>
  );
}
