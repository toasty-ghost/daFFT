import FFT from 'fft.js'
import { clamp, wrapPhase } from '@/lib/dsp'
import type { TfPoint } from '@/types/measurement'

const numericToken = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i

function parseNumber(token: string | undefined) {
  if (!token || token === '*' || token.toLowerCase() === 'nan') {
    return Number.NaN
  }
  return numericToken.test(token.trim()) ? Number(token) : Number.NaN
}

export function parseMeasurementCsv(text: string): TfPoint[] {
  const points: TfPoint[] = []
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)

  for (const line of lines) {
    const tokens = line.trim().split(/\t|;|,|\s+/).filter(Boolean)
    if (tokens.length < 4) continue
    const frequency = parseNumber(tokens[0])
    if (!Number.isFinite(frequency) || frequency <= 0) continue
    const magnitude = parseNumber(tokens[1])
    const phase = parseNumber(tokens[2])
    let coherence = parseNumber(tokens[3])
    if (coherence > 1.5 && coherence <= 100) coherence /= 100
    if (Number.isFinite(coherence)) coherence = clamp(coherence, 0, 1)
    if (
      !Number.isFinite(magnitude) &&
      !Number.isFinite(phase) &&
      !Number.isFinite(coherence)
    ) {
      points.push({ frequency, magnitude, phase, coherence })
      continue
    }
    points.push({ frequency, magnitude, phase, coherence })
  }

  const valid = points.filter(
    (point) => Number.isFinite(point.magnitude) && Number.isFinite(point.phase),
  )
  if (valid.length < 2) {
    throw new Error(
      'No transfer-function rows found. Expected frequency, magnitude, phase, and coherence columns.',
    )
  }
  return points.sort((a, b) => a.frequency - b.frequency)
}

function readWavSampleRate(buffer: ArrayBuffer) {
  const view = new DataView(buffer)
  if (view.byteLength < 44) return null
  let offset = 12
  while (offset + 8 <= view.byteLength) {
    const chunk = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3),
    )
    const size = view.getUint32(offset + 4, true)
    if (chunk === 'fmt ' && offset + 16 <= view.byteLength) {
      return view.getUint32(offset + 12, true)
    }
    offset += 8 + size + (size % 2)
  }
  return null
}

export interface IrPreviewPoint {
  timeMs: number
  levelDb: number
}

export interface WavInspection {
  arrivalMs: number
  peakDbfs: number
  highBandRelativeDb: number
  weakHighFrequency: boolean
  originalSampleRate: number | null
  timingReference: 'raw' | 'centered-export'
  inputIr: IrPreviewPoint[]
}

export interface WavAnalysisOptions {
  delayLocatorMs: number
  delayLocatorSource: 'none' | 'own' | 'shared-a'
  applyMtw: boolean
  levelOffsetDb: number
}

export interface WavAnalysis extends WavInspection {
  points: TfPoint[]
  sampleRate: number
  resampled: boolean
  delayLocatorMs: number
  delayLocatorSource: WavAnalysisOptions['delayLocatorSource']
  mtwApplied: boolean
  levelOffsetDb: number
  processedIr: IrPreviewPoint[]
}

interface DecodedImpulse {
  samples: Float32Array
  originalSampleRate: number | null
  arrivalIndex: number
  centeredExport: boolean
  peakDbfs: number
  dc: number
  fftSize: number
  start: number
  input: number[]
  spectrum: number[]
}

