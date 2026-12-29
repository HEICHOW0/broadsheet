const surface = '#FAF8F4'
const darkInk = {
  ink: '#141414', muted: '#5C5852', red: '#C83E2B', slate: '#243B53',
  baseline: '#5C5852', grid: '#E4DFD5', faded: '#CBC6BC', trend: '#B8B3A8',
}
// Separate opacity attributes work in SVG importers without CSS rgba() support.
const lightInk = {
  ink: '#F6F3EC', muted: '#C8C3B8', red: '#F06449', slate: '#9FB6CC',
  baseline: '#F6F3EC', grid: '#F6F3EC', faded: '#F6F3EC', trend: '#F6F3EC',
  gridOpacity: 0.22, fadedOpacity: 0.34,
}
const serif = 'Newsreader, Georgia, serif'
const sans = 'Inter, sans-serif'
const mono = 'IBM Plex Mono, monospace'

function escapeXml(value) {
  return String(value).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

const geometry = {
  line: ['x1', 'y1', 'x2', 'y2'],
  rect: ['x', 'y', 'width', 'height'],
  circle: ['cx', 'cy', 'r'],
  polyline: ['points'],
  text: ['x', 'y', 'text-anchor'],
}

// Snapshot only plotted primitives. Never serialize the surrounding UI or computed hover styles.
export function readPlot(svg) {
  const { width, height } = svg.viewBox.baseVal
  const shapes = Array.from(svg.querySelectorAll('line,rect,circle,polyline,text'), node => {
    const type = node.localName
    const attrs = {}
    for (const name of geometry[type]) {
      const value = node.getAttribute(name) ?? (name === 'text-anchor' ? node.closest('[text-anchor]')?.getAttribute(name) : null)
      if (value != null) attrs[name] = value
    }
    return {
      type, attrs, classes: node.getAttribute('class') ?? '', text: node.textContent,
      selected: !!node.closest('.selected'), receded: !!node.closest('.receded'),
    }
  })
  return { width, height, shapes }
}

function shapeSvg({ type, attrs, classes, text, selected, receded }, card, palette) {
  const { ink, muted, red, slate, baseline, grid, faded, trend, gridOpacity, fadedOpacity } = palette
  const names = classes.split(/\s+/)
  const has = name => names.includes(name)
  const allowed = geometry[type]
  if (!allowed || has('hit')) return ''
  const coords = allowed.filter(k => attrs[k] != null).map(k => k + '="' + escapeXml(attrs[k]) + '"').join(' ')
  let style
  if (type === 'line') {
    if (has('gridline')) style = `stroke="${grid}" stroke-opacity="${gridOpacity ?? 1}" stroke-dasharray="3 4"`
    else if (has('baseline')) style = has('negative') ? `stroke="${ink}" stroke-width="1.5"` : `stroke="${baseline}"`
    else if (has('benchmark-rule')) style = `stroke="${red}" stroke-width="1.3" stroke-dasharray="5 3"`
  } else if (type === 'polyline' && has('trend')) {
    style = `fill="none" stroke="${receded ? trend : slate}" stroke-width="2.5" stroke-linejoin="round"`
    if (receded && fadedOpacity) style += ` stroke-opacity="${fadedOpacity}"`
  } else if ((type === 'circle' || type === 'rect') && has('datum')) {
    style = `fill="${selected ? red : receded ? faded : slate}"`
    if (receded && fadedOpacity) style += ` fill-opacity="${fadedOpacity}"`
    if (card && type === 'circle') style += ' stroke="' + surface + '" stroke-width="' + (selected ? 2 : 1.5) + '"'
  } else if (type === 'text' && ['tick', 'category', 'tag', 'value', 'benchmark'].some(has)) {
    const family = has('category') && !has('font-mono') ? sans : mono
    const color = has('tag') || has('benchmark') ? red : has('tick') || receded ? muted : ink
    const size = has('tag') ? 10.5 : has('tick') || has('benchmark') ? 11 : 12.5
    const weight = has('tag') ? 600 : selected ? 700 : has('tick') ? 400 : 500
    const halo = card && ['value', 'tag', 'benchmark'].some(has)
      ? ' paint-order="stroke" stroke="#FAF8F4" stroke-width="4" stroke-linejoin="round"' : ''
    return '<text ' + coords + ' font-family="' + family + '" font-size="' + size + '" font-weight="' + weight +
      '" fill="' + color + '"' + halo + '>' + escapeXml(text) + '</text>'
  }
  return style ? '<' + type + ' ' + coords + ' ' + style + '/>' : ''
}

function wrap(text, width, measure) {
  const lines = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? line + ' ' + word : word
      if (measure(next) <= width) { line = next; continue }
      if (line) lines.push(line)
      line = ''
      for (const char of word) {
        if (measure(line + char) > width) { lines.push(line); line = '' }
        line += char
      }
    }
    lines.push(line)
  }
  return lines
}

