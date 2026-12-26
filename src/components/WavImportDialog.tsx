import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, AudioWaveform, Clock3, X } from 'lucide-react'
import {
  analyzeImpulseResponse,
  type IrPreviewPoint,
  type WavAnalysis,
  type WavAnalysisOptions,
  type WavInspection,
} from '@/lib/io'
import type { ChannelId } from '@/types/measurement'

export interface PendingWavImport {
  id: ChannelId
  file: File
  fileName: string
  inspection: WavInspection
  sharedALocatorMs: number | null
}

interface WavImportDialogProps {
  pending: PendingWavImport
  busy: boolean
  onCancel: () => void
  onConfirm: (options: WavAnalysisOptions) => void
}

function draftNumber(value: string) {
  if (!value.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function formatTime(value: number) {
  return value >= 1000 ? `${(value / 1000).toFixed(1)}s` : `${Math.round(value)}ms`
}

function IrPlot({
  title,
  points,
  xMax,
  tone,
}: {
  title: string
  points: IrPreviewPoint[]
  xMax: number
  tone: 'input' | 'processed'
}) {
  const width = 360
  const height = 160
  const margin = { top: 12, right: 12, bottom: 28, left: 42 }
  const plotWidth = width - margin.left - margin.right
  const plotHeight = height - margin.top - margin.bottom
  const x = (timeMs: number) => margin.left + (timeMs / Math.max(1, xMax)) * plotWidth
  const y = (levelDb: number) => margin.top + (-levelDb / 120) * plotHeight
  const path = points.map((point, index) => `${index ? 'L' : 'M'}${x(point.timeMs).toFixed(2)},${y(point.levelDb).toFixed(2)}`).join(' ')

  return (
    <figure className={`ir-plot ir-plot--${tone}`} data-ir-plot={tone}>
      <figcaption><strong>{title}</strong><span>dBFS · log magnitude</span></figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title}: log magnitude in dBFS against time in milliseconds`}>
        {[0, -40, -80, -120].map((tick) => (
          <g key={tick}>
            <line x1={margin.left} x2={width - margin.right} y1={y(tick)} y2={y(tick)} className="ir-plot-grid" />
            <text x={margin.left - 6} y={y(tick) + 3} textAnchor="end" className="ir-plot-tick">{tick}</text>
          </g>
        ))}
        {[0, xMax / 2, xMax].map((tick, index) => (
          <text key={index} x={x(tick)} y={height - 8} textAnchor={index === 0 ? 'start' : index === 2 ? 'end' : 'middle'} className="ir-plot-tick">{formatTime(tick)}</text>
        ))}
        {path ? <path d={path} className="ir-plot-trace" fill="none" vectorEffect="non-scaling-stroke" /> : (
          <text x={margin.left + plotWidth / 2} y={margin.top + plotHeight / 2} textAnchor="middle" className="ir-plot-empty">Analysing…</text>
        )}
      </svg>
    </figure>
  )
}

export function WavImportDialog({
  pending,
  busy,
  onCancel,
  onConfirm,
}: WavImportDialogProps) {
  const canShareA = pending.id === 'B' && pending.sharedALocatorMs !== null
  const centeredExport = pending.inspection.timingReference === 'centered-export'
  const [useOwnLocator, setUseOwnLocator] = useState(true)
  const [useSharedA, setUseSharedA] = useState(canShareA)
  const [useMtw, setUseMtw] = useState(false)
  const [delayLocatorDraft, setDelayLocatorDraft] = useState(pending.inspection.arrivalMs.toFixed(3))
  const [levelOffsetDraft, setLevelOffsetDraft] = useState('0.0')
  const [preview, setPreview] = useState<WavAnalysis | null>(null)
  const [previewBusy, setPreviewBusy] = useState(true)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const { inspection } = pending

  const delayDraftValue = draftNumber(delayLocatorDraft)
  const levelOffsetDb = draftNumber(levelOffsetDraft)
  const delayInvalid = useOwnLocator && !useSharedA && (delayDraftValue === null || delayDraftValue < -1000 || delayDraftValue > 10000)
  const levelInvalid = levelOffsetDb === null || levelOffsetDb < -60 || levelOffsetDb > 60

  const previewOptions = useMemo<WavAnalysisOptions | null>(() => {
    if (delayInvalid || levelInvalid || levelOffsetDb === null) return null
    const shared = canShareA && useSharedA
    return {
      delayLocatorMs: shared ? pending.sharedALocatorMs! : useOwnLocator ? delayDraftValue! : 0,
      delayLocatorSource: shared ? 'shared-a' : useOwnLocator ? 'own' : 'none',
      applyMtw: centeredExport ? false : useMtw,
      levelOffsetDb,
    }
  }, [canShareA, centeredExport, delayDraftValue, delayInvalid, levelInvalid, levelOffsetDb, pending.sharedALocatorMs, useMtw, useOwnLocator, useSharedA])

  useEffect(() => {
    closeRef.current?.focus()
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [busy, onCancel])

  useEffect(() => {
    if (!previewOptions) return
    let active = true
    const timer = window.setTimeout(() => {
      setPreviewBusy(true)
      setPreviewError(null)
      analyzeImpulseResponse(pending.file, previewOptions)
        .then((analysis) => {
          if (active) setPreview(analysis)
        })
        .catch((error) => {
          if (active) setPreviewError(error instanceof Error ? error.message : 'The IR preview could not be updated.')
        })
        .finally(() => {
          if (active) setPreviewBusy(false)
        })
    }, 180)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [pending.file, previewOptions])

  const xMax = Math.max(
    1,
    inspection.inputIr[inspection.inputIr.length - 1]?.timeMs ?? 0,
    preview?.processedIr[preview.processedIr.length - 1]?.timeMs ?? 0,
  )

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel()
      }}
    >
      <section
        className="wav-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wav-import-title"
        aria-describedby="wav-import-description"
      >
        <button
          ref={closeRef}
          type="button"
          className="dialog-close"
          aria-label="Cancel WAV import"
          disabled={busy}
          onClick={onCancel}
        >
          <X size={19} />
        </button>
        <span className="section-label"><AudioWaveform size={16} /> WAV impulse response · channel {pending.id}</span>
        <h2 id="wav-import-title">Set the time reference.</h2>
        <p id="wav-import-description" className="wav-dialog-file">{pending.fileName}</p>

        <div className="wav-inspection" aria-label="Impulse response inspection">
          <div>
            <span>{centeredExport ? 'Centred IR time reference' : 'First significant peak'}</span>
            <strong>{inspection.arrivalMs.toFixed(3)} <small>ms</small></strong>
          </div>
          <div>
            <span>IR peak level</span>
            <strong>{inspection.peakDbfs.toFixed(1)} <small>dBFS</small></strong>
          </div>
          <div>
            <span>Level above 100 Hz</span>
            <strong>{inspection.highBandRelativeDb.toFixed(1)} <small>dB rel.</small></strong>
          </div>
        </div>

        {centeredExport && (
          <div className="import-warning import-warning--relative">
            <Clock3 size={18} />
            <p><strong>Centred impulse response detected.</strong> The file’s midpoint is an export reference, not acoustic time-of-flight. The peak has been moved to sample zero; use 0 ms to match a Delay-Locator-compensated TF export. MTW is bypassed because this export is already analyzer-windowed.</p>
          </div>
        )}

        {inspection.weakHighFrequency && (
          <div className="import-warning" role="alert">
            <AlertTriangle size={18} />
            <p><strong>Very low level above 100 Hz.</strong> This IR may be difficult to peak-detect automatically. Check the estimated arrival against the impulse before relying on it.</p>
          </div>
        )}

        {canShareA && (
          <div className="import-warning import-warning--relative">
            <Clock3 size={18} />
            <p><strong>Channel A already contains a WAV.</strong> Using the same locator for both channels keeps B’s phase relative to A. Independent locators remove each channel’s own arrival and can hide that timing difference.</p>
          </div>
        )}

        <div className="wav-options">
          {canShareA && (
            <label className="wav-option">
              <input
                type="checkbox"
                checked={useSharedA}
                disabled={busy}
                onChange={(event) => setUseSharedA(event.target.checked)}
              />
              <span><strong>Use A’s Delay Locator for B</strong><small>Apply {pending.sharedALocatorMs!.toFixed(3)} ms to both channels, preserving relative A → B timing.</small></span>
            </label>
          )}
          <label className={`wav-option ${canShareA && useSharedA ? 'wav-option--disabled' : ''}`}>
            <input
              type="checkbox"
              checked={canShareA && useSharedA ? true : useOwnLocator}
              disabled={busy || (canShareA && useSharedA)}
              onChange={(event) => setUseOwnLocator(event.target.checked)}
            />
            <span><strong>{centeredExport ? 'Use the centred export reference' : 'Estimate arrival as time-of-flight'}</strong><small>{centeredExport ? 'Keep the exported peak at 0 ms, or override the Delay Locator below if the export uses another reference.' : 'Use the first significant IR peak as a Smaart-style Delay Locator and remove that bulk delay from phase. The detected value can be edited below.'}</small></span>
          </label>
          <label className={`wav-option ${centeredExport ? 'wav-option--disabled' : ''}`}>
            <input
              type="checkbox"
              checked={centeredExport ? false : useMtw}
              disabled={busy || centeredExport}
              onChange={(event) => setUseMtw(event.target.checked)}
            />
            <span><strong>Apply multi-time windowing</strong><small>{centeredExport ? 'Unavailable for this centred analyzer export. Applying MTW would window an already windowed measurement a second time, so the direct full-length FFT is retained.' : 'MTW-style octave windows blend smoothly from 500 ms at 31.25 Hz to 2 ms at 16 kHz, following the long-LF / short-HF approach used by Smaart and REW.'}</small></span>
          </label>
        </div>

        <div className="wav-manual-grid">
          <label className="wav-number-field">
            <span>Delay Locator <small>ms</small></span>
            <input
              type="number"
              min={-1000}
              max={10000}
              step={0.001}
              value={canShareA && useSharedA ? pending.sharedALocatorMs!.toFixed(3) : useOwnLocator ? delayLocatorDraft : '0.000'}
              disabled={busy || (canShareA && useSharedA) || !useOwnLocator}
              aria-invalid={delayInvalid}
              onChange={(event) => setDelayLocatorDraft(event.target.value)}
            />
          </label>
          <label className="wav-number-field">
            <span>Level offset <small>dB</small></span>
            <input
              type="number"
              min={-60}
              max={60}
              step={0.1}
              value={levelOffsetDraft}
              disabled={busy}
              aria-invalid={levelInvalid}
              onChange={(event) => setLevelOffsetDraft(event.target.value)}
            />
          </label>
        </div>
        <p className="wav-manual-note">Manual values replace the detected estimates. The processed preview is reconstructed from the actual selected FFT, time compensation, and level offset.</p>

        <div className="wav-preview-heading">
          <span className="section-label">Input and processed IR · dBFS vs time</span>
          <span aria-live="polite">{!previewOptions ? 'Preview unavailable' : previewBusy ? 'Updating preview…' : preview ? `${preview.mtwApplied ? 'MTW' : 'Direct FFT'} · ${preview.delayLocatorMs.toFixed(3)} ms · ${preview.levelOffsetDb >= 0 ? '+' : ''}${preview.levelOffsetDb.toFixed(1)} dB` : 'Preview unavailable'}</span>
        </div>
        <div className="wav-preview-grid">
          <IrPlot title="Input IR" points={inspection.inputIr} xMax={xMax} tone="input" />
          <IrPlot title="Post-processed IR" points={preview?.processedIr ?? []} xMax={xMax} tone="processed" />
        </div>
        {(!previewOptions || previewError) && <p className="wav-preview-error" role="alert">{!previewOptions ? 'Enter a Delay Locator from −1000 to 10000 ms and a level offset from −60 to +60 dB.' : previewError}</p>}

        <p className="wav-privacy">Processing is local to this browser. Single-IR coherence remains an estimate from spectral stability.</p>
        <div className="wav-dialog-actions">
          <button type="button" className="secondary-action" disabled={busy} onClick={onCancel}>Cancel</button>
          <button type="button" className="primary-action" disabled={busy || !previewOptions} onClick={() => { if (previewOptions) onConfirm(previewOptions) }}>
            {busy ? 'Analysing IR…' : 'Analyse & import'}
          </button>
        </div>
      </section>
    </div>
  )
}
