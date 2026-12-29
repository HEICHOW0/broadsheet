import { useMemo, useRef, useState } from 'react'
import { FileSpreadsheet, Newspaper, ShieldCheck } from 'lucide-react'
import { samples } from './data/sampleDatasets'
import { prepare, aggregateData } from './utils/dataEngine'
import Sidebar, { orders } from './components/Sidebar'
import AuditStrip from './components/AuditStrip'
import VerificationTable from './components/VerificationTable'
import './style.css'

export default function App() {
  const [data, setData] = useState(() => prepare(samples[0]))
  const [error, setError] = useState('')
  const request = useRef(0)
  const { file, rows, columns, config } = data
  const result = useMemo(() => aggregateData(rows, config), [rows, config])
  async function load(input) {
    const id = ++request.current
    setError('')
    try {
      let source = input
      if (input instanceof File) {
        if (!/\.csv$/i.test(input.name)) throw new Error('Choose a .csv file.')
        source = { file: input.name, csv: await input.text() }
      }
      if (id === request.current) setData(prepare(source))
    } catch (err) {
      if (id === request.current) setError(err.message)
    }
  }
  const { groupByCol, metricCol, aggMethod, sortBy, topN } = config
  return <>
    <a href="#workspace" className="sr-only focus:not-sr-only">Skip to results</a>
    <header className="flex items-center gap-5 border-b bg-surface px-6">
      <h1 className="flex items-center gap-2"><Newspaper size={25} className="text-red"/>BROADSHEET</h1>
      <span className="meta hidden md:flex items-center gap-2 border-l pl-5">
        <ShieldCheck size={15}/>100% LOCAL · GLASS-BOX ENGINE
      </span>
      <span className="ml-auto flex min-w-0 items-center gap-2 font-mono text-xs text-slate">
        <FileSpreadsheet size={16} className="shrink-0"/><span className="truncate" title={file}>{file}</span>
      </span>
    </header>
    <div className="layout">
      <Sidebar {...{ columns, config, load, error }} active={data.name}
        change={patch => setData(old => ({ ...old, config: { ...old.config, ...patch } }))}/>
      <main id="workspace" className="min-w-0">
        <section className="canvas relative flex flex-col items-center justify-center border bg-surface text-center">
          <i/><i/><i/><i/>
          <h2><span className="meta block text-red mb-3">Milestone 2:</span> Interactive Editorial Chart Canvas</h2>
          <div className="summary flex flex-wrap justify-center font-mono text-slate">
            <strong>{aggMethod === 'COUNT' ? 'COUNT(*)' : aggMethod + '(' + metricCol + ')'}</strong> by {groupByCol}
            <span>{orders[sortBy]}</span><span>{topN === 'All' ? 'All groups' : 'Top ' + topN}</span>
          </div>
        </section>
        <AuditStrip key={JSON.stringify([file, config])} audit={result.audit} columns={columns}/>
        <VerificationTable {...result} config={config}/>
      </main>
    </div>
  </>
}

