import { focusManager, onlineManager } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ContributionWeek } from '~/lib/contributions';
import { newTestClient, renderWithQuery, withQuery } from '~/test/query';
import { ContributionGraph } from './ContributionGraph';

const pending = () => new Promise<null>(() => {});

const weeks: ContributionWeek[] = [
  { start: '2026-11-08', days: [0, 2, 5, 12, 30, 0, 0] },
  { start: '2026-11-15', days: [7, 1, 33] },
];

afterEach(() => {
  vi.restoreAllMocks();
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
});

describe('ContributionGraph', () => {
  it('holds a blank grid of the final size while the API answers', () => {
    renderWithQuery(<ContributionGraph load={pending} />);

    const grid = screen.getByTestId('contribution-grid');
    expect(grid.children).toHaveLength(26 * 7);
    expect(grid.querySelectorAll('[data-level="0"]')).toHaveLength(26 * 7);
    expect(screen.getByText('Loading GitHub activity')).toBeInTheDocument();
  });

  it('keeps square cells when the API sends fewer weeks than the grid holds', async () => {
    renderWithQuery(<ContributionGraph load={() => Promise.resolve(weeks)} />);

    await screen.findByText('90 contributions on GitHub since November');
    // Two columns would stretch each square to half the grid's width.
    expect(screen.getByTestId('contribution-grid')).toHaveStyle({
      gridTemplateColumns: 'repeat(26, minmax(0, 1fr))',
    });
  });

  it('shades each day and says how many contributions it shows', async () => {
    renderWithQuery(<ContributionGraph load={() => Promise.resolve(weeks)} />);

    expect(
      await screen.findByText('90 contributions on GitHub since November'),
    ).toBeInTheDocument();
    const levels = [...screen.getByTestId('contribution-grid').children].map((cell) =>
      cell.getAttribute('data-level'),
    );
    // The second week ends on Tuesday, so its last four squares are blank.
    expect(levels).toEqual([
      '0',
      '1',
      '2',
      '3',
      '4',
      '0',
      '0',
      '2',
      '1',
      '4',
      null,
      null,
      null,
      null,
    ]);
  });

  it('keeps the grid, dimmed, and says so when the API has no answer', async () => {
    renderWithQuery(<ContributionGraph load={() => Promise.resolve(null)} />);

    expect(await screen.findByText('GitHub activity did not load.')).toBeInTheDocument();
    const grid = screen.getByTestId('contribution-grid');
    expect(grid.children).toHaveLength(26 * 7);
    expect(grid).toHaveAttribute('data-state', 'failed');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('treats six quiet months like a failed load, so the page never shows a bright empty grid', async () => {
    const quiet: ContributionWeek[] = [{ start: '2026-11-08', days: [0, 0, 0, 0, 0, 0, 0] }];
    renderWithQuery(<ContributionGraph load={() => Promise.resolve(quiet)} />);

    expect(await screen.findByText('GitHub activity did not load.')).toBeInTheDocument();
    expect(screen.getByTestId('contribution-grid')).toHaveAttribute('data-state', 'failed');
    expect(screen.queryByText(/contributions on GitHub since/)).not.toBeInTheDocument();
  });

  it('asks the API again when Try again is pressed', async () => {
    const load = vi
      .fn<() => Promise<ContributionWeek[] | null>>()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(weeks);
    renderWithQuery(<ContributionGraph load={load} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByText('90 contributions on GitHub since November'),
    ).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('shows the loading state again while a retry waits', async () => {
    const load = vi
      .fn<() => Promise<ContributionWeek[] | null>>()
      .mockResolvedValueOnce(null)
      .mockReturnValueOnce(pending());
    renderWithQuery(<ContributionGraph load={load} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    // Query tells the component on its next tick, not inside the click.
    expect(await screen.findByText('Loading GitHub activity')).toBeInTheDocument();
    expect(screen.getByTestId('contribution-grid')).toHaveAttribute('data-state', 'loading');
  });

  describe('when the API is slow', () => {
    afterEach(() => vi.useRealTimers());

    it('says the API is waking up after a few seconds, without moving the grid', () => {
      vi.useFakeTimers();
      renderWithQuery(<ContributionGraph load={pending} />);
      expect(screen.getByText('Loading GitHub activity')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(4_000);
      });

      expect(screen.getByText('Still loading, the API is waking up')).toBeInTheDocument();
      expect(screen.getByTestId('contribution-grid').children).toHaveLength(26 * 7);
    });
  });

  it('hides the squares from screen readers, which get the sentence instead', () => {
    renderWithQuery(<ContributionGraph load={pending} />);
    expect(screen.getByTestId('contribution-grid')).toHaveAttribute('aria-hidden', 'true');
  });

  describe('as a query', () => {
    const answer = () => Promise.resolve(weeks);
    const SUMMARY = '90 contributions on GitHub since November';

    it('never asks the API during a server render', () => {
      const load = vi.fn(answer);
      const html = renderToString(withQuery(<ContributionGraph load={load} />));
      expect(load).not.toHaveBeenCalled();
      expect(html).toContain('Loading GitHub activity');
    });

    it('reuses the answer when the graph mounts again, so a second visit asks nothing', async () => {
      const load = vi.fn(answer);
      const client = newTestClient();
      const first = renderWithQuery(<ContributionGraph load={load} />, client);
      await screen.findByText(SUMMARY);
      first.unmount();

      renderWithQuery(<ContributionGraph load={load} />, client);

      expect(await screen.findByText(SUMMARY)).toBeInTheDocument();
      expect(load).toHaveBeenCalledTimes(1);
    });

    it('asks again on the next mount after an empty answer, so a woken API gets a second chance', async () => {
      const load = vi
        .fn<() => Promise<ContributionWeek[] | null>>()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(weeks);
      const client = newTestClient();
      const first = renderWithQuery(<ContributionGraph load={load} />, client);
      await screen.findByText('GitHub activity did not load.');
      first.unmount();

      renderWithQuery(<ContributionGraph load={load} />, client);

      expect(await screen.findByText(SUMMARY)).toBeInTheDocument();
      expect(load).toHaveBeenCalledTimes(2);
    });

    it('does not ask again when the tab regains focus or the network returns after an empty answer', async () => {
      // An empty answer is stale at once, so only the refetch options keep this from asking again.
      const load = vi.fn(() => Promise.resolve(null));
      renderWithQuery(<ContributionGraph load={load} />);
      await screen.findByText('GitHub activity did not load.');

      await act(async () => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
        onlineManager.setOnline(false);
        onlineManager.setOnline(true);
        // Query resumes work after a reconnect on a later tick.
        await new Promise((resolve) => setTimeout(resolve, 50));
      });

      expect(load).toHaveBeenCalledTimes(1);
    });

    it('does not repeat a load that throws, which would cost the visitor another timeout', async () => {
      const load = vi.fn<() => Promise<ContributionWeek[] | null>>(() =>
        Promise.reject(new Error('boom')),
      );
      renderWithQuery(<ContributionGraph load={load} />);

      expect(await screen.findByText('GitHub activity did not load.')).toBeInTheDocument();
      // Query waits one second before its first default retry.
      await act(() => new Promise((resolve) => setTimeout(resolve, 1_200)));
      expect(load).toHaveBeenCalledTimes(1);
    });

    it('still asks when the browser reports it is offline, as a plain fetch would', async () => {
      onlineManager.setOnline(false);
      const load = vi.fn(answer);
      renderWithQuery(<ContributionGraph load={load} />);

      expect(await screen.findByText(SUMMARY)).toBeInTheDocument();
      expect(load).toHaveBeenCalledTimes(1);
    });
  });
});
