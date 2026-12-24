import { describe, expect, it } from 'vitest';
import { EXPERIENCE } from './people';

// Employer, title and dates as the resume prints them (resume/shared and resume/base, Experience).
// The site writes months as M/YYYY. Edit this table only when the resume changes first.
const RESUME = [
  {
    id: 'experience',
    employer: 'Solea Energy',
    title: 'Software Engineer',
    range: '8/2024 to 9/2026',
  },
  {
    id: 'ncr-voyix',
    employer: 'NCR Voyix',
    title: 'Software Engineer II',
    range: '4/2023 to 6/2024',
  },
  { id: 'ncr-store-health', employer: 'NCR', title: 'UI Engineer I', range: '7/2021 to 4/2023' },
] as const;

describe('Experience matches the resume', () => {
  it('lists the same roles, in the same order', () => {
    expect(EXPERIENCE.map((entry) => entry.id)).toEqual(RESUME.map((entry) => entry.id));
  });

  it.each(RESUME)('$employer: $title, $range', ({ id, employer, title, range }) => {
    const entry = EXPERIENCE.find((item) => item.id === id);
    expect(entry?.title).toBe(employer);
    expect(entry?.role).toBe(title);
    expect(entry?.overline).toBe(`${employer} · ${range}`);
    expect(entry?.fig.meta).toBe(range);
  });

  it('shows no role as current, because the resume has none', () => {
    for (const entry of EXPERIENCE) expect(entry.overline).not.toMatch(/present|current/i);
  });
});
