import { useLayoutEffect, useRef, useState } from 'react'
import { MousePointer2, X } from 'lucide-react'
import ExportBar from './ExportBar'
import { benchmarkValue, fitLabel, lineLabelY, tagPositions, tickText, valuePositions, valueScale } from '../utils/chartLayout'

const whole = new Intl.NumberFormat('en-US')
const decimal = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const signed = new Intl.NumberFormat('en-US', { signDisplay: 'exceptZero', minimumFractionDigits: 1, maximumFractionDigits: 1 })

function comparison(row, avg, short = false) {
  const pct = avg ? row.vsAvgPct : row.sharePct
  if (pct == null) return short ? whole.format(row.count) + (row.count === 1 ? ' row' : ' rows') : avg ? 'Vs. avg —' : 'Share —'
  if (avg) return signed.format(pct) + (short ? '% vs avg' : '% vs overall avg')
  return pct.toFixed(1) + '% share'
}

function headline(rows, focus, config, format) {
  if (!rows.length) return 'No valid rows for this selection'
  const { aggMethod, metricCol } = config
  const leader = rows.reduce((best, row) => row.value > best.value ? row : best)
  const row = focus[0] ?? leader
  const avg = aggMethod === 'AVG'
  const count = aggMethod === 'COUNT'
  const metric = metricCol.replaceAll('_', ' ')
  const amount = <span className="figure">{format.format(row.value)}</span>
  if (focus.length > 1) {
    const names = focus.length === 2 ? focus.map(item => item.label).join(' and ') : focus.length + ' selected groups'
    return <>{names} in focus · {count ? 'row count' : (avg ? 'average ' : 'total ') + metric}</>
  }
  if (!focus.length) {
    const lead = rows.filter(item => item.value === row.value).length > 1 ? 'ties for first' : 'leads'
    return <>{row.label} {lead} {count ? 'with' : 'in ' + (avg ? 'average ' : 'total ') + metric + ' at'} {amount}{count && (row.count === 1 ? ' row' : ' rows')}</>
  }
  const detail = avg ? row.vsAvgPct : row.sharePct
  return <>{row.label} {count ? 'accounts for' : avg ? 'averages' : 'totals'} {amount}
    {count ? (row.count === 1 ? ' row' : ' rows') : ' in ' + metric}
    {detail != null && <span className="figure text-red"> ({comparison(row, avg)})</span>}</>
}

function Editable({ field, custom, onSave, children }) {
  const [draft, setDraft] = useState(null)
  const original = useRef('')
  const label = 'Edit ' + field
  if (draft !== null) return <textarea autoFocus rows={1} data-field={field} aria-label={label} className="copy-editor"
    value={draft} onChange={e => setDraft(e.target.value)}
    onFocus={e => e.target.select()}
    onKeyDown={e => {
      if (e.nativeEvent.isComposing) return
      if (e.key === 'Escape') { e.preventDefault(); setDraft(null) }
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.blur() }
    }}
    onBlur={() => {
      const next = field === 'kicker' ? draft.trim().toUpperCase() : draft.trim()
      if (draft.trim() !== original.current) onSave(next)
      setDraft(null)
    }}/>
  return <button className="editable" data-field={field} aria-label={label}
    onClick={e => {
      original.current = e.currentTarget.textContent
      setDraft(original.current)
    }}>{custom ?? children}</button>
}

