import { useEffect, useRef, useState } from 'react'
import { Crosshair, Database, Shuffle, X } from 'lucide-react'
import type { ChannelId } from '@/types/measurement'
import type { LibraryEntry, LibraryLoadMode } from '@/types/library'

interface LibraryLoadDialogProps {
  channel: ChannelId
  entry: LibraryEntry
  canMatch: boolean
  busy: boolean
  onCancel: () => void
  onConfirm: (mode: LibraryLoadMode) => void
}

export function LibraryLoadDialog({ channel, entry, canMatch, busy, onCancel, onConfirm }: LibraryLoadDialogProps) {
  const [mode, setMode] = useState<LibraryLoadMode>('original')
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  const options: { id: LibraryLoadMode; title: string; description: string; icon: typeof Database; disabled?: boolean }[] = [
    { id: 'original', title: 'Use recorded timing', description: 'Load the measured TF without adding delay or changing polarity.', icon: Database },
    { id: 'match', title: `Match to channel ${channel === 'A' ? 'B' : 'A'}`, description: 'Estimate the delay and polarity needed to fit the opposite channel. Gain stays unchanged.', icon: Crosshair, disabled: !canMatch },
    { id: 'hidden', title: 'Challenge load · hidden ±10 ms', description: 'Add a concealed offset to this channel. Your visible delay control still starts at zero.', icon: Shuffle },
  ]

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) onCancel()
    }}>
      <section className="library-load-dialog" role="dialog" aria-modal="true" aria-labelledby="library-load-title">
        <button ref={closeRef} type="button" className="dialog-close" aria-label="Cancel library load" disabled={busy} onClick={onCancel}><X size={19} /></button>
        <span className="section-label">Load into channel {channel}</span>
        <h2 id="library-load-title">{entry.brand} {entry.modelName}</h2>
        <p className="library-load-subtitle">{entry.category}{entry.processingPreset ? ` · ${entry.processingPreset}` : ''}</p>
        <div className="library-load-facts">
          <span>Distance <b>{entry.distance || 'Not listed'}</b></span>
          <span>Delay Locator <b>{entry.delayLocator || 'Not listed'}</b></span>
          <span>Contributor <b>{entry.contributor}</b></span>
        </div>
        <div className="library-load-options" role="radiogroup" aria-label="Measurement timing option">
          {options.map((option) => {
            const Icon = option.icon
            return (
              <button
                type="button"
                role="radio"
                aria-checked={mode === option.id}
                disabled={option.disabled || busy}
                className={mode === option.id ? 'library-load-option library-load-option--selected' : 'library-load-option'}
                key={option.id}
                onClick={() => setMode(option.id)}
              >
                <Icon size={18} />
                <span><strong>{option.title}</strong><small>{option.disabled ? 'Load the opposite channel first to use automatic matching.' : option.description}</small></span>
              </button>
            )
          })}
        </div>
        <div className="library-load-actions">
          <button type="button" className="secondary-action" disabled={busy} onClick={onCancel}>Cancel</button>
          <button type="button" className="primary-action" disabled={busy} onClick={() => onConfirm(mode)}>{busy ? 'Loading measurement…' : `Load into ${channel}`}</button>
        </div>
      </section>
    </div>
  )
}
