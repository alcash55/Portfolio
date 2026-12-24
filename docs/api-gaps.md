# Go API coverage of the frontend

Each row is something a page needs from the API, the handler that serves it at HEAD, and what is
missing. Checked against `backend/internal/routes/routes.go` and a search of `frontend/src` and
`frontend/e2e` for every `/api/v1` path.

## What the pages ask for

| Component or route                                 | Data it needs                                      | Handler today                                         | Gap |
| -------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------- | --- |
| Contact form (`sendContact.ts`)                    | Accept `{name, email, message, website}`, answer `200`, `400`, `413`, `429` or `502` | `POST /api/v1/contact`, rate limited | None |
| AC Composite Actions figure (`ChecksFigure.tsx`)   | `{actions: [{name, description}], treeSha, stale}` | `GET /api/v1/ci-actions`                              | None |
| About contribution graph (`ContributionGraph.tsx`) | `{weeks: [{start, days}], stale}`                  | `GET /api/v1/contributions`                           | None |
| `/resume` Worker route (`lib/resume.ts`)           | The fullstack PDF                                  | `GET /api/v1/resume`                                  | None |
| Golem Miners launcher and build proxy (`lib/golemBuild.ts`, `lib/golemLatest.ts`) | Newest tag, then four build files | `GET /api/v1/golem-miners/latest`, `GET /api/v1/golem-miners/builds/:tag/:file` | None |
| Project and role pages, certificates, education, home diagrams | Static content                         | None. They read `frontend/src/content/`.              | None, by design. A content API would add a cold-start dependency to pages that render with no API today. |

No page is missing a handler.

## Handlers no page calls

| Handler                                           | Caller today                                | Note |
| ------------------------------------------------- | ------------------------------------------- | ---- |
| `GET /api/v1/projects`                            | None. No file under `frontend/src` or `frontend/e2e` mentions the path. | The redesign moved project data into `src/content/`. The handler, its `PROJECT_REPOS` setting, its tests and its README section remain. |
| `GET /api/v1/resume/:variant`, `GET /api/v1/resume/status` | None from the frontend. | The `frontend`, `backend` and `fullstack` PDFs and the diagnostic page are reachable by hand, and the README documents `status` as the way to debug a broken resume link. Keep. |

## Issue drafts

Not filed. The lead or Alex decides.

1. **Remove or keep `GET /api/v1/projects`.** Nothing calls it. Removing it drops `projects.go`, its
   tests, `PROJECT_REPOS`, the README section and the SECURITY.md entry. Keeping it costs nothing at
   runtime. Needs Alex's decision.