export default function EditorialChart({ result, config, chart, file }) {
  const card = useRef(null)
  const [overrides, setOverrides] = useState({})
  const [highlightedLabels, setHighlights] = useState(new Set())
  const [note, setNote] = useState('')
  const [hover, setHover] = useState(null)
  const [keyboard, setKeyboard] = useState(null)
  const { aggregatedRows: rows, audit, groupCount, total } = result
  const { aggMethod, metricCol, groupByCol, sortBy } = config
  useLayoutEffect(() => { setOverrides({}) }, [metricCol, aggMethod])
  const edit = field => ({
    field, custom: overrides[field],
    onSave: text => setOverrides(old => ({ ...old, [field]: text })),
  })
  const avg = aggMethod === 'AVG'
  const format = avg || !Number.isInteger(total) || rows.some(row => !Number.isInteger(row.value)) ? decimal : whole
  const focus = rows.filter(row => highlightedLabels.has(row.label))
  const active = focus.length > 0
  const current = rows.find(row => row.label === (hover ?? keyboard)) ?? focus[0]
  const benchmark = chart.benchmark ? benchmarkValue(result) : null
  const description = row => row.label + ' · Value ' + format.format(row.value) + ' · ' +
    whole.format(row.count) + (row.count === 1 ? ' row · ' : ' rows · ') + comparison(row, avg)

  function toggle(label) {
    const next = new Set(focus.map(row => row.label))
    if (next.has(label)) next.delete(label)
    else next.add(label)
    setHighlights(next)
    if (!next.size) setNote('')
  }

  function interaction(row) {
    const selected = highlightedLabels.has(row.label)
    return {
      role: 'button', tabIndex: 0, 'aria-label': description(row), 'aria-pressed': selected,
      className: 'mark' + (selected ? ' selected' : active ? ' receded' : ''),
      onClick: () => toggle(row.label),
      onMouseEnter: () => setHover(row.label), onMouseLeave: () => setHover(null),
      onFocus: () => setKeyboard(row.label), onBlur: () => setKeyboard(null),
      onKeyDown: event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          if (!event.repeat) toggle(row.label)
        }
      },
    }
  }

  const scope = rows.length === groupCount ? groupCount + (groupCount === 1 ? ' group' : ' groups')
    : (sortBy === 'desc' ? 'Top ' : sortBy === 'asc' ? 'Bottom ' : 'First ') + rows.length + ' of ' + groupCount
  return <section ref={card} className="canvas border bg-surface" aria-label="Interactive editorial chart">
    <div className="chart-tools">
      <div className="meta"><Editable {...edit('kicker')}>{aggMethod === 'COUNT' ? 'COUNT' : aggMethod + ' ' + metricCol} by {groupByCol} · {scope}</Editable></div>
      <div className="focus-tools">
        {Object.keys(overrides).length > 0 && <button onClick={() => setOverrides({})}>Reset text</button>}
        {active ? <>
          <span className="font-mono text-red">{focus.length} selected</span>
          <button onClick={() => { setHighlights(new Set()); setNote('') }}><X size={13}/>Clear focus</button>
          <input aria-label="Callout note" placeholder="Add callout note..." value={note} onChange={e => setNote(e.target.value)}/>
        </> : <span className="hint"><MousePointer2 size={13}/>Click any bar or point to highlight</span>}
      </div>
    </div>
    <h2 className="chart-headline"><Editable {...edit('headline')}>{headline(rows, focus, config, format)}</Editable></h2>
    <p className="subtitle"><Editable {...edit('subtitle')}>Based on <span>{whole.format(audit.validRowsUsed)}</span> valid rows from <span>{file}</span> (<span>{audit.excludedRows.length}</span> excluded)</Editable></p>
    {active && note.trim() && <p className="callout">{note}</p>}
    {!!rows.length && <>
      <Plot {...{ rows, chart, benchmark, avg, format, interaction, highlightedLabels, groupByCol }}/>
      <p className="source"><Editable {...edit('source')}>Source: {file} · Local Glass-Box Engine</Editable></p>
      <div className="readout" role="status">{current ? description(current) : 'Hover or focus a category for details'}</div>
      <ExportBar card={card} config={config}/>
    </>}
  </section>
}

