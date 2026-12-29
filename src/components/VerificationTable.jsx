import { ArrowDown, ArrowUp } from 'lucide-react'

const amount = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const integer = new Intl.NumberFormat('en-US')
const variance = new Intl.NumberFormat('en-US', { signDisplay: 'exceptZero', minimumFractionDigits: 1, maximumFractionDigits: 1 })

function comparison(averaging, sharePct, vsAvgPct) {
  if (averaging) return vsAvgPct === null ? '—' : variance.format(vsAvgPct) + '%'
  return sharePct === null ? '—' : sharePct.toFixed(2) + '%'
}

export default function VerificationTable({ aggregatedRows, groupCount, total, overallAverage, hasNegativeGroup, config, audit }) {
  const { sortBy, aggMethod } = config
  const averaging = aggMethod === 'AVG'
  const whole = Number.isInteger(total) && aggregatedRows.every(row => Number.isInteger(row.value))
  const format = averaging || !whole ? amount : integer
  const limited = aggregatedRows.length < groupCount
  const Arrow = sortBy === 'desc' ? ArrowDown : ArrowUp
  return <section className="output">
    <div className="flex items-baseline justify-between gap-2 mb-3">
      <h2>Aggregated Output</h2>
      <span className="meta text-right">{limited && 'Showing ' + aggregatedRows.length + ' of '}{groupCount} {groupCount === 1 ? 'group' : 'groups'}</span>
    </div>
    <table aria-label="Aggregated output">
      <thead><tr>
        <th>Category</th>
        <th>Aggregated Value {sortBy !== 'original' && <Arrow size={13} className="inline text-red"/>}</th>
        <th>Row Count</th><th>{averaging ? 'VS. AVG' : 'Share %'}</th>
      </tr></thead>
      <tbody>{aggregatedRows.map(({ label, value, count, sharePct, vsAvgPct }) =>
        <tr key={label}>
          <th scope="row" className={/\d/.test(label) ? 'font-mono' : ''}>{label}</th>
          <td className="font-medium text-slate">{format.format(value)}</td>
          <td>{integer.format(count)}</td><td>{comparison(averaging, sharePct, vsAvgPct)}</td>
        </tr>)}</tbody>
      {!!groupCount && <tfoot><tr>
        <th>{averaging ? 'Overall average (all groups)' : limited ? 'Total (all groups)' : 'Total'}</th>
        <td>{format.format(averaging ? overallAverage : total)}</td>
        <td>{integer.format(audit.validRowsUsed)}</td>
        <td>{averaging ? 'Baseline' : total && !hasNegativeGroup ? '100.00%' : '—'}</td>
      </tr></tfoot>}
    </table>
    {!groupCount && <p>No valid rows. Inspect the exclusions or change the selected columns.</p>}
    {limited && <p>Only the first {aggregatedRows.length} groups are shown. Calculations include all {groupCount} groups.</p>}
    {hasNegativeGroup && <p>Shares are omitted because at least one group has a negative sum.</p>}
    {averaging && overallAverage === 0 && <p>Percentage differences are undefined when the overall average is zero.</p>}
    {aggMethod === 'COUNT' && <p>COUNT includes every row with a group.</p>}
  </section>
}
