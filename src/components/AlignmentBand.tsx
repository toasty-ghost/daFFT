import { useState, type KeyboardEvent } from 'react'

interface AlignmentBandProps {
  band: [number, number]
  onBandChange: (band: [number, number]) => void
}

export function AlignmentBand({ band, onBandChange }: AlignmentBandProps) {
  const [lowDraft, setLowDraft] = useState(String(Math.round(band[0])))
  const [highDraft, setHighDraft] = useState(String(Math.round(band[1])))
  const [focused, setFocused] = useState<'low' | 'high' | null>(null)

  const commit = (edge: 'low' | 'high') => {
    const draft = edge === 'low' ? lowDraft : highDraft
    const value = Number(draft)
    if (!draft.trim() || !Number.isFinite(value)) {
      if (edge === 'low') setLowDraft(String(Math.round(band[0])))
      else setHighDraft(String(Math.round(band[1])))
      return
    }
    if (edge === 'low') {
      const next = Math.max(20, Math.min(Math.round(value), band[1] - 1))
      setLowDraft(String(next))
      if (next !== band[0]) onBandChange([next, band[1]])
    } else {
      const next = Math.min(20000, Math.max(Math.round(value), band[0] + 1))
      setHighDraft(String(next))
      if (next !== band[1]) onBandChange([band[0], next])
    }
  }

  const finish = (edge: 'low' | 'high') => {
    setFocused(null)
    commit(edge)
  }

  const handleKey = (event: KeyboardEvent<HTMLInputElement>, edge: 'low' | 'high') => {
    if (event.key === 'Enter') {
      event.preventDefault()
      finish(edge)
      event.currentTarget.blur()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      if (edge === 'low') setLowDraft(String(Math.round(band[0])))
      else setHighDraft(String(Math.round(band[1])))
    }
  }

  return (
    <section className="alignment-band" aria-label="Alignment band controls">
      <div className="alignment-band-heading">
        <span className="section-label">Alignment band</span>
      </div>
      <div className="alignment-band-controls">
        <div className="band-inputs" aria-label="Custom alignment band frequencies">
          <label>
            <span>Low</span>
            <div className="number-with-unit">
              <input
                aria-label="Alignment band low frequency"
                type="number"
                inputMode="decimal"
                min={20}
                max={band[1] - 1}
                step={1}
                value={focused === 'low' ? lowDraft : String(Math.round(band[0]))}
                onFocus={() => {
                  setLowDraft(String(Math.round(band[0])))
                  setFocused('low')
                }}
                onChange={(event) => setLowDraft(event.target.value)}
                onBlur={() => finish('low')}
                onKeyDown={(event) => handleKey(event, 'low')}
              />
              <span>Hz</span>
            </div>
          </label>
          <span className="band-connector">→</span>
          <label>
            <span>High</span>
            <div className="number-with-unit">
              <input
                aria-label="Alignment band high frequency"
                type="number"
                inputMode="decimal"
                min={band[0] + 1}
                max={20000}
                step={1}
                value={focused === 'high' ? highDraft : String(Math.round(band[1]))}
                onFocus={() => {
                  setHighDraft(String(Math.round(band[1])))
                  setFocused('high')
                }}
                onChange={(event) => setHighDraft(event.target.value)}
                onBlur={() => finish('high')}
                onKeyDown={(event) => handleKey(event, 'high')}
              />
              <span>Hz</span>
            </div>
          </label>
        </div>
        <div className="preset-row" aria-label="Alignment band presets">
          <button type="button" className={band[0] === 50 && band[1] === 100 ? 'preset-active' : ''} onClick={() => onBandChange([50, 100])}>50–100</button>
          <button type="button" className={band[0] === 60 && band[1] === 120 ? 'preset-active' : ''} onClick={() => onBandChange([60, 120])}>60–120</button>
          <button type="button" className={band[0] === 80 && band[1] === 160 ? 'preset-active' : ''} onClick={() => onBandChange([80, 160])}>80–160</button>
        </div>
      </div>
    </section>
  )
}
