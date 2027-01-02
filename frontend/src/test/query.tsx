import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

/**
 * A client with no defaults of its own, so a test sees the options the component under test
 * sets, not ones the helper hides. Each test builds its own, so no answer leaks between tests.
 */
export function newTestClient(): QueryClient {
  return new QueryClient();
}

export function withQuery(ui: ReactNode, client: QueryClient = newTestClient()): ReactElement {
  return <QueryClientProvider client={client}>{ui}</QueryClientProvider>;
}

/** Renders inside a QueryClientProvider. Pass a client to share its cache across renders. */
export function renderWithQuery(
  ui: ReactNode,
  client: QueryClient = newTestClient(),
): RenderResult & { readonly client: QueryClient } {
  return { client, ...render(withQuery(ui, client)) };
}
