import { TraceBookLink } from '@/components/TraceBookLink'
import { LicenceCredit } from '@/components/LicenceCredit'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Check, GraduationCap, Play, RotateCcw, Rocket, Timer, Trophy } from 'lucide-react'
import { assetUrl, formatElapsed, overallRank } from '@/lib/library'
import type { ChallengeAttempt, ChallengeSettings, Difficulty } from '@/types/library'

export function BrandLockup() {
  return (
    <div className="brand mode-brand">
      <img className="brand-mark" src={assetUrl('dafft-logo.svg')} alt="daFFT logo" />
      <div><span className="brand-title-line"><strong>daFFT</strong><code>v0.8b</code></span><small>dBs' Assisted Frequency Fiddling Tool</small></div>
    </div>
  )
}

function PracticeArtwork() {
  return (
    <svg className="mode-artwork" viewBox="0 0 520 290" aria-hidden="true">
      <path d="M35 249h450" stroke="#b7c8bd" strokeWidth="2" strokeDasharray="3 8" />
      <rect x="63" y="25" width="394" height="224" rx="12" fill="#bea77d" />
      <rect x="73" y="35" width="374" height="202" rx="5" fill="#275643" />
      <path d="M89 210c38-34 55-95 93-73s58 56 94 17 55-68 93-27 43 46 62 26" fill="none" stroke="#f5f1d8" strokeWidth="3" strokeLinecap="round" />
      <path d="M89 190c42-11 58-34 94-18s64 15 92-10 60-29 89-5 45 16 66 4" fill="none" stroke="#b9e4d0" strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" />
      <path d="M93 70h90M93 82h57M310 70h102M338 82h74" stroke="#f5f1d8" strokeWidth="2" strokeLinecap="round" opacity=".8" />
      <text x="93" y="112" fill="#f5f1d8" fontSize="17" fontFamily="monospace">Δt = Δφ / 360f</text>
      <text x="308" y="112" fill="#b9e4d0" fontSize="15" fontFamily="monospace">A + B = Σ</text>
      <path d="M91 219h337" stroke="#d4e8d9" strokeWidth="1" opacity=".3" />
      <rect x="177" y="248" width="166" height="8" rx="3" fill="#9a8158" />
      <rect x="330" y="241" width="45" height="9" rx="2" fill="#e7e0cf" transform="rotate(-4 330 241)" />
      <rect x="111" y="254" width="31" height="5" rx="2" fill="#f5f1d8" />
      <circle cx="399" cy="54" r="2" fill="#f5f1d8" opacity=".4" /><circle cx="407" cy="60" r="1.5" fill="#f5f1d8" opacity=".3" />
    </svg>
  )
}

