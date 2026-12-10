export function sourcesWithUnmatched(count: number): string {
  return count === 1 ? '1 source has unmatched locations' : `${count} sources have unmatched locations`
}

export function locationsUnmatched(count: number): string {
  return count === 1 ? '1 location unmatched' : `${count} locations unmatched`
}
