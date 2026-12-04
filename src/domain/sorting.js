import { DomainError, ErrorCodes } from './errors.js';

// Bottom-up merge sort, written by hand (no Array.prototype.sort).
// - Stable: when two items compare equal, the one that came first stays first.
// - Pure: returns a NEW array and never touches the one it was given.
// - O(n log n): log2(n) passes, each pass merges runs in O(n).
export function mergeSort(items, compare) {
  if (!Array.isArray(items)) {
    throw new DomainError(ErrorCodes.VALIDATION, 'mergeSort needs an array');
  }
  if (typeof compare !== 'function') {
    throw new DomainError(ErrorCodes.VALIDATION, 'mergeSort needs a compare function');
  }

  const n = items.length;
  let source = items.slice(); // copy, so the input is never modified
  if (n < 2) return source;
  let target = new Array(n);

  // width = size of the already-sorted runs: 1, 2, 4, 8, ...
  for (let width = 1; width < n; width *= 2) {
    for (let start = 0; start < n; start += 2 * width) {
      const mid = Math.min(start + width, n);
      const end = Math.min(start + 2 * width, n);
      let left = start;
      let right = mid;
      let out = start;

      while (left < mid && right < end) {
        // `<= 0` takes the LEFT item on a tie. That one character is what
        // makes the sort stable.
        if (compare(source[left], source[right]) <= 0) {
          target[out++] = source[left++];
        } else {
          target[out++] = source[right++];
        }
      }
      while (left < mid) target[out++] = source[left++];
      while (right < end) target[out++] = source[right++];
    }
    [source, target] = [target, source]; // the merged pass becomes the input
  }
  return source;
}
