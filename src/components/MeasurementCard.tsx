import { TraceBookLink } from '@/components/TraceBookLink'
import { useRef, useState, type DragEvent } from 'react'
import {
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  FileAudio2,
  FileSpreadsheet,
  Info,
  RotateCcw,
  Upload,
} from 'lucide-react'
import { LibraryPicker } from '@/components/LibraryPicker'
import type { Measurement } from '@/types/measurement'
import type { LibraryEntry } from '@/types/library'

interface MeasurementCardProps {
  measurement: Measurement
  importing: boolean
  onUpdate: (updates: Partial<Measurement>) => void
  onFile: (file: File) => void
  onReset: () => void
  onExport: () => void
  libraryEntries: LibraryEntry[]
  libraryLoading: boolean
  libraryDisabled?: boolean
  adjustmentsLocked?: boolean
  onLibrary: (entry: LibraryEntry) => void
}

export function MeasurementCard({
  measurement,
  importing,
  onUpdate,
  onFile,
  onReset,
  onExport,
  libraryEntries,
  libraryLoading,
  libraryDisabled = false,
  adjustmentsLocked = false,
  onLibrary,
}: MeasurementCardProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [infoExpanded, setInfoExpanded] = useState(true)
  const validPoints = measurement.points.filter(
    (point) => Number.isFinite(point.magnitude) && Number.isFinite(point.phase),
  ).length

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file) onFile(file)
  }

  return (
    <article
      className={`measurement-card ${dragging ? 'measurement-card--dragging' : ''}`}
      style={{ '--trace-color': measurement.color } as React.CSSProperties}
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <div className="measurement-heading">
        <span className="channel-badge">{measurement.id}</span>
        <div className="measurement-name">
          <h3>{measurement.name}</h3>
          <span>
            {measurement.sourceKind === 'WAV' ? <FileAudio2 size={12} /> : <FileSpreadsheet size={12} />}
            {validPoints.toLocaleString()} valid points
          </span>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={`${measurement.visible ? 'Hide' : 'Show'} channel ${measurement.id}`}
          title={`${measurement.visible ? 'Hide' : 'Show'} channel ${measurement.id}`}
          onClick={() => onUpdate({ visible: !measurement.visible })}
        >
          {measurement.visible ? <Eye size={17} /> : <EyeOff size={17} />}
        </button>
      </div>

      <div className="adjustment-block">
        <div className="control-label-row">
          <label htmlFor={`delay-${measurement.id}`}>Delay</label>
          <div className="number-with-unit">
            <input
              id={`delay-${measurement.id}`}
              type="number"
              min={-50}
              max={50}
              step={0.01}
              value={measurement.delayMs}
              disabled={adjustmentsLocked}
              onChange={(event) => {
                const value = Number(event.target.value)
                if (Number.isFinite(value)) onUpdate({ delayMs: Math.max(-50, Math.min(50, value)) })
              }}
            />
            <span>ms</span>
          </div>
        </div>
        <input
          className="instrument-slider"
          aria-label={`Channel ${measurement.id} delay slider`}
          type="range"
          min={-50}
          max={50}
          step={0.01}
          value={measurement.delayMs}
          disabled={adjustmentsLocked}
          style={{ '--range-progress': `${((measurement.delayMs + 50) / 100) * 100}%` } as React.CSSProperties}
          onChange={(event) => onUpdate({ delayMs: Number(event.target.value) })}
        />
        <div className="range-extents"><span>−50</span><span>0</span><span>+50 ms</span></div>
      </div>

      <div className="adjustment-block">
        <div className="control-label-row">
          <label htmlFor={`gain-${measurement.id}`}>Gain</label>
          <div className="number-with-unit">
            <input
              id={`gain-${measurement.id}`}
              type="number"
              min={-24}
              max={24}
              step={0.1}
              value={measurement.gainDb}
              disabled={adjustmentsLocked}
              onChange={(event) => {
                const value = Number(event.target.value)
                if (Number.isFinite(value)) onUpdate({ gainDb: Math.max(-24, Math.min(24, value)) })
              }}
            />
            <span>dB</span>
          </div>
        </div>
        <input
          className="instrument-slider"
          aria-label={`Channel ${measurement.id} gain slider`}
          type="range"
          min={-24}
          max={24}
          step={0.1}
          value={measurement.gainDb}
          disabled={adjustmentsLocked}
          style={{ '--range-progress': `${((measurement.gainDb + 24) / 48) * 100}%` } as React.CSSProperties}
          onChange={(event) => onUpdate({ gainDb: Number(event.target.value) })}
        />
        <div className="range-extents"><span>−24</span><span>0</span><span>+24 dB</span></div>
      </div>

      <div className="measurement-actions">
        <button
          type="button"
          className={measurement.polarity === -1 ? 'small-button small-button--active' : 'small-button'}
          disabled={adjustmentsLocked}
          onClick={() => onUpdate({ polarity: measurement.polarity === 1 ? -1 : 1 })}
        >
          Ø {measurement.polarity === 1 ? 'Normal' : 'Inverted'}
        </button>
        <button type="button" className="small-button" disabled={adjustmentsLocked} onClick={onReset}>
          <RotateCcw size={14} /> Reset
        </button>
        <button type="button" className="small-button" aria-label={`Export adjusted channel ${measurement.id}`} title="Export adjusted CSV" onClick={onExport}>
          <Download size={15} />
        </button>
      </div>

      <div className="measurement-file" title={measurement.fileName}>
        <span>{measurement.library && <><TraceBookLink /> · </>}{measurement.fileName}</span>
        <small>
          {measurement.sourceKind === 'WAV'
            ? `${measurement.sampleRate?.toLocaleString() ?? '—'} Hz${measurement.resampled ? ` · resampled from ${measurement.originalSampleRate?.toLocaleString()} Hz` : ''}`
            : 'Frequency domain · no audio resampling required'}
        </small>
      </div>

      {measurement.library && (
        <div className={`library-metadata ${infoExpanded ? '' : 'library-metadata--collapsed'}`}>
          <div className="library-metadata-heading">
            <Info size={14} aria-hidden="true" />
            <span>Measurement info</span>
            <button
              type="button"
              aria-label={`${infoExpanded ? 'Collapse' : 'Expand'} channel ${measurement.id} measurement information`}
              aria-expanded={infoExpanded}
              aria-controls={`measurement-info-${measurement.id}`}
              title={`${infoExpanded ? 'Collapse' : 'Expand'} measurement information`}
              onClick={() => setInfoExpanded((current) => !current)}
            >
              {infoExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          </div>
          {infoExpanded && (
            <div className="library-metadata-body" id={`measurement-info-${measurement.id}`}>
              <div className="library-metadata-primary">
                <span>Distance <b>{measurement.library.distance || 'Not listed'}</b></span>
                <span>Delay Locator <b>{measurement.library.delayLocator || 'Not listed'}</b></span>
              </div>
              <span>Preset <b>{measurement.library.processingPreset || 'Not listed'}</b></span>
              <span>Analyser <b>{measurement.library.analyser || 'Not listed'}</b></span>
              <span>Coherence <b>{measurement.library.coherenceType || 'Not listed'}</b></span>
              <span>Contributor <b>{measurement.library.contributor}</b></span>
              {(measurement.library.comments || measurement.library.measurementComment) && (
                <details className="library-notes">
                  <summary>Measurement comments</summary>
                  <p>{measurement.library.comments || measurement.library.measurementComment}</p>
                </details>
              )}
              <div className="measurement-links">
                <a href={measurement.library.sourceUrl} target="_blank" rel="noreferrer">View original measurement</a>
                {' on '}<TraceBookLink />
              </div>
            </div>
          )}
        </div>
      )}
      {Math.abs(measurement.concealedDelayMs) > 0 && (
        <p className="concealed-offset" role="status">Hidden timing offset active · value concealed</p>
      )}

      {measurement.sourceKind === 'WAV' && (
        <div className="wav-metadata">
          <span>Arrival <b>{measurement.arrivalMs?.toFixed(3) ?? '—'} ms</b></span>
          <span>Delay Locator <b>{measurement.delayLocatorSource === 'none' ? 'Off' : `${measurement.delayLocatorMs.toFixed(3)} ms${measurement.delayLocatorSource === 'shared-a' ? ' · shared A' : ''}`}</b></span>
          <span>Time reference <b>{measurement.timingReference === 'centered-export' ? 'Centred export · peak at zero' : 'Raw recording'}</b></span>
          <span>Time windows <b>{measurement.mtwApplied ? 'MTW · octave blended' : 'Standard'}</b></span>
        </div>
      )}
      {measurement.sourceKind === 'WAV' && measurement.weakHighFrequency && (
        <p className="wav-card-warning">Very low level above 100 Hz. Verify the automatic arrival peak.</p>
      )}

      <LibraryPicker
        channel={measurement.id}
        entries={libraryEntries}
        selectedId={measurement.library?.id}
        loading={libraryLoading}
        disabled={libraryDisabled || importing}
        onChoose={onLibrary}
      />

      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        accept=".csv,.wav,text/csv,audio/wav,audio/x-wav"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFile(file)
          event.target.value = ''
        }}
      />
      <button
        type="button"
        className="import-button"
        disabled={importing || libraryDisabled}
        onClick={() => inputRef.current?.click()}
      >
        <Upload size={15} />
        {importing ? 'Analysing…' : 'Import CSV or WAV'}
      </button>

      <label className="trace-color-control">
        <span>Channel {measurement.id} trace colour</span>
        <span className="color-input-wrap">
          <input
            type="color"
            aria-label={`Channel ${measurement.id} trace colour`}
            value={measurement.color}
            onChange={(event) => onUpdate({ color: event.target.value })}
          />
          <code>{measurement.color.toUpperCase()}</code>
        </span>
      </label>
      {measurement.coherenceEstimated && (
        <p className="estimate-note">Coherence estimated from spectral stability of this single IR.</p>
      )}
    </article>
  )
}
