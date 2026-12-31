import { TraceBookLink } from '@/components/TraceBookLink'
import { LicenceCredit } from '@/components/LicenceCredit'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, ChevronDown, ChevronUp, FolderUp, Gamepad2, Moon, Radio, RotateCcw, RotateCw, Sun, Timer, X } from 'lucide-react'
import { PhaseTimeCalculator } from '@/components/PhaseTimeCalculator'
import { AlignmentBand } from '@/components/AlignmentBand'
import { ControlPanel } from '@/components/ControlPanel'
import { LibraryLoadDialog } from '@/components/LibraryLoadDialog'
import { MeasurementCard } from '@/components/MeasurementCard'
import { ChallengeResults, ChallengeSetup, ModeSelect } from '@/components/ModeScreens'
import { TransferChart } from '@/components/TransferChart'
import { WavImportDialog, type PendingWavImport } from '@/components/WavImportDialog'
import {
  adjustedMeasurement,
  clamp,
  combineMeasurements,
  estimateAlignment,
  formatFrequency,
  interpolatePoint,
  measurePhaseAgreement,
  wrapPhase,
} from '@/lib/dsp'
import {
  analyzeImpulseResponse,
  inspectImpulseResponse,
  measurementToCsv,
  parseMeasurementCsv,
  type WavAnalysis,
  type WavAnalysisOptions,
} from '@/lib/io'
import {
  assetUrl,
  chooseChallengeEntries,
  fetchLibraryIndex,
  formatElapsed,
  hiddenDelayForDifficulty,
  randomItem,
  rankAttempt,
} from '@/lib/library'
import type {
  AlignmentSuggestion,
  ChannelId,
  Measurement,
  TfPoint,
  TraceStyle,
} from '@/types/measurement'
import type {
  ChallengeAttempt,
  ChallengeSettings,
  LibraryEntry,
  LibraryIndex,
  LibraryLoadMode,
} from '@/types/library'
import './App.css'

const colors = { A: '#00A9E8', B: '#F5A623' }
const defaultSumColor = '#F04E45'

function agreementColor(score: number) {
  const stops: Array<[number, [number, number, number]]> = [
    [0, [255, 45, 32]],
    [0.6, [255, 138, 0]],
    [0.7, [229, 184, 0]],
    [1, [0, 200, 83]],
  ]
  const value = clamp(score, 0, 1)
  const upperIndex = stops.findIndex(([stop]) => stop >= value)
  if (upperIndex <= 0) return `rgb(${stops[0][1].join(', ')})`
  const [upperValue, upperColor] = stops[upperIndex]
  const [lowerValue, lowerColor] = stops[upperIndex - 1]
  const progress = (value - lowerValue) / (upperValue - lowerValue)
  const mixed = lowerColor.map((channel, index) => Math.round(channel + (upperColor[index] - channel) * progress))
  return `rgb(${mixed.join(', ')})`
}

type Theme = 'light' | 'dark'
type Screen = 'modes' | 'practice' | 'challenge-setup' | 'challenge' | 'results'

