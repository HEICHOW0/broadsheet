import { useEffect, useRef, useState } from 'react'
import { Copy, Download } from 'lucide-react'
import { composeChartSvg, exportName, readPlot } from '../utils/chartExporter'

function snapshot(card, options) {
  const ctx = document.createElement('canvas').getContext('2d')
  const measure = (text, family, size, weight) => {
    // Allow room for the system fallback used by standalone SVG image decoders.
    ctx.font = weight + ' ' + size + 'px ' + family
    const width = ctx.measureText(text).width
    ctx.font = weight + ' ' + size + 'px ' + family.slice(family.indexOf(',') + 1)
    return Math.max(width, ctx.measureText(text).width)
  }
  const fields = Object.fromEntries(Array.from(card.querySelectorAll('[data-field]'),
    node => [node.dataset.field, node.tagName === 'TEXTAREA' ? node.value : node.textContent]))
  const svg = composeChartSvg({
    ...fields, ...options, callout: card.querySelector('.callout')?.textContent,
    accent: card.querySelector('.chart-headline .text-red')?.textContent.trim(),
    plot: readPlot(card.querySelector('.plot svg')),
  }, measure)
  return new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
}

async function rasterize(svg) {
  const url = URL.createObjectURL(svg)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth * 2
    canvas.height = image.naturalHeight * 2
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png')
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

function download(blob, filename) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

function Segments({ label, options, value, onChange }) {
  return <div role="group" aria-label={label} className="segments">
    {options.map(([key, text]) => <button key={key} aria-pressed={value === key}
      onClick={() => onChange(key)}>{text}</button>)}
  </div>
}

export default function ExportBar({ card, config }) {
  const [mode, setMode] = useState('card')
  const [frame, setFrame] = useState('auto')
  const [includeHeadline, setIncludeHeadline] = useState(false)
  const [inkMode, setInkMode] = useState('dark')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])

  async function save(action) {
    clearTimeout(timer.current)
    setBusy(true)
    setNotice('')
    try {
      const svg = snapshot(card.current, { mode, frame, includeHeadline, inkMode })
      const name = exportName(config)
      if (action === 'svg') {
        download(svg, name + '.svg')
        return
      }
      const png = rasterize(svg)
      if (action === 'copy') {
        try {
          // Start writing during the user gesture, before the image finishes decoding.
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
          setNotice('Copied — paste into PPT / Canva')
          return
        } catch {
          download(await png, name + '.png')
          setNotice('Clipboard unavailable — PNG downloaded')
          return
        }
      }
      download(await png, name + '.png')
    } catch {
      setNotice('Export failed. Try fewer groups or download SVG.')
    } finally {
      setBusy(false)
      timer.current = setTimeout(() => setNotice(''), 2500)
    }
  }

  return <div className="export-bar" role="group" aria-label="Slide export">
    <div className="export-settings">
      <Segments label="Style mode" value={mode} onChange={setMode}
        options={[['card', 'Editorial Card'], ['transparent', 'Transparent Chart']]}/>
      {mode === 'card' ? <Segments label="Frame" value={frame} onChange={setFrame}
        options={[['auto', 'Auto'], ['slide', '16:9 Slide']]}/>
        : <div className="transparent-options">
          <label><input type="checkbox" checked={includeHeadline}
            onChange={e => setIncludeHeadline(e.target.checked)}/>Include headline</label>
          <Segments label="Transparent export ink" value={inkMode} onChange={setInkMode}
            options={[['dark', 'Dark ink'], ['light', 'Light ink']]}/>
        </div>}
    </div>
    <div className="export-actions">
      <button disabled={busy} onClick={() => save('copy')}><Copy size={15}/>Copy PNG</button>
      {['png', 'svg'].map(type => <button key={type} disabled={busy} aria-label={'Download ' + type.toUpperCase()}
        onClick={() => save(type)}><Download size={14}/>{type.toUpperCase()}</button>)}
    </div>
    <span role="status" className="export-notice">{notice}</span>
  </div>
}
