import { siteStats, testCountStat } from '~/lib/siteStats';
import type { Detail, Stat } from '../detailTypes';
import { node, link } from '../diagramBuilders';
import { GH } from './constants';

function optionalStat(stat: Stat | undefined): Stat[] {
  return stat ? [stat] : [];
}

export const portfolioWebsite: Detail = {
  slug: 'portfolio-website',
  kind: 'project',
  name: 'Portfolio Website', // PD-02
  summary:
    'The site you are on: a React and TypeScript front end on Cloudflare Workers, a Go API behind it, and a browser suite that runs on every pull request. The resume, the CI list and the contact form all go through that API.', // PD-03
  stack: 'React, TypeScript, Go, Playwright, GitHub Actions', // PD-04
  links: [
    {
      label: 'Visit the original site (version 1)',
      href: 'https://alcash55.github.io/Portfolio/',
    }, // PD-05
    { label: 'View on GitHub', href: `${GH}Portfolio` }, // PD-06
  ],
  media: {
    kind: 'reveal',
    src: '/media/hero-reveal.mp4',
    poster: '/media/hero-reveal-poster.webp',
    label:
      'Recording of this site: the About headline, the chapter menu opening, a write-up scrolling to its architecture diagram, the Clipper recording playing, and the theme switching from light to dark',
    caption: 'A 20-second tour of this site',
  },
  diagram: {
    nodes: [
      node({ id: 'browser', label: 'Browser', sub: 'Loads the page', col: 0, y: 0 }),
      node({ id: 'host', label: 'Cloudflare Worker', sub: 'Renders the page', col: 1, y: 0 }),
      node({ id: 'react', label: 'React app', sub: 'Asks for the CI list', col: 1, y: 150 }),
      node({ id: 'saved', label: 'Built-in CI list', sub: 'Fallback', col: 0, y: 150 }),
      node({ id: 'api', label: 'Go API', sub: 'Live copy or stale copy', col: 2, y: 150 }),
      node({ id: 'cache', label: 'Cache', sub: 'Checked first', col: 3, y: 150 }),
      node({ id: 'gh', label: 'GitHub API', sub: 'One refresh', col: 4, y: 150 }),
      node({ id: 'discord', label: 'Discord webhook', sub: 'Validated message', col: 3, y: 300 }),
    ],
    edges: [
      link({
        from: 'browser',
        fromSide: 'r',
        to: 'host',
        toSide: 'l',
        text: 'Browser to Cloudflare Worker: loads the page.',
      }),
      link({
        from: 'react',
        fromSide: 'r',
        to: 'api',
        toSide: 'l',
        text: 'React app to Go API: asks for the CI list.',
      }),
      link({
        from: 'api',
        fromSide: 'r',
        to: 'cache',
        toSide: 'l',
        text: 'Go API to Cache: checks it first.',
      }),
      link({
        from: 'cache',
        fromSide: 'r',
        to: 'gh',
        toSide: 'l',
        text: 'Cache to GitHub API: one refresh, however many callers.',
      }),
      link({
        from: 'api',
        fromSide: 'b',
        to: 'react',
        toSide: 'b',
        text: 'Go API to React app: the live list, or the stale copy, flagged.',
        fromAt: 0.3,
        toAt: 0.7,
      }),
      link({
        from: 'react',
        fromSide: 'l',
        to: 'saved',
        toSide: 'r',
        text: 'React app to Built-in CI list: fallback when the API is unreachable.',
      }),
      link({
        from: 'react',
        fromSide: 't',
        to: 'api',
        toSide: 't',
        text: 'React app to Go API: contact form, limited to 5 per minute per IP.',
        fromAt: 0.7,
        toAt: 0.3,
      }),
      link({
        from: 'api',
        fromSide: 'b',
        to: 'discord',
        toSide: 't',
        text: 'Go API to Discord webhook: the validated message.',
        fromAt: 0.8,
        toAt: 0.5,
      }),
      link({
        from: 'host',
        fromSide: 'r',
        to: 'api',
        toSide: 't',
        text: 'Cloudflare Worker to Go API: asks for the resume PDF.',
        fromAt: 0.5,
        toAt: 0.7,
      }),
    ],
    alt: 'The browser loads the page from a Cloudflare Worker. The React app asks the Go API for the CI list. The API checks a cache and, when it is cold, refreshes once from the GitHub API however many callers are waiting. The API returns the live list, or the stale copy with a flag. If the API is unreachable the app shows a built-in list. The contact form posts to the API, which limits each IP to 5 messages a minute and forwards the validated message to a Discord webhook. The Worker also asks the API for the resume PDF, which the API reads from a private GitHub repository through the same cache.',
  },
  built: [
    'A portfolio is easy to fill with claims a reader cannot check. I built this one so the claims can be checked from outside: a resume that streams from a private repository, a CI list read from the repository that defines it, and a browser suite that runs on every pull request.', // PD-09
    'The resume and the CI list come from GitHub through a Go API with a cache and a single-flight refresh. If a refresh fails, the API serves the stale copy and flags it. If the API is unreachable, the CI figure falls back to a built-in list and the resume page offers LinkedIn. The contact form posts to the same API.', // PD-10
  ],
  stats: [
    {
      figure: '10×',
      label:
        'lighter on the first version of this site, 4.03 MB down to 397 KB. Resizing eight images to their measured render size did it, and largest paint fell from 4.4 s to 3.2 s.', // PD-12
    },
    {
      figure: '50 to 2',
      label:
        'GitHub calls when 50 cold requests arrive at once. A cached answer takes 0.3 ms instead of 0.54 s.', // PD-13
    },
    {
      figure: '35 of 40',
      label:
        'requests blocked after I attacked my own contact-form rate limiter and fixed it. Rotating a forged header had let all 40 through, and the first 5 are the intended burst.', // PD-15a
    },
    // PD-16, from the generated test counts
    ...optionalStat(testCountStat(siteStats)),
  ],
};
