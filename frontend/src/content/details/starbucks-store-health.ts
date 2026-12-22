import type { Detail } from '../detailTypes';
import { node, link } from '../diagramBuilders';

export const starbucksStoreHealth: Detail = {
  slug: 'starbucks-store-health',
  kind: 'experience',
  name: 'Starbucks UK Store Health', // SH-01
  summary:
    'A React dashboard that shows technology health for Starbucks UK stores, rolled up from store to country. It runs on live API data and was used in management presentations.', // SH-02
  status: {
    role: 'UI Engineer I.',
    text: 'NCR, 7/2021 to 4/2023. This page has a diagram and no screenshots, because the dashboard belongs to NCR.', // SH-03
  },
  stack: 'React, MUI, Figma, FigJam, Design Systems, Accessibility, Google Tag Manager', // SH-04
  links: [],
  media: { kind: 'none' },
  diagram: {
    nodes: [
      node({ id: 'int', label: 'User interviews', sub: 'Starbucks UK', col: 0, y: 0 }),
      node({ id: 'fig', label: 'Personas and journeys', sub: 'Mapped in FigJam', col: 1, y: 0 }),
      node({ id: 'figma', label: 'Figma designs', sub: 'Store to country views', col: 2, y: 0 }),
      node({ id: 'dash', label: 'React dashboard', sub: 'Live API data', col: 3, y: 0 }),
      node({ id: 'store', label: 'Store view', sub: 'Technology health', col: 4, y: 0 }),
      node({ id: 'country', label: 'Country view', sub: 'Rolled up from stores', col: 4, y: 150 }),
      node({ id: 'api', label: 'Digital Connected Services API', sub: '', col: 3, y: 150 }),
      node({ id: 'mgmt', label: 'Management presentations', sub: '', col: 2, y: 150 }),
    ],
    edges: [
      link({
        from: 'int',
        fromSide: 'r',
        to: 'fig',
        toSide: 'l',
        text: 'User interviews to Personas and journeys: what users said shaped the personas and journeys mapped in FigJam.',
      }),
      link({
        from: 'fig',
        fromSide: 'r',
        to: 'figma',
        toSide: 'l',
        text: 'Personas and journeys to Figma designs: designs iterated in Figma.',
      }),
      link({
        from: 'figma',
        fromSide: 'r',
        to: 'dash',
        toSide: 'l',
        text: 'Figma designs to React dashboard: the dashboard is built from the designs.',
      }),
      link({
        from: 'dash',
        fromSide: 'r',
        to: 'store',
        toSide: 'l',
        text: 'React dashboard to Store view: shows technology health for each store.',
      }),
      link({
        from: 'store',
        fromSide: 'b',
        to: 'country',
        toSide: 't',
        text: 'Store view to Country view: rolls the stores up to country level.',
      }),
      link({
        from: 'api',
        fromSide: 't',
        to: 'dash',
        toSide: 'b',
        text: 'Digital Connected Services API to React dashboard: supplies live data.',
      }),
      link({
        from: 'dash',
        fromSide: 'b',
        to: 'mgmt',
        toSide: 't',
        text: 'React dashboard to Management presentations: the dashboard was used in them.',
        fromAt: 0.2,
        toAt: 0.8,
      }),
    ],
    alt: 'Alex interviewed Starbucks UK users, mapped personas and journeys in FigJam, and iterated designs in Figma. The React dashboard was built from those designs. It reads live data from the API of the Digital Connected Services team, shows technology health for each store, and rolls the stores up to country level. Management used the dashboard in presentations.', // SH-06
  },
  built: [
    'We interviewed about seven Starbucks UK users across different levels and personas. I then mapped personas and journeys in FigJam.', // SH-07
    'Designs for the store-to-country views went through several rounds in Figma before I built the React dashboard.', // SH-08
    'The dashboard reads live data from an API. I partnered with the Digital Connected Services team on the design of that API.', // SH-09
    "Alongside Store Health, I built React components for the NCR Design System with its designers. I also added accessibility scoring to CI, which posts each build's result to PRs and Slack, and instrumented digital connected services with Google Tag Manager and FullStory.", // SH-10
    'Before this role I interned at NCR as a Software Engineer, 7/2020 to 9/2020, working on a REST API on Google Cloud Platform.', // SH-11
  ],
};
