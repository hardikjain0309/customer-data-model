export function sourcesWithUnmatched(count: number): string {
  return count === 1 ? '1 source has unmatched locations' : `${count} sources have unmatched locations`
}

export function sourcesStale(count: number): string {
  return count === 1 ? '1 source is stale and needs a refresh' : `${count} sources are stale and need a refresh`
}

export function metricsUnreferenced(count: number): string {
  return count === 1 ? '1 metric is not referenced in any table' : `${count} metrics are not referenced in any table`
}

export function locationsUnmatched(count: number): string {
  return count === 1 ? '1 location unmatched' : `${count} locations unmatched`
}
