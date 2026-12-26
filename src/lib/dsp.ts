import type {
  AlignmentSuggestion,
  ChannelId,
  Measurement,
  PhaseAgreement,
  TfPoint,
} from '@/types/measurement'

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

export const wrapPhase = (phase: number) => {
  if (!Number.isFinite(phase)) return Number.NaN
  return ((phase + 180 + 360 * 100) % 360 + 360) % 360 - 180
}

export function applyAdjustments(
  points: TfPoint[],
  delayMs: number,
  gainDb: number,
  polarity: 1 | -1,
): TfPoint[] {
  return points.map((point) => ({
    ...point,
    magnitude: point.magnitude + gainDb,
    phase: wrapPhase(
      point.phase -
        360 * point.frequency * (delayMs / 1000) +
        (polarity === -1 ? 180 : 0),
    ),
  }))
}

export function adjustedMeasurement(measurement: Measurement): TfPoint[] {
  return applyAdjustments(
    measurement.points,
    measurement.delayMs + measurement.concealedDelayMs,
    measurement.gainDb,
    measurement.polarity,
  )
}

export function sampleLogPoints(
  points: TfPoint[],
  minFrequency: number,
  maxFrequency: number,
  maxPoints = 900,
): TfPoint[] {
  if (!points.length || minFrequency <= 0 || maxFrequency <= minFrequency) {
    return []
  }

  const result: TfPoint[] = []
  let cursor = 0
  const logMin = Math.log(minFrequency)
  const logMax = Math.log(maxFrequency)

  for (let index = 0; index < maxPoints; index += 1) {
    const frequency = Math.exp(
      logMin + (index / Math.max(1, maxPoints - 1)) * (logMax - logMin),
    )
    while (
      cursor < points.length - 1 &&
      points[cursor + 1].frequency < frequency
    ) {
      cursor += 1
    }
    const next = Math.min(points.length - 1, cursor + 1)
    const point =
      Math.abs(points[next].frequency - frequency) <
      Math.abs(points[cursor].frequency - frequency)
        ? points[next]
        : points[cursor]
    if (
      point.frequency >= minFrequency * 0.75 &&
      point.frequency <= maxFrequency * 1.25
    ) {
      result.push(point)
    }
  }
  return result
}

function nearestIndex(points: TfPoint[], frequency: number) {
  let low = 0
  let high = points.length - 1
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    if (points[middle].frequency < frequency) low = middle + 1
    else high = middle
  }
  if (low > 0) {
    const before = points[low - 1]
    const after = points[low]
    if (
      Math.abs(Math.log(before.frequency) - Math.log(frequency)) <
      Math.abs(Math.log(after.frequency) - Math.log(frequency))
    ) {
      return low - 1
    }
  }
  return low
}

export function interpolatePoint(
  points: TfPoint[],
  frequency: number,
): TfPoint | null {
  if (points.length < 2 || frequency <= 0) return null
  const right = nearestIndex(points, frequency)
  const left = Math.max(0, right - 1)
  const a = points[left]
  const b = points[Math.min(points.length - 1, left + 1)]
  if (
    frequency < points[0].frequency ||
    frequency > points[points.length - 1].frequency
  ) {
    return null
  }
  if (a.frequency === b.frequency) return { ...a, frequency }

  const logSpan = Math.log(b.frequency) - Math.log(a.frequency)
  const amount = logSpan
    ? (Math.log(frequency) - Math.log(a.frequency)) / logSpan
    : 0
  const phaseDelta = wrapPhase(b.phase - a.phase)
  return {
    frequency,
    magnitude: a.magnitude + (b.magnitude - a.magnitude) * amount,
    phase: wrapPhase(a.phase + phaseDelta * amount),
    coherence: a.coherence + (b.coherence - a.coherence) * amount,
  }
}

function isUsable(point: TfPoint | null, threshold: number, blanking: boolean) {
  return Boolean(
    point &&
      Number.isFinite(point.magnitude) &&
      Number.isFinite(point.phase) &&
      Number.isFinite(point.coherence) &&
      (!blanking || point.coherence >= threshold),
  )
}

export function combineMeasurements(
  a: Measurement,
  b: Measurement,
  threshold: number,
  blanking: boolean,
): TfPoint[] {
  const aPoints = adjustedMeasurement(a)
  const bPoints = adjustedMeasurement(b)
  const sampledA = sampleLogPoints(aPoints, 20, 20000, 1000)
  const result: TfPoint[] = []

  for (const pointA of sampledA) {
    const pointB = interpolatePoint(bPoints, pointA.frequency)
    if (
      !isUsable(pointA, threshold, blanking) ||
      !isUsable(pointB, threshold, blanking)
    ) {
      continue
    }
    const amplitudeA = 10 ** (pointA.magnitude / 20)
    const amplitudeB = 10 ** (pointB!.magnitude / 20)
    const phaseA = (pointA.phase * Math.PI) / 180
    const phaseB = (pointB!.phase * Math.PI) / 180
    const real = amplitudeA * Math.cos(phaseA) + amplitudeB * Math.cos(phaseB)
    const imaginary =
      amplitudeA * Math.sin(phaseA) + amplitudeB * Math.sin(phaseB)
    result.push({
      frequency: pointA.frequency,
      magnitude: 20 * Math.log10(Math.max(1e-9, Math.hypot(real, imaginary))),
      phase: wrapPhase((Math.atan2(imaginary, real) * 180) / Math.PI),
      coherence: Math.min(pointA.coherence, pointB!.coherence),
    })
  }
  return result
}

