import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeSort } from '../src/domain/sorting.js';

const numeric = (a, b) => a - b;

test('mergeSort sorts numbers', () => {
  assert.deepEqual(mergeSort([5, 2, 9, 1, 5, 6], numeric), [1, 2, 5, 5, 6, 9]);
});

test('mergeSort handles an empty list and a single item', () => {
  assert.deepEqual(mergeSort([], numeric), []);
  assert.deepEqual(mergeSort([7], numeric), [7]);
});

test('mergeSort returns a new array and leaves the input unchanged', () => {
  const input = Object.freeze([3, 1, 2]);
  const result = mergeSort(input, numeric);
  assert.notEqual(result, input);
  assert.deepEqual(input, [3, 1, 2]);
  assert.deepEqual(result, [1, 2, 3]);
});

test('mergeSort is stable: equal items keep their original order', () => {
  const items = [
    { rank: 2, name: 'a' },
    { rank: 1, name: 'b' },
    { rank: 2, name: 'c' },
    { rank: 1, name: 'd' },
    { rank: 2, name: 'e' },
  ];
  const sorted = mergeSort(items, (x, y) => x.rank - y.rank);
  assert.deepEqual(sorted.map((i) => i.name), ['b', 'd', 'a', 'c', 'e']);
});

test('mergeSort matches a trusted sort on 500 random lists', () => {
  for (let run = 0; run < 500; run++) {
    const size = Math.floor(Math.random() * 40);
    const list = Array.from({ length: size }, () => Math.floor(Math.random() * 10));
    assert.deepEqual(mergeSort(list, numeric), [...list].sort(numeric));
  }
});

test('mergeSort rejects bad arguments with VALIDATION', () => {
  assert.throws(() => mergeSort('nope', numeric), { code: 'VALIDATION' });
  assert.throws(() => mergeSort([1], null), { code: 'VALIDATION' });
});