const mtwCenters = [31.25, 62.5, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
// Longer low-frequency windows transition to short, echo-fusion-scale HF windows.
const mtwWidthsMs = [500, 300, 180, 100, 60, 30, 15, 8, 4, 2]

function transform(fft: FFT, input: number[]) {
  const spectrum = fft.createComplexArray()
  fft.realTransform(spectrum, input)
  fft.completeSpectrum(spectrum)
  return spectrum
}

function makeIrPreview(samples: Float32Array, sampleRate: number): IrPreviewPoint[] {
  const bucketCount = Math.min(720, samples.length)
  const preview: IrPreviewPoint[] = []
  for (let bucket = 0; bucket < bucketCount; bucket += 1) {
    const start = Math.floor((bucket * samples.length) / bucketCount)
    const end = Math.max(start + 1, Math.floor(((bucket + 1) * samples.length) / bucketCount))
    let peak = 0
    for (let index = start; index < Math.min(end, samples.length); index += 1) {
      peak = Math.max(peak, Math.abs(samples[index]))
    }
    preview.push({
      timeMs: (start / sampleRate) * 1000,
      levelDb: Math.max(-120, 20 * Math.log10(Math.max(1e-6, peak))),
    })
  }
  return preview
}

function firstSignificantPeak(samples: Float32Array, maximumIndex: number, peak: number) {
  const threshold = peak * 0.35
  for (let index = 1; index < maximumIndex; index += 1) {
    const value = Math.abs(samples[index])
    if (
      value >= threshold &&
      value >= Math.abs(samples[index - 1]) &&
      value > Math.abs(samples[index + 1])
    ) {
      return index
    }
  }
  return maximumIndex
}

async function decodeImpulseResponse(file: File): Promise<DecodedImpulse> {
  const arrayBuffer = await file.arrayBuffer()
  const originalSampleRate = readWavSampleRate(arrayBuffer)
  const context = new OfflineAudioContext(1, 1, 48000)
  let audioBuffer: AudioBuffer
  try {
    audioBuffer = await context.decodeAudioData(arrayBuffer.slice(0))
  } catch {
    throw new Error('The WAV file could not be decoded. Try a PCM impulse-response WAV.')
  }

  const samples = audioBuffer.getChannelData(0)
  if (samples.length < 16) throw new Error('The impulse response is too short to analyse.')

  let maximumIndex = 0
  let peak = 0
  let dc = 0
  for (let index = 0; index < samples.length; index += 1) {
    dc += samples[index]
    if (Math.abs(samples[index]) > peak) {
      peak = Math.abs(samples[index])
      maximumIndex = index
    }
  }
  if (peak < 1e-8) throw new Error('The WAV contains no measurable impulse.')
  dc /= samples.length

  // Trace Book and similar analyzers export circular IRs with the acoustic peak
  // centred in the file. That midpoint is an export convention, not time-of-flight.
  // Move the peak to sample zero so the FFT uses the same time reference as the TF.
  const isPowerOfTwo = (samples.length & (samples.length - 1)) === 0
  const centeredExport =
    isPowerOfTwo &&
    samples.length >= 1024 &&
    Math.abs(maximumIndex - samples.length / 2) <=
      Math.max(4, Math.round(samples.length * 0.002))
  const detectedArrivalIndex = centeredExport
    ? maximumIndex
    : firstSignificantPeak(samples, maximumIndex, peak)
  const arrivalIndex = centeredExport ? 0 : detectedArrivalIndex
  if (!centeredExport && detectedArrivalIndex >= 16) {
    // Estimate DC from pre-arrival noise rather than subtracting the impulse's
    // own mean from every sample in the analysis segment.
    dc = 0
    for (let index = 0; index < detectedArrivalIndex; index += 1) dc += samples[index]
    dc /= detectedArrivalIndex
  }

  const fftSize = Math.min(
    65536,
    Math.max(1024, 2 ** Math.ceil(Math.log2(samples.length))),
  )
  const maxStart = Math.max(0, samples.length - fftSize)
  const start = !centeredExport && detectedArrivalIndex >= fftSize * 0.1
    ? clamp(detectedArrivalIndex - Math.floor(fftSize * 0.1), 0, maxStart)
    : 0
  const input = new Array<number>(fftSize).fill(0)
  for (let index = 0; index < fftSize; index += 1) {
    const sampleIndex = centeredExport
      ? (maximumIndex + index) % samples.length
      : start + index
    // A centred analyzer IR already represents the processed transfer function;
    // subtracting its mean would alter the reference response at deep nulls.
    let sample = sampleIndex < samples.length ? samples[sampleIndex] - (centeredExport ? 0 : dc) : 0
    const fadeStart = fftSize * 0.9
    if (!centeredExport && index > fadeStart) {
      sample *= 0.5 + 0.5 * Math.cos(((index - fadeStart) / (fftSize - fadeStart)) * Math.PI)
    }
    input[index] = sample
  }

  const fft = new FFT(fftSize)
  return {
    samples,
    originalSampleRate,
    arrivalIndex,
    centeredExport,
    peakDbfs: 20 * Math.log10(Math.max(1e-12, peak)),
    dc,
    fftSize,
    start,
    input,
    spectrum: transform(fft, input),
  }
}

function spectralLevelWarning(decoded: DecodedImpulse) {
  let maximum = 1e-12
  let highBandMaximum = 0
  const firstHighBin = Math.ceil((100 / 48000) * decoded.fftSize)
  for (let bin = 1; bin <= decoded.fftSize / 2; bin += 1) {
    const level = Math.hypot(
      decoded.spectrum[bin * 2],
      decoded.spectrum[bin * 2 + 1],
    )
    maximum = Math.max(maximum, level)
    if (bin >= firstHighBin) highBandMaximum = Math.max(highBandMaximum, level)
  }
  const highBandRelativeDb = 20 * Math.log10(Math.max(1e-12, highBandMaximum / maximum))
  return {
    highBandRelativeDb,
    weakHighFrequency: highBandRelativeDb < -45 || decoded.peakDbfs < -45,
  }
}

export async function inspectImpulseResponse(file: File): Promise<WavInspection> {
  const decoded = await decodeImpulseResponse(file)
  return {
    arrivalMs: (decoded.arrivalIndex / 48000) * 1000,
    peakDbfs: decoded.peakDbfs,
    originalSampleRate: decoded.originalSampleRate,
    timingReference: decoded.centeredExport ? 'centered-export' : 'raw',
    inputIr: makeIrPreview(decoded.samples, 48000),
    ...spectralLevelWarning(decoded),
  }
}

function mtwSpectrum(decoded: DecodedImpulse) {
  const fft = new FFT(decoded.fftSize)
  const peakPosition = decoded.arrivalIndex - decoded.start
  const spectra = mtwWidthsMs.map((widthMs) => {
    const rightSamples = Math.max(
      2,
      Math.min(
        decoded.fftSize - peakPosition - 1,
        Math.round((widthMs / 1000) * 48000),
      ),
    )
    const leftSamples = Math.min(
      peakPosition,
      Math.max(96, Math.round(rightSamples * 0.25)),
    )
    const windowed = decoded.input.map((sample, index) => {
      if (index < peakPosition) {
        const distance = peakPosition - index
        if (distance >= leftSamples) return 0
        const amount = 1 - distance / leftSamples
        return sample * (0.42 - 0.5 * Math.cos(Math.PI * amount) + 0.08 * Math.cos(2 * Math.PI * amount))
      }
      const distance = index - peakPosition
      if (distance >= rightSamples) return 0
      const amount = distance / rightSamples
      return sample * (0.42 + 0.5 * Math.cos(Math.PI * amount) + 0.08 * Math.cos(2 * Math.PI * amount))
    })
    return transform(fft, windowed)
  })

  return (bin: number): [number, number] => {
    const frequency = (bin * 48000) / decoded.fftSize
    if (frequency <= mtwCenters[0]) {
      return [spectra[0][bin * 2], spectra[0][bin * 2 + 1]]
    }
    const last = mtwCenters.length - 1
    if (frequency >= mtwCenters[last]) {
      return [spectra[last][bin * 2], spectra[last][bin * 2 + 1]]
    }
    let upper = 1
    while (mtwCenters[upper] < frequency) upper += 1
    const lower = upper - 1
    const linearAmount =
      (Math.log(frequency) - Math.log(mtwCenters[lower])) /
      (Math.log(mtwCenters[upper]) - Math.log(mtwCenters[lower]))
    const amount = linearAmount * linearAmount * (3 - 2 * linearAmount)
    return [
      spectra[lower][bin * 2] * (1 - amount) + spectra[upper][bin * 2] * amount,
      spectra[lower][bin * 2 + 1] * (1 - amount) + spectra[upper][bin * 2 + 1] * amount,
    ]
  }
}

export async function analyzeImpulseResponse(
  file: File,
  options: WavAnalysisOptions = {
    delayLocatorMs: 0,
    delayLocatorSource: 'none',
    applyMtw: false,
    levelOffsetDb: 0,
  },
): Promise<WavAnalysis> {
  const decoded = await decodeImpulseResponse(file)
  // A centred analyzer export is already windowed. Applying MTW again changes
  // its reference response, so retain the direct full-length FFT instead.
  const mtwApplied = options.applyMtw && !decoded.centeredExport
  const delayLocatorMs = Number.isFinite(options.delayLocatorMs) ? options.delayLocatorMs : 0
  const levelOffsetDb = clamp(options.levelOffsetDb ?? 0, -60, 60)
  const levelGain = 10 ** (levelOffsetDb / 20)
  const complexAt = mtwApplied
    ? mtwSpectrum(decoded)
    : (bin: number): [number, number] => [
        decoded.spectrum[bin * 2],
        decoded.spectrum[bin * 2 + 1],
      ]
  // Neighbor-phase stabilization uses the absolute arrival, not start + arrivalIndex.
  const bulkDelaySeconds = (decoded.arrivalIndex - decoded.start) / 48000
  const phaseOffsetSeconds = delayLocatorMs / 1000 - decoded.start / 48000
  const targetCount = 1100
  const logMin = Math.log(20)
  const logMax = Math.log(24000)
  const points: TfPoint[] = []
  let previousBin = 0

  // Reconstruct the displayed processed IR from the exact spectrum and phase
  // compensation used below, rather than drawing a generic window shape.
  const fft = new FFT(decoded.fftSize)
  const processedSpectrum = new Array<number>(decoded.fftSize * 2).fill(0)
  for (let bin = 0; bin <= decoded.fftSize / 2; bin += 1) {
    const [real, imaginary] = complexAt(bin)
    const binFrequency = (bin * 48000) / decoded.fftSize
    const angle = 2 * Math.PI * binFrequency * phaseOffsetSeconds
    const cosine = Math.cos(angle)
    const sine = Math.sin(angle)
    const rotatedReal = (real * cosine - imaginary * sine) * levelGain
    const rotatedImaginary = (real * sine + imaginary * cosine) * levelGain
    processedSpectrum[bin * 2] = rotatedReal
    processedSpectrum[bin * 2 + 1] = rotatedImaginary
    if (bin > 0 && bin < decoded.fftSize / 2) {
      const mirror = decoded.fftSize - bin
      processedSpectrum[mirror * 2] = rotatedReal
      processedSpectrum[mirror * 2 + 1] = -rotatedImaginary
    }
  }
  const inverse = fft.createComplexArray()
  fft.inverseTransform(inverse, processedSpectrum)
  const processedSamples = new Float32Array(decoded.fftSize)
  for (let index = 0; index < decoded.fftSize; index += 1) processedSamples[index] = inverse[index * 2]

  for (let index = 0; index < targetCount; index += 1) {
    const frequency = Math.exp(
      logMin + (index / (targetCount - 1)) * (logMax - logMin),
    )
    const bin = clamp(Math.round((frequency / 48000) * decoded.fftSize), 1, decoded.fftSize / 2)
    if (bin === previousBin) continue
    previousBin = bin
    const [real, imaginary] = complexAt(bin)
    const binFrequency = (bin * 48000) / decoded.fftSize
    const magnitude = 20 * Math.log10(Math.max(1e-12, Math.hypot(real, imaginary))) + levelOffsetDb
    const phase = wrapPhase(
      (Math.atan2(imaginary, real) * 180) / Math.PI + 360 * binFrequency * phaseOffsetSeconds,
    )

    let sumReal = 0
    let sumImaginary = 0
    let sumPower = 0
    let count = 0
    for (let neighbor = Math.max(1, bin - 2); neighbor <= Math.min(decoded.fftSize / 2, bin + 2); neighbor += 1) {
      const [neighborReal, neighborImaginary] = complexAt(neighbor)
      const neighborFrequency = (neighbor * 48000) / decoded.fftSize
      const angle = 2 * Math.PI * neighborFrequency * bulkDelaySeconds
      const cosine = Math.cos(angle)
      const sine = Math.sin(angle)
      sumReal += neighborReal * cosine - neighborImaginary * sine
      sumImaginary += neighborReal * sine + neighborImaginary * cosine
      sumPower += neighborReal ** 2 + neighborImaginary ** 2
      count += 1
    }
    const coherence = clamp(
      (sumReal ** 2 + sumImaginary ** 2) / Math.max(1e-20, count * sumPower),
      0,
      1,
    )
    points.push({ frequency: binFrequency, magnitude, phase, coherence })
  }

  return {
    points,
    sampleRate: 48000,
    originalSampleRate: decoded.originalSampleRate,
    timingReference: decoded.centeredExport ? 'centered-export' : 'raw',
    resampled: decoded.originalSampleRate !== null && decoded.originalSampleRate !== 48000,
    arrivalMs: (decoded.arrivalIndex / 48000) * 1000,
    peakDbfs: decoded.peakDbfs,
    delayLocatorMs,
    delayLocatorSource: options.delayLocatorSource,
    mtwApplied,
    levelOffsetDb,
    inputIr: makeIrPreview(decoded.samples, 48000),
    processedIr: makeIrPreview(processedSamples, 48000),
    ...spectralLevelWarning(decoded),
  }
}

export function measurementToCsv(
  name: string,
  points: TfPoint[],
  threshold: number,
  blanking: boolean,
) {
  const rows = [
    `# ${name} — adjusted transfer function`,
    'Frequency (Hz)\tMagnitude (dB)\tPhase (degrees)\tCoherence',
  ]
  for (const point of points) {
    const blanked =
      blanking && Number.isFinite(point.coherence) && point.coherence < threshold
    rows.push(
      [
        point.frequency.toFixed(6),
        blanked || !Number.isFinite(point.magnitude) ? '*' : point.magnitude.toFixed(4),
        blanked || !Number.isFinite(point.phase) ? '*' : point.phase.toFixed(3),
        Number.isFinite(point.coherence) ? point.coherence.toFixed(5) : '*',
      ].join('\t'),
    )
  }
  return rows.join('\n')
}
