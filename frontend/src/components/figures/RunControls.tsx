import type { ReactElement } from 'react';
import type { RunRoute } from '~/content/projects';
import { PlaybackIcon } from './PlaybackIcon';
import type { Run } from './useRun';

// Without scripts these buttons would do nothing, so they leave the page and the steps open.
const CONTROLS = [
  'contents noscript:hidden',
  'min-[960px]:grid min-[960px]:grid-cols-2 min-[960px]:items-start min-[960px]:gap-[48px]',
].join(' ');
const ROUTES = 'flex flex-wrap gap-[8px]';
const ROUTE = [
  'min-h-11 rounded-full border border-line-strong px-[16px] text-[0.9375rem] font-medium',
  'text-ink transition-colors duration-(--duration-color) hover:bg-band',
  'aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent',
].join(' ');
const NOTE = 'mt-[12px] max-w-[52ch] text-[0.9375rem] leading-[1.45] text-ink-2';
// On a narrow screen the steps run past the fold, so the sentence stays with the dot under the
// site header and the breadcrumb.
const BAR = [
  'sticky top-[calc(var(--hdr)+var(--crumb))] z-10 flex items-start gap-[12px] bg-wash py-[8px]',
  'min-[960px]:static min-[960px]:py-0',
].join(' ');
const PLAY = [
  'grid size-11 shrink-0 place-items-center rounded-full border border-line-strong text-ink',
  'transition-colors duration-(--duration-color) hover:bg-band',
].join(' ');
// Room for the longest sentence, so nothing below moves when the sentence changes.
const SENTENCE = [
  'min-h-[6.3em] pt-[10px] text-[0.9375rem] leading-[1.4] text-ink',
  'min-[360px]:min-h-[4.9em] min-[480px]:min-h-[3.5em]',
].join(' ');

interface RunControlsProps {
  readonly routes: readonly RunRoute[];
  readonly run: Run;
}

export function RunControls({ routes, run }: RunControlsProps): ReactElement {
  const { route, step, position, total, wantsPlay } = run;
  return (
    <div className={CONTROLS}>
      <div>
        <div role="group" aria-label="Route" className={ROUTES}>
          {routes.map((option) => (
            <button
              key={option.id}
              type="button"
              className={ROUTE}
              aria-pressed={option.id === route.id}
              onClick={() => run.choose(option)}
            >
              {option.label}
            </button>
          ))}
        </div>
        {/* Changes only when the visitor picks a route, so it is safe to announce. */}
        <p role="status" className={NOTE}>
          {route.note}
        </p>
      </div>
      <div className={BAR}>
        <button
          type="button"
          className={PLAY}
          aria-label={wantsPlay ? 'Pause animation' : 'Play animation'}
          onClick={run.toggle}
        >
          <PlaybackIcon playing={wantsPlay} />
        </button>
        {/* Not a live region: on autoplay it would talk over the page every few seconds. */}
        {step ? (
          <p data-narration="" className={SENTENCE}>
            <span className="text-ink-2">{`Step ${position} of ${total}. `}</span>
            {route.says[step.id] ?? step.says}
          </p>
        ) : null}
      </div>
    </div>
  );
}
