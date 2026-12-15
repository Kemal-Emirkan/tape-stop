/**
 * Divides every value by the largest one, so the maximum becomes 1. Works in place.
 * An array without positive values is left unchanged.
 *
 * @param values - Non-negative values; overwritten.
 * @returns The same array, for chaining.
 */
export function normalizeToMax(values: Float32Array): Float32Array {
  let max = 0;
  for (const value of values) {
    if (value > max) max = value;
  }
  if (max > 0) {
    for (let i = 0; i < values.length; i++) values[i] = (values[i] ?? 0) / max;
  }
  return values;
}

/**
 * Centered moving average. Near the edges it averages over the values that exist.
 *
 * @param values - Input values.
 * @param radiusFrames - Number of neighbors on each side that are included.
 * @returns A new array of the same length.
 */
export function movingAverage(values: Float32Array, radiusFrames: number): Float32Array {
  const count = values.length;
  // Prefix sums make every average O(1); Float64 avoids drift over long songs.
  const prefixSums = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) prefixSums[i + 1] = (prefixSums[i] ?? 0) + (values[i] ?? 0);

  const averaged = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const low = Math.max(0, i - radiusFrames);
    const high = Math.min(count - 1, i + radiusFrames);
    averaged[i] = ((prefixSums[high + 1] ?? 0) - (prefixSums[low] ?? 0)) / (high - low + 1);
  }
  return averaged;
}
