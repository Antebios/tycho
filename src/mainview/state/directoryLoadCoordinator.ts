const generations = new WeakMap<object, number>();

export function beginDirectoryLoad(owner: object): number {
  const generation = (generations.get(owner) ?? 0) + 1;
  generations.set(owner, generation);
  return generation;
}

export function isCurrentDirectoryLoad(
  owner: object,
  generation: number,
): boolean {
  return generations.get(owner) === generation;
}

export function invalidateDirectoryLoad(owner: object): void {
  beginDirectoryLoad(owner);
}
