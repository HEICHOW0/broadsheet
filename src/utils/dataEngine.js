import Papa from 'papaparse'

const sourceLine = Symbol('CSV line')

export function parseCsvText(csvString) {
  const text = csvString.replace(/^\uFEFF/, '')
  const rows = []
  let cursor = 0
  let line = 1
  Papa.parse(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: key => key.trim(),
    step({ data, errors, meta }) {
      // The first cursor includes the header. Count physical lines even for quoted newlines.
      const chunk = text.slice(cursor, meta.cursor)
      if (!cursor) {
        const header = Papa.parse(chunk, { preview: 1, delimiter: meta.delimiter, skipEmptyLines: true })
        cursor = header.meta.cursor
        line += breaks(text.slice(0, cursor))
      }
      const start = line + breaks(text.slice(cursor, meta.cursor).match(/^[\r\n]*/)[0])
      line += breaks(text.slice(cursor, meta.cursor))
      cursor = meta.cursor
      const error = errors.find(item => item.code !== 'TooFewFields')
      if (error) throw new Error('CSV line ' + start + ' — ' + error.message)
      if (meta.renamedHeaders || meta.fields.some(key => !key || key === '__proto__'))
        throw new Error('Use distinct, nonempty column names.')
      const row = Object.fromEntries(meta.fields.map(key => [key, (data[key] ?? '').trim()]))
      Object.defineProperty(row, sourceLine, { value: start })
      rows.push(row)
    },
  })
  if (!rows.length) throw new Error('Include a header and at least one data row.')
  return rows
}

function breaks(text) {
  return text.match(/\r\n|\r|\n/g)?.length ?? 0
}

const currencyCodes = new Set(Intl.supportedValuesOf('currency'))

// Percentages stay in percentage points. Accept one sign on either side of a currency.
function numeric(input) {
  const text = String(input ?? '').trim()
  const prefix = text.match(/^([+-]?)\s*(?:(?:HK|US|CA|AU|NZ|SG|NT|MX|R)?\$|\p{Sc}|([A-Z]{3}))?\s*([+-]?)\s*/iu)
  const [, before, code, after] = prefix
  if ((before && after) || (code && !currencyCodes.has(code.toUpperCase()))) return null
  const amount = text.slice(prefix[0].length)
  const match = amount.match(/^((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)(?:\s*%)?$/)
  if (!match) return null
  const value = Number((before || after) + match[1].replaceAll(',', ''))
  return Number.isFinite(value) ? value : null
}

export function inferColumns(rows) {
  return Object.keys(rows[0] ?? {}).map(name => {
    let emptyCount = 0
    const unparseable = []
    rows.forEach((row, i) => {
      if (!String(row[name] ?? '').trim()) emptyCount++
      else if (numeric(row[name]) === null)
        unparseable.push({ rowIndex: row[sourceLine] ?? i + 2, value: row[name] })
    })
    const filled = rows.length - emptyCount
    const type = filled && unparseable.length <= filled / 2 ? 'metric' : 'category'
    return { name, type, emptyCount, unparseable }
  })
}

export function prepare({ csv, file, groupByCol, name }) {
  const rows = parseCsvText(csv)
  const columns = inferColumns(rows)
  const metric = columns.find(c => c.type === 'metric')
  const category = columns.find(c => c.type === 'category') ?? columns.find(c => c !== metric)
  const config = {
    groupByCol: groupByCol ?? category?.name ?? metric.name,
    metricCol: metric?.name ?? '',
    aggMethod: metric ? 'SUM' : 'COUNT',
    sortBy: 'desc',
    topN: 'All',
  }
  return { file, name, rows, columns, config }
}

export function aggregateData(rows, { groupByCol, metricCol, aggMethod = 'SUM', sortBy = 'desc', topN = 'All' }) {
  if (!['SUM', 'AVG', 'COUNT'].includes(aggMethod)) throw new Error('Unknown aggregation')
  const groups = new Map()
  const counting = aggMethod === 'COUNT'
  const averaging = aggMethod === 'AVG'
  let totalValidSum = 0
  const audit = { totalRawRows: rows.length, validRowsUsed: 0, excludedRows: [] }
  rows.forEach((rawData, i) => {
    const label = String(rawData[groupByCol] ?? '').trim()
    const raw = counting ? '' : String(rawData[metricCol] ?? '').trim()
    const value = counting ? 1 : numeric(raw)
    const reasons = []
    if (!label) reasons.push('Missing ' + groupByCol)
    if (value === null) reasons.push((raw ? 'Invalid ' : 'Empty ') + metricCol)
    if (reasons.length) {
      audit.excludedRows.push({ rowIndex: rawData[sourceLine] ?? i + 2, reason: reasons.join(' · '), rawData })
      return
    }
    audit.validRowsUsed++
    totalValidSum += value
    const group = groups.get(label) ?? { label, sum: 0, count: 0 }
    group.sum += value
    group.count++
    groups.set(label, group)
  })
  const results = Array.from(groups.values(), ({ label, sum, count }) => ({
    label, count, value: averaging ? sum / count : sum,
  }))
  // Compute the baseline and share eligibility before limiting the visible groups.
  const overallAverage = averaging && audit.validRowsUsed ? totalValidSum / audit.validRowsUsed : null
  const total = averaging ? null : totalValidSum
  const hasNegativeGroup = aggMethod === 'SUM' && results.some(row => row.value < 0)
  for (const row of results) {
    row.sharePct = total && !hasNegativeGroup ? row.value / total * 100 : null
    if (averaging) {
      row.vsAvgPct = overallAverage === 0 ? null : (row.value - overallAverage) / Math.abs(overallAverage) * 100
    }
  }
  if (sortBy === 'desc') results.sort((a, b) => b.value - a.value)
  if (sortBy === 'asc') results.sort((a, b) => a.value - b.value)
  const aggregatedRows = results.slice(0, Number(topN) || results.length)
  return { aggregatedRows, audit, groupCount: results.length, total, overallAverage, hasNegativeGroup }
}
