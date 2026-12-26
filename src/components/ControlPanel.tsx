import type React from 'react'
import { AlertTriangle, ArrowRight, Calculator, Check, Flag, Info, LockKeyhole, RotateCcw, ScanSearch } from 'lucide-react'
import type { AlignmentSuggestion, ChannelId, PhaseAgreement } from '@/types/measurement'

interface ControlPanelProps {
  band: [number, number]
  onBandChange: (band: [number, number]) => void
  agreement: PhaseAgreement
  target: ChannelId
  onTargetChange: (target: ChannelId) => void
  suggestion: AlignmentSuggestion | null
  preserveGain: boolean
  onPreserveGainChange: (preserve: boolean) => void
  onEstimate: () => void
  onApplySuggestion: () => void
  threshold: number
  onThresholdChange: (value: number) => void
  blanking: boolean
  onBlankingChange: (value: boolean) => void
  showSum: boolean
  onShowSumChange: (value: boolean) => void
  sumColor: string
  onSumColorChange: (value: string) => void
  onResetAll: () => void
  onOpenCalculator: () => void
  challengeMode?: boolean
  attemptSubmitted?: boolean
  finalAttempt?: boolean
  onSubmitAttempt?: () => void
}

interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  description: string
}

function Toggle({ checked, onChange, label, description }: ToggleProps) {
  return (
    <div className="toggle-row">
      <div><span>{label}</span><small>{description}</small></div>
      <button
        type="button"
        className={`toggle-switch ${checked ? 'toggle-switch--on' : ''}`}
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
      ><span /></button>
    </div>
  )
}

