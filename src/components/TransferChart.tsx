import {
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { clamp, formatFrequency, interpolatePoint, sampleLogPoints, wrapPhase } from '@/lib/dsp'
import type { TfPoint, TraceStyle } from '@/types/measurement'

type ChartKind = 'magnitude' | 'phase'

interface TransferChartProps {
  kind: ChartKind
  title: string
  traces: TraceStyle[]
  xDomain: [number, number]
  threshold: number
  blanking: boolean
  band: [number, number]
  onThresholdChange?: (threshold: number) => void
  cursor: number | null
  onCursor: (frequency: number | null) => void
  onZoom: (domain: [number, number]) => void
  onResetZoom: () => void
  overlay?: ReactNode
}

const frequencyTicks = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]
const phaseTicks = [-180, -120, -60, 0, 60, 120, 180]
const coherenceTicks = [0, 0.5, 1]

function pointValue(point: TfPoint, kind: ChartKind) {
  return kind === 'magnitude' ? point.magnitude : point.phase
}

function formatValue(value: number, kind: ChartKind) {
  if (!Number.isFinite(value)) return '—'
  return kind === 'magnitude'
    ? `${value >= 0 ? '+' : ''}${value.toFixed(1)} dB`
    : `${value >= 0 ? '+' : ''}${value.toFixed(0)}°`
}

