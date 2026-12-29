# Broadsheet — Local-First CSV to Presentation Chart Studio

**[Open the live demo](https://broadsheet-opal.vercel.app/)**

Broadsheet turns raw CSV rows into charts for PowerPoint and Canva. Group transactions, inspect excluded rows, highlight a finding, and export a slide without leaving the browser. The design draws on Swiss typography and the financial journalism of *The Economist* and the *Financial Times*.

## Why Broadsheet?

Preparing one chart for a presentation can involve building a pivot table in Excel, checking which records contributed to the result, and formatting the chart again in a slide editor. Broadsheet puts those steps in one view. The chart, audit drawer, and verification table all use the same calculation.

**Raw CSV → Glass-Box Pivot Engine → Click-to-Highlight Storytelling → One-Click Slide Export**

## Try it with the retail sample

1. Open the [live demo](https://broadsheet-opal.vercel.app/) with **HK Retail Store Transactions (Q3 2026)** selected. Choose **Inspect** to see why the revenue calculation excludes CSV lines 8, 21, and 34.
2. Switch **Aggregation** to **AVG**. The overall average is **HK$8,319.62**, calculated from HK$324,465 across 39 valid transactions. Each transaction has equal weight, even when districts have different numbers of transactions.
3. Click **Central**. Its average of **HK$13,915.00** is **67.3% above** the overall average. Select **Top 5** and check that the baseline stays the same.
4. Click the headline to edit it. Choose **Editorial Card → 16:9 Slide → Copy PNG**, then paste into your presentation.

Both built-in datasets are synthetic. Broadsheet processes CSV contents in your browser without uploading them to a server. The page requests typefaces from Google Fonts.

## Key features

- **Glass-Box aggregation.** PapaParse reads CSV files and the engine infers category and metric columns. It recognizes values such as `HK$1,200`, `USD 500`, and `$-100`. The audit drawer shows each excluded record, its original CSV line number, and the reason for exclusion.
- **Pivot calculations.** `SUM` and `AVG` require a valid number and a group. `COUNT` requires only a group, so it also works with text-only files. Top N limits the displayed groups while preserving the full calculation. `AVG` shows the signed percentage difference from the overall weighted average. `SUM` omits shares when any group total is negative.
- **Interactive SVG charts.** Switch between horizontal bars, vertical bars, and lines. Click a category or use Enter or Space to highlight it. Add a benchmark or callout, edit the kicker, headline, subtitle, and source, or choose **Reset text** to restore automatic wording.
- **Slide export.** Download a standalone SVG or render a 2× PNG with the browser’s native Canvas API. The 16:9 editorial card produces a 3200 × 1800 PNG. **Transparent Chart** offers dark or light ink and an optional headline. Exports omit the editing controls. If clipboard access is unavailable, **Copy PNG** downloads the image instead.

## Tech stack and architecture

The interface uses React 19, Vite, Tailwind CSS v4, and Lucide icons. PapaParse handles CSV parsing. The chart renderer and exporter use native SVG and Canvas without a charting or screenshot library.

| Module | Responsibility |
| --- | --- |
| [dataEngine.js](src/utils/dataEngine.js) | Parse rows, infer types, aggregate groups, and record exclusions |
| [chartLayout.js](src/utils/chartLayout.js) | Calculate scales, benchmarks, and label positions |
| [EditorialChart.jsx](src/components/EditorialChart.jsx) | Render the interactive SVG and manage highlights and text edits |
| [chartExporter.js](src/utils/chartExporter.js) | Read SVG geometry and compose a standalone graphic with explicit colors and fonts |
| [ExportBar.jsx](src/components/ExportBar.jsx) | Rasterize PNGs, write to the clipboard, and download files |

## Local development

With Node.js and npm installed, run these commands from the project root.

```bash
npm install
npm run dev      # Start the Vite development server
npm test         # Run the Node.js test suite
npm run build    # Create the production build in dist/
```

The [24 unit tests](test/) use `node --test` and cover pivot calculations, currency parsing, CSV line tracking, SVG layout, and export output.
