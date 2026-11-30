import { readGlyphRow } from "./glyphs"

export type RgbaImage = { data: Uint8ClampedArray; width: number; height: number }
export type ResourceUnit = "sec" | "min" | "hour"
export type ResourceRow = {
  // Mantissa and exponent as "6.20e1442", ready for the number parser.
  amount?: string
  gain?: string
  unit?: ResourceUnit
  // The G-points row is indented and has no matching resource input.
  isGp: boolean
  confidence: number
  text: string
}

// All positions are shares of the image width, so the list is found on any screen size.
const LIST_LEFT = 0.075
const LIST_RIGHT = 0.47
const CASH_TEXT_LEFT = 0.098
const MIN_EXTENT = 0.18
const MIN_BAND_HEIGHT = 0.015
const BAND_GAP = 0.004
const MAX_ROW_GAP = 0.12
const GP_INDENT = 0.012
const MAX_TEXT_GAP = 0.12
const MAX_ROWS = 13
const MIN_RUN_GAP_RATIO = 1.6

const UNITS: Record<string, ResourceUnit> = { s: "sec", m: "min", h: "hour" }

// Text is rendered near-white; this keeps it apart from colored icons and most backgrounds.
const isWhite = (r: number, g: number, b: number) =>
  Math.min(r, g, b) >= 170 && Math.max(r, g, b) - Math.min(r, g, b) <= 60

type Band = { top: number; bottom: number; left: number; right: number }

// Widest stretch of white columns whose neighbours are closer than MAX_TEXT_GAP; separate texts on one line don't add up.
const widestCluster = (columns: Uint8Array, offset: number, width: number) => {
  let best = { left: 0, right: -1 }
  let current: { left: number; right: number } | undefined
  columns.forEach((on, index) => {
    if (!on) return
    const x = offset + index
    if (current && x - current.right <= width * MAX_TEXT_GAP) current.right = x
    else current = { left: x, right: x }
    if (current.right - current.left > best.right - best.left) best = { ...current }
  })
  return best
}

const findBands = ({ data, width, height }: RgbaImage): Band[] => {
  const x0 = Math.floor(width * LIST_LEFT)
  const x1 = Math.floor(width * LIST_RIGHT)
  const gap = Math.max(1, Math.round(width * BAND_GAP))
  const bands: (Band & { columns: Uint8Array })[] = []
  for (let y = 0; y < Math.floor(height * 0.75); y++) {
    const columns = new Uint8Array(x1 - x0)
    let count = 0
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * 4
      if (!isWhite(data[i], data[i + 1], data[i + 2])) continue
      columns[x - x0] = 1
      count++
    }
    if (count < 2) continue
    const last = bands[bands.length - 1]
    if (last && y - last.bottom <= gap) {
      last.bottom = y
      columns.forEach((on, index) => on && (last.columns[index] = 1))
    } else bands.push({ top: y, bottom: y, left: 0, right: 0, columns })
  }

  return bands
    .map((band) => ({ ...band, ...widestCluster(band.columns, x0, width) }))
    .filter(
      (band) => band.bottom - band.top + 1 >= width * MIN_BAND_HEIGHT && band.right - band.left >= width * MIN_EXTENT,
    )
}

// Keeps the first block of evenly spaced bands, which is the resource list.
const listRows = (bands: Band[], width: number) => {
  const rows: Band[] = []
  const gaps: number[] = []
  for (const band of bands) {
    const last = rows[rows.length - 1]
    if (last) {
      const gap = (band.top + band.bottom - last.top - last.bottom) / 2
      const median = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)]
      if (gap > width * MAX_ROW_GAP || (gaps.length >= 2 && gap > median * MIN_RUN_GAP_RATIO)) break
      gaps.push(gap)
    }
    rows.push(band)
    if (rows.length === MAX_ROWS) break
  }
  return rows
}

const toNumber = (mantissa: string, exponent: string) => `${mantissa[0]}.${mantissa.slice(1)}e${exponent}`

// Rows read like "620e1442502e1442/h" once spaces and decimal commas are dropped: two 3-digit mantissas.
export const parseResourceText = (text: string) => {
  const match = /^(\d{3})e(\d+?)(\d{3})e(\d+)\/([hms])$/.exec(text)
  if (!match) return undefined
  return {
    amount: toNumber(match[1], match[2]),
    gain: toNumber(match[3], match[4]),
    unit: UNITS[match[5]],
  }
}

const readRow = ({ data, width }: RgbaImage, band: Band, isCash: boolean): { text: string; confidence: number } => {
  const left = Math.floor(width * (isCash ? CASH_TEXT_LEFT : LIST_LEFT))
  const right = Math.floor(width * LIST_RIGHT)
  const top = Math.max(0, band.top - 2)
  const height = band.bottom - band.top + 5
  const gray = new Uint8ClampedArray((right - left) * height)
  for (let y = 0; y < height; y++) {
    for (let x = left; x < right; x++) {
      const i = ((top + y) * width + x) * 4
      gray[y * (right - left) + (x - left)] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    }
  }
  const glyphs = readGlyphRow(
    { data: gray, width: right - left, height },
    { minHeightRatio: 0.55, shapeSplit: true, dropCommas: true },
  )
  return {
    text: glyphs.map((glyph) => glyph.label).join(""),
    confidence: glyphs.length ? Math.min(...glyphs.map((glyph) => glyph.confidence)) : 0,
  }
}

// Finds the resource list (cash first, then particles, with an optional G-points row) wherever the layout puts it.
export const readResourceList = (image: RgbaImage): ResourceRow[] => {
  const rows = listRows(findBands(image), image.width)
  const lefts = rows.slice(1).map((band) => band.left)
  const normalLeft = [...lefts].sort((a, b) => a - b)[Math.floor(lefts.length / 2)]
  return rows.map((band, index) => {
    const isGp = index > 0 && band.left - normalLeft >= image.width * GP_INDENT
    if (isGp) return { isGp, confidence: 0, text: "" }
    const { text, confidence } = readRow(image, band, index === 0)
    return { ...parseResourceText(text), isGp, confidence, text }
  })
}
