import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { withQuery } from '~/test/query';

// Test helper. Home pieces use router links, so they need a router around them, and some read
// the API through a query, so they need a client.
export async function renderInRouter(ui: ReactElement): Promise<RenderResult> {
  const rootRoute = createRootRoute({ component: () => ui });
  const child = (path: string) =>
    createRoute({ getParentRoute: () => rootRoute, path, component: () => null });
  const router = createRouter({
    routeTree: rootRoute.addChildren([child('/projects/$slug'), child('/experience/$slug')]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  await router.load();
  return render(withQuery(<RouterProvider router={router} />));
}