function initialTheme(): Theme {
  try {
    const saved = window.localStorage.getItem('dafft-theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // A browser with storage disabled can still use the theme toggle.
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function emptyMeasurement(id: ChannelId): Measurement {
  return {
    id,
    name: id === 'A' ? 'Main / full range' : 'Comparison / subwoofer',
    fileName: 'Loading example measurement…',
    color: colors[id],
    points: [],
    sourceKind: 'CSV',
    sampleRate: null,
    originalSampleRate: null,
    resampled: false,
    coherenceEstimated: false,
    arrivalMs: null,
    delayLocatorMs: 0,
    delayLocatorSource: 'none',
    mtwApplied: false,
    weakHighFrequency: false,
    highBandRelativeDb: null,
    peakDbfs: null,
    timingReference: null,
    delayMs: 0,
    concealedDelayMs: 0,
    gainDb: 0,
    polarity: 1,
    visible: true,
  }
}

function makeMeasurement(
  id: ChannelId,
  name: string,
  fileName: string,
  points: TfPoint[],
  source: 'CSV' | 'WAV',
  wav?: WavAnalysis,
  library?: LibraryEntry,
  concealedDelayMs = 0,
): Measurement {
  return {
    ...emptyMeasurement(id),
    name,
    fileName,
    points,
    sourceKind: source,
    sampleRate: wav?.sampleRate ?? null,
    originalSampleRate: wav?.originalSampleRate ?? null,
    resampled: wav?.resampled ?? false,
    coherenceEstimated: source === 'WAV',
    arrivalMs: wav?.arrivalMs ?? null,
    delayLocatorMs: wav?.delayLocatorMs ?? library?.delayLocatorMs ?? 0,
    delayLocatorSource: wav?.delayLocatorSource ?? (library?.delayLocatorMs != null ? 'own' : 'none'),
    mtwApplied: wav?.mtwApplied ?? false,
    weakHighFrequency: wav?.weakHighFrequency ?? false,
    highBandRelativeDb: wav?.highBandRelativeDb ?? null,
    peakDbfs: wav?.peakDbfs ?? null,
    timingReference: wav?.timingReference ?? null,
    concealedDelayMs,
    library,
  }
}

function libraryMeasurement(id: ChannelId, entry: LibraryEntry, points: TfPoint[], concealedDelayMs = 0) {
  return makeMeasurement(
    id,
    `${entry.brand} ${entry.modelName}`,
    entry.processingPreset || entry.title,
    points,
    'CSV',
    undefined,
    entry,
    concealedDelayMs,
  )
}

function MobileRotateNotice() {
  return (
    <aside className="mobile-rotate-notice" aria-label="Rotate device recommendation">
      <RotateCw size={22} aria-hidden="true" />
      <div><strong>Rotate for clearer graphs</strong><span>Turn your device to landscape mode — the magnitude and phase graphs are easier to read.</span></div>
    </aside>
  )
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('modes')
  const [measurements, setMeasurements] = useState<Measurement[]>([
    emptyMeasurement('A'),
    emptyMeasurement('B'),
  ])
  const [library, setLibrary] = useState<LibraryIndex | null>(null)
  const [libraryLoading, setLibraryLoading] = useState(true)
  const [pendingLibrary, setPendingLibrary] = useState<{ channel: ChannelId; entry: LibraryEntry } | null>(null)
  const [loadingExamples, setLoadingExamples] = useState(true)
  const [importing, setImporting] = useState<ChannelId | null>(null)
  const [pendingWav, setPendingWav] = useState<PendingWavImport | null>(null)
  const [threshold, setThreshold] = useState(0.6)
  const [blanking, setBlanking] = useState(true)
  const [showSum, setShowSum] = useState(true)
  const [sumColor, setSumColor] = useState(defaultSumColor)
  const [band, setBand] = useState<[number, number]>([60, 120])
  const [suggestion, setSuggestion] = useState<AlignmentSuggestion | null>(null)
  const [alignmentTarget, setAlignmentTarget] = useState<ChannelId>('B')
  const [preserveGain, setPreserveGain] = useState(false)
  const [agreementExpanded, setAgreementExpanded] = useState(false)
  const [xDomain, setXDomain] = useState<[number, number]>([20, 20000])
  const [cursor, setCursor] = useState<number | null>(100)
  const [guideOpen, setGuideOpen] = useState(false)
  const [calculatorOpen, setCalculatorOpen] = useState(false)
  const [notice, setNotice] = useState<React.ReactNode>(null)
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const [challengeSettings, setChallengeSettings] = useState<ChallengeSettings>({ difficulty: 'normal', pairCount: 5 })
  const [challengeAttempts, setChallengeAttempts] = useState<ChallengeAttempt[]>([])
  const [challengePair, setChallengePair] = useState(0)
  const [challengeBusy, setChallengeBusy] = useState(false)
  const [pairStartedAt, setPairStartedAt] = useState<number | null>(null)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [attemptSubmitted, setAttemptSubmitted] = useState(false)
  const guideCloseRef = useRef<HTMLButtonElement>(null)

  const loadExamples = useCallback(async () => {
    setLoadingExamples(true)
    setNotice(null)
    try {
      const [aResponse, bResponse] = await Promise.all([
        fetch(assetUrl('examples/ev-zlx-12bt.csv')),
        fetch(assetUrl('examples/db-c7-sub.csv')),
      ])
      if (!aResponse.ok || !bResponse.ok) throw new Error('Example measurements could not be loaded.')
      const [aText, bText] = await Promise.all([aResponse.text(), bResponse.text()])
      setMeasurements([
        makeMeasurement('A', 'Electro-Voice ZLX 12BT', 'TF CSV ev zlx 12bt.csv', parseMeasurementCsv(aText), 'CSV'),
        makeMeasurement('B', 'd&b C7-SUB', 'TF CSV C7-SUB 1.50m 100hz cut.csv', parseMeasurementCsv(bText), 'CSV'),
      ])
      setSuggestion(null)
      setCursor(100)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Unable to load the examples.')
    } finally {
      setLoadingExamples(false)
    }
  }, [])

  useEffect(() => {
    void loadExamples()
    let active = true
    fetchLibraryIndex()
      .then((index) => {
        if (active) setLibrary(index)
      })
      .catch((error) => {
        if (active) setNotice(error instanceof Error ? error.message : 'The local library could not be loaded.')
      })
      .finally(() => {
        if (active) setLibraryLoading(false)
      })
    return () => { active = false }
  }, [loadExamples])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content',
      theme === 'dark' ? '#111214' : '#f4f4f2',
    )
    try {
      window.localStorage.setItem('dafft-theme', theme)
    } catch {
      // Theme persistence is optional when browser storage is unavailable.
    }
  }, [theme])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 6000)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (!guideOpen) return
    guideCloseRef.current?.focus()
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setGuideOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [guideOpen])

  useEffect(() => {
    if (screen !== 'challenge' || pairStartedAt === null || attemptSubmitted) return
    const timer = window.setInterval(() => {
      setElapsedSeconds((performance.now() - pairStartedAt) / 1000)
    }, 250)
    return () => window.clearInterval(timer)
  }, [screen, pairStartedAt, attemptSubmitted])

  const updateMeasurement = (id: ChannelId, updates: Partial<Measurement>) => {
    setMeasurements((current) =>
      current.map((measurement) =>
        measurement.id === id ? { ...measurement, ...updates } : measurement,
      ),
    )
    setSuggestion(null)
  }

  const importFile = async (id: ChannelId, file: File) => {
    if (screen === 'challenge') return
    const extension = file.name.split('.').pop()?.toLowerCase()
    if (extension !== 'csv' && extension !== 'wav') {
      setNotice('Choose a .csv transfer function or a .wav impulse response.')
      return
    }
    setImporting(id)
    setNotice(null)
    try {
      if (extension === 'csv') {
        const points = parseMeasurementCsv(await file.text())
        setMeasurements((current) =>
          current.map((measurement) =>
            measurement.id === id
              ? makeMeasurement(id, file.name.replace(/\.csv$/i, ''), file.name, points, 'CSV')
              : measurement,
          ),
        )
        setSuggestion(null)
        setNotice(`Channel ${id} imported successfully. All analysis stays in this browser.`)
      } else {
        const inspection = await inspectImpulseResponse(file)
        const channelA = measurements.find((measurement) => measurement.id === 'A')
        setPendingWav({
          id,
          file,
          fileName: file.name,
          inspection,
          sharedALocatorMs: id === 'B' && channelA?.sourceKind === 'WAV'
            ? channelA.delayLocatorMs
            : null,
        })
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : `Channel ${id} could not be imported.`)
    } finally {
      setImporting(null)
    }
  }

  const cancelWavImport = useCallback(() => {
    setPendingWav(null)
    setImporting(null)
  }, [])

  const confirmWavImport = async (options: WavAnalysisOptions) => {
    if (!pendingWav) return
    setImporting(pendingWav.id)
    setNotice(null)
    try {
      const analysis = await analyzeImpulseResponse(pendingWav.file, options)
      setMeasurements((current) =>
        current.map((measurement) =>
          measurement.id === pendingWav.id
            ? makeMeasurement(
                pendingWav.id,
                pendingWav.fileName.replace(/\.wav$/i, ''),
                pendingWav.fileName,
                analysis.points,
                'WAV',
                analysis,
              )
            : measurement,
        ),
      )
      setSuggestion(null)
      setPendingWav(null)
      setNotice(`Channel ${pendingWav.id} imported with ${analysis.mtwApplied ? 'MTW' : analysis.timingReference === 'centered-export' ? 'direct FFT (MTW bypassed for the centred export)' : 'standard windowing'}, ${analysis.levelOffsetDb >= 0 ? '+' : ''}${analysis.levelOffsetDb.toFixed(1)} dB level offset, and ${options.delayLocatorSource === 'none' ? 'no arrival compensation' : `${analysis.delayLocatorMs.toFixed(3)} ms Delay Locator`}.`)
    } catch (error) {
      setPendingWav(null)
      setNotice(error instanceof Error ? error.message : `Channel ${pendingWav.id} could not be imported.`)
    } finally {
      setImporting(null)
    }
  }

  const loadLibraryMeasurement = async (channel: ChannelId, entry: LibraryEntry, mode: LibraryLoadMode) => {
    if (!entry.csv) {
      setNotice(<>This <TraceBookLink /> entry has no local TF CSV measurement.</>)
      return
    }
    setImporting(channel)
    setNotice(null)
    try {
      const response = await fetch(assetUrl(entry.csv))
      if (!response.ok) throw new Error('The local measurement file could not be loaded.')
      const points = parseMeasurementCsv(await response.text())
      const concealed = mode === 'hidden' ? hiddenDelayForDifficulty('hard') : 0
      let loaded = libraryMeasurement(channel, entry, points, concealed)
      let matchMessage = ''
      if (mode === 'match') {
        loaded = {
          ...loaded,
          gainDb: measurements.find((measurement) => measurement.id === channel)?.gainDb ?? 0,
        }
        const a = channel === 'A' ? loaded : measurements[0]
        const b = channel === 'B' ? loaded : measurements[1]
        const match = estimateAlignment(a, b, band[0], band[1], channel, true)
        if (match) {
          loaded = { ...loaded, delayMs: match.delayMs, polarity: match.polarity }
          matchMessage = ` Matched to ${channel === 'A' ? 'B' : 'A'} with ${match.delayMs >= 0 ? '+' : ''}${match.delayMs.toFixed(2)} ms and ${match.polarity === 1 ? 'normal' : 'inverted'} polarity; gain was preserved.`
        } else {
          matchMessage = ' Automatic matching was unavailable in this band, so recorded timing was kept.'
        }
      }
      setMeasurements((current) => current.map((measurement) => measurement.id === channel ? loaded : measurement))
      setSuggestion(null)
      setPendingLibrary(null)
      setNotice(`${entry.brand} ${entry.modelName} loaded into ${channel}.${matchMessage}${mode === 'hidden' ? ' A hidden offset is active; its value is concealed.' : ''}`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'The library measurement could not be loaded.')
    } finally {
      setImporting(null)
    }
  }

  const loadChallengePair = async (pairNumber: number, settings = challengeSettings) => {
    if (!library) {
      setNotice('The loudspeaker library is not ready yet.')
      return
    }
    setChallengeBusy(true)
    setNotice(null)
    setAttemptSubmitted(false)
    setAgreementExpanded(false)
    setElapsedSeconds(0)
    setPairStartedAt(null)
    setChallengePair(pairNumber)
    try {
      const pair = chooseChallengeEntries(library.entries)
      if (!pair.fullRange.csv || !pair.subwoofer.csv) throw new Error('A selected measurement has no TF CSV file.')
      const [aResponse, bResponse] = await Promise.all([fetch(assetUrl(pair.fullRange.csv)), fetch(assetUrl(pair.subwoofer.csv))])
      if (!aResponse.ok || !bResponse.ok) throw new Error('The challenge measurements could not be loaded.')
      const [aText, bText] = await Promise.all([aResponse.text(), bResponse.text()])
      const [aPoints, bPoints] = [parseMeasurementCsv(aText), parseMeasurementCsv(bText)]
      const hiddenChannel = randomItem<ChannelId>(['A', 'B'])
      const hiddenDelay = hiddenDelayForDifficulty(settings.difficulty)
      setMeasurements([
        libraryMeasurement('A', pair.fullRange, aPoints, hiddenChannel === 'A' ? hiddenDelay : 0),
        libraryMeasurement('B', pair.subwoofer, bPoints, hiddenChannel === 'B' ? hiddenDelay : 0),
      ])
      setSuggestion(null)
      setChallengeSettings(settings)
      setScreen('challenge')
      setPairStartedAt(performance.now())
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'The challenge pair could not be loaded.')
    } finally {
      setChallengeBusy(false)
    }
  }

  const startChallenge = (settings: ChallengeSettings) => {
    setChallengeAttempts([])
    setChallengeSettings(settings)
    void loadChallengePair(1, settings)
  }

  const returnToModes = () => {
    setScreen('modes')
    setPairStartedAt(null)
    setAttemptSubmitted(false)
    setPendingLibrary(null)
    setGuideOpen(false)
  }

  const adjusted = useMemo(
    () => measurements.map((measurement) => adjustedMeasurement(measurement)),
    [measurements],
  )

  const cursorPhaseDelta = useMemo(() => {
    if (!cursor) return null
    const a = interpolatePoint(adjusted[0], cursor)
    const b = interpolatePoint(adjusted[1], cursor)
    if (!a || !b || !Number.isFinite(a.phase) || !Number.isFinite(b.phase)) return null
    return wrapPhase(a.phase - b.phase)
  }, [adjusted, cursor])

  const phaseAgreement = useMemo(
    () => measurePhaseAgreement(measurements[0], measurements[1], band[0], band[1]),
    [measurements, band],
  )
  const agreementValueColor = agreementColor(phaseAgreement.score)

  const traces = useMemo<TraceStyle[]>(
    () =>
      measurements
        .map((measurement, index) => ({
          id: measurement.id,
          name: measurement.name,
          color: measurement.color,
          points: adjusted[index],
          visible: measurement.visible,
        }))
        .filter((trace) => trace.visible)
        .map(({ id, name, color, points }) => ({ id, name, color, points })),
    [measurements, adjusted],
  )

  const sumPoints = useMemo(() => {
    if (!showSum || !measurements[0].visible || !measurements[1].visible) return []
    return combineMeasurements(measurements[0], measurements[1], threshold, blanking)
  }, [showSum, measurements, threshold, blanking])

  const magnitudeTraces = useMemo<TraceStyle[]>(
    () => [
      ...traces,
      ...(sumPoints.length
        ? [{ id: 'Σ', name: 'Predicted A + B', color: sumColor, points: sumPoints, dashed: true }]
        : []),
    ],
    [traces, sumPoints, sumColor],
  )

  const findAlignment = () => {
    if (screen === 'challenge') return
    const result = estimateAlignment(
      measurements[0],
      measurements[1],
      band[0],
      band[1],
      alignmentTarget,
      preserveGain,
    )
    setSuggestion(result)
    if (!result) setNotice('Not enough overlapping data in this band. Try widening the alignment range.')
  }

  const submitAttempt = () => {
    if (screen !== 'challenge' || challengeBusy) return
    if (!attemptSubmitted) {
      const elapsed = pairStartedAt === null ? elapsedSeconds : (performance.now() - pairStartedAt) / 1000
      const ranked = rankAttempt(phaseAgreement.score, phaseAgreement.pairs, elapsed, challengeSettings)
      setChallengeAttempts((current) => [...current, {
        pairNumber: challengePair,
        fullRange: measurements[0].name,
        subwoofer: measurements[1].name,
        agreement: phaseAgreement.score,
        pairs: phaseAgreement.pairs,
        elapsedSeconds: elapsed,
        ...ranked,
      }])
      setElapsedSeconds(elapsed)
      setAttemptSubmitted(true)
      setPairStartedAt(null)
      setNotice(`Pair ${challengePair} submitted. Score concealed until the final debrief.`)
      return
    }
    if (challengePair < challengeSettings.pairCount) {
      void loadChallengePair(challengePair + 1)
    } else {
      setScreen('results')
    }
  }

  const resetAll = () => {
    setMeasurements((current) =>
      current.map((measurement) => ({
        ...measurement,
        delayMs: 0,
        concealedDelayMs: screen === 'challenge' ? measurement.concealedDelayMs : 0,
        gainDb: 0,
        polarity: 1,
        visible: true,
      })),
    )
    setThreshold(0.6)
    setBlanking(true)
    setShowSum(true)
    setBand([60, 120])
    setSuggestion(null)
    setPreserveGain(false)
    setXDomain([20, 20000])
    setCursor(100)
  }

  const exportMeasurement = (measurement: Measurement) => {
    const csv = measurementToCsv(
      `${measurement.id} — ${measurement.name}`,
      adjustedMeasurement(measurement),
      threshold,
      blanking,
    )
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/tab-separated-values' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${measurement.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-adjusted.csv`
    anchor.click()
    URL.revokeObjectURL(url)
    setNotice(`Adjusted channel ${measurement.id} exported.`)
  }

  const chartProps = {
    xDomain,
    threshold,
    blanking,
    band,
    onThresholdChange: setThreshold,
    cursor,
    onCursor: setCursor,
    onZoom: setXDomain,
    onResetZoom: () => setXDomain([20, 20000]),
  }

  if (screen === 'modes') {
    return <><MobileRotateNotice /><ModeSelect libraryCount={library?.entries.length ?? 0} onPractice={() => setScreen('practice')} onInvaders={() => setScreen('challenge-setup')} /></>
  }
  if (screen === 'challenge-setup') {
    return <><MobileRotateNotice /><ChallengeSetup libraryReady={Boolean(library?.entries.length)} libraryLoading={libraryLoading || challengeBusy} onBack={returnToModes} onStart={startChallenge} /></>
  }
  if (screen === 'results') {
    return <><MobileRotateNotice /><ChallengeResults attempts={challengeAttempts} settings={challengeSettings} onRestart={() => startChallenge(challengeSettings)} onPractice={() => setScreen('practice')} onModes={returnToModes} /></>
  }

  return (
    <div className={`app-shell ${screen === 'challenge' ? 'app-shell--challenge' : ''}`}>
      <MobileRotateNotice />
      <header className="topbar">
        <div className="brand">
          <img className="brand-mark" src={assetUrl('dafft-logo.svg')} alt="daFFT logo" />
          <div><span className="brand-title-line"><strong>daFFT</strong><code>v0.8b</code></span><small>dBs' Assisted Frequency Fiddling Tool</small></div>
        </div>
        <div className="exercise-status">
          <span className="live-dot" />
          <span>{screen === 'challenge' ? `Pair ${challengePair} / ${challengeSettings.pairCount}` : 'Practice Mode'}</span>
          <b>{screen === 'challenge' ? 'Phase Invaders' : 'Main + sub'}</b>
        </div>
        <div className="topbar-actions">
          {screen === 'practice' && (
            <button type="button" className="header-button header-button--import" aria-label="Import" onClick={() => document.getElementById('measurements')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              <FolderUp size={16} /> <span>Import</span>
            </button>
          )}
          <PhaseTimeCalculator
            open={calculatorOpen}
            onOpenChange={setCalculatorOpen}
            cursorFrequency={cursor}
            cursorPhaseDelta={cursorPhaseDelta}
          />
          <button type="button" className="header-button" aria-label="Guide" onClick={() => setGuideOpen(true)}><BookOpen size={16} /> <span>Guide</span></button>
          <button type="button" className="header-button" aria-label="Choose practice or challenge mode" title="Choose mode" onClick={returnToModes}><Gamepad2 size={16} /> <span>Modes</span></button>
          <button type="button" className="header-button theme-toggle" aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`} onClick={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}>
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}<span>{theme === 'light' ? 'Dark' : 'Light'}</span>
          </button>
        </div>
      </header>

      <div className="status-strip">
        <span><Radio size={12} /> 48 kHz workspace</span><span>2 channels</span><span>Log frequency</span>
        <span className="status-private">Local DSP · files never leave your device</span>
      </div>

      {screen === 'challenge' && (
        <section className="challenge-hud" aria-label="Phase Invaders challenge status">
          <div><span>PHASE INVADERS</span><strong>Pair {String(challengePair).padStart(2, '0')} <small>/ {String(challengeSettings.pairCount).padStart(2, '0')}</small></strong></div>
          <div className="challenge-progress" aria-label={`${challengePair} of ${challengeSettings.pairCount} pairs`}>
            {Array.from({ length: challengeSettings.pairCount }, (_, index) => <i key={index} className={index + 1 < challengePair || (index + 1 === challengePair && attemptSubmitted) ? 'complete' : index + 1 === challengePair ? 'current' : ''} />)}
          </div>
          <span className="challenge-difficulty">{challengeSettings.difficulty} · hidden delay on one channel</span>
          <div className="challenge-timer"><Timer size={17} /><span>{attemptSubmitted ? 'Attempt locked' : 'Elapsed'}</span><strong>{formatElapsed(elapsedSeconds)}</strong></div>
        </section>
      )}

      {notice && (
        <div className="notice" role="status"><span>{notice}</span><button type="button" aria-label="Dismiss notification" onClick={() => setNotice(null)}><X size={15} /></button></div>
      )}

      <div className="workspace">
        <aside className="measurements-panel" id="measurements">
          <div className="panel-heading">
            <span>{screen === 'challenge' ? '01 / Random invader pair' : '01 / Measurements'}</span>
            {screen === 'practice' && <button type="button" title="Reload supplied examples" aria-label="Reload supplied examples" onClick={() => void loadExamples()}><RotateCcw size={14} className={loadingExamples ? 'spin' : ''} /></button>}
          </div>
          {measurements.map((measurement) => (
            <MeasurementCard
              key={measurement.id}
              measurement={measurement}
              importing={importing === measurement.id || challengeBusy}
              onUpdate={(updates) => updateMeasurement(measurement.id, updates)}
              onFile={(file) => void importFile(measurement.id, file)}
              onReset={() => updateMeasurement(measurement.id, { delayMs: 0, concealedDelayMs: screen === 'challenge' ? measurement.concealedDelayMs : 0, gainDb: 0, polarity: 1 })}
              onExport={() => exportMeasurement(measurement)}
              libraryEntries={library?.entries ?? []}
              libraryLoading={libraryLoading}
              libraryDisabled={screen === 'challenge'}
              adjustmentsLocked={screen === 'challenge' && attemptSubmitted}
              onLibrary={(entry) => setPendingLibrary({ channel: measurement.id, entry })}
            />
          ))}
          <div className="format-note"><b>CSV format</b><code>Hz → dB → phase° → coherence</code><span>Tab, comma, semicolon or space delimited. Headers and * values supported.</span></div>
        </aside>

        <main className="graph-stack">
          <section className="graph-toolbar">
            <div className="graph-toolbar-main">
              <AlignmentBand band={band} onBandChange={(value) => { setBand(value); setSuggestion(null) }} />
            </div>
            <div className="zoom-control">
              <div className="zoom-presets" aria-label="Frequency zoom presets">
                <button type="button" className={xDomain[0] === 20 && xDomain[1] === 500 ? 'active' : ''} aria-label="LF Band" aria-pressed={xDomain[0] === 20 && xDomain[1] === 500} onClick={() => setXDomain([20, 500])}>LF</button>
                <button type="button" className={xDomain[0] === 40 && xDomain[1] === 250 ? 'active' : ''} aria-label="Crossover" aria-pressed={xDomain[0] === 40 && xDomain[1] === 250} onClick={() => setXDomain([40, 250])}>Xover</button>
                <button type="button" className={xDomain[0] === 20 && xDomain[1] === 20000 ? 'active' : ''} aria-label="Full range" aria-pressed={xDomain[0] === 20 && xDomain[1] === 20000} onClick={() => setXDomain([20, 20000])}>Full</button>
              </div>
              <span className="zoom-readout">{formatFrequency(xDomain[0])} — {formatFrequency(xDomain[1])}</span>
            </div>
          </section>

          <TransferChart kind="magnitude" title="Magnitude + coherence" traces={magnitudeTraces} {...chartProps} />
          <TransferChart
            kind="phase"
            title="Phase"
            traces={traces}
            {...chartProps}
            overlay={screen === 'challenge' ? (
              <div className="agreement-float agreement-float--concealed" data-testid="concealed-phase-agreement">
                <div className="agreement-float-copy"><span>Live Phase Agreement Score</span><strong>{attemptSubmitted ? 'Locked' : '???'}<small>score concealed</small></strong></div>
              </div>
            ) : agreementExpanded ? null : (
              <div className="agreement-float" data-testid="live-phase-agreement">
                <div className="agreement-float-copy"><span>Live Phase Agreement Score <small>{band[0]}–{band[1]} Hz</small></span><strong style={{ color: agreementValueColor }}>{phaseAgreement.pairs >= 4 ? Math.round(phaseAgreement.score * 100) : '—'}<small>{phaseAgreement.pairs >= 4 ? '%' : ' No overlap'}</small></strong></div>
                <button type="button" aria-label="Expand Live Phase Agreement Score" aria-expanded="false" aria-controls="expanded-phase-agreement" onClick={() => setAgreementExpanded(true)}><ChevronDown size={17} /></button>
              </div>
            )}
          />
          {screen === 'practice' && agreementExpanded && (
            <section className="agreement-expanded" id="expanded-phase-agreement" data-testid="expanded-phase-agreement" aria-live="polite">
              <div><span className="section-label">Live Phase Agreement Score</span><strong style={{ color: agreementValueColor }}>{phaseAgreement.pairs >= 4 ? Math.round(phaseAgreement.score * 100) : '—'}<small>{phaseAgreement.pairs >= 4 ? '%' : ' No overlap'}</small></strong></div>
              <div className="agreement-expanded-detail"><span>Current adjusted A ↔ B · {band[0]}–{band[1]} Hz · {phaseAgreement.pairs} paired points</span><div className="agreement-track" aria-hidden="true"><span style={{ width: `${phaseAgreement.pairs >= 4 ? phaseAgreement.score * 100 : 0}%`, background: agreementValueColor }} /></div><p>Coherence-weighted agreement updates continuously with delay, polarity, and band changes. 100% means 0° relative phase; 50% means ±90°; 0% means inversion.</p><button type="button" className="agreement-return" onClick={() => setAgreementExpanded(false)}><ChevronUp size={16} /> Return to phase graph</button></div>
            </section>
          )}

          <footer className="graph-footer">
            <div className="trace-legend">
              {measurements.map((measurement) => <span key={measurement.id} style={{ color: measurement.color }}><i style={{ background: measurement.color }} />{measurement.id} · {measurement.name}</span>)}
              {showSum && <span className="sum-legend" style={{ '--sum-color': sumColor } as React.CSSProperties}><i />Σ · Predicted sum</span>}
            </div>
            <span>Tap or drag cursor · drag graph to zoom · double-click to reset</span>
          </footer>
        </main>

        <aside className="control-panel">
          <div className="panel-heading"><span>{screen === 'challenge' ? '02 / Submit when aligned' : '02 / Align & evaluate'}</span><span className="panel-heading-status">A ↔ B</span></div>
          <ControlPanel
            band={band}
            onBandChange={(value) => { setBand(value); setSuggestion(null) }}
            agreement={phaseAgreement}
            target={alignmentTarget}
            onTargetChange={(target) => { setAlignmentTarget(target); setSuggestion(null) }}
            suggestion={suggestion}
            preserveGain={preserveGain}
            onPreserveGainChange={(preserve) => { setPreserveGain(preserve); setSuggestion(null) }}
            onEstimate={findAlignment}
            onApplySuggestion={() => {
              if (!suggestion || screen === 'challenge') return
              const current = measurements.find((measurement) => measurement.id === suggestion.target)
              if (!current) return
              updateMeasurement(suggestion.target, {
                delayMs: clamp(current.delayMs + suggestion.delayMs, -50, 50),
                gainDb: suggestion.preserveGain ? current.gainDb : clamp(current.gainDb + suggestion.gainDb, -24, 24),
                polarity: (current.polarity * suggestion.polarity) as 1 | -1,
              })
              setNotice(`Suggested delay${suggestion.preserveGain ? '' : ', gain,'} and polarity applied to channel ${suggestion.target}.${suggestion.preserveGain ? ' Gain settings were preserved.' : ''} Check the phase and try a polarity reversal if needed.`)
            }}
            threshold={threshold}
            onThresholdChange={setThreshold}
            blanking={blanking}
            onBlankingChange={setBlanking}
            showSum={showSum}
            onShowSumChange={setShowSum}
            sumColor={sumColor}
            onSumColorChange={setSumColor}
            onResetAll={resetAll}
            onOpenCalculator={() => setCalculatorOpen(true)}
            challengeMode={screen === 'challenge'}
            attemptSubmitted={attemptSubmitted}
            finalAttempt={challengePair === challengeSettings.pairCount}
            onSubmitAttempt={submitAttempt}
          />
        </aside>
      </div>

      <footer className="page-credit">
        <div className="tracebook-credit">Built-in measurements courtesy of <TraceBookLink /> and the engineers who submitted them.
          {library && <details><summary>Credit {library.contributors.length} measurement contributors</summary><p>{library.contributors.join(' · ')}</p></details>}
        </div>
        <span>built by Kyle Marriott (@wikylepedia) in cahoots with Kimi K3.1 Pro</span>
        <LicenceCredit />
      </footer>

      {pendingLibrary && (
        <LibraryLoadDialog
          channel={pendingLibrary.channel}
          entry={pendingLibrary.entry}
          canMatch={Boolean(measurements.find((measurement) => measurement.id !== pendingLibrary.channel)?.points.length)}
          busy={importing === pendingLibrary.channel}
          onCancel={() => setPendingLibrary(null)}
          onConfirm={(mode) => void loadLibraryMeasurement(pendingLibrary.channel, pendingLibrary.entry, mode)}
        />
      )}
      {pendingWav && <WavImportDialog pending={pendingWav} busy={importing === pendingWav.id} onCancel={cancelWavImport} onConfirm={(options) => void confirmWavImport(options)} />}

      {guideOpen && (
        <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setGuideOpen(false) }}>
          <section className="guide-dialog" role="dialog" aria-modal="true" aria-labelledby="guide-title">
            <button ref={guideCloseRef} type="button" className="dialog-close" aria-label="Close guide" onClick={() => setGuideOpen(false)}><X size={19} /></button>
            <span className="section-label">Student field guide</span><h2 id="guide-title">Align the arrival, then the level.</h2>
            <p>Start with the supplied ZLX 12BT full-range loudspeaker and C7-SUB, or search the built-in <TraceBookLink /> library in either channel. It is common practice to import the main loudspeaker into slot A and the subwoofer into B, but either channel can be used as the alignment reference.</p>
            <div className="guide-steps">
              <div><b>01</b><span><strong>Choose the overlap.</strong> Use 60–120 Hz for this main/sub exercise, or enter your own acoustic crossover band. Live Phase Agreement Score updates as you work.</span></div>
              <div><b>02</b><span><strong>Trust good data.</strong> Coherence blanking removes points below the threshold from magnitude and phase, not from the coherence graph.</span></div>
              <div><b>03</b><span><strong>Adjust either A or B.</strong> Delay and polarity reversal may belong on either channel. Positive delay adds phase lag; gain changes level only.</span></div>
              <div><b>04</b><span><strong>Check the automatic result.</strong> Suggested auto-calculated alignment can adjust your chosen channel to the other. Enable preserve gain settings to keep your preferred LF tilt. It can struggle with relative polarity, so try a polarity reversal on either channel if the suggested phase still looks misaligned.</span></div>
              <div><b>05</b><span><strong>Check the complex sum.</strong> The distinct dashed sum trace combines both responses using magnitude and phase, so cancellations remain visible.</span></div>
              <div><b>06</b><span><strong>Defend the signal.</strong> Phase Invaders randomly pairs library measurements and hides one delay offset. Automatic alignment is disabled; submit each attempt and wait for the final debrief to see agreement, speed, and rank.</span></div>
            </div>
            <div className="guide-imports"><h3>Your own measurements</h3><p><b>CSV:</b> frequency (Hz), magnitude (dB), phase (degrees), coherence. Both supplied <TraceBookLink />/Open Sound Meter variants are supported.</p><p><b>WAV:</b> the first channel is decoded and resampled to 48 kHz. Centred analyzer exports are recognized and circularly shifted so their peak is at sample zero; their file midpoint is not acoustic time-of-flight, and MTW is bypassed to avoid windowing them twice. For raw recordings, choose whether to use the first significant peak as a Smaart-style Delay Locator and whether to apply smoothly blended, octave-centred multi-time windows inspired by Smaart and REW. When B follows a WAV in A, you can share A’s locator to preserve relative A → B timing. Low level above 100 Hz triggers a peak-detection warning. Coherence is estimated from spectral stability because a single IR does not contain multi-average reference coherence.</p></div>
            <button type="button" className="primary-action" onClick={() => setGuideOpen(false)}>Start aligning</button>
          </section>
        </div>
      )}
    </div>
  )
}
