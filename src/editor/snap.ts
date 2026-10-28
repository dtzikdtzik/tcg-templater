// Rounds a position to the nearest grid line. A step of null means "don't snap".
export function snapTo(value: number, step: number | null): number {
  if (!step) return value
  // toFixed trims floating-point noise like 0.30000000000000004.
  return Number((Math.round(value / step) * step).toFixed(3))
}
