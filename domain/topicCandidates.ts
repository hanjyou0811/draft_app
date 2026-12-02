export type TopicCombinationMode = 'union' | 'intersection';

/** Source order determines result order; candidate names match the save API's trimming. */
export function combineTopicCandidates(
  groups: readonly (readonly string[])[],
  mode: TopicCombinationMode,
): string[] {
  const sets = groups.map(group => new Set(group.map(name => name.trim()).filter(Boolean)));
  if (mode === 'union') return [...new Set(sets.flatMap(set => [...set]))];
  const [first, ...rest] = sets;
  return first ? [...first].filter(name => rest.every(set => set.has(name))) : [];
}
