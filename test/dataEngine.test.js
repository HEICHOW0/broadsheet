import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCsvText, inferColumns, aggregateData, prepare } from '../src/utils/dataEngine.js'
import { samples } from '../src/data/sampleDatasets.js'

const config = { groupByCol: 'District', metricCol: 'Revenue_HKD' }

test('retail sample reconciles to source lines', () => {
  const { audit, total, groupCount } = aggregateData(parseCsvText(samples[0].csv), config)
  assert.equal(audit.totalRawRows, 42)
  assert.equal(audit.validRowsUsed, 39)
  assert.deepEqual(audit.excludedRows.map(r => r.rowIndex), [8, 21, 34])
  assert.equal(total, 324465)
  assert.equal(groupCount, 10)
})

test('marketing audit follows selected metric', () => {
  const rows = parseCsvText(samples[1].csv)
  for (const [metricCol, line] of [['Spend_USD', 11], ['Conversions', 38]]) {
    const { audit } = aggregateData(rows, { groupByCol: 'Channel', metricCol })
    assert.equal(audit.validRowsUsed, 47)
    assert.deepEqual(audit.excludedRows.map(r => r.rowIndex), [line])
  }
})

test('trim, infer, and track physical lines across quoted records, blanks and short rows', () => {
  const rows = parseCsvText('\uFEFF District ,Revenue_HKD\r\n "A",10%\r\n"North\r\nEast","$1,234.50"\r\n\r\n B ,oops\r\nC\r\n')
  const columns = inferColumns(rows)
  assert.deepEqual(columns.map(c => c.type), ['category', 'metric'])
  assert.equal(columns[1].emptyCount, 1)
  assert.deepEqual(columns[1].unparseable, [{ rowIndex: 6, value: 'oops' }])
  const { audit, total } = aggregateData(rows, config)
  assert.equal(total, 1244.5)
  assert.deepEqual(audit.excludedRows.map(r => r.rowIndex), [6, 7])
  assert.equal(audit.excludedRows[0].rawData.District, 'B')
})

test('limit after sorting preserves full denominator', () => {
  const rows = parseCsvText('District,Revenue_HKD\nA,0\nB,6\nA,4\nA,3x\n,2')
  const pivot = options => aggregateData(rows, { ...config, ...options }).aggregatedRows
  assert.deepEqual(pivot({ topN: 1 }), [{ label: 'B', value: 6, count: 1, sharePct: 60 }])
  assert.equal(pivot({ aggMethod: 'AVG', sortBy: 'asc' })[0].value, 2)
  assert.equal(pivot({ sortBy: 'original' })[0].label, 'A')
})

test('AVG uses valid source rows including groups outside Top N', () => {
  const rows = parseCsvText('District,Revenue_HKD\nA,2\nA,4\nA,6\nB,12\nB,N/A\n,50')
  const result = aggregateData(rows, { ...config, aggMethod: 'AVG', topN: 1 })
  assert.equal(result.overallAverage, 6)
  assert.equal(result.total, null)
  assert.equal(result.audit.validRowsUsed, 4)
  assert.deepEqual(result.aggregatedRows, [{ label: 'B', count: 1, value: 12, sharePct: null, vsAvgPct: 100 }])
})

test('AVG handles negative, zero and absent baselines', () => {
  const avg = data => aggregateData(parseCsvText('District,Revenue_HKD\n' + data), { ...config, aggMethod: 'AVG' })
  assert.deepEqual(avg('A,-2\nB,-6').aggregatedRows.map(r => r.vsAvgPct), [50, -50])
  assert.deepEqual(avg('A,-2\nB,2').aggregatedRows.map(r => r.vsAvgPct), [null, null])
  assert.equal(avg('A,').overallAverage, null)
})

test('COUNT ignores empty and malformed metrics and excludes only missing groups', () => {
  const rows = parseCsvText('District,Revenue_HKD\nA,\nA,N/A\nB,4\n,')
  const { total, audit, aggregatedRows } = aggregateData(rows, { ...config, aggMethod: 'COUNT' })
  assert.equal(total, 3)
  assert.deepEqual(aggregatedRows.map(r => r.value), [2, 1])
  assert.deepEqual(audit.excludedRows.map(r => r.reason), ['Missing District'])
})

test('text-only files default to COUNT with no metric', () => {
  for (const csv of ['Team,Role\nRed,Sales\nRed,Support\nBlue,Sales', 'Team\nRed\nRed\nBlue']) {
    const { rows, config } = prepare({ csv })
    assert.equal(config.aggMethod, 'COUNT')
    assert.equal(config.metricCol, '')
    assert.deepEqual(aggregateData(rows, config).aggregatedRows.map(r => r.value), [2, 1])
  }
})

test('currency inference and aggregation agree on prefixes, signs and malformed input', () => {
  const values = ['HK$1,200', 'US$500', 'USD 1,200', 'CNY 300', '-$1,200', '$-100', '$-1,200',
    '12abc', 'N/A', '-$-50', '1,20', 'ABC 15']
  const rows = values.map(Revenue_HKD => ({ District: 'A', Revenue_HKD }))
  const column = inferColumns(rows)[1]
  assert.equal(column.type, 'metric')
  assert.deepEqual(column.unparseable.map(r => r.value), values.slice(7))
  const result = aggregateData(rows, config)
  assert.equal(result.total, 700)
  assert.equal(result.audit.validRowsUsed, 7)
  assert.equal(result.aggregatedRows[0].sharePct, 100)
})

test('negative group sums suppress all shares even when hidden by Top N', () => {
  const rows = parseCsvText('District,Revenue_HKD\nA,50\nB,-2')
  const result = aggregateData(rows, { ...config, topN: 1 })
  assert.equal(result.total, 48)
  assert.equal(result.hasNegativeGroup, true)
  assert.equal(result.aggregatedRows[0].sharePct, null)
})

test('an undefined share is distinct from zero', () => {
  const rows = parseCsvText('District,Revenue_HKD\nA,-5\nB,5')
  assert.equal(aggregateData(rows, config).aggregatedRows[0].sharePct, null)
})
