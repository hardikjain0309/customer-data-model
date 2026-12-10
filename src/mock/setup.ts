import { generateInitialModel, readScaffoldingLocations, readScaffoldingSources } from './generate'
import { hydrate, isHydrated } from './store'

export interface SetupProgress {
  percent: number
  detail: string
}

function pause(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/** Reads the scaffolding files into the in-memory model. Safe to call more than once. */
export async function setupAccount(onProgress: (progress: SetupProgress) => void): Promise<void> {
  if (isHydrated()) {
    onProgress({ percent: 100, detail: 'Account ready' })
    return
  }

  onProgress({ percent: 12, detail: 'Reading locations' })
  await pause(280)
  const locations = await readScaffoldingLocations()

  onProgress({ percent: 42, detail: 'Saving locations' })
  await pause(220)

  onProgress({ percent: 58, detail: 'Reading sources' })
  await pause(320)
  const sources = await readScaffoldingSources()

  onProgress({ percent: 88, detail: 'Suggesting location matches' })
  await pause(220)
  hydrate(generateInitialModel(locations, sources))

  onProgress({ percent: 100, detail: 'Account ready' })
}
