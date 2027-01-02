import { useId, useState, type ReactElement } from 'react';
import type { RunRoute, RunStep } from '~/content/projects';
import { useHydrated } from '../shell/useHydrated';

const ITEM =
  'group relative min-w-0 pb-[14px] pl-[40px] min-[960px]:pt-[44px] min-[960px]:pr-[24px] min-[960px]:pb-0 min-[960px]:pl-0';
// The line under the stations: down the left side on a narrow screen, along the row on a wide one.
const LINE = [
  'absolute left-[15px] w-[2px] bg-line-strong',
  'min-[960px]:top-[21px] min-[960px]:bottom-auto min-[960px]:left-0 min-[960px]:h-[2px]',
].join(' ');
const LINE_ENDS = {
  first: 'top-[22px] bottom-0 min-[960px]:w-full',
  middle: 'top-0 bottom-0 min-[960px]:w-full',
  last: 'top-0 h-[22px] min-[960px]:w-[11px]',
} as const;
const STATION = [
  'absolute top-[11px] left-[5px] size-[22px] rounded-full border-2 border-line-strong bg-wash',
  'min-[960px]:left-0',
  'group-aria-[current=step]:border-accent group-data-skipped:border-dashed',
].join(' ');
// On a narrow screen a focused step also has to clear the sentence bar. The page sets a smaller
// margin with a more specific rule, so this one needs to be important.
const NAME = [
  'flex min-h-11 w-full items-center gap-[8px] text-left text-[1.0625rem] leading-[1.25]',
  'font-medium text-ink group-data-skipped:text-ink-3',
  'max-[959px]:scroll-mt-[calc(var(--hdr)+var(--crumb)+118px)]!',
].join(' ');
const BUTTON = `${NAME} rounded-[8px] underline-offset-4 hover:underline`;
const CHEVRON = [
  'mt-[-4px] size-[8px] shrink-0 rotate-45 border-r-2 border-b-2 border-ink-3',
  'transition-transform duration-(--duration-fast) motion-reduce:transition-none',
].join(' ');
const TOOLS = 'text-[0.875rem] leading-[1.4] text-ink-3';
const DETAIL = 'max-w-[56ch] pt-[8px] text-[0.9375rem] leading-[1.5] text-ink-2';

interface RunStationProps {
  readonly step: RunStep;
  readonly route: RunRoute;
  readonly current: boolean;
  readonly place: keyof typeof LINE_ENDS;
}

export function RunStation({ step, route, current, place }: RunStationProps): ReactElement {
  const [open, setOpen] = useState(false);
  const hydrated = useHydrated();
  const detailId = useId();
  const skipped = route.skips.includes(step.id);

  return (
    <li
      className={ITEM}
      aria-current={current ? 'step' : undefined}
      data-skipped={skipped || undefined}
    >
      <span aria-hidden="true" className={`${LINE} ${LINE_ENDS[place]}`} />
      <span aria-hidden="true" className={STATION} data-station={step.id} />
      {hydrated ? (
        <button
          type="button"
          className={BUTTON}
          aria-expanded={open}
          aria-controls={detailId}
          onClick={() => setOpen(!open)}
        >
          {step.name}
          <span aria-hidden="true" className={open ? `${CHEVRON} -scale-100` : CHEVRON} />
        </button>
      ) : (
        <span className={NAME}>{step.name}</span>
      )}
      <p className={TOOLS}>{step.tools}</p>
      {skipped ? <p className={`${TOOLS} font-medium`}>Skipped</p> : null}
      {/* Closed until opened, and always open for a visitor without scripts. */}
      <div
        id={detailId}
        hidden={hydrated && !open}
        className={hydrated ? DETAIL : `${DETAIL} hidden noscript:block`}
      >
        <p>{route.says[step.id] ?? step.says}</p>
        <p className="mt-[6px]">{step.more}</p>
      </div>
    </li>
  );
}
