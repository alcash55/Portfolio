/** Every string reachable from a value, so one check covers every field. */
export function allStrings<T>(value: T): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) {
    const items: unknown[] = value;
    return items.flatMap((item) => allStrings(item));
  }
  if (value && typeof value === 'object') {
    const children: unknown[] = Object.values(value);
    return children.flatMap((child) => allStrings(child));
  }
  return [];
}
