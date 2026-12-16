export function isViewSpike(previousViews: number | null, currentViews: number) {
  const previous = previousViews ?? 0;
  const delta = currentViews - previous;
  return previousViews === null
    ? currentViews >= 100_000
    : previous > 0 && delta >= 10_000 && currentViews >= previous * 10;
}
