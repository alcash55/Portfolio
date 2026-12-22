/** Narrows a lookup that must succeed. Throws with the name of what was missing. */
export function defined<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`expected ${what} to exist`);
  return value;
}

interface RectParts {
  top?: number;
  height?: number;
  bottom?: number;
}

/** A DOMRect for tests that stub getBoundingClientRect. jsdom does no layout, so only these edges matter. */
export function fakeRect({ top = 0, height = 0, bottom = top + height }: RectParts = {}): DOMRect {
  return {
    x: 0,
    y: top,
    top,
    bottom,
    left: 0,
    right: 0,
    width: 0,
    height,
    toJSON: () => ({}),
  };
}

/** A MediaQueryList that never fires. Tests that need a change event use setSystemPrefersDark. */
export function fakeMediaQuery(query: string, matches: boolean): MediaQueryList {
  return {
    matches,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  };
}

/** Reads an element a test knows is there. Throws instead of returning undefined. */
export function nth<T>(items: readonly T[], index: number): T {
  return defined(items[index], `item ${index} of ${items.length}`);
}
