export interface FigSpec {
  readonly n: number;
  readonly label: string;
  readonly caption: string;
  readonly meta: string;
}

export interface ExperienceWriteUp {
  /** A slug under /experience. */
  readonly slug: 'ncr-voyix-docs' | 'starbucks-store-health';
  readonly label: string;
}

interface ExperienceBase {
  readonly id: 'experience' | 'ncr-voyix' | 'ncr-store-health';
  /** Position in the chapters index. */
  readonly n: 8 | 9 | 10;
  readonly title: string;
  readonly overline: string;
  readonly heading: string;
  readonly role: string;
  readonly lead: string;
  readonly reverse: boolean;
  readonly fig: FigSpec;
}

/**
 * A role with a write-up keeps its detail there, so the home chapter stops at the lead and the
 * link. A role with none shows its highlights and stack in the chapter, since nowhere else has them.
 */
export type ExperienceSpec = ExperienceBase &
  (
    | {
        readonly writeUp: ExperienceWriteUp;
        /** Shown beside the write-up link when the code belongs to a past employer. */
        readonly note?: string;
      }
    | {
        readonly writeUp?: undefined;
        readonly more: readonly string[];
        readonly stack: string;
      }
  );

export interface Photo {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly caption: string;
}

/** The certificate as issued, hosted with the site. */
export interface CertificateImage {
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

export interface Certificate {
  readonly slug: string;
  readonly title: string;
  readonly teacher: string;
  /** Course length in minutes, so the total below cannot drift from the rows. */
  readonly minutes: number;
  /** ISO date, shown as written on the certificate. */
  readonly completed: string;
  /** Absent until the certificate is in hand. The row then shows no link and no slide. */
  readonly image?: CertificateImage;
}