// Layout in natural SVG units, then fit the complete composition into the requested frame.
export function composeChartSvg({ plot, kicker = '', headline = '', subtitle = '', source = '', callout = '',
  mode = 'card', frame = 'auto', includeHeadline = false, accent = '', inkMode = 'dark' }, measureText) {
  const card = mode === 'card'
  const palette = !card && inkMode === 'light' ? lightInk : darkInk
  const { ink, muted, red, slate } = palette
  const slide = card && frame === 'slide'
  const width = card || includeHeadline ? Math.max(plot.width, 640) : plot.width
  const pad = card ? (slide ? 56 : 32) : 0
  let y = 0
  const parts = []
  function block(text, family, size, weight, color, gap, inset = 0, suffix = '') {
    if (!text) return
    const measure = str => measureText ? measureText(str, family, size, weight) : Array.from(str).length * size * 0.65
    const lines = wrap(text, (width - inset * 2) * 0.96, measure)
    const advance = Math.ceil(size * 1.24)
    if (inset) {
      const height = lines.length * advance + 18
      parts.push('<rect y="' + y + '" width="' + width + '" height="' + height + '" fill="#F6F3EC"/>',
        '<rect y="' + y + '" width="3" height="' + height + '" fill="' + red + '"/>')
      y += 9
    }
    const accentStart = suffix && text.endsWith(suffix) ? text.length - suffix.length : Infinity
    let offset = 0
    for (const line of lines) {
      const split = Math.max(0, accentStart - offset)
      const content = escapeXml(line.slice(0, split)) + (split < line.length
        ? '<tspan fill="' + red + '" font-family="' + family + '">' + escapeXml(line.slice(split)) + '</tspan>' : '')
      parts.push('<text x="' + inset + '" y="' + (y + size) + '" fill="' + color + '" font-family="' +
        family + '" font-weight="' + weight + '" font-size="' + size + '">' + content + '</text>')
      offset += line.length + 1
      y += advance
    }
    y += gap + (inset ? 9 : 0)
  }
  if (card) {
    parts.push('<rect width="40" height="3" fill="#C83E2B"/>')
    y += 12
    block(kicker.toUpperCase(), mono, 12, 600, slate, 9)
  }
  if (card || includeHeadline) block(headline, serif, Math.min(40, Math.round(width / 25)), 600, ink, card ? 5 : 18, 0, accent)
  if (card) {
    block(subtitle, sans, 14, 400, muted, 16)
    block(callout, serif, 18, 500, ink, 15, 14)
  }
  const scale = width / plot.width
  parts.push('<g transform="translate(0 ' + y + ') scale(' + scale + ')" style="font-variant-numeric:tabular-nums">')
  for (const shape of plot.shapes) parts.push(shapeSvg(shape, card, palette))
  parts.push('</g>')
  y += plot.height * scale
  if (card && source) {
    y += 10
    block(source, mono, 11, 400, muted, 0)
  }
  const w = slide ? 1600 : Math.ceil(width + 2 * pad)
  const h = slide ? 900 : Math.ceil(y + 2 * pad)
  const fit = slide ? Math.min((w - 2 * pad) / width, (h - 2 * pad) / y) : 1
  const x = (w - width * fit) / 2
  const top = (h - y * fit) / 2
  const background = card ? '<rect x="0.5" y="0.5" width="' + (w - 1) + '" height="' + (h - 1) +
    '" fill="#FAF8F4" stroke="#D8D3C8"/>' : ''
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h +
    '">' + background + '<g transform="translate(' + x + ' ' + top + ') scale(' + fit + ')">' + parts.join('') + '</g></svg>'
}

export function exportName({ aggMethod, metricCol, groupByCol }) {
  const metric = aggMethod === 'COUNT' ? 'count' : metricCol
  return ('broadsheet-' + metric + '-by-' + groupByCol).toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/-+$/, '').slice(0, 140)
}
