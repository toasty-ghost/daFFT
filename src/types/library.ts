export type LibraryCategory = 'Subwoofer' | 'Full-Range'

export interface LibraryEntry {
  id: string
  category: LibraryCategory
  brand: string
  modelName: string
  title: string
  processingPreset: string
  distance: string
  distanceValue: number | null
  distanceUnits: string
  delayLocator: string
  delayLocatorMs: number | null
  analyser: string
  coherenceType: string
  comments: string
  measurementComment: string
  contributor: string
  sourceUrl: string
  csv: string | null
  wav: string | null
  csvAvailable: boolean
  wavAvailable: boolean
  csvFromTraceBookJson: boolean
  errors: string[]
}

export interface LibraryIndex {
  version: number
  name: string
  source: string
  sourceUrl: string
  attribution: string
  categories: Record<LibraryCategory, number>
  contributors: string[]
  entries: LibraryEntry[]
}

export type LibraryLoadMode = 'original' | 'match' | 'hidden'
export type Difficulty = 'easy' | 'normal' | 'hard'

export interface ChallengeAttempt {
  pairNumber: number
  fullRange: string
  subwoofer: string
  agreement: number
  pairs: number
  elapsedSeconds: number
  score: number
  rank: string
}

export interface ChallengeSettings {
  difficulty: Difficulty
  pairCount: number
}
