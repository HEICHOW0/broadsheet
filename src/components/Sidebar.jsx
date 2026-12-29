import { useState } from 'react'
import { Upload, Check, Table2, ChevronDown, ChartBar, ChartColumn, ChartLine } from 'lucide-react'
import { samples } from '../data/sampleDatasets'

const orders = { desc: 'High to low', asc: 'Low to high', original: 'Original order' }
const types = [['horizontal', 'Horizontal Bar', ChartBar], ['vertical', 'Vertical Bar', ChartColumn], ['line', 'Line', ChartLine]]

export default function Sidebar({ columns, config, change, active, load, error, chart, updateChart }) {
  const [drag, setDrag] = useState(false)
  const metrics = columns.filter(c => c.type === 'metric').map(c => c.name)
  const counting = config.aggMethod === 'COUNT'
  const fields = [
    ['groupByCol', 'X-Axis (Group By)', columns.map(c => c.name)],
    ['metricCol', 'Y-Axis (Metric)', metrics],
    ['aggMethod', 'Aggregation', ['SUM', 'AVG', 'COUNT']],
    ['sortBy', 'Sort Order', Object.keys(orders), orders],
    ['topN', 'Limit', ['All', '5', '8', '12'], { 5: 'Top 5', 8: 'Top 8', 12: 'Top 12' }],
  ]
  return <aside className="bg-surface">
    <section className="border-b">
      <h2><span>01</span>Data Input</h2>
      <label className={'drop relative grid place-content-center justify-items-center border border-dashed ' + (drag ? 'over' : '')}
        onDragOver={e => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => {
          e.preventDefault()
          setDrag(false)
          if (e.dataTransfer.files.length) load(e.dataTransfer.files[0])
        }}>
        <Upload size={21} className="mb-2 text-slate"/>
        <b>Drop a CSV file here</b>
        <span className="text-muted">or <u>click to browse</u></span>
        <input className="absolute inset-0 size-full cursor-pointer opacity-0" type="file" accept=".csv"
          onChange={e => { if (e.target.files.length) load(e.target.files[0]); e.target.value = '' }}/>
      </label>
      {error && <p role="alert" className="text-red text-xs mt-2">{error}</p>}
      <h3 className="meta mt-5 mb-2">Sample datasets</h3>
      {samples.map(s => {
        const [name, period] = s.name.split(' (')
        return <button key={s.file} onClick={() => load(s)} aria-pressed={active === s.name}
          className="sample flex w-full items-center gap-3 border px-3 text-left">
          <Table2 size={16} className="shrink-0"/>
          <span>{name} <small className="block font-mono">({period}</small></span>
          {active === s.name && <Check size={16} className="ml-auto shrink-0"/>}
        </button>
      })}
    </section>
    <section className="pivot border-b">
      <h2><span>02</span>Pivot Controls</h2>
      {fields.map(([key, label, values, names]) =>
        <label className="field block" key={key}>{label}
          <span className="relative block mt-1.5">
            <select className="w-full cursor-pointer appearance-none border bg-surface pl-3 pr-8 disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={key === 'metricCol' && counting}
              value={config[key]} onChange={e => change({ [key]: e.target.value })}>
              {!values.length && <option value="">No numeric columns</option>}
              {values.map(value => <option key={value} value={value}
                disabled={key === 'aggMethod' && !metrics.length && value !== 'COUNT'}>
                {names?.[value] ?? value}
              </option>)}
            </select>
            <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"/>
          </span>
          {key === 'metricCol' && counting && <small className="block mt-1 font-normal text-muted">Not used in COUNT mode</small>}
        </label>
      )}
    </section>
    <section>
      <h2><span>03</span>Chart &amp; Narrative</h2>
      <fieldset>
        <legend className="field mb-2">Chart Type</legend>
        <div className="chart-types">
          {types.map(([type, label, Icon]) =>
            <button key={type} aria-pressed={chart.type === type} onClick={() => updateChart({ type })}>
              <Icon size={18}/>{label}
            </button>)}
        </div>
      </fieldset>
      <label className="chart-toggle"><input type="checkbox" checked={chart.benchmark}
        onChange={e => updateChart({ benchmark: e.target.checked })}/>Show benchmark line</label>
      <label className="chart-toggle"><input type="checkbox" checked={chart.labels}
        onChange={e => updateChart({ labels: e.target.checked })}/>Show direct data labels</label>
    </section>
  </aside>
}
