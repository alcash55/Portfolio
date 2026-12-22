import type { ReactElement } from 'react';
import { ChapterNav } from './ChapterNav';
import { ReadingLine } from './ReadingLine';

/** What the home route adds to the shell header: the chapter counter with its index, and the reading line. */
export function HomeHeader(): ReactElement {
  return (
    <>
      <ChapterNav />
      <ReadingLine />
    </>
  );
}
