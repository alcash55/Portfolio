import type { ReactElement } from 'react';
import type { RunDiagram } from '~/content/projects';
import { useHydrated } from '../shell/useHydrated';
import { RunStation } from './RunStation';
import type { Run } from './useRun';
import { useRunDot } from './useRunDot';

// From 960px each phase is a row of four. The line leaves a row at its right edge, runs back
// between the rows and comes in from the left, so the steps still read left to right.
const TRACK = 'relative min-[960px]:px-[24px]';
const PHASE = 'relative min-[960px]:pb-[36px] min-[960px]:last:pb-0';
const HEADING = [
  'relative pt-[20px] pb-[4px] pl-[40px] text-[0.9375rem] font-medium text-ink-2',
  'min-[960px]:flex min-[960px]:h-[56px] min-[960px]:items-end min-[960px]:p-0',
].join(' ');
const STEPS = 'min-[960px]:grid min-[960px]:grid-cols-4';
const HEADING_LINE = 'absolute inset-y-0 left-[15px] w-[2px] bg-line-strong min-[960px]:hidden';
const TURN = 'absolute border-2 border-line-strong max-[959px]:hidden';
const TURN_OUT = `${TURN} top-[77px] right-[-24px] bottom-[-2px] w-[24px] rounded-r-[16px] border-l-0`;
const TURN_BACK = 'absolute inset-x-0 top-0 h-[2px] bg-line-strong max-[959px]:hidden';
const TURN_IN = `${TURN} top-0 left-[-24px] h-[79px] w-[24px] rounded-l-[16px] border-r-0`;
const DOT = 'absolute top-[-6px] left-[-6px] size-[12px] rounded-full bg-accent';

function placeOf(id: string, ids: readonly string[]): 'first' | 'middle' | 'last' {
  const at = ids.indexOf(id);
  if (at === 0) return 'first';
  return at === ids.length - 1 ? 'last' : 'middle';
}

interface RunTrackProps {
  readonly phases: RunDiagram['phases'];
  readonly run: Run;
}

export function RunTrack({ phases, run }: RunTrackProps): ReactElement {
  const hydrated = useHydrated();
  const { track, dot } = useRunDot(hydrated ? run.step?.id : undefined, run.position);
  const ids = phases.flatMap((phase) => phase.steps.map((step) => step.id));

  return (
    <div ref={track} className={TRACK}>
      {phases.map((phase, i) => (
        <section key={phase.name} className={PHASE}>
          {i > 0 ? (
            <div aria-hidden="true">
              <span className={TURN_BACK} />
              <span className={TURN_IN} />
            </div>
          ) : null}
          {i < phases.length - 1 ? <span aria-hidden="true" className={TURN_OUT} /> : null}
          <h3 className={HEADING}>
            {i > 0 ? <span aria-hidden="true" className={HEADING_LINE} /> : null}
            {phase.name}
          </h3>
          <ol className={STEPS}>
            {phase.steps.map((step) => (
              <RunStation
                key={step.id}
                step={step}
                route={run.route}
                current={hydrated && step.id === run.step?.id}
                place={placeOf(step.id, ids)}
              />
            ))}
          </ol>
        </section>
      ))}
      {hydrated ? <span ref={dot} data-dot="" aria-hidden="true" className={DOT} /> : null}
    </div>
  );
}