function PixelAlien({ x, y, color, accent, mirror = false }: { x: number; y: number; color: string; accent: string; mirror?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${mirror ? -1 : 1} 1)`} shapeRendering="crispEdges">
      <rect x="-6" y="-24" width="8" height="18" fill={color} /><rect x="-14" y="-32" width="12" height="10" fill={accent} />
      <rect x="68" y="-18" width="8" height="12" fill={color} /><rect x="70" y="-28" width="14" height="10" fill={accent} />
      <rect x="0" y="-8" width="70" height="8" fill={color} /><rect x="-8" y="0" width="86" height="74" fill={color} />
      <rect x="0" y="8" width="70" height="58" fill="#11151a" />
      <rect x="8" y="16" width="22" height="22" fill={accent} /><rect x="13" y="21" width="12" height="12" fill="#11151a" /><rect x="17" y="25" width="5" height="5" fill="#e9ffe9" />
      <rect x="40" y="16" width="22" height="22" fill={accent} /><rect x="45" y="21" width="12" height="12" fill="#11151a" /><rect x="48" y="24" width="5" height="5" fill="#e9ffe9" />
      <rect x="18" y="48" width="34" height="6" fill={accent} /><rect x="26" y="57" width="18" height="5" fill={color} />
      <rect x="-18" y="12" width="10" height="12" fill={accent} /><rect x="-26" y="4" width="8" height="20" fill={color} />
      <rect x="78" y="42" width="12" height="10" fill={accent} /><rect x="88" y="50" width="8" height="18" fill={color} />
      <rect x="-4" y="74" width="18" height="10" fill={color} /><rect x="-12" y="84" width="18" height="8" fill={accent} />
      <rect x="54" y="74" width="18" height="10" fill={color} /><rect x="64" y="84" width="20" height="8" fill={accent} />
    </g>
  )
}

export function InvadersArtwork({ compact = false }: { compact?: boolean }) {
  return (
    <svg className={compact ? 'mode-artwork mode-artwork--compact' : 'mode-artwork'} viewBox="0 0 520 290" aria-hidden="true">
      <rect width="520" height="290" fill="#0a0c12" />
      <g fill="#9bf6c3" opacity=".55">
        <rect x="28" y="28" width="4" height="4" /><rect x="109" y="57" width="3" height="3" /><rect x="217" y="24" width="5" height="5" /><rect x="340" y="42" width="3" height="3" /><rect x="478" y="25" width="4" height="4" /><rect x="449" y="112" width="3" height="3" /><rect x="54" y="137" width="3" height="3" />
      </g>
      <g stroke="#5d367d" strokeWidth="1" opacity=".5">
        <path d="M0 235h520M0 255h520M0 275h520" /><path d="M80 290l85-70M190 290l38-70M330 290l-35-70M448 290l-91-70" />
      </g>
      <PixelAlien x={95} y={108} color="#9b55d9" accent="#c884ff" />
      <PixelAlien x={235} y={55} color="#55d889" accent="#a4ffbf" mirror />
      <PixelAlien x={365} y={130} color="#9b55d9" accent="#a4ffbf" />
      <path d="M28 213h48m-24-24v48" stroke="#a4ffbf" strokeWidth="5" shapeRendering="crispEdges" />
      <path d="M467 76h26m-13-13v26" stroke="#c884ff" strokeWidth="4" shapeRendering="crispEdges" />
    </svg>
  )
}

export function ModeSelect({ libraryCount, onPractice, onInvaders }: { libraryCount: number; onPractice: () => void; onInvaders: () => void }) {
  return (
    <main className="mode-screen">
      <header className="mode-header"><BrandLockup /><span>Local dual-channel loudspeaker lab</span></header>
      <section className="mode-intro">
        <span className="mode-eyebrow">Choose your learning path</span>
        <h1>Become a hero of time.<br />Manipulate phase, reduce the ripple.</h1>
        <p>Practise transfer-function alignment with real measurements, or turn the same skills into a timed challenge. Every file and calculation stays in this browser.</p>
      </section>
      <div className="mode-grid">
        <article className="mode-card mode-card--practice">
          <div className="mode-card-art"><PracticeArtwork /></div>
          <div className="mode-card-copy">
            <span className="mode-card-label"><GraduationCap size={17} /> Open study</span>
            <h2>Practice Mode</h2>
            <p>Explore {libraryCount || 'the'} built-in <TraceBookLink /> measurements or import your own CSV and WAV files. Use live agreement, automatic suggestions, coherence, and the complex sum to understand each decision.</p>
            <ul><li><Check size={14} />Uncoached, untimed experimentation</li><li><Check size={14} />Full measurement and analysis toolkit</li></ul>
            <button type="button" className="mode-primary" onClick={onPractice}><BookOpen size={17} /> Enter Practice Mode <ArrowRight size={17} /></button>
          </div>
        </article>
        <article className="mode-card mode-card--invaders">
          <div className="mode-card-art"><InvadersArtwork /></div>
          <div className="mode-card-copy">
            <span className="mode-card-label"><Rocket size={17} /> Alignment Against the Clock</span>
            <h2>Phase Invaders:<br />Challenge Mode</h2>
            <p>Align randomly paired full-range and subwoofer measurements. A hidden delay is applied to one channel; automatic alignment and live scoring stay out of reach until the run is complete.</p>
            <ul><li><Check size={14} />Easy, Normal, Hard, or manual runs</li><li><Check size={14} />Accuracy and speed determine your rank</li></ul>
            <button type="button" className="mode-primary" onClick={onInvaders}><Play size={17} /> Configure challenge <ArrowRight size={17} /></button>
          </div>
        </article>
      </div>
      <footer className="mode-footer">built by Kyle Marriott (@wikylepedia) in cahoots with Kimi K3.1 Pro · Measurement library courtesy of <TraceBookLink /> and its contributing engineers.
        <LicenceCredit />
      </footer>
    </main>
  )
}

const difficulties: { id: Difficulty; name: string; pairs: number; delay: string; description: string }[] = [
  { id: 'easy', name: 'Easy', pairs: 3, delay: 'Up to ±2 ms', description: 'Three pairs and a generous time target.' },
  { id: 'normal', name: 'Normal', pairs: 5, delay: 'Up to ±5 ms', description: 'Five pairs with a balanced challenge.' },
  { id: 'hard', name: 'Hard', pairs: 10, delay: 'Up to ±10 ms', description: 'Ten pairs, larger offsets, faster target.' },
]

export function ChallengeSetup({ libraryReady, libraryLoading, onBack, onStart }: { libraryReady: boolean; libraryLoading: boolean; onBack: () => void; onStart: (settings: ChallengeSettings) => void }) {
  const [difficulty, setDifficulty] = useState<Difficulty>('normal')
  const [pairDraft, setPairDraft] = useState('5')
  const count = Number(pairDraft)
  const validCount = Number.isInteger(count) && count >= 1 && count <= 20
  return (
    <main className="challenge-setup">
      <header className="challenge-setup-header"><BrandLockup /><button type="button" className="challenge-back" onClick={onBack}><ArrowLeft size={16} /> Mode select</button></header>
      <div className="challenge-setup-layout">
        <section className="challenge-setup-art"><InvadersArtwork /><div><span>Signal defence briefing</span><h1>Phase Invaders</h1><p>Random speakers. One concealed delay. Your eyes, ears-in-training, and a ticking clock.</p></div></section>
        <section className="challenge-config">
          <span className="mode-eyebrow">Challenge setup</span><h2>Choose your pressure level.</h2>
          <p>Each pair loads a random full-range loudspeaker into A and a subwoofer into B. Adjust delay, gain, and polarity, then submit. Automatic alignment is disabled and every score stays hidden until the final debrief.</p>
          <div className="difficulty-grid" role="radiogroup" aria-label="Challenge difficulty">
            {difficulties.map((item) => (
              <button type="button" role="radio" aria-checked={difficulty === item.id} className={difficulty === item.id ? 'difficulty-card difficulty-card--selected' : 'difficulty-card'} key={item.id} onClick={() => { setDifficulty(item.id); setPairDraft(String(item.pairs)) }}>
                <span>{item.name}</span><strong>{item.pairs} pairs</strong><small>{item.delay}</small><p>{item.description}</p>
              </button>
            ))}
          </div>
          <label className="manual-pairs" htmlFor="manual-pair-count"><span><strong>Manual pair count</strong><small>Override the difficulty default · 1–20 pairs</small></span><input id="manual-pair-count" type="number" min={1} max={20} step={1} value={pairDraft} onChange={(event) => setPairDraft(event.target.value)} /></label>
          {!validCount && <p className="challenge-config-error" role="alert">Enter a whole number from 1 to 20.</p>}
          <div className="challenge-rules"><span><Timer size={15} />Timer starts when each pair finishes loading</span><span><Trophy size={15} />Ranks: F, D, C, B, A, A+, and S-tier</span></div>
          <button type="button" className="challenge-start" disabled={!libraryReady || libraryLoading || !validCount} onClick={() => onStart({ difficulty, pairCount: count })}><Play size={18} />{libraryLoading ? 'Preparing loudspeaker library…' : `Start ${count} pair${count === 1 ? '' : 's'} challenge`}<ArrowRight size={18} /></button>
          {!libraryReady && !libraryLoading && <p className="challenge-config-error">The local library is unavailable. Return to Practice Mode to import your own measurements.</p>}
        </section>
      </div>
    </main>
  )
}

export function ChallengeResults({ attempts, settings, onRestart, onPractice, onModes }: { attempts: ChallengeAttempt[]; settings: ChallengeSettings; onRestart: () => void; onPractice: () => void; onModes: () => void }) {
  const overall = overallRank(attempts)
  return (
    <main className="challenge-results">
      <header className="challenge-setup-header"><BrandLockup /><span>Run debrief · {settings.difficulty}</span></header>
      <section className="results-hero">
        <div><span className="mode-eyebrow">Challenge complete</span><h1>Signal report.</h1><p>Accuracy contributes 80% of each score. Speed contributes 20%; ranks remain concealed during the run.</p></div>
        <div className={`overall-rank overall-rank--${overall.rank.replace('+', 'plus')}`}><span>Overall rank</span><strong>{overall.rank}</strong><small>{overall.score} / 100</small></div>
      </section>
      <section className="results-table-wrap">
        <div className="results-table" role="table" aria-label="Challenge attempt scores">
          <div className="results-row results-row--head" role="row"><span>Pair</span><span>Measurements</span><span>Agreement</span><span>Time</span><span>Score</span><span>Rank</span></div>
          {attempts.map((attempt) => (
            <div className="results-row" role="row" key={attempt.pairNumber}>
              <span data-label="Pair">{String(attempt.pairNumber).padStart(2, '0')}</span>
              <span data-label="Measurements"><strong>{attempt.fullRange}</strong><small>+ {attempt.subwoofer}</small></span>
              <span data-label="Agreement">{attempt.pairs >= 4 ? `${Math.round(attempt.agreement * 100)}%` : 'No overlap'}</span>
              <span data-label="Time">{formatElapsed(attempt.elapsedSeconds)}</span>
              <span data-label="Score">{attempt.score}</span>
              <span data-label="Rank"><b className={`rank-badge rank-badge--${attempt.rank.replace('+', 'plus')}`}>{attempt.rank}</b></span>
            </div>
          ))}
        </div>
      </section>
      <div className="results-actions"><button type="button" className="challenge-start" onClick={onRestart}><RotateCcw size={17} /> Run it again</button><button type="button" className="results-secondary" onClick={onPractice}><BookOpen size={17} /> Practice Mode</button><button type="button" className="results-secondary" onClick={onModes}>Mode select</button></div>
    </main>
  )
}
