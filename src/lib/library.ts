import type {
  ChallengeAttempt,
  ChallengeSettings,
  Difficulty,
  LibraryEntry,
  LibraryIndex,
} from '@/types/library'

export function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`
}

export async function fetchLibraryIndex(): Promise<LibraryIndex> {
  const response = await fetch(assetUrl('library/index.json'))
  if (!response.ok) throw new Error('The built-in loudspeaker library could not be loaded.')
  const index = (await response.json()) as LibraryIndex
  if (!Array.isArray(index.entries)) throw new Error('The loudspeaker library index is invalid.')
  return index
}

function randomUnit() {
  const values = new Uint32Array(1)
  window.crypto.getRandomValues(values)
  return values[0] / 4294967296
}

export function randomItem<T>(items: T[]): T {
  if (!items.length) throw new Error('Cannot choose from an empty collection.')
  return items[Math.floor(randomUnit() * items.length)]
}

export function chooseChallengeEntries(entries: LibraryEntry[]) {
  const fullRange = entries.filter((entry) => entry.category === 'Full-Range' && entry.csv)
  const subwoofers = entries.filter((entry) => entry.category === 'Subwoofer' && entry.csv)
  if (!fullRange.length || !subwoofers.length) {
    throw new Error('The library needs full-range and subwoofer CSV measurements for a challenge.')
  }
  return { fullRange: randomItem(fullRange), subwoofer: randomItem(subwoofers) }
}

export function hiddenDelayForDifficulty(difficulty: Difficulty) {
  const range = difficulty === 'easy' ? 2 : difficulty === 'normal' ? 5 : 10
  const minimum = range * 0.25
  const magnitude = minimum + randomUnit() * (range - minimum)
  return Number((randomUnit() < 0.5 ? -magnitude : magnitude).toFixed(2))
}

export function rankAttempt(
  agreement: number,
  pairs: number,
  elapsedSeconds: number,
  settings: ChallengeSettings,
): Pick<ChallengeAttempt, 'score' | 'rank'> {
  const targetSeconds = settings.difficulty === 'easy' ? 180 : settings.difficulty === 'normal' ? 150 : 120
  const timeScore = Math.max(0, 1 - elapsedSeconds / (targetSeconds * 2))
  const score = pairs >= 4 ? Math.round(agreement * 80 + timeScore * 20) : 0
  const rank = score >= 94 ? 'S' : score >= 88 ? 'A+' : score >= 82 ? 'A' : score >= 72 ? 'B' : score >= 60 ? 'C' : score >= 45 ? 'D' : 'F'
  return { score, rank }
}

export function overallRank(attempts: ChallengeAttempt[]) {
  if (!attempts.length) return { score: 0, rank: 'F' }
  const score = Math.round(attempts.reduce((sum, attempt) => sum + attempt.score, 0) / attempts.length)
  const rank = score >= 94 ? 'S' : score >= 88 ? 'A+' : score >= 82 ? 'A' : score >= 72 ? 'B' : score >= 60 ? 'C' : score >= 45 ? 'D' : 'F'
  return { score, rank }
}

export function formatElapsed(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
