# Architecture decisions

Each section names a choice and the constraint behind it. The README says what the pieces are.
This page says why they are shaped this way. [api-gaps.md](api-gaps.md) lists what each page asks
of the Go API.

## Server rendering on Workers, a Go API on Render

The frontend renders on the server so the first response already holds the page text, the
sitemap and the meta tags. `e2e/ssr.spec.ts` and `e2e/seo.spec.ts` check that HTML. The build
targets Cloudflare Workers, so the e2e suite runs `vite preview`, which uses the Workers runtime,
and not the dev server.

The API is a separate Go service on Render's free plan. It holds the tokens (GitHub, Discord
webhook) that must not reach a browser. The free plan spins the service down when idle, and the
next request waits for a cold start. Nobody has measured that wait in this repo. Render documents
about a minute and the code gives no figure, so treat it as tens of seconds and size every timeout
to fail gracefully, not to match a number. `keep-alive.yml` pings `/healthz` to make cold starts
rare, but GitHub can delay scheduled runs, so a cold start still happens.

## Nothing above the fold waits on the API

The cold start sets the rule: no server render may wait for the API. Three paths follow from it.

- The AC Composite Actions figure renders a fixed list on the server, then asks
  `GET /api/v1/ci-actions` after hydration. It swaps the rows in only while the figure is wholly
  below the viewport, so a change in its height moves nothing the reader can see.
- The contribution graph renders a blank 26-week grid on the server and fills it after
  hydration. A failed or empty answer dims the grid and offers a retry, so the section never
  vanishes.
- The contact form shows progress at once. After 4 seconds it says the server is waking, and it
  gives up at 60.

Every browser-side read has its own timeout (5 seconds for ci-actions, 20 for contributions) and
returns `null` on any failure. `null` means "keep the static content", so an API outage
changes no page. `e2e/api-down.spec.ts` checks that.

The `/resume` route and the Golem build proxy are the exceptions. They run on the Worker, and
the visitor asked for a file, so waiting is the point. `/resume` falls through to an explanation
page when the API fails. The Golem proxy answers `502`.

## TanStack Query

Every call the browser makes to the Go API goes through Query. `src/router.tsx` creates a
`QueryClient` per router and calls `setupRouterSsrQueryIntegration`. The client is new for each
router so two server renders never share cached data.

| Call | Query | Where |
| --- | --- | --- |
| `GET /api/v1/ci-actions` | `useQuery`, key `['api', 'ci-actions']` | `ChecksFigure.tsx` |
| `GET /api/v1/contributions` | `useQuery`, key `['api', 'contributions']` | `ContributionGraph.tsx` |
| `POST /api/v1/contact` | `useMutation` | `useContactSend.ts` |

The query functions are the plain `fetchCiActions` and `fetchContributions`, unchanged. Each one
parses the body into typed data at the boundary and answers `null` on any failure, so a query
holds either typed data or the fact that the API had nothing. `null` means "keep the static
content", so an API outage changes no page.

`apiRead` in `src/lib/apiReads.ts` sets the options both reads share. Each default it overrides
would send more requests or repeat a slow failure against an API that sleeps:

- `retry: false`. A failed read already waited out its own timeout. A retry makes the visitor
  wait that long again, up to three more times with the default.
- `refetchOnWindowFocus: false` and `refetchOnReconnect: false`. The page works without these
  answers, so switching tabs is no reason to wake the API.
- `networkMode: 'always'`. The default pauses a query while the browser reports offline, which
  would hold the graph on "Loading" forever. A plain fetch fails and the page moves on.
- `staleTime` is infinite for an answer and zero for `null`. A second visit to the home page in
  the same session asks nothing. After a failure the next mount asks once more, because the API
  may have woken.
- `gcTime: Infinity`. The default drops an unused answer after five minutes, so a visitor who
  read a write-up for longer would ask again on the way back.

A server render never starts a query, so the first byte still does not wait on the API. The
client renders the same loading state the server sent, then the query starts after hydration.
The timeouts (5 seconds, 20 seconds) stay inside the fetch functions with their own
`AbortController`. Query does not cancel a request when a component unmounts, so a visitor who
leaves the page mid-wait still warms the cache for the next mount.

The saved answer never changes a first paint. `ChecksFigure` always starts from the static rows
and applies a saved or fresh answer only while the figure is wholly below the viewport. The
contribution graph's Try again button calls `refetch`, and the loading caption appears on the
next tick, not inside the click.

The Worker's own fetches do not use Query. `/resume` and the Golem build proxy run in a server
route that has no component, no cache to share and no retry to tune, and the visitor asked for a
file, so a plain `fetch` with its timeout is all they need. Query is a client-side cache for
components.

## Build-time configuration

Vite inlines every `VITE_` value into the client bundle, so those values are public.
`VITE_API_URL` and `VITE_SITE_ORIGIN` are fine there. The Discord webhook is not, so it lives in
the API's `WEBHOOK_URL` and the form posts to the API.

Workers Builds has one set of build variables for every branch. `vite.config.ts` blanks the
PostHog token for any branch other than `main`, so previews run with analytics off. A local
`frontend/.env` can bake a real token into a build, so blank both PostHog variables before any
build a browser will open.

## Content and counts

Every page's prose lives in `src/content/`. Components render it and hold none. Test counts on
the site come from `scripts/generate-site-stats.mjs`, which runs before lint, test and build.
CI sets `SITE_STATS_STRICT=1`, so a run fails when the counts cannot be read, where a local run
drops them.

## Golem Miners build proxy

The Unity build is not in the repo or the deploy. The API downloads and checks the release zip,
and the Worker streams four files from it. URLs carry the release tag, so the Worker caches
each file for a year and a new release gets new URLs. The build files are already gzip, so the
Worker sends them with `encodeBody: 'manual'`. Without it the runtime would gzip the stored
gzip a second time.

## Tests never reach a real API

The e2e build sets `VITE_API_URL=http://api.invalid`, which cannot resolve. `e2e/fixtures.ts`
answers every browser API call and fails the test on any call it has no stub for. A passing run
therefore cannot depend on a backend running on the developer's machine.

## CI

Four workflows, two ways of building.

| Workflow                                   | Built how                                        | Why |
| ------------------------------------------ | ------------------------------------------------ | --- |
| `ci.yml`                                   | By hand                                          | See below. |
| `keep-alive.yml`                           | By hand                                          | One `curl` of `/healthz` every 10 minutes to soften the cold start. Nothing to share. |
| `secret-scan.yml`, `secret-scan-comment.yml` | Reusable workflows from `alcash55/ac-composite-actions`, pinned to a commit | The scan is the same in every repo, so one copy there beats six drifting copies. |

`ci.yml` does not call the shared `node-ci.yml` because it would lose checks this repo relies on:

- `node-ci.yml` runs install, lint, typecheck, test and build. It has no format check, and this
  repo's `format:check` is a required step.
- `SITE_STATS_STRICT=1` is set at the top of `ci.yml`. A caller's workflow-level `env` does not
  reach a reusable workflow's jobs, so the strict setting would silently turn off.
- `node-ci.yml` defaults to Bun 1.1.34. This repo's `bun.lock` is format 2, which older Bun
  rejects, so `ci.yml` pins 1.4.2.
- `node-ci.yml` skips a missing script with a notice. `ci.yml` runs each script directly, so a
  renamed or deleted script fails the run.
- The Playwright job (a browser install cached on `bun.lock`, trace upload on failure) and the
  Go job have no shared equivalent, so they stay inline either way.

If `node-ci.yml` gained a format step, a strict-env input and a script-required mode, the
Frontend job could move over. Nothing here changes a workflow.
