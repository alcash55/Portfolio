import type { Detail } from '../detailTypes';
import { node, link } from '../diagramBuilders';

export const ncrVoyixDocs: Detail = {
  slug: 'ncr-voyix-docs',
  kind: 'experience',
  name: 'NCR Voyix docs site', // NV-01
  summary:
    "I redesigned and rebuilt the Voyix documentation site in Next.js, including navigation for 2,300+ pages across 23 products. I also built a GitHub Actions pipeline that published Markdown from teams' GitHub repositories.", // NV-02
  status: {
    role: 'Software Engineer II.',
    text: 'NCR Voyix, 4/2023 to 6/2024. This page has a diagram and no screenshots, because the site and its code belong to NCR.', // NV-03
  },
  stack:
    'Next.js, Strapi, remark, GitHub Actions, Node.js, BigQuery, PostgreSQL, Looker, Google Cloud Platform', // NV-04
  links: [],
  media: { kind: 'none' },
  diagram: {
    nodes: [
      node({ id: 'repos', label: 'Product team repos', sub: 'Markdown in GitHub', col: 0, y: 0 }),
      node({ id: 'pr', label: 'PR checks', sub: 'Spelling, Markdown, alt text', col: 1, y: 0 }),
      node({ id: 'remark', label: 'remark', sub: 'Content that passes', col: 2, y: 0 }),
      node({ id: 'strapi', label: 'Strapi', sub: 'Stored as HTML', col: 3, y: 0 }),
      node({ id: 'site', label: 'Next.js docs site', sub: '2,300+ pages', col: 4, y: 0 }),
      node({
        id: 'cmt',
        label: 'PR review comment',
        sub: 'Updates on new commits',
        col: 1,
        y: 150,
      }),
      node({ id: 'ds', label: 'Design-system components', sub: '', col: 4, y: 150 }),
      node({ id: 'four', label: 'Four analytics pipelines', sub: '', col: 0, y: 300 }),
      node({ id: 'bq', label: 'BigQuery', sub: '', col: 1, y: 300 }),
      node({ id: 'lk', label: 'Looker', sub: '', col: 2, y: 300 }),
    ],
    edges: [
      link({
        from: 'repos',
        fromSide: 'r',
        to: 'pr',
        toSide: 'l',
        text: 'Product team repos to PR checks: every pull request runs checks for spelling, Markdown validity and image alt text.',
      }),
      link({
        from: 'pr',
        fromSide: 'r',
        to: 'remark',
        toSide: 'l',
        text: 'PR checks to remark: content that passes goes through remark.',
      }),
      link({
        from: 'remark',
        fromSide: 'r',
        to: 'strapi',
        toSide: 'l',
        text: 'remark to Strapi: loads the content as HTML.',
      }),
      link({
        from: 'strapi',
        fromSide: 'r',
        to: 'site',
        toSide: 'l',
        text: 'Strapi to Next.js docs site: serves 2,300+ pages across 23 products.',
      }),
      link({
        from: 'pr',
        fromSide: 'b',
        to: 'cmt',
        toSide: 't',
        text: 'PR checks to PR review comment: posts the results, and the comment updates as new commits arrive.',
      }),
      link({
        from: 'ds',
        fromSide: 't',
        to: 'site',
        toSide: 'b',
        text: 'Design-system components to Next.js docs site: selected HTML renders as React components.',
      }),
      link({
        from: 'four',
        fromSide: 'r',
        to: 'bq',
        toSide: 'l',
        text: 'Four analytics pipelines to BigQuery: accessibility, Google Tag Manager, Qualtrics and FullStory data.',
      }),
      link({
        from: 'bq',
        fromSide: 'r',
        to: 'lk',
        toSide: 'l',
        text: 'BigQuery to Looker: Looker connects to BigQuery, and the table relationships are modeled there for the dashboards.',
      }),
    ],
    alt: 'Product teams keep Markdown in their own GitHub repositories. Each pull request runs checks for spelling, Markdown validity and image alt text, and the review comment on the pull request updates as new commits arrive. Content that passes goes through remark into Strapi as HTML. The Next.js docs site serves 2,300+ pages across 23 products, and renders selected HTML as React design-system components. Separately, four analytics pipelines for accessibility, Google Tag Manager, Qualtrics and FullStory feed BigQuery. Looker connects to BigQuery, with the table relationships modeled for the dashboards.', // NV-06
  },
  built: [
    "I built a GitHub Actions pipeline on Linux runners that published Markdown from teams' GitHub repositories for 23 products.", // NV-07
    'I built documentation CI that used GitHub API diffs to spellcheck changed words, validate Markdown and image alt text, and update pull request feedback after new commits.', // NV-08
    'I published passing Markdown through remark into Strapi as HTML, then mapped selected HTML elements to design-system React components in the Next.js site.', // NV-09
    'I also restructured the Commerce Design Docs.', // NV-09a
    'I built four analytics pipelines for accessibility, Google Tag Manager, Qualtrics and FullStory data into BigQuery, with Node.js APIs and custom React feedback components on the Qualtrics API. I used Looker and PostgreSQL to model table relationships over that BigQuery data and build the product dashboards.', // NV-10
  ],
};
