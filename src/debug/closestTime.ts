/**
 * Binary search for the entry closest to a time in an ascending list of times.
 *
 * @param sortedTimesSec - Times in seconds, ascending.
 * @param timeSec - Time to look up.
 * @returns Index of the closest entry, or null if the list is empty.
 */
export function findClosestIndex(
  sortedTimesSec: readonly number[],
  timeSec: number,
): number | null {
  let low = 0;
  let high = sortedTimesSec.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if ((sortedTimesSec[mid] ?? Infinity) < timeSec) low = mid + 1;
    else high = mid;
  }
  // low is the first entry at or after timeSec; the closest is it or the one before.
  const after = sortedTimesSec[low];
  const before = sortedTimesSec[low - 1];
  if (after === undefined) return before === undefined ? null : low - 1;
  if (before === undefined) return low;
  return timeSec - before < after - timeSec ? low - 1 : low;
}
