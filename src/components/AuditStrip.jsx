import { useState } from 'react'
import { ClipboardCheck, ChevronDown } from 'lucide-react'

export default function AuditStrip({ audit, columns }) {
  const [open, setOpen] = useState(false)
  const { totalRawRows, validRowsUsed, excludedRows } = audit
  const count = excludedRows.length
  return <section className="audit border border-t-0">
    <button className="flex items-center gap-3 w-full text-left" disabled={!count}
      aria-expanded={open} onClick={() => setOpen(!open)}>
      <ClipboardCheck size={18} className="shrink-0 text-slate"/>
      <span aria-live="polite">Processed {totalRawRows} rows · {validRowsUsed} valid · <b className={count ? 'text-red' : ''}>{count} excluded</b></span>
      {!!count && <span className="ml-auto flex items-center gap-2 text-slate font-sans font-semibold">
        {open ? 'Close' : 'Inspect'} <ChevronDown size={15} className={open ? 'rotate-180' : ''}/>
      </span>}
    </button>
    {open && <div className="overflow-auto max-h-80 bg-surface border-t">
      <table aria-label="Excluded CSV rows" className="whitespace-nowrap">
        <thead><tr><th>CSV line</th><th>Reason</th>{columns.map(c => <th key={c.name}>{c.name}</th>)}</tr></thead>
        <tbody>{excludedRows.map(({ rowIndex, reason, rawData }) =>
          <tr key={rowIndex}><td>{rowIndex}</td><td className="text-red">{reason}</td>
            {columns.map(c => <td key={c.name}>{rawData[c.name] || <em>(empty)</em>}</td>)}
          </tr>)}</tbody>
      </table>
    </div>}
  </section>
}
