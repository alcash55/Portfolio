import type { ProjectChapterSpec } from './homeTypes';

/**
 * The anchor for the Projects links in the header, the footer and the back links. It
 * lands on the first project chapter, which carries this id instead of its slug.
 */
export const PROJECTS_ANCHOR = 'projects';

const WRITE_UP = 'Read the write-up';
const GITHUB = 'View on GitHub';
const PRIVATE = 'The code is private.';

export const PROJECT_CHAPTERS: readonly ProjectChapterSpec[] = [
  {
    n: 2,
    id: 'portfolio-website',
    anchor: PROJECTS_ANCHOR,
    overline: 'Portfolio Website',
    heading: 'A portfolio with a Go API behind it',
    paragraphs: [
      {
        kind: 'body',
        text: 'This site. A React and TypeScript front end, a Go API behind it, and a browser suite that gates every deploy.',
      },
      {
        kind: 'proof',
        text: "Every page passes axe's WCAG 2.2 AA checks on phone and desktop, in light and dark, on every pull request.",
      },
    ],
    links: [
      { kind: 'write-up', slug: 'portfolio-website', label: WRITE_UP },
      { kind: 'external', label: GITHUB, href: 'https://github.com/alcash55/Portfolio' },
    ],
    fig: { n: 2, label: 'Recording', caption: 'A 20-second tour of this site' },
    reverse: true,
    big: true,
  },
  {
    n: 3,
    id: 'game-competition-website',
    overline: 'Game Competition Website',
    heading: 'Everything an OSRS bingo event needs, in one web app',
    paragraphs: [
      {
        kind: 'body',
        text: 'A web app for running OSRS bingo competitions. Teams race through a shared board and progress comes live from the OSRS hiscores API.',
      },
      {
        kind: 'proof',
        text: 'Admins build the boards and draft the teams. A Discord bot collects screenshots into a review queue, and approved drops score for the team.',
      },
      {
        kind: 'body',
        text: 'The recording logs in, creates a bingo event, opens the overview with player stats, then shows the board. It runs on demo data.',
      },
    ],
    links: [
      { kind: 'write-up', slug: 'game-competition-website', label: WRITE_UP },
      {
        kind: 'external',
        label: 'Open the live site',
        href: 'https://diamond-dogs-bingo.onrender.com/',
      },
      { kind: 'external', label: GITHUB, href: 'https://github.com/alcash55/Little-Town' },
    ],
    fig: {
      n: 3,
      label: 'Recording',
      caption: 'React, TypeScript, Express, Supabase, PostgreSQL',
      meta: 'Demo data',
    },
    reverse: false,
    big: true,
  },
  {
    n: 4,
    id: 'ac-composite-actions',
    overline: 'AC Composite Actions',
    heading: 'CI that 11 of my repos share',
    paragraphs: [
      {
        kind: 'body',
        text: 'Reusable GitHub Actions that my other repos call from CI, from a secret scan to an accessibility check. Each one reports back as a single pull request comment that stays current.',
      },
      {
        kind: 'proof',
        text: "The secret scan runs in 11 of my repos, and pull requests from forks get its report too. An outside contributor's bug report was fixed and merged in 26 minutes.",
      },
    ],
    links: [
      { kind: 'write-up', slug: 'ac-composite-actions', label: WRITE_UP },
      { kind: 'external', label: GITHUB, href: 'https://github.com/alcash55/ac-composite-actions' },
    ],
    fig: { n: 4, label: 'Actions', caption: 'JavaScript, GitHub Actions, Bun, Vitest' },
    reverse: true,
    big: true,
  },
  {
    n: 5,
    id: 'clipper',
    overline: 'Clipper',
    heading: 'From a clip to a Short with one command',
    paragraphs: [
      {
        kind: 'body',
        text: 'An automation pipeline that turns YouTube and Twitch clips into captioned, upload-ready YouTube Shorts. One command runs every step, from fetching clips to uploading.',
      },
      {
        kind: 'proof',
        text: 'One command turns a YouTube or Twitch clip into a captioned, upload-ready Short. 387 tests pass.',
      },
    ],
    links: [
      { kind: 'write-up', slug: 'clipper', label: WRITE_UP },
      {
        kind: 'external',
        label: 'Watch the channel',
        href: 'https://www.youtube.com/@TheCliper-er',
      },
    ],
    note: PRIVATE,
    fig: {
      n: 5,
      label: 'Recording',
      caption: 'TypeScript, Node.js, FFmpeg, yt-dlp, faster-whisper',
    },
    reverse: false,
    big: true,
  },
  {
    n: 6,
    id: 'golem-miners',
    overline: 'Golem Miners',
    heading: 'Dig deep, get rich, wake the golems',
    paragraphs: [
      {
        kind: 'body',
        text: 'A co-op mining game for one to eight players, built in Unity 6 for Steam. Shafted & Sons Mining Co. drops your crew in Scree Hollow with a contract and nothing else. Dig through ground that breaks block by block, crack open gem veins, and haul the loot back to camp to sell.',
      },
      {
        kind: 'proof',
        text: 'Stone golems sleep in lairs on the way down. Wake one and it hurls rock at you until you beat it for its gems. Then take your gold to Roland Dyce, who promises a 100% chance to double your money at roulette. Ignore the green zero. Under the hood, one fix took the browser build from crashing out of memory to generating the world in under a second.',
      },
    ],
    links: [
      { kind: 'write-up', slug: 'golem-miners', label: WRITE_UP },
      {
        kind: 'external',
        label: 'Play in your browser',
        href: '/play/golem-miners/',
        desktopOnly: true,
      },
    ],
    note: PRIVATE,
    afterLinks:
      'Single-player, about 62 MB, for a computer with a keyboard and mouse. Steam co-op does not run in a browser.',
    fig: { n: 6, label: 'Recording', caption: 'Unity 6, C#, Unity Test Framework' },
    reverse: true,
    big: false,
  },
  {
    n: 7,
    id: 'vscode-royalty-theme',
    overline: 'VS Code Royalty Theme',
    heading: 'A color theme that passes contrast checks',
    paragraphs: [
      {
        kind: 'body',
        text: 'A VS Code theme in white, gold and purple. Version 3 rebuilds it so every color passes WCAG AA.',
      },
      {
        kind: 'proof',
        text: 'Keyword contrast raised from 2.96:1 to 8.1:1. A build check blocks any color below WCAG AA.',
      },
    ],
    links: [
      { kind: 'write-up', slug: 'vscode-royalty-theme', label: WRITE_UP },
      {
        kind: 'external',
        label: 'View the Marketplace listing',
        href: 'https://marketplace.visualstudio.com/items?itemName=Alcash55.royaltytheme',
      },
      {
        kind: 'external',
        label: GITHUB,
        href: 'https://github.com/alcash55/Royalty-VS-Code-Theme',
      },
    ],
    fig: { n: 7, label: 'Recording', caption: 'VS Code, Node.js, JSON' },
    reverse: false,
    big: true,
  },
];
