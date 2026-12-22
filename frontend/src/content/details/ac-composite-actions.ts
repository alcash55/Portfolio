import type { Detail } from '../detailTypes';
import { node, link } from '../diagramBuilders';
import { GH } from './constants';

export const acCompositeActions: Detail = {
  slug: 'ac-composite-actions',
  kind: 'project',
  name: 'AC Composite Actions', // AC-01
  summary:
    'Reusable GitHub Actions that my other repos call from CI. They scan pull requests for secrets, run an accessibility check, spellcheck markdown, score a resume PDF and list the changed files. Each check reports back as one pull request comment that it keeps current.', // AC-02
  stack: 'JavaScript, GitHub Actions, Bun, Vitest', // AC-03
  links: [{ label: 'View on GitHub', href: `${GH}ac-composite-actions` }], // AC-04
  // The diagram already names the actions, and the home page lists them.
  media: { kind: 'none' },
  diagram: {
    nodes: [
      node({ id: 'wf', label: 'Consumer repo workflow', sub: '', col: 1, y: 150 }),
      node({ id: 'diff', label: 'diff', sub: 'Lists changed files', col: 1, y: 0 }),
      node({ id: 'gh', label: 'GitHub API', sub: '', col: 3, y: 0 }),
      node({ id: 'spell', label: 'markdown-checks', sub: 'spellcheck', col: 3, y: 120 }),
      node({ id: 'ats', label: 'ats-check', sub: 'Scores a resume PDF', col: 3, y: 210 }),
      node({ id: 'dc', label: 'notifications', sub: 'PR comment or Discord', col: 3, y: 300 }),
      node({
        id: 'leak',
        label: 'security/betterleaks',
        sub: 'Scans PR commits for secrets',
        col: 1,
        y: 300,
      }),
    ],
    edges: [
      link({
        from: 'wf',
        fromSide: 't',
        to: 'diff',
        toSide: 'b',
        text: 'Consumer repo workflow to the diff action: calls it at @main with a PR number.',
        fromAt: 0.3,
        toAt: 0.3,
      }),
      link({
        from: 'diff',
        fromSide: 'r',
        to: 'gh',
        toSide: 'l',
        text: 'diff action to GitHub API: lists changed files, 30 a page.',
      }),
      link({
        from: 'diff',
        fromSide: 'b',
        to: 'wf',
        toSide: 't',
        text: 'diff action to Consumer repo workflow: returns DIFF and the file list.',
        fromAt: 0.7,
        toAt: 0.7,
      }),
      link({
        from: 'wf',
        fromSide: 'r',
        to: 'spell',
        toSide: 'l',
        text: 'Consumer repo workflow to markdown-checks spellcheck: checks the changed markdown.',
        fromAt: 0.2,
        toAt: 0.5,
      }),
      link({
        from: 'wf',
        fromSide: 'r',
        to: 'ats',
        toSide: 'l',
        text: 'Consumer repo workflow to ats-check: scores the resume PDF.',
        fromAt: 0.5,
        toAt: 0.5,
      }),
      link({
        from: 'wf',
        fromSide: 'r',
        to: 'dc',
        toSide: 'l',
        text: 'Consumer repo workflow to notifications: posts the result as a PR comment or a Discord message.',
        fromAt: 0.8,
        toAt: 0.5,
      }),
      link({
        from: 'wf',
        fromSide: 'b',
        to: 'leak',
        toSide: 't',
        text: 'Consumer repo workflow to security/betterleaks: scans the pull request commits for secrets at a pinned commit.',
        fromAt: 0.5,
        toAt: 0.5,
      }),
    ],
    alt: 'A workflow in a consumer repo calls the diff action at @main with a pull request number. The action lists the changed files from the GitHub API, 30 to a page, and returns the diff and the file list. The same workflow can then run markdown-checks spellcheck on the changed markdown, run ats-check on a resume PDF, and post the result through the notifications action as a PR comment or a Discord message. Separately, the workflow runs the security/betterleaks secret scan on the pull request commits, pinned to one reviewed commit of the repo.',
  },
  built: [
    'Consumers reference the actions at `@main`, so every change is live the moment it lands and renaming an input breaks callers at once. That is why I rebuilt the `diff` action.', // AC-05
    'It ran, but it was wrong in four ways. Two outputs were set by the script and never declared in `action.yml`. An empty pull request exited before setting `DIFF`. The file list was unpaginated, so any pull request over 30 files was truncated. And `parseInt` accepted `12abc` as PR 12.', // AC-06
    'The newest action, `security/betterleaks`, scans for secrets. It downloads a pinned Betterleaks release and checks its SHA256 before running it. A finding fails the check and is reported with the secret redacted.', // AC-06a
    "The scan job can only read. A separate reporter job posts the comment, so pull requests from forks and Dependabot get one too. Before posting, the reporter checks that the result belongs to the pull request's latest commit, so a stale scan cannot overwrite a newer one. Consumers pin a reviewed commit for this action instead of `@main`.", // AC-06b
  ],
  stats: [
    {
      figure: '11',
      label:
        'of my repos run the secret scan in CI, including Portfolio, Little-Town and Golem Miners. Each was added by its own rollout pull request.', // AC-07
    },
    {
      figure: '26 min',
      label:
        "from an outside contributor's report to the merged fix. The accessibility check never ran, because yarn reserves the word check.", // AC-08
    },
    {
      figure: '36',
      label:
        'tests cover the `diff` action. The PR-number tests failed against the first implementation, which is the bug they existed to find.', // AC-08b
    },
  ],
};