interface PairedPoint {
  frequency: number
  a: TfPoint
  b: TfPoint
  weight: number
}

function pairedBand(
  aPoints: TfPoint[],
  bPoints: TfPoint[],
  low: number,
  high: number,
): PairedPoint[] {
  const sampled = sampleLogPoints(aPoints, low, high, 90)
  const pairs: PairedPoint[] = []
  for (const a of sampled) {
    const b = interpolatePoint(bPoints, a.frequency)
    if (
      !b ||
      !Number.isFinite(a.magnitude) ||
      !Number.isFinite(a.phase) ||
      !Number.isFinite(b.magnitude) ||
      !Number.isFinite(b.phase)
    ) {
      continue
    }
    const coherenceA = Number.isFinite(a.coherence) ? a.coherence : 0.5
    const coherenceB = Number.isFinite(b.coherence) ? b.coherence : 0.5
    pairs.push({
      frequency: a.frequency,
      a,
      b,
      weight: Math.max(0.02, coherenceA * coherenceB),
    })
  }
  return pairs
}

function agreementFromPairs(pairs: PairedPoint[]): PhaseAgreement {
  let agreement = 0
  let weightTotal = 0
  for (const pair of pairs) {
    const delta = (wrapPhase(pair.a.phase - pair.b.phase) * Math.PI) / 180
    agreement += Math.cos(delta) * pair.weight
    weightTotal += pair.weight
  }
  // 100% means 0° relative phase, 50% means ±90°, and 0% means inversion.
  // A resultant-vector magnitude would incorrectly score any constant offset as 100%.
  return {
    score: clamp((agreement / Math.max(weightTotal, 1e-9) + 1) / 2, 0, 1),
    pairs: pairs.length,
  }
}

export function measurePhaseAgreement(
  a: Measurement,
  b: Measurement,
  low: number,
  high: number,
): PhaseAgreement {
  const pairs = pairedBand(
    adjustedMeasurement(a),
    adjustedMeasurement(b),
    low,
    high,
  )
  return pairs.length >= 4 ? agreementFromPairs(pairs) : { score: 0, pairs: pairs.length }
}

export function estimateAlignment(
  a: Measurement,
  b: Measurement,
  low: number,
  high: number,
  target: ChannelId = 'B',
  preserveGain = false,
): AlignmentSuggestion | null {
  const reference = target === 'B' ? a : b
  const adjustedTarget = target === 'B' ? b : a
  const pairs = pairedBand(
    adjustedMeasurement(reference),
    adjustedMeasurement(adjustedTarget),
    low,
    high,
  )
  if (pairs.length < 4) return null

  let gainDb = 0
  if (!preserveGain) {
    const levelDifferences = pairs
      .map((pair) => pair.a.magnitude - pair.b.magnitude)
      .sort((x, y) => x - y)
    const middle = Math.floor(levelDifferences.length / 2)
    const median =
      levelDifferences.length % 2
        ? levelDifferences[middle]
        : (levelDifferences[middle - 1] + levelDifferences[middle]) / 2
    gainDb = clamp(median, -24, 24)
  }

  let best = {
    delayMs: 0,
    polarity: 1 as 1 | -1,
    score: -1,
  }

  const evaluate = (delayMs: number, polarity: 1 | -1) => {
    let agreement = 0
    let weightTotal = 0
    for (const pair of pairs) {
      const candidate = wrapPhase(
        pair.b.phase -
          360 * pair.frequency * (delayMs / 1000) +
          (polarity === -1 ? 180 : 0),
      )
      const delta = (wrapPhase(pair.a.phase - candidate) * Math.PI) / 180
      agreement += Math.cos(delta) * pair.weight
      weightTotal += pair.weight
    }
    const score = agreement / Math.max(weightTotal, 1e-9)
    if (score > best.score) best = { delayMs, polarity, score }
  }

  for (const polarity of [1, -1] as const) {
    for (let delay = -30; delay <= 30.0001; delay += 0.1) {
      evaluate(delay, polarity)
    }
  }
  const coarseDelay = best.delayMs
  const coarsePolarity = best.polarity
  for (let delay = coarseDelay - 0.12; delay <= coarseDelay + 0.1201; delay += 0.005) {
    evaluate(delay, coarsePolarity)
  }

  return {
    target,
    delayMs: Number(clamp(best.delayMs, -50, 50).toFixed(2)),
    gainDb: Number(gainDb.toFixed(1)),
    polarity: best.polarity,
    preserveGain,
    score: clamp((best.score + 1) / 2, 0, 1),
    pairs: pairs.length,
  }
}

export function formatFrequency(frequency: number) {
  if (frequency >= 1000) {
    return `${(frequency / 1000).toFixed(frequency >= 10000 ? 1 : 2)} kHz`
  }
  return `${frequency.toFixed(frequency < 100 ? 1 : 0)} Hz`
}
