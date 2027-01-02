import { render, screen, within } from '@testing-library/react';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DETAILS } from '~/content/projects';
import { diagramOf } from '~/test/diagramOf';
import { Diagram } from './Diagram';
import { setReducedMotion, stubIntersectionObserver } from './figureTestKit';
import { defined, nth } from '~/test/dom';

afterEach(() => {
  vi.unstubAllGlobals();
});

const golem = { name: DETAILS['golem-miners'].name, diagram: diagramOf('golem-miners') };

describe('Diagram', () => {
  it('draws the diagram as one image named for the page, with a pointer to the text version', () => {
    render(<Diagram name={golem.name} diagram={golem.diagram} />);
    expect(
      screen.getByRole('img', {
        name: 'Architecture diagram of Golem Miners. A text version follows.',
      }),
    ).toBeInTheDocument();
  });

  it('shows every node label in the drawing', () => {
    render(<Diagram name={golem.name} diagram={golem.diagram} />);
    const svg = screen.getByRole('img');
    for (const node of golem.diagram.nodes) {
      expect(within(svg).getAllByText(node.label).length, node.label).toBeGreaterThan(0);
    }
  });

  it('numbers the flows in a list with the same sentences as the drawing', () => {
    render(<Diagram name={golem.name} diagram={golem.diagram} />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(7);
    expect(nth(items, 0)).toHaveTextContent('Player input to Hotbar, held item.');
    expect(items[6]).toHaveTextContent('VoxelWorld.SetBlock to FishNet');
    expect(items[6]).toHaveAttribute('data-planned');
    expect(items.filter((item) => item.hasAttribute('data-planned'))).toHaveLength(1);
  });

  it('ends with a text version that is the alt text from the data', () => {
    render(<Diagram name={golem.name} diagram={golem.diagram} />);
    const caption = screen.getByText('Text version.').closest('figcaption');
    expect(caption).toHaveTextContent(golem.diagram.alt);
  });

  it('draws the planned edges and nodes dashed, and nothing else', () => {
    const { container } = render(<Diagram name={golem.name} diagram={golem.diagram} />);
    // One planned edge (its group holds paths) and one planned node (its group holds a rect).
    const planned = [...container.querySelectorAll('svg g[data-planned]')];
    expect(planned).toHaveLength(2);
    expect(planned.filter((g) => g.querySelector(':scope > rect'))).toHaveLength(1);
    expect(planned.filter((g) => g.querySelector(':scope > path'))).toHaveLength(1);
  });

  it('draws one badge per numbered flow', () => {
    render(<Diagram name={golem.name} diagram={golem.diagram} />);
    const badges = within(screen.getByRole('img')).getAllByText(/^\d+$/);
    expect(badges.map((t) => t.textContent)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
  });

  it('labels the exit stub The build', () => {
    render(<Diagram name="Theme" diagram={diagramOf('vscode-royalty-theme')} />);
    expect(within(screen.getByRole('img')).getByText('The build')).toBeInTheDocument();
  });

  it('renders a heading only when given a title', () => {
    const { rerender } = render(<Diagram name={golem.name} diagram={golem.diagram} />);
    expect(screen.queryByRole('heading')).toBeNull();
    rerender(
      <Diagram name={golem.name} diagram={golem.diagram} title="Architecture" titleId="h-ad" />,
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Architecture' })).toHaveAttribute(
      'id',
      'h-ad',
    );
  });

  it('ships the final state in the server HTML: no dimmed or running state', () => {
    const html = renderToStaticMarkup(<Diagram name={golem.name} diagram={golem.diagram} />);
    expect(html).toContain('Hotbar');
    // Match the attribute only: class names such as in-data-run:animate-* contain the same text.
    expect(html).not.toMatch(/ data-run[ =>]/);
    expect(html).not.toContain('opacity');
  });

  it('plays the reveal once when the figure scrolls into view', () => {
    const io = stubIntersectionObserver();
    const { container } = render(<Diagram name={golem.name} diagram={golem.diagram} />);
    const figure = defined(container.querySelector('figure'), 'figure');
    expect(figure).not.toHaveAttribute('data-run');
    act(() => io.show(figure));
    expect(figure).toHaveAttribute('data-run');
    expect(io.watching(figure)).toBe(0);
  });

  it('never starts the reveal when the reader prefers reduced motion', () => {
    const io = stubIntersectionObserver();
    setReducedMotion(true);
    const { container } = render(<Diagram name={golem.name} diagram={golem.diagram} />);
    const figure = defined(container.querySelector('figure'), 'figure');
    expect(io.watching(figure)).toBe(0);
    expect(figure).not.toHaveAttribute('data-run');
  });
});
