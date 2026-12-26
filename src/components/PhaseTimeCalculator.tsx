import { useEffect, useMemo, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Calculator, Crosshair, X } from 'lucide-react'

function wrapPhase(value: number) {
  return ((value + 180) % 360 + 360) % 360 - 180
}

interface PhaseTimeCalculatorProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  cursorFrequency: number | null
  cursorPhaseDelta: number | null
}

export function PhaseTimeCalculator({
  open,
  onOpenChange,
  cursorFrequency,
  cursorPhaseDelta,
}: PhaseTimeCalculatorProps) {
  const [frequency, setFrequency] = useState('100')
  const [phase, setPhase] = useState('90')
  const hasCursorValues = cursorFrequency !== null && cursorPhaseDelta !== null

  const readCursor = () => {
    if (!hasCursorValues) return
    setFrequency(Number(cursorFrequency.toFixed(3)).toString())
    setPhase(Number(cursorPhaseDelta.toFixed(3)).toString())
  }

  useEffect(() => {
    if (open) readCursor()
    // Cursor values intentionally refresh the calculator whenever it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, cursorFrequency, cursorPhaseDelta])

  const result = useMemo(() => {
    const hz = Number(frequency)
    const enteredPhase = Number(phase)
    if (!Number.isFinite(hz) || hz <= 0 || !Number.isFinite(enteredPhase)) return null
    const wrapped = wrapPhase(enteredPhase)
    const offsetMs = (wrapped / (360 * hz)) * 1000
    return { hz, wrapped, offsetMs, correctionMs: -offsetMs, periodMs: 1000 / hz }
  }, [frequency, phase])

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <button type="button" className="header-button header-button--calculator" aria-label="Open phase to time calculator" title="Phase → time calculator">
          <Calculator size={16} /> <span>Phase → time calculator</span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="calculator-popover" side="bottom" align="end" sideOffset={8} collisionPadding={12}>
          <div className="calculator-heading">
            <div>
              <span className="section-label">Cursor-assisted calculator</span>
              <h3>Phase difference → time</h3>
            </div>
            <Popover.Close className="popover-close" aria-label="Close phase to time calculator"><X size={17} /></Popover.Close>
          </div>
          <p>Enter values manually or read the adjusted <b>A − B</b> phase delta at the synchronized graph cursor.</p>
          <button type="button" className="calculator-read-cursor" disabled={!hasCursorValues} onClick={readCursor}>
            <Crosshair size={15} /> {hasCursorValues ? `Read cursor · ${Math.round(cursorPhaseDelta)}°` : 'Place a cursor over valid A & B data'}
          </button>
          <div className="calculator-fields">
            <label>
              <span>Frequency</span>
              <div className="number-with-unit">
                <input aria-label="Calculator frequency" type="number" min="0.001" step="1" value={frequency} onChange={(event) => setFrequency(event.target.value)} />
                <span>Hz</span>
              </div>
            </label>
            <label>
              <span>Phase difference A − B</span>
              <div className="number-with-unit">
                <input aria-label="Observed phase difference A minus B" type="number" step="1" value={phase} onChange={(event) => setPhase(event.target.value)} />
                <span>°</span>
              </div>
            </label>
          </div>
          {result ? (
            <div className="calculator-result" aria-live="polite">
              <span>Phase-equivalent offset</span>
              <strong>{result.offsetMs >= 0 ? '+' : ''}{result.offsetMs.toFixed(3)} <small>ms</small></strong>
              <p>{result.wrapped >= 0 ? 'B lags A' : 'B leads A'} by {Math.abs(result.offsetMs).toFixed(3)} ms. To align B to A, use <b>{result.correctionMs >= 0 ? '+' : ''}{result.correctionMs.toFixed(3)} ms</b> on B.</p>
              <code>t = {result.wrapped.toFixed(0)}° ÷ (360 × {result.hz} Hz)</code>
              <small>Wrapped phase is ambiguous by whole cycles: add n × {result.periodMs.toFixed(3)} ms for the same displayed phase.</small>
            </div>
          ) : (
            <p className="calculator-error" role="alert">Enter a frequency above 0 Hz and a numeric phase difference.</p>
          )}
          <Popover.Arrow className="calculator-arrow" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
