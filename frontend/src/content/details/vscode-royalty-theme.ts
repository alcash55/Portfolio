import type { Detail } from '../detailTypes';
import { node, link, exit } from '../diagramBuilders';
import { GH } from './constants';

export const vscodeRoyaltyTheme: Detail = {
  slug: 'vscode-royalty-theme',
  kind: 'project',
  name: 'VS Code Royalty Theme', // RV-01
  summary:
    'A VS Code color theme built from the colors of 16th to 19th century European royalty: white, gold and purple. Version 3 rebuilds it so every color it ships passes WCAG AA.', // RV-02
  stack: 'VS Code, Node.js, JSON', // RV-03
  links: [
    {
      label: 'View the Marketplace listing',
      href: 'https://marketplace.visualstudio.com/items?itemName=Alcash55.royaltytheme',
    },
    { label: 'View on GitHub', href: `${GH}Royalty-VS-Code-Theme` },
  ], // RV-04
  media: {
    kind: 'reveal',
    src: '/media/royalty-vscode.mp4',
    poster: '/media/royalty-vscode-poster.webp',
    label:
      'Animation about the Royalty theme: a keyword color at 2.96 to 1 contrast, the new theme with code typing in, the eight palette colors with their contrast ratios, then 174 color pairs checked with 0 failures',
    caption: 'From 2.96:1 to 174 passing pairs',
  },
  diagram: {
    nodes: [
      node({ id: 'pal', label: 'Palette module', sub: 'One source of color', col: 0, y: 90 }),
      node({ id: 'gen', label: 'Theme generator', sub: 'Writes the theme JSON', col: 1, y: 0 }),
      node({ id: 'json', label: 'Theme JSON', sub: 'Replaces 2110 lines', col: 2, y: 0 }),
      node({
        id: 'mk',
        label: 'VS Code Marketplace',
        sub: 'v3.0.0 not yet published',
        col: 3,
        y: 0,
        planned: true,
      }),
      node({ id: 'cc', label: 'Contrast check', sub: '174 color pairs', col: 1, y: 180 }),
    ],
    edges: [
      link({
        from: 'pal',
        fromSide: 'r',
        to: 'gen',
        toSide: 'l',
        text: 'Palette module to Theme generator: one source of color.',
        fromAt: 0.3,
        toAt: 0.5,
      }),
      link({
        from: 'gen',
        fromSide: 'r',
        to: 'json',
        toSide: 'l',
        text: 'Theme generator to Theme JSON: replaces 2110 hand-kept lines.',
      }),
      link({
        from: 'pal',
        fromSide: 'r',
        to: 'cc',
        toSide: 'l',
        text: 'Palette module to Contrast check: 174 color pairs against their surface.',
        fromAt: 0.7,
        toAt: 0.5,
      }),
      exit({
        from: 'cc',
        fromSide: 'r',
        text: 'Contrast check to the build: fails on any regression.',
      }),
      link({
        from: 'json',
        fromSide: 'r',
        to: 'mk',
        toSide: 'l',
        text: 'Theme JSON to VS Code Marketplace: packaged for it. v3.0.0 is not yet published, so the link is dashed.',
        fromAt: 0.5,
        toAt: 0.5,
        planned: true,
      }),
    ],
    alt: 'One palette module is the source of every color. A generator writes the theme JSON from it, replacing 2110 lines kept by hand. A contrast check measures 174 color pairs against the surface each one renders on and fails the build on any regression. The theme JSON is packaged for the VS Code Marketplace, where version 3.0.0 is not yet published, so that link is dashed.',
  },
  built: [
    'v3.0.0 was an accessibility rebuild. Five of nine syntax colors were below WCAG AA against the editor background, with keywords at 2.96:1 and storage types at 2.45:1.', // RV-05
    'The background was the cause, since nothing reaches AA against a mid-tone gray-purple. I moved it to a deep plum and rebuilt the palette on top. The theme JSON is now generated from one palette module instead of hand-maintained across 2110 lines.', // RV-06
  ],
  stats: [
    {
      figure: '174 of 174',
      label:
        'color pairs pass WCAG AA, and 158 pass AAA. `npm run check` fails the build on any regression.', // RV-07
    },
    {
      figure: '8.1:1',
      label:
        'contrast for keyword text and storage types against the editor background, up from below 3:1. AA asks for 4.5:1.', // RV-07a
    },
    {
      figure: '241 to 43',
      label: 'token rules, from per-language rules down to scope-level ones.', // RV-08
    },
    {
      figure: '187',
      label:
        'installs on the Visual Studio Marketplace. The listing still serves version 2.2.0, and v3.0.0 is on GitHub, not yet published.', // RV-10
    },
  ],
};
