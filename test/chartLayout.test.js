import test from 'node:test'
import assert from 'node:assert/strict'
import { aggregateData } from '../src/utils/dataEngine.js'
import { benchmarkValue, fitLabel, lineLabelY, tagPositions, valuePositions, valueScale } from '../src/utils/chartLayout.js'

test('line values clear shallow, steep and edge-clamped segments', () => {
  assert.equal(lineLabelY([100], 0, 80, 44), 84)
  assert.equal(lineLabelY([100, 105], 0, 80, 44), 84)
  assert.equal(lineLabelY([40, 200], 1, 80, 44), 141)
  assert.equal(lineLabelY([200, 40], 0, 80, 44, 10), 121)
})

test('adjacent focus tags wrap inside the viewport and reuse free lanes', () => {
  const tags = tagPositions(['13.0% share', '+67.3% vs avg', '', '8.6% share'], i => i * 60 + 10, 200)
  assert.deepEqual(tags.map(t => t?.lane), [0, 1, undefined, 0])
  assert.ok(tags[0].x > 35 && tags[3].x < 168)
})

test('dense values give selected labels priority and preserve vertically separated neighbours', () => {
  const labels = [0, 1, 2].map(i => ({ x: 40 + i * 35, y: i === 2 ? 90 : 55, width: 48, selected: i === 1 }))
  assert.deepEqual(valuePositions(labels), [null, { x: 75, y: 55 }, { x: 110, y: 90 }])
})

test('benchmarks use every group before limiting, and AVG weights valid source rows', () => {
  const rows = [{ k: 'A', v: 2 }, { k: 'A', v: 4 }, { k: 'B', v: 12 }, { k: 'B', v: '' }, { k: '', v: 50 }]
  const benchmark = aggMethod => benchmarkValue(aggregateData(rows, {
    groupByCol: 'k', metricCol: 'v', topN: 1, aggMethod,
  }))
  assert.equal(benchmark('SUM'), 9)
  assert.equal(benchmark('COUNT'), 2)
  assert.equal(benchmark('AVG'), 6)
  assert.equal(benchmarkValue({ groupCount: 0 }), null)
  assert.equal(benchmarkValue({ groupCount: 1, overallAverage: 0 }), 0)
})

test('signed scales include zero, the visible data and outlying benchmarks', () => {
  const mixed = valueScale([-10, 20], 30, 420)
  assert.equal(mixed.position(-10), 0)
  assert.equal(mixed.position(0), 0.25)
  assert.equal(mixed.position(30), 1)
  assert.ok(mixed.ticks.includes(0))
  assert.equal(valueScale([-8, -1], null, 300).position(0), 1)
  assert.equal(valueScale([0, 0], 0, 300).position(0), 0)
  assert.equal(valueScale([1, 2], -2, 300).position(0), 0.5)
})

test('category labels preserve short names and elide long Latin and Chinese names', () => {
  assert.equal(fitLabel('Tai Po', 90), 'Tai Po')
  assert.match(fitLabel('Tsim Sha Tsui', 48), /…$/)
  assert.match(fitLabel('尖沙咀東部商業區', 48), /…$/)
})
