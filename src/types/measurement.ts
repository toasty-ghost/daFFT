import type { LibraryEntry } from '@/types/library'

export type ChannelId = 'A' | 'B'
export type SourceKind = 'CSV' | 'WAV'

export interface TfPoint {
  frequency: number
  magnitude: number
  phase: number
  coherence: number
}

export interface Measurement {
  id: ChannelId
  name: string
  fileName: string
  color: string
  points: TfPoint[]
  sourceKind: SourceKind
  sampleRate: number | null
  originalSampleRate: number | null
  resampled: boolean
  coherenceEstimated: boolean
  arrivalMs: number | null
  delayLocatorMs: number
  delayLocatorSource: 'none' | 'own' | 'shared-a'
  mtwApplied: boolean
  weakHighFrequency: boolean
  highBandRelativeDb: number | null
  peakDbfs: number | null
  timingReference: 'raw' | 'centered-export' | null
  delayMs: number
  concealedDelayMs: number
  gainDb: number
  polarity: 1 | -1
  visible: boolean
  library?: LibraryEntry
}

export interface TraceStyle {
  id: string
  name: string
  color: string
  points: TfPoint[]
  dashed?: boolean
}

export interface PhaseAgreement {
  score: number
  pairs: number
}

export interface AlignmentSuggestion extends PhaseAgreement {
  target: ChannelId
  delayMs: number
  gainDb: number
  polarity: 1 | -1
  preserveGain: boolean
  score: number
  pairs: number
}
