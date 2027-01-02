import { fireEvent, render, screen, within } from '@testing-library/react';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clipperRun } from '~/content/details/clipperRun';
import { defined, nth } from '~/test/dom';
import { setReducedMotion, stubIntersectionObserver } from './figureTestKit';
import { RunFigure } from './RunFigure';
import { STEP_MS } from './useRun';

const steps = clipperRun.phases.flatMap((phase) => phase.steps);

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function draw() {
  const io = stubIntersectionObserver();
  render(<RunFigure run={clipperRun} title="Architecture" titleId="h-ad" />);
  const figure = screen.getByRole('figure');
  const show = (inView = true) => {
    act(() => {
      io.show(figure, inView);
    });
  };
  const wait = (count = 1) => {
    act(() => {
      vi.advanceTimersByTime(STEP_MS * count);
    });
  };
  return { figure, show, wait };
}

const said = () => defined(document.querySelector('[data-narration]'), 'narration').textContent;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('RunFigure on its own', () => {
  it('waits on the first step until it is on screen, then moves one step at a time', () => {
    const { show, wait } = draw();
    wait(3);
    expect(said()).toBe(`Step 1 of 12. ${nth(steps, 0).says}`);
    show();
    wait();
    expect(said()).toBe(`Step 2 of 12. ${nth(steps, 1).says}`);
  });

  it('stops when it leaves the screen and carries on from the same step', () => {
    const { show, wait } = draw();
    show();
    wait();
    show(false);
    wait(5);
    expect(said()).toMatch(/^Step 2 of 12\./);
    show();
    wait();
    expect(said()).toMatch(/^Step 3 of 12\./);
  });

  it('starts over after the last step', () => {
    const { show, wait } = draw();
    show();
    for (let i = 0; i < 12; i += 1) wait();
    expect(said()).toMatch(/^Step 1 of 12\./);
  });

  it('keeps the moving sentence out of every live region', () => {
    draw();
    const line = defined(document.querySelector('[data-narration]'), 'narration');
    expect(line.closest('[aria-live], [role="status"], [role="alert"]')).toBeNull();
  });
});

describe('RunFigure controls', () => {
  it('pauses for good when the visitor asks, and plays again when they ask', () => {
    const { show, wait } = draw();
    show();
    press('Pause animation');
    wait(4);
    show(false);
    show();
    wait(4);
    expect(said()).toMatch(/^Step 1 of 12\./);
    press('Play animation');
    wait();
    expect(said()).toMatch(/^Step 2 of 12\./);
  });

  it('does not start under reduced motion, but plays when asked', () => {
    setReducedMotion(true);
    const { show, wait } = draw();
    show();
    wait(3);
    expect(said()).toMatch(/^Step 1 of 12\./);
    press('Play animation');
    wait();
    expect(said()).toMatch(/^Step 2 of 12\./);
  });

  it('marks the chosen route pressed, explains it and starts it from the first step', () => {
    const { show, wait } = draw();
    show();
    wait(2);
    press('My queue');
    const routes = within(screen.getByRole('group', { name: 'Route' })).getAllByRole('button');
    expect(routes.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
    expect(screen.getByRole('status')).toHaveTextContent(nth(clipperRun.routes, 1).note);
    expect(said()).toMatch(/^Step 1 of 10\./);
  });

  it('passes over the steps a route skips, and says which they are', () => {
    const { show, wait } = draw();
    show();
    press('My queue');
    wait();
    wait();
    expect(said()).toBe('Step 3 of 10. A clip I picked is waiting, so it goes first.');
    wait();
    expect(said()).toMatch(/^Step 4 of 10\. It downloads/);
    const skipped = screen.getAllByText('Skipped').map((el) => el.closest('li'));
    expect(
      skipped.map((li) => within(defined(li, 'step')).getByRole('button').textContent),
    ).toEqual(['Search Twitch', 'Score']);
  });
});

describe('RunFigure steps', () => {
  it('opens and closes each step on its own', () => {
    draw();
    const step = nth(steps, 4);
    const button = screen.getByRole('button', { name: step.name });
    const text = screen.getByText(step.more);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(text).not.toBeVisible();
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(text).toBeVisible();
    expect(button).toHaveAttribute('aria-controls', text.closest('[id]')?.id);
    fireEvent.click(button);
    expect(text).not.toBeVisible();
  });

  it('puts every step, its description and the text version in the server HTML', () => {
    const html = renderToStaticMarkup(
      <RunFigure run={clipperRun} title="Architecture" titleId="h-ad" />,
    );
    const text = new DOMParser().parseFromString(html, 'text/html').body.textContent;
    for (const step of steps) {
      for (const part of [step.name, step.tools, step.says, step.more])
        expect(text).toContain(part);
    }
    expect(text).toContain(clipperRun.alt);
  });
});
