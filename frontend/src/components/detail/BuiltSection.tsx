import type { ReactElement } from 'react';
import { PARAGRAPH, SPLIT } from './detailStyles';
import { RichText } from './RichText';

export function BuiltSection({ paragraphs }: { paragraphs: readonly string[] }): ReactElement {
  return (
    <section className={SPLIT} aria-labelledby="h-wb">
      <h2 id="h-wb">What I built</h2>
      <div className="grid gap-[18px]">
        {paragraphs.map((paragraph) => (
          <p key={paragraph} className={PARAGRAPH}>
            <RichText text={paragraph} />
          </p>
        ))}
      </div>
    </section>
  );
}