export function ControlPanel({
  target,
  onTargetChange,
  suggestion,
  preserveGain,
  onPreserveGainChange,
  onEstimate,
  onApplySuggestion,
  threshold,
  onThresholdChange,
  blanking,
  onBlankingChange,
  showSum,
  onShowSumChange,
  sumColor,
  onSumColorChange,
  onResetAll,
  onOpenCalculator,
  challengeMode = false,
  attemptSubmitted = false,
  finalAttempt = false,
  onSubmitAttempt,
}: ControlPanelProps) {
  return (
    <div className="control-panel-content">
      <section className="control-section control-section--automatic">
        {challengeMode ? (
          <div className="challenge-submit-panel">
            <div className="section-label"><Flag size={14} /> Attempt controls</div>
            <p className="control-help">Automatic alignment is disabled. Trust the traces, set your delay, gain, and polarity, then lock the attempt.</p>
            <div className="challenge-disabled-tool"><LockKeyhole size={17} /><span><strong>Suggested auto-calculated alignment</strong><small>Unavailable during Phase Invaders</small></span></div>
            <button type="button" className="primary-action challenge-submit" onClick={onSubmitAttempt}>
              {attemptSubmitted ? <ArrowRight size={16} /> : <Flag size={16} />}
              {attemptSubmitted ? (finalAttempt ? 'View run debrief' : 'Load next pair') : 'Submit Attempt'}
            </button>
            <p className="analysis-note"><Info size={14} />{attemptSubmitted ? 'Attempt locked. Its agreement and rank remain hidden until the full run is complete.' : 'Submission records agreement and elapsed time without revealing the score.'}</p>
          </div>
        ) : (
          <>
        <div className="section-label"><ScanSearch size={14} /> Automatic alignment</div>
        <p className="control-help">Optimize delay and polarity against the other channel. The band editor now sits above the graphs.</p>

        <div className="alignment-target">
          <span>Channel to adjust</span>
          <div className="target-selector" aria-label="Channel to adjust automatically">
            <button type="button" className={target === 'B' ? 'target-active' : ''} aria-pressed={target === 'B'} onClick={() => onTargetChange('B')}>Adjust B</button>
            <button type="button" className={target === 'A' ? 'target-active' : ''} aria-pressed={target === 'A'} onClick={() => onTargetChange('A')}>Adjust A</button>
          </div>
          <small>The other channel is the reference for this search.</small>
        </div>

        <div className="automatic-controls">
          <div className="automatic-action">
            <Toggle
              checked={preserveGain}
              onChange={onPreserveGainChange}
              label="Preserve gain settings"
              description="Keep your preferred LF tilt; optimize delay and polarity only"
            />
            <button type="button" className="primary-action" onClick={onEstimate}>
              <ScanSearch size={16} /> Suggested auto-calculated alignment
            </button>
          </div>
          <aside className="alignment-challenge">
            <strong>Can you beat the suggested delay?</strong>
            <p>Try polarity inversion and halving the delay. First check that the alignment still holds with +10 dB or −10 dB gain on either A or B.</p>
          </aside>
        </div>

        {suggestion ? (
          <div className="suggestion-panel" aria-live="polite">
            <div className="suggestion-heading">
              <span>Adjust {suggestion.target} to match {suggestion.target === 'B' ? 'A' : 'B'}</span>
              <b>{Math.round(suggestion.score * 100)}% candidate agreement</b>
            </div>
            <div className="suggestion-values">
              <div><strong>{suggestion.delayMs >= 0 ? '+' : ''}{suggestion.delayMs.toFixed(2)}</strong><span>ms added delay</span></div>
              <div><strong>{suggestion.preserveGain ? '—' : `${suggestion.gainDb >= 0 ? '+' : ''}${suggestion.gainDb.toFixed(1)}`}</strong><span>{suggestion.preserveGain ? 'gain unchanged' : 'dB added gain'}</span></div>
              <div><strong>{suggestion.polarity === 1 ? 'NORMAL' : 'INVERTED'}</strong><span>polarity</span></div>
            </div>
            <button type="button" className="apply-action" onClick={onApplySuggestion}>
              <Check size={15} /> Apply to channel {suggestion.target}
            </button>
          </div>
        ) : (
          <p className="analysis-note"><Info size={14} /> The search tests both polarities and delays from −30 to +30 ms.</p>
        )}
        <p className="analysis-note analysis-note--warning"><AlertTriangle size={14} /> Automatic search can struggle to determine relative polarity. If the suggested result does not look aligned in phase, try reversing polarity on either channel.</p>
          </>
        )}
        <button type="button" className="calculator-trigger" onClick={onOpenCalculator}><Calculator size={16} /> Phase → time</button>
      </section>

      <section className="control-section control-section--display">
        <div className="section-label">Confidence & display</div>
        <Toggle
          checked={blanking}
          onChange={onBlankingChange}
          label="Coherence blanking"
          description="Hide unreliable magnitude and phase points"
        />
        <div className="threshold-control">
          <div className="control-label-row">
            <label htmlFor="coherence-threshold">Threshold</label>
            <output>{Math.round(threshold * 100)}%</output>
          </div>
          <input
            id="coherence-threshold"
            className="instrument-slider instrument-slider--mint"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={threshold}
            style={{ '--range-progress': `${threshold * 100}%` } as React.CSSProperties}
            onChange={(event) => onThresholdChange(Number(event.target.value))}
          />
          <div className="range-extents"><span>0%</span><span>50%</span><span>100%</span></div>
        </div>
        <Toggle
          checked={showSum}
          onChange={onShowSumChange}
          label="Predicted sum"
          description="Complex sum A + B on the magnitude graph"
        />
        <label className="trace-color-control trace-color-control--sum">
          <span>Predicted sum colour</span>
          <span className="color-input-wrap">
            <input
              type="color"
              aria-label="Predicted sum trace colour"
              value={sumColor}
              onChange={(event) => onSumColorChange(event.target.value)}
            />
            <code>{sumColor.toUpperCase()}</code>
          </span>
        </label>
      </section>

      <section className="control-section practice-note">
        <div className="section-label">Listen with your eyes</div>
        <ol>
          <li><span>1</span>Set a band near the acoustic crossover.</li>
          <li><span>2</span>Match delay until phase traces overlap.</li>
          <li><span>3</span>Choose your level tilt, then check the combined response.</li>
        </ol>
      </section>

      <button type="button" className="reset-all" disabled={challengeMode && attemptSubmitted} onClick={onResetAll}>
        <RotateCcw size={14} /> Reset all adjustments
      </button>
    </div>
  )
}
