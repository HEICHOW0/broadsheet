// Keep the benchmark independent of the visible slice.
export function benchmarkValue({ groupCount, total, overallAverage }) {
  return groupCount ? overallAverage ?? total / groupCount : null
}

// Place selected tags in the first free row without changing the plot scale.
export function tagPositions(tags, center, width) {
  const ends = []
  return tags.map((tag, index) => {
    if (!tag) return null
    const half = tag.length * 3.25 + 4
    const x = Math.max(half, Math.min(center(index), width - half))
    let lane = 0
    while (ends[lane] > x - half) lane++
    ends[lane] = x + half
    return { x, lane }
  })
}

// Find the highest part of the polyline under the label, including its two edges.
export function lineLabelY(ys, index, step, width, shift = 0) {
  const radius = width / 2 + 3
  const start = Math.max(0, index + (shift - radius) / step)
  const end = Math.min(ys.length - 1, index + (shift + radius) / step)
  let baseline = ys[index] - 16
  for (let i = Math.floor(start); i < Math.ceil(end); i++) {
    const slope = ys[i + 1] - ys[i]
    const edge = slope < 0 ? Math.min(end, i + 1) : Math.max(start, i)
    baseline = Math.min(baseline, ys[i] + slope * (edge - i) - 9)
  }
  return baseline
}

// Preserve every value that fits, giving selected points first choice of space.
export function valuePositions(labels) {
  const occupied = []
  const positions = Array(labels.length).fill(null)
  const priority = labels.map((_, i) => i).sort((a, b) => Number(labels[b].selected) - Number(labels[a].selected))
  for (const i of priority) {
    const { x, y, width, selected, below } = labels[i]
    if (!width) continue
    const neighbours = occupied.filter(other => Math.abs(x - other.x) < (width + other.width) / 2 + 5)
    const offsets = selected ? [0, below ? 16 : -16] : [0]
    const offset = offsets.find(d => y + d >= 13 && neighbours.every(other => Math.abs(y + d - other.y) >= 16))
    if (offset === undefined) continue
    occupied.push({ x, y: y + offset, width })
    positions[i] = { x, y: y + offset }
  }
  return positions
}

export function valueScale(values, benchmark, length) {
  let min = Math.min(0, benchmark ?? 0)
  let max = Math.max(0, benchmark ?? 0)
  for (const value of values) {
    min = Math.min(min, value)
    max = Math.max(max, value)
  }
  if (max === min) max = 1
  const rough = (max - min) / Math.max(2, Math.min(7, Math.floor(length / 82)))
  const base = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].find(n => n * base >= rough * 0.8) * base
  const ticks = []
  const first = Math.ceil(min / step)
  const last = Math.floor(max / step)
  for (let i = first; i <= last; i++) ticks.push(Number((i * step).toPrecision(12)))
  return { ticks, position: value => (value - min) / (max - min), negative: min < 0 }
}

// Wide glyphs (including CJK) need more space than Latin letters.
export function fitLabel(label, pixels) {
  const chars = Array.from(label)
  let width = 0
  for (let i = 0; i < chars.length; i++) {
    width += /[ilI., ']/.test(chars[i]) ? 5 : /[a-z0-9-]/.test(chars[i]) ? 9 : 14
    if (width > pixels - (i === chars.length - 1 ? 0 : 14)) return chars.slice(0, i).join('') + '…'
  }
  return label
}

export function tickText(value) {
  if (!value) return '0'
  if (Math.abs(value) >= 1e7 || Math.abs(value) < 0.001) return value.toExponential(1)
  return value.toLocaleString('en-US', { maximumSignificantDigits: 6 })
}
