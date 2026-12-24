import type { ReactElement } from 'react';
import { Chapter } from '~/components/home/Chapter';
import { NOTE, TEXT_LINK } from '~/components/home/homeStyles';
import {
  CERTIFICATES,
  CERTIFICATES_CHAPTER as CHAPTER,
  formatCompleted,
  formatDuration,
  type Certificate,
  type Photo,
} from '~/content/people';
import { PhotoCarousel } from './PhotoCarousel';

/** "22 hr 15 min" reads as a duration but not as a headline number, so the lead says it in words. */
function totalLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} hours` : `${hours} hours and ${rest} minutes`;
}

function slidesOf(certificates: readonly Certificate[]): Photo[] {
  return certificates.flatMap(({ image, title, completed }) =>
    image
      ? [
          {
            ...image,
            alt: `Master.dev certificate of completion for ${title}, completed ${formatCompleted(completed)}.`,
            caption: `${title}, completed ${formatCompleted(completed)}.`,
          },
        ]
      : [],
  );
}

/** Chapter 12: the Master.dev certificates, as text rows and a strip of the originals. */
export function Certificates({
  certificates = CERTIFICATES,
}: {
  certificates?: readonly Certificate[];
}): ReactElement {
  const slides = slidesOf(certificates);
  const totalMinutes = certificates.reduce((sum, cert) => sum + cert.minutes, 0);
  return (
    <Chapter
      id={CHAPTER.id}
      n={CHAPTER.n}
      title={CHAPTER.title}
      overline={CHAPTER.overline}
      heading={CHAPTER.heading}
      figure={
        slides.length > 0 ? (
          <PhotoCarousel
            fig={CHAPTER.fig}
            label={CHAPTER.carouselLabel}
            photos={slides}
            noun="certificate"
            fit="natural"
          />
        ) : null
      }
    >
      <p>
        Certificates of completion from Master.dev, newest first. Together the courses run{' '}
        {totalLabel(totalMinutes)}.
      </p>
      <ul className="mt-[8px] grid">
        {certificates.map((cert) => (
          <CertificateRow key={cert.slug} cert={cert} />
        ))}
      </ul>
    </Chapter>
  );
}

function CertificateRow({ cert }: { cert: Certificate }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-[14px]">
      {cert.image ? (
        <a className={TEXT_LINK} href={cert.image.src} target="_blank" rel="noopener noreferrer">
          {cert.title}
          <span className="sr"> (certificate image, opens in a new tab)</span>
        </a>
      ) : (
        <span>{cert.title}</span>
      )}
      <small className={NOTE}>
        {cert.teacher}, {formatDuration(cert.minutes)},{' '}
        <time dateTime={cert.completed}>{formatCompleted(cert.completed)}</time>
      </small>
    </li>
  );
}