export function TransferChart({
  kind,
  title,
  traces,
  xDomain,
  threshold,
  blanking,
  band,
  onThresholdChange,
  cursor,
  onCursor,
  onZoom,
  onResetZoom,
  overlay,
}: TransferChartProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(760)
  const [height, setHeight] = useState(220)
  const [selection, setSelection] = useState<[number, number] | null>(null)
  const dragStart = useRef<number | null>(null)
  const cursorDragging = useRef(false)
  const thresholdDragging = useRef(false)

  const observedRef = (node: HTMLDivElement | null) => {
    containerRef.current = node
    if (!node) return
    const update = () => {
      setWidth(Math.max(280, node.clientWidth))
      setHeight(Math.max(120, node.clientHeight))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }

  const sampledTraces = useMemo(
    () =>
      traces.map((trace) => ({
        ...trace,
        points: sampleLogPoints(trace.points, xDomain[0], xDomain[1], 1000),
      })),
    [traces, xDomain],
  )

  const yDomain = useMemo<[number, number]>(() => {
    if (kind === 'phase') return [-180, 180]
    const values: number[] = []
    for (const trace of sampledTraces) {
      for (const point of trace.points) {
        if (
          Number.isFinite(point.magnitude) &&
          (!blanking || !Number.isFinite(point.coherence) || point.coherence >= threshold)
        ) {
          values.push(point.magnitude)
        }
      }
    }
    if (!values.length) return [-30, 20]
    let minimum = Math.max(-80, Math.floor((Math.min(...values) - 3) / 10) * 10)
    let maximum = Math.min(60, Math.ceil((Math.max(...values) + 3) / 10) * 10)
    if (maximum - minimum < 30) {
      const center = (maximum + minimum) / 2
      minimum = center - 15
      maximum = center + 15
    }
    return [minimum, maximum]
  }, [kind, sampledTraces, blanking, threshold])

  // Both charts reserve the same right gutter, so equal frequencies share an x position.
  const margin = { top: 16, right: 46, bottom: 30, left: 54 }
  const plotWidth = Math.max(1, width - margin.left - margin.right)
  const plotHeight = Math.max(1, height - margin.top - margin.bottom)
  const logMin = Math.log(xDomain[0])
  const logMax = Math.log(xDomain[1])
  const x = (frequency: number) =>
    margin.left + ((Math.log(frequency) - logMin) / (logMax - logMin)) * plotWidth
  const y = (value: number) =>
    margin.top + ((yDomain[1] - value) / (yDomain[1] - yDomain[0])) * plotHeight
  const coherenceY = (value: number) =>
    margin.top + (1 - value) * (plotHeight / 2)
  const coherenceBottom = margin.top + plotHeight / 2
  const frequencyAtX = (pixel: number) =>
    Math.exp(logMin + ((pixel - margin.left) / plotWidth) * (logMax - logMin))
  const bandLow = Math.max(xDomain[0], Math.min(xDomain[1], band[0]))
  const bandHigh = Math.max(xDomain[0], Math.min(xDomain[1], band[1]))
  const bandLeft = x(bandLow)
  const bandRight = x(bandHigh)

  const makePath = (points: TfPoint[]) => {
    let path = ''
    let drawing = false
    let previousValue = Number.NaN
    for (const point of points) {
      const value = pointValue(point, kind)
      const hidden =
        blanking &&
        Number.isFinite(point.coherence) &&
        point.coherence < threshold
      const phaseWrap =
        kind === 'phase' &&
        drawing &&
        Number.isFinite(previousValue) &&
        Math.abs(value - previousValue) > 180
      if (!Number.isFinite(value) || hidden || phaseWrap) drawing = false
      if (!Number.isFinite(value) || hidden) {
        previousValue = value
        continue
      }
      path += `${drawing ? 'L' : 'M'}${x(point.frequency).toFixed(2)},${y(value).toFixed(2)}`
      drawing = true
      previousValue = value
    }
    return path
  }

  const makeCoherencePath = (points: TfPoint[]) => {
    let path = ''
    let drawing = false
    for (const point of points) {
      if (!Number.isFinite(point.coherence)) {
        drawing = false
        continue
      }
      path += `${drawing ? 'L' : 'M'}${x(point.frequency).toFixed(2)},${coherenceY(point.coherence).toFixed(2)}`
      drawing = true
    }
    return path
  }

  const yTicks = useMemo(() => {
    if (kind === 'phase') return phaseTicks
    const ticks: number[] = []
    const span = yDomain[1] - yDomain[0]
    const step = span > 50 ? 20 : 10
    const start = Math.ceil(yDomain[0] / step) * step
    for (let value = start; value <= yDomain[1]; value += step) ticks.push(value)
    return ticks
  }, [kind, yDomain])

  const cursorValues = useMemo(() => {
    if (!cursor) return []
    return sampledTraces.map((trace) => {
      if (!trace.points.length) return { trace, point: null }
      let best = trace.points[0]
      for (const point of trace.points) {
        if (
          Math.abs(Math.log(point.frequency) - Math.log(cursor)) <
          Math.abs(Math.log(best.frequency) - Math.log(cursor))
        ) {
          best = point
        }
      }
      return { trace, point: best }
    })
  }, [cursor, sampledTraces])

  const phaseDelta = useMemo(() => {
    if (kind !== 'phase' || !cursor) return null
    const aTrace = traces.find((trace) => trace.id === 'A')
    const bTrace = traces.find((trace) => trace.id === 'B')
    if (!aTrace || !bTrace) return null
    const a = interpolatePoint(aTrace.points, cursor)
    const b = interpolatePoint(bTrace.points, cursor)
    if (!a || !b || !Number.isFinite(a.phase) || !Number.isFinite(b.phase)) return null
    return wrapPhase(a.phase - b.phase)
  }, [cursor, kind, traces])

  const localPixel = (event: ReactPointerEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    return event.clientX - bounds.left
  }

  const updateThresholdFromPointer = (event: ReactPointerEvent<SVGElement>) => {
    if (!onThresholdChange) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const pixelY = ((event.clientY - bounds.top) / bounds.height) * height
    const value = 1 - (pixelY - margin.top) / (plotHeight / 2)
    onThresholdChange(Number(clamp(value, 0, 1).toFixed(2)))
  }

  const moveCursor = (pixel: number) => {
    const bounded = Math.max(margin.left, Math.min(width - margin.right, pixel))
    onCursor(frequencyAtX(bounded))
  }

  const handlePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return
    const pixel = localPixel(event)
    if (pixel < margin.left || pixel > width - margin.right) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragStart.current = pixel
    setSelection([pixel, pixel])
    moveCursor(pixel)
  }

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (thresholdDragging.current) {
      updateThresholdFromPointer(event)
      return
    }
    const pixel = localPixel(event)
    if (cursorDragging.current) {
      moveCursor(pixel)
      return
    }
    if (dragStart.current !== null) setSelection([dragStart.current, pixel])
  }

  const finishPointer = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (thresholdDragging.current) {
      thresholdDragging.current = false
      updateThresholdFromPointer(event)
      return
    }
    const pixel = localPixel(event)
    if (cursorDragging.current) {
      cursorDragging.current = false
      moveCursor(pixel)
      return
    }
    if (dragStart.current !== null && Math.abs(pixel - dragStart.current) > 24) {
      const first = frequencyAtX(Math.max(margin.left, Math.min(pixel, dragStart.current)))
      const second = frequencyAtX(Math.min(width - margin.right, Math.max(pixel, dragStart.current)))
      if (second > first) onZoom([first, second])
    } else if (dragStart.current !== null) {
      moveCursor(pixel)
    }
    dragStart.current = null
    setSelection(null)
  }

  const handleCursorKey = (event: ReactKeyboardEvent<SVGGElement>) => {
    if (!cursor) return
    const amount = event.shiftKey ? 0.1 : 0.01
    let next = cursor
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = cursor * Math.exp(-amount)
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = cursor * Math.exp(amount)
    else if (event.key === 'Home') next = xDomain[0]
    else if (event.key === 'End') next = xDomain[1]
    else return
    event.preventDefault()
    onCursor(Math.max(xDomain[0], Math.min(xDomain[1], next)))
  }

  const handleThresholdKey = (event: ReactKeyboardEvent<SVGGElement>) => {
    if (!onThresholdChange) return
    const step = event.shiftKey ? 0.05 : 0.01
    let next = threshold
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') next = threshold + step
    else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') next = threshold - step
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = 1
    else return
    event.preventDefault()
    onThresholdChange(Number(clamp(next, 0, 1).toFixed(2)))
  }

  const selectionLeft = selection
    ? Math.max(margin.left, Math.min(selection[0], selection[1]))
    : 0
  const selectionRight = selection
    ? Math.min(width - margin.right, Math.max(selection[0], selection[1]))
    : 0

  return (
    <section className={`transfer-chart transfer-chart--${kind}`} aria-label={`${title} graph`}>
      <header className="chart-header">
        <div className="chart-title">
          <span>{title}</span>
          <span className="chart-unit">
            {kind === 'magnitude' ? 'dB · fine dash = coherence' : 'Degrees · wrapped'}
          </span>
        </div>
        <div className="chart-readout" aria-live="polite">
          {cursor && <span className="cursor-frequency">{formatFrequency(cursor)}</span>}
          {cursorValues.map(({ trace, point }) => (
            <span key={trace.id} style={{ color: trace.color }} data-cursor-value={trace.id}>
              <b>{trace.id}</b>{' '}
              {point ? formatValue(point.magnitude, 'magnitude') : '—'}
              {trace.id !== 'Σ' && <>{' · '}{point ? formatValue(point.phase, 'phase') : '—'}</>}
            </span>
          ))}
          {kind === 'phase' && phaseDelta !== null && (
            <span className="cursor-phase-delta" data-cursor-value="delta">
              <b>A−B</b> {formatValue(phaseDelta, 'phase')}
            </span>
          )}
        </div>
      </header>
      <div className="chart-canvas" ref={observedRef}>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${title}. Tap to place the cursor, drag its handle to move it, or drag the graph to zoom.`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishPointer}
          onPointerCancel={() => {
            dragStart.current = null
            cursorDragging.current = false
            thresholdDragging.current = false
            setSelection(null)
          }}
          onDoubleClick={onResetZoom}
        >
          <defs>
            <clipPath id={`plot-clip-${kind}`}>
              <rect x={margin.left} y={margin.top} width={plotWidth} height={plotHeight} />
            </clipPath>
          </defs>
          <rect x={0} y={0} width={width} height={height} className="chart-background" />
          {bandRight - bandLeft > 0.5 && (
            <g className="alignment-band" data-alignment-band={kind} pointerEvents="none">
              <rect x={bandLeft} y={margin.top} width={bandRight - bandLeft} height={plotHeight} className="alignment-band-region" />
              {band[0] >= xDomain[0] && band[0] <= xDomain[1] && (
                <line x1={bandLeft} x2={bandLeft} y1={margin.top} y2={height - margin.bottom} className="alignment-band-boundary" />
              )}
              {band[1] >= xDomain[0] && band[1] <= xDomain[1] && (
                <line x1={bandRight} x2={bandRight} y1={margin.top} y2={height - margin.bottom} className="alignment-band-boundary" />
              )}
            </g>
          )}
          {frequencyTicks
            .filter((frequency) => frequency >= xDomain[0] && frequency <= xDomain[1])
            .map((frequency) => (
              <g key={frequency}>
                <line x1={x(frequency)} x2={x(frequency)} y1={margin.top} y2={height - margin.bottom} className="chart-grid" />
                <text x={x(frequency)} y={height - 9} className="chart-tick chart-tick--x" textAnchor="middle">
                  {frequency >= 1000 ? `${frequency / 1000}k` : frequency}
                </text>
              </g>
            ))}
          {kind === 'magnitude' && (
            <>
              <rect x={margin.left} y={margin.top} width={plotWidth} height={plotHeight / 2} className="coherence-region" />
              <line x1={margin.left} x2={width - margin.right} y1={coherenceBottom} y2={coherenceBottom} className="coherence-region-divider" />
              {coherenceTicks.map((tick) => (
                <text key={tick} x={width - margin.right + 7} y={coherenceY(tick) + 3} className="chart-tick chart-tick--coherence">
                  {Math.round(tick * 100)}%
                </text>
              ))}
            </>
          )}
          {yTicks.map((tick) => (
            <g key={tick}>
              <line x1={margin.left} x2={width - margin.right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? 'chart-grid chart-grid--zero' : 'chart-grid'} />
              <text x={margin.left - 9} y={y(tick) + 4} className="chart-tick" textAnchor="end">{tick}</text>
            </g>
          ))}
          {kind === 'magnitude' && blanking && (
            <g
              className="chart-threshold-control"
              data-threshold-handle="magnitude"
              role="slider"
              tabIndex={0}
              aria-label="Coherence blanking threshold"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(threshold * 100)}
              aria-valuetext={`${Math.round(threshold * 100)} percent. Drag vertically or use arrow keys.`}
              onKeyDown={handleThresholdKey}
              onPointerDown={(event) => {
                if (event.button !== 0 || !onThresholdChange) return
                event.stopPropagation()
                event.currentTarget.setPointerCapture(event.pointerId)
                thresholdDragging.current = true
                cursorDragging.current = false
                dragStart.current = null
                setSelection(null)
              }}
            >
              <rect x={margin.left} y={coherenceY(threshold) - 22} width={plotWidth} height={44} fill="transparent" />
              <line x1={margin.left} x2={width - margin.right} y1={coherenceY(threshold)} y2={coherenceY(threshold)} className="threshold-line" />
              <text x={width - margin.right - 4} y={coherenceY(threshold) - 5} className="threshold-label" textAnchor="end" pointerEvents="none">
                Blank below {Math.round(threshold * 100)}%
              </text>
            </g>
          )}
          <g clipPath={`url(#plot-clip-${kind})`}>
            {kind === 'magnitude' && sampledTraces.filter((trace) => trace.id !== 'Σ').map((trace) => (
              <path key={`${trace.id}-coherence`} data-coherence-trace={trace.id} d={makeCoherencePath(trace.points)} fill="none" stroke={trace.color} strokeWidth={0.9} strokeDasharray="2 3" strokeLinejoin="round" strokeLinecap="round" opacity={0.9} vectorEffect="non-scaling-stroke" />
            ))}
            {sampledTraces.map((trace) => (
              <path key={trace.id} data-magnitude-trace={kind === 'magnitude' ? trace.id : undefined} d={makePath(trace.points)} fill="none" stroke={trace.color} strokeWidth={trace.dashed ? 2.2 : 1.65} strokeDasharray={trace.dashed ? '9 4 2 4' : undefined} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            ))}
            {selection && (
              <rect x={selectionLeft} y={margin.top} width={Math.max(1, selectionRight - selectionLeft)} height={plotHeight} className="zoom-selection" />
            )}
          </g>
          {cursor && cursor >= xDomain[0] && cursor <= xDomain[1] && (
            <g
              className="cursor-control"
              data-cursor-handle={kind}
              role="slider"
              tabIndex={0}
              aria-label={`${title} cursor frequency`}
              aria-valuemin={xDomain[0]}
              aria-valuemax={xDomain[1]}
              aria-valuenow={Number(cursor.toFixed(3))}
              aria-valuetext={`${formatFrequency(cursor)}. Use arrow keys to move.`}
              onKeyDown={handleCursorKey}
              onPointerDown={(event) => {
                if (event.button !== 0) return
                event.stopPropagation()
                event.currentTarget.setPointerCapture(event.pointerId)
                cursorDragging.current = true
                dragStart.current = null
                setSelection(null)
              }}
            >
              <rect x={x(cursor) - 22} y={margin.top} width={44} height={plotHeight} fill="transparent" />
              <line x1={x(cursor)} x2={x(cursor)} y1={margin.top} y2={height - margin.bottom} className="cursor-line" />
              <rect x={x(cursor) - 10} y={margin.top} width={20} height={6} rx={3} className="cursor-grip" />
            </g>
          )}
        </svg>
        {overlay && <div className="chart-overlay">{overlay}</div>}
      </div>
    </section>
  )
}
