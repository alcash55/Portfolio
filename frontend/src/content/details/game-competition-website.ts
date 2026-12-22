import type { Detail } from '../detailTypes';
import { node, link } from '../diagramBuilders';
import { GH } from './constants';

export const gameCompetitionWebsite: Detail = {
  slug: 'game-competition-website',
  kind: 'project',
  name: 'Game Competition Website', // GC-01
  summary:
    'A web app for running OSRS bingo competitions. Teams race to complete tasks on a shared board, and admins review proof screenshots from Discord. Scores come from a scheduled ETL pipeline that pulls player stats from the OSRS hiscores into Postgres.', // GC-02
  stack: 'React, TypeScript, MUI, Vite, Node.js, Express, Supabase, PostgreSQL, Discord API', // GC-03
  links: [
    { label: 'Open the live site', href: 'https://diamond-dogs-bingo.onrender.com/' },
    { label: 'View on GitHub', href: `${GH}Little-Town` },
  ], // GC-04
  media: {
    kind: 'reveal',
    src: '/media/bingo-journey.mp4',
    poster: '/media/bingo-journey-poster.webp',
    label:
      'Recording of the Game Competition Website on demo data: the bingo board, the board builder, the team drafter, the hiscores table and the standings by team',
    caption: 'Recorded on demo data',
  },
  diagram: {
    nodes: [
      node({ id: 'player', label: 'Player browser', sub: '', col: 0, y: 130 }),
      node({ id: 'api', label: 'Express API', sub: '', col: 2, y: 130 }),
      node({ id: 'auth', label: 'Supabase auth', sub: '', col: 4, y: 30 }),
      node({ id: 'pg', label: 'Supabase Postgres', sub: '', col: 4, y: 130 }),
      node({ id: 'osrs', label: 'OSRS hiscores API', sub: '', col: 3, y: 260 }),
      node({ id: 'bot', label: 'Discord bot', sub: '', col: 0, y: 340 }),
      node({ id: 'bucket', label: 'Private screenshot bucket', sub: '', col: 1, y: 340 }),
      node({ id: 'admin', label: 'Admin review page', sub: '', col: 2, y: 340 }),
      node({ id: 'snap', label: 'Snapshot job', sub: 'Every 20 minutes', col: 4, y: 260 }),
      node({ id: 'vocab', label: 'Vocabulary job', sub: 'Once a day', col: 4, y: 480 }),
      node({ id: 'wom', label: 'Wise Old Man', sub: 'Approved renames', col: 4, y: 370 }),
      node({ id: 'drift', label: 'Drift check', sub: 'Health endpoint', col: 4, y: 590 }),
    ],
    edges: [
      link({
        from: 'player',
        fromSide: 'r',
        to: 'api',
        toSide: 'l',
        text: 'Player browser to Express API: requests with a JWT.',
      }),
      link({
        from: 'api',
        fromSide: 'r',
        to: 'auth',
        toSide: 'l',
        text: 'Express API to Supabase auth: checks the role.',
        fromAt: 0.2,
        toAt: 0.5,
      }),
      link({
        from: 'api',
        fromSide: 'r',
        to: 'pg',
        toSide: 'l',
        text: 'Express API to Supabase Postgres: boards, teams and scores.',
      }),
      link({
        from: 'api',
        fromSide: 'r',
        to: 'osrs',
        toSide: 'l',
        text: 'Express API to OSRS hiscores API: looks a player up when they register.',
        fromAt: 0.8,
        toAt: 0.5,
      }),
      link({
        from: 'bot',
        fromSide: 'r',
        to: 'bucket',
        toSide: 'l',
        text: 'Discord bot to Private screenshot bucket: ingests channel screenshots.',
      }),
      link({
        from: 'admin',
        fromSide: 't',
        to: 'api',
        toSide: 'b',
        text: 'Admin review page to Express API: approve or deny each one.',
      }),
      link({
        from: 'api',
        fromSide: 't',
        to: 'pg',
        toSide: 't',
        text: 'Express API to Supabase Postgres: approved drops count toward the team score.',
        fromAt: 0.7,
        toAt: 0.3,
      }),
      link({
        from: 'snap',
        fromSide: 'l',
        to: 'osrs',
        toSide: 'r',
        text: "Snapshot job to OSRS hiscores API: extracts every player's stats each 20 minutes, retrying failures and serving a cached copy if the API is down.",
      }),
      link({
        from: 'snap',
        fromSide: 't',
        to: 'pg',
        toSide: 'b',
        text: "Snapshot job to Supabase Postgres: loads each player's skills and activities as a snapshot, which the scoring engine reads.",
      }),
      link({
        from: 'snap',
        fromSide: 'b',
        to: 'wom',
        toSide: 't',
        text: 'Snapshot job to Wise Old Man: when a name stops resolving, follows approved renames and checks the new name on the hiscores.',
      }),
      link({
        from: 'vocab',
        fromSide: 'l',
        to: 'osrs',
        toSide: 'b',
        text: 'Vocabulary job to OSRS hiscores API: reads the skill and activity names from one hiscores response.',
      }),
      link({
        from: 'vocab',
        fromSide: 'r',
        to: 'pg',
        toSide: 'r',
        text: 'Vocabulary job to Supabase Postgres: stores the names the board builder offers.',
      }),
      link({
        from: 'drift',
        fromSide: 't',
        to: 'vocab',
        toSide: 'b',
        text: 'Drift check to Vocabulary job: compares the stored names with a fresh hiscores probe and flags any mismatch.',
      }),
    ],
    alt: "A player's browser sends requests with a JWT to an Express API, which checks the role through Supabase auth and reads boards, teams and scores from Postgres. The API looks a player up on the OSRS hiscores API when they register. A Discord bot ingests screenshots from a channel into a private storage bucket. An admin approves or denies each one on a review page, and approved drops count toward the team score. Separately, a snapshot job runs every 20 minutes: it extracts each player's stats from the OSRS hiscores API and loads them into Postgres as snapshots, and when a name stops resolving it follows approved renames on Wise Old Man. A daily vocabulary job stores the skill and activity names from the hiscores, and a drift check compares them with a fresh probe.",
  },
  built: [
    'Admins build boards, draft teams and review evidence from their own panel. Access is role-based, with JWT auth through Supabase.', // GC-05
    'Tile completions arrive as screenshots. A Discord bot ingests them from a channel into a private bucket, an admin approves or denies each one, and approved drops count toward the team score.', // GC-06
    "The scores run on a small ETL pipeline. While a bingo runs, a job extracts each player's stats from the OSRS hiscores API every 20 minutes. It retries failed calls and serves cached data if the API is down. It shapes the response into skills and activities and loads a snapshot into Postgres. The scoring engine reads those snapshots, so a tile clears when the numbers move.", // GC-06b
    "Two more jobs keep it accurate. A daily job refreshes the skill and activity names, bosses included, that the board builder offers, taken from the same hiscores response the scorer reads, and a health check flags any drift. When a player's name stops resolving, the job follows approved renames on Wise Old Man, checks the new name on the hiscores, then updates the player and logs the change.", // GC-06c
    'The recording runs on demo data, not a real competition.', // GC-06a
  ],
  stats: [
    {
      figure: '888',
      label:
        'tests pass: 629 on the backend, run against a real local database, and 259 on the frontend.', // GC-07
    },
    {
      figure: '422 to 22 KB',
      label:
        'of code on the team table page after dropping the data grid. The table used to need sideways scrolling and now fits the page.', // GC-08a
    },
  ],
};
