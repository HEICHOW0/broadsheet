import test from 'node:test'
import assert from 'node:assert/strict'
import { composeChartSvg, exportName } from '../src/utils/chartExporter.js'

const chart = {
  kicker: 'SUM by district', headline: 'A & B < C', subtitle: '39 valid rows',
  source: 'Source: Q3.csv', callout: 'Watch "Central"',
  plot: { width: 800, height: 400, shapes: [
    { type: 'rect', attrs: { width: 700, height: 40 }, classes: 'hit' },
    { type: 'rect', attrs: { width: 300, height: 20, onclick: 'alert(1)' }, classes: 'datum', selected: true },
    { type: 'text', attrs: { x: 310, y: 15 }, classes: 'value', text: '42,335' },
    { type: 'text', attrs: {}, classes: 'hint', text: 'Click any bar or point to highlight' },
    { type: 'text', attrs: {}, classes: 'focus-tools', text: '3 selected / Clear focus' },
    { type: 'text', attrs: {}, classes: 'readout', text: 'Hover for details' },
    { type: 'input', attrs: {}, classes: 'editor', text: 'Add callout note...' },
  ] },
}

test('card is deterministic standalone XML with escaped editorial text and chart halos', () => {
  const svg = composeChartSvg(chart)
  assert.equal(svg, composeChartSvg(chart))
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'))
  assert.ok(svg.endsWith('</svg>'))
  for (const part of ['#FAF8F4', '#D8D3C8', 'SUM BY DISTRICT', 'A &amp; B &lt; C', '39 valid rows',
    'Watch &quot;Central&quot;', 'Source: Q3.csv', 'Newsreader, Georgia, serif', 'Inter, sans-serif',
    'IBM Plex Mono, monospace', 'paint-order="stroke"', '42,335']) assert.ok(svg.includes(part), part)
})

test('hit targets, events and editor UI are excluded from export', () => {
  const svg = composeChartSvg(chart)
  assert.doesNotMatch(svg, /width="700"|onclick|alert|Click any|selected|Clear focus|Hover|Add callout|foreignObject|<input/)
  assert.match(svg, /width="300" height="20" fill="#C83E2B"/)
})

test('transparent mode excludes paper, halos and metadata, with optional headline', () => {
  const transparent = { ...chart, mode: 'transparent', frame: 'slide' }
  const svg = composeChartSvg(transparent)
  assert.match(svg, /viewBox="0 0 800 400"/)
  assert.doesNotMatch(svg, /#FAF8F4|#F6F3EC|paint-order|Source:|Watch|SUM BY|&amp;|valid rows/)
  assert.match(svg, /42,335/)
  assert.match(composeChartSvg({ ...transparent, includeHeadline: true }), /A &amp; B &lt; C/)
})

test('slide frame is exactly 1600 × 900 including a long wrapped headline', () => {
  const svg = composeChartSvg({ ...chart, frame: 'slide', headline: '香港'.repeat(100) })
  assert.match(svg, /width="1600" height="900" viewBox="0 0 1600 900"/)
  assert.equal(svg.match(/香港|香|港/g).join(''), '香港'.repeat(100))
  assert.doesNotMatch(svg, /NaN|Infinity/)
})

test('file names reflect the metric or COUNT and preserve Chinese labels', () => {
  assert.equal(exportName({ metricCol: 'Revenue_HKD', groupByCol: 'District' }), 'broadsheet-revenue-hkd-by-district')
  assert.equal(exportName({ aggMethod: 'COUNT', groupByCol: '地區' }), 'broadsheet-count-by-地區')
})

test('light ink is confined to transparent exports, with portable SVG opacity', () => {
  const plot = { ...chart.plot, shapes: [...chart.plot.shapes,
    { type: 'line', classes: 'gridline', attrs: {} },
    { type: 'line', classes: 'baseline', attrs: {} },
    { type: 'line', classes: 'benchmark-rule', attrs: {} },
    { type: 'polyline', classes: 'trend receded', attrs: {}, receded: true },
    { type: 'circle', classes: 'datum', attrs: {}, receded: true },
    { type: 'circle', classes: 'datum', attrs: {} },
    { type: 'text', classes: 'tick', attrs: {}, text: '25' },
  ] }
  const input = { ...chart, plot, includeHeadline: true, mode: 'transparent' }
  const light = composeChartSvg({ ...input, inkMode: 'light' })
  for (const attr of ['fill="#F6F3EC"', 'fill="#C8C3B8"', 'fill="#9FB6CC"', 'fill="#F06449"',
    'stroke="#F06449"', 'stroke="#F6F3EC"', 'stroke-opacity="0.22"', 'stroke-opacity="0.34"', 'fill-opacity="0.34"']) {
    assert.ok(light.includes(attr), attr)
  }
  assert.doesNotMatch(light, /#FAF8F4|#141414|#C83E2B|#243B53/)
  assert.equal(composeChartSvg(input), composeChartSvg({ ...input, inkMode: 'dark' }))
  assert.equal(composeChartSvg({ ...chart, plot, inkMode: 'light' }), composeChartSvg({ ...chart, plot }))
})

test('kicker is uppercase and all text runs declare their own fill and font', () => {
  for (const mode of ['card', 'transparent']) {
    const svg = composeChartSvg({ ...chart, mode, inkMode: 'light', includeHeadline: true, accent: '< C' })
    if (mode === 'card') assert.match(svg, />SUM BY DISTRICT<\/text>/)
    const runs = svg.match(/<(?:text|tspan)\b[^>]*>/g)
    assert.ok(runs.length >= 3)
    for (const run of runs) {
      assert.match(run, / fill="#[0-9A-F]{6}"/)
      assert.match(run, / font-family="[^"]+"/)
    }
    assert.doesNotMatch(svg, /var\(--/)
  }
})
