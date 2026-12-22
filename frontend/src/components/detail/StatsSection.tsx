import type { ReactElement } from 'react';
import type { Stat } from '~/content/projects';
import { SPLIT, STAT, STAT_FIGURE, STAT_LABEL, STATS } from './detailStyles';
import { RichText } from './RichText';

export function StatsSection({ stats }: { stats: readonly Stat[] }): ReactElement {
  return (
    <section className={SPLIT} aria-labelledby="h-wm">
      <h2 id="h-wm">What I measured</h2>
      <ul className={STATS}>
        {stats.map((stat) => (
          <li key={stat.figure} className={STAT}>
            <span className={STAT_FIGURE}>{stat.figure}</span>
            <span className={STAT_LABEL}>
              <RichText text={stat.label} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
