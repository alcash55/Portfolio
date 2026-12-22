import type { ReactElement, Ref } from 'react';
import type { Detail } from '~/content/projects';
import { DetailActions } from './DetailActions';
import { STACK, STATUS, SUMMARY, TITLE, TOP, TOP_GRID } from './detailStyles';

interface DetailTopProps {
  readonly detail: Detail;
  readonly heading: Ref<HTMLHeadingElement>;
}

export function DetailTop({ detail, heading }: DetailTopProps): ReactElement {
  return (
    <section className={TOP} aria-labelledby="h1">
      <h1 id="h1" ref={heading} tabIndex={-1} className={TITLE}>
        {detail.name}
      </h1>
      <div className={TOP_GRID}>
        <div>
          <p className={SUMMARY}>{detail.summary}</p>
          {detail.status ? (
            <p className={STATUS}>
              <b className="font-semibold">{detail.status.role}</b> {detail.status.text}
            </p>
          ) : null}
          <p className={STACK}>
            <span className="sr">Stack: </span>
            {detail.stack}
          </p>
        </div>
        <DetailActions detail={detail} />
      </div>
    </section>
  );
}
