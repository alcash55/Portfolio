import type { ReactElement } from 'react';
import type { Media } from '~/content/projects';
import { Gallery } from '../figures';
import { SECTION } from './detailStyles';

/**
 * The home chapter already plays this page's recording, so repeating it here added a
 * 1,180 px banner that said nothing new. A page shows media only when it has more than
 * the home chapter does: a gallery with several clips.
 */
export function MediaSection({ name, media }: { name: string; media: Media }): ReactElement | null {
  if (media.kind !== 'gallery' || media.slides.length < 2) return null;
  return (
    <section className={SECTION} aria-label="Media">
      <Gallery name={name} slides={media.slides} />
    </section>
  );
}
