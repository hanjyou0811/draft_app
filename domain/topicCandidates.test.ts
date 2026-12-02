import assert from 'node:assert/strict';
import { test } from 'node:test';
import { combineTopicCandidates } from './topicCandidates.js';

test('union trims and deduplicates while preserving source and candidate order', () => {
  const groups = [[' みかん ', 'りんご', 'みかん'], ['ぶどう', 'りんご', ''], ['梨']];
  assert.deepEqual(combineTopicCandidates(groups, 'union'), ['みかん', 'りんご', 'ぶどう', '梨']);
  assert.equal(groups[0]?.[0], ' みかん ');
});
test('intersection requires every source and follows the first source order', () => {
  assert.deepEqual(combineTopicCandidates([['b', 'a', 'c', 'b'], ['c', 'b', 'a'], [' a ', 'b']], 'intersection'), ['b', 'a']);
});
test('empty selections, empty sources and disjoint sources are safe', () => {
  for (const mode of ['union', 'intersection'] as const) {
    assert.deepEqual(combineTopicCandidates([], mode), []);
    assert.deepEqual(combineTopicCandidates([['a', 'a']], mode), ['a']);
  }
  assert.deepEqual(combineTopicCandidates([['a'], []], 'intersection'), []);
  assert.deepEqual(combineTopicCandidates([['a'], ['b']], 'intersection'), []);
});
test('case and width remain distinct and results are not truncated at 500', () => {
  assert.deepEqual(combineTopicCandidates([['A', 'a', 'Ａ']], 'union'), ['A', 'a', 'Ａ']);
  const result = combineTopicCandidates([Array.from({ length: 500 }, (_, i) => String(i)), ['last']], 'union');
  assert.equal(result.length, 501);
  assert.equal(result[500], 'last');
});