function Plot({ rows, chart, benchmark, avg, format, interaction, highlightedLabels, groupByCol }) {
  const frame = useRef(null)
  const [available, setAvailable] = useState(720)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setAvailable(Math.floor(entry.contentRect.width)))
    observer.observe(frame.current)
    return () => observer.disconnect()
  }, [])
  const horizontal = chart.type === 'horizontal'
  const line = chart.type === 'line'
  const data = rows.map(row => ({
    row, value: chart.labels ? format.format(row.value) : '',
    tag: highlightedLabels.has(row.label) ? comparison(row, avg, true) : '',
  }))
  const numberWidth = data.reduce((width, d) => Math.max(width, d.value.length * 7.6), 0)
  const tagWidth = data.reduce((width, d) => Math.max(width, d.tag.length * 6.3), 0)
  const values = rows.map(row => row.value)
  const scale = valueScale(values, benchmark, horizontal ? available - 160 : 420)
  const tickWidth = Math.max(...scale.ticks.map(t => tickText(t).length * 7), 14)
  const categoryWidth = Math.min(160, Math.max(88, available * 0.19))
  const endSpace = Math.max(numberWidth, tagWidth, tickWidth / 2) + 14
  const left = horizontal ? categoryWidth + (scale.negative ? endSpace : 0) : tickWidth + 14
  const meanText = benchmark == null ? '' : (avg ? 'Overall avg: ' : 'Group mean: ') +
    (avg ? decimal : whole).format(benchmark)
  const meanWidth = meanText.length * 7 + 10
  const top = horizontal ? (benchmark == null ? 6 : 28) : line ? 36 : 30
  const rowHeight = Math.max(40, Math.min(62, 320 / rows.length))
  const height = horizontal ? rows.length * rowHeight : Math.min(345, Math.max(235, available * 0.38))
  const bottom = top + height
  const y = v => bottom - scale.position(v) * height
  // A crowded right edge needs a short extension of the rule for its caption.
  const crowded = !horizontal && benchmark != null && values.some((v, i) =>
    (rows.length - i - 0.5) * (available - left) / rows.length < meanWidth + numberWidth / 2 &&
    Math.abs(y(v) - y(benchmark)) < 38)
  const right = horizontal ? endSpace : crowded ? meanWidth + 10 : 6
  // Logical coordinates only. The SVG viewport always matches its container.
  const width = Math.max(available, left + right + (horizontal ? 150 : Math.min(480, rows.length * 48)))
  const plotWidth = width - left - right
  const step = horizontal ? rowHeight : plotWidth / rows.length
  const axis = v => horizontal ? left + scale.position(v) * plotWidth : y(v)
  const zero = axis(0)
  const center = i => (horizontal ? top : left) + (i + 0.5) * step
  const tags = horizontal ? [] : tagPositions(data.map(d => d.tag), center, width)
  const lastLane = tags.reduce((max, tag) => Math.max(max, tag?.lane ?? 0), 0)
  const fullHeight = bottom + (horizontal ? 31 : 68 + lastLane * 16)
  const labelStride = Math.max(1, Math.ceil(39 / step))
  const clampX = (x, size) => Math.max(size / 2 + 3, Math.min(x, width - size / 2 - 3))
  const nodeYs = line ? values.map(y) : []
  const positions = horizontal ? [] : valuePositions(data.map(({ row, value, tag }, i) => {
    const x = clampX(center(i), numberWidth)
    const labelWidth = value.length * 7.6
    const below = row.value < 0 && !line
    // The exporter reads these exact SVG coordinates, including slope clearance.
    return {
      x, width: labelWidth, selected: Boolean(tag), below,
      y: line ? lineLabelY(nodeYs, i, step, labelWidth, x - center(i)) : y(row.value) + (below ? 17 : -11),
    }
  }))
  const rule = v => horizontal
    ? { x1: axis(v), x2: axis(v), y1: top, y2: bottom }
    : { x1: left, x2: width - right, y1: axis(v), y2: axis(v) }
  const focused = data.some(d => d.tag)
  return <div className="plot" ref={frame}>
    <svg width="100%" viewBox={'0 0 ' + width + ' ' + fullHeight}
      role="group" aria-label={chart.type + ' chart by ' + groupByCol}>
      {scale.ticks.filter(t => t !== 0).map(t => <line key={t} {...rule(t)} className="gridline"/>)}
      <line {...rule(0)} className={scale.negative ? 'baseline negative' : 'baseline'}/>
      {benchmark != null && <line className="benchmark-rule" {...rule(benchmark)}
        x2={horizontal ? axis(benchmark) : width - 6}/>}
      {scale.ticks.map(t => <g key={t}>
        <text className="tick" x={horizontal ? axis(t) : left - 10} y={horizontal ? bottom + 21 : axis(t) + 4}
          textAnchor={horizontal ? 'middle' : 'end'}>{tickText(t)}</text>
      </g>)}
      {line && <polyline className={focused ? 'trend receded' : 'trend'} points={values.map((v, i) => center(i) + ',' + axis(v)).join(' ')}/>}
      {data.map(({ row, value, tag }, i) => {
        const mid = center(i)
        const end = axis(row.value)
        const negative = row.value < 0
        const bar = Math.min(step * 0.58, horizontal ? 30 : 78)
        const category = fitLabel(row.label, horizontal ? categoryWidth - 15 : step * labelStride - 6)
        const labelX = end + (negative ? -9 : 9)
        const categoryClass = /\d/.test(row.label) ? 'category font-mono' : 'category'
        return <g key={row.label} {...interaction(row)}>
          {horizontal ? <>
            <rect className="hit" x="1" y={mid-step/2+1} width={width-2} height={step-2}/>
            <rect className="datum" x={Math.min(zero,end)} y={mid-bar/2} width={Math.abs(end-zero)} height={bar}/>
            <text className={categoryClass} x={categoryWidth-13} y={mid+4} textAnchor="end">{category}</text>
            <g textAnchor={negative ? 'end' : 'start'}>
              {value && <text className="value" x={labelX} y={mid+(tag ? -3 : 4)}>{value}</text>}
              {tag && <text className="tag" x={labelX} y={mid+(value ? 12 : 4)}>{tag}</text>}
            </g>
          </> : <g textAnchor="middle">
            <rect className="hit" x={mid-step/2} y={top-20} width={step} height={height+76}/>
            {line ? <circle className="datum" cx={mid} cy={end} r="5"/>
              : <rect className="datum" x={mid-bar/2} y={Math.min(zero,end)} width={bar} height={Math.abs(end-zero)}/>}
            {positions[i] && <text className="value" {...positions[i]}>{value}</text>}
            {i % labelStride === 0 && <text className={categoryClass} x={clampX(mid, step * labelStride - 6)} y={bottom+41}>{category}</text>}
            {tag && <text className="tag" x={tags[i].x} y={bottom+57+tags[i].lane*16}>{tag}</text>}
          </g>}
        </g>
      })}
      {benchmark != null && <text className="benchmark" textAnchor={horizontal ? 'middle' : 'end'}
        x={horizontal ? clampX(axis(benchmark), meanWidth) : width - 6}
        y={horizontal ? 16 : axis(benchmark) - 7}>{meanText}</text>}
    </svg>
  </div>
}
