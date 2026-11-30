// Reads the game's fixed condensed font by shape matching; general-purpose OCR mistakes its slashed zeros and bold digits.
import { GLYPH_TEMPLATES } from "./glyphTemplates"

export type GrayImage = { data: Uint8ClampedArray; width: number; height: number }
export type Bitmap = {
  cells: Float32Array
  aspect: number
  box?: { left: number; right: number; top: number; bottom: number }
}
export type GlyphTemplate = { aspect: number; cells: string }
export type ReadResult = { text: string; confidence: number }

export const GLYPH_WIDTH = 10
export const GLYPH_HEIGHT = 16
const LEVELS = 9
// Shorter glyphs (commas, a lowercase "x") are not part of the value.
const MIN_GLYPH_HEIGHT_RATIO = 0.75
const ASPECT_WEIGHT = 0.6
// A single text line is much shorter than this share of the cell.
const MAX_LINE_HEIGHT_RATIO = 0.7
// Wider than this (width / height) means two digits fused together.
const MAX_GLYPH_ASPECT = 0.62
const SPLIT_VALLEY_RATIO = 0.6
const FULL_HEIGHT_RATIO = 0.85
const SHAPE_SPLIT_GAIN = 0.5
const COMMA_TOP_RATIO = 0.6
const BASELINE_ROW_RATIO = 0.25

const otsuThreshold = (values: Uint8ClampedArray, above = -1) => {
  const histogram = new Array<number>(256).fill(0)
  let total = 0
  for (const value of values) {
    if (value <= above) continue
    histogram[value]++
    total++
  }
  let sumAll = 0
  for (let i = 0; i < 256; i++) sumAll += i * histogram[i]
  let sumBackground = 0
  let weightBackground = 0
  let best = above
  let bestVariance = -1
  for (let t = above + 1; t < 256; t++) {
    weightBackground += histogram[t]
    if (!weightBackground) continue
    const weightForeground = total - weightBackground
    if (!weightForeground) break
    sumBackground += t * histogram[t]
    const variance =
      weightBackground *
      weightForeground *
      (sumBackground / weightBackground - (sumAll - sumBackground) / weightForeground) ** 2
    if (variance > bestVariance) {
      bestVariance = variance
      best = t
    }
  }
  return best
}

// Bright text pixels become 1.
export const toMask = ({ data, width, height }: GrayImage) => {
  let low = 255
  let high = 0
  for (const value of data) {
    if (value < low) low = value
    if (value > high) high = value
  }
  const range = Math.max(1, high - low)
  const stretched = new Uint8ClampedArray(width * height)
  for (let i = 0; i < stretched.length; i++) stretched[i] = ((data[i] - low) * 255) / range
  // Dark outlines pull a single threshold below the cell background, so split the lighter pixels again.
  const threshold = otsuThreshold(stretched, otsuThreshold(stretched))
  const mask = new Uint8Array(width * height)
  for (let i = 0; i < mask.length; i++) mask[i] = stretched[i] > threshold ? 1 : 0
  return mask
}

const runsOf = (counts: number[], minCount: number, maxGap: number) => {
  const runs: { start: number; end: number }[] = []
  counts.forEach((count, index) => {
    if (count < minCount) return
    const last = runs[runs.length - 1]
    if (last && index - last.end <= maxGap) last.end = index
    else runs.push({ start: index, end: index })
  })
  return runs
}

const countRows = (mask: Uint8Array, width: number, top: number, bottom: number) => {
  const counts: number[] = []
  for (let y = top; y <= bottom; y++) {
    let count = 0
    for (let x = 0; x < width; x++) count += mask[y * width + x]
    counts.push(count)
  }
  return counts
}

export const findLines = (mask: Uint8Array, width: number, height: number, splitTall = true) => {
  const counts = countRows(mask, width, 0, height - 1)
  const peak = Math.max(...counts, 1)
  const minLineHeight = Math.max(3, Math.round(height * 0.12))
  return runsOf(counts, Math.max(1, peak * 0.03), 1)
    .filter((run) => run.end - run.start + 1 >= minLineHeight)
    .flatMap((run) => {
      // Two lines that touch form one tall band; split it at the emptiest row near the middle.
      if (!splitTall || run.end - run.start + 1 <= height * MAX_LINE_HEIGHT_RATIO) {
        return [{ top: run.start, bottom: run.end }]
      }
      const middle = Math.round((run.start + run.end) / 2)
      const reach = Math.round((run.end - run.start) * 0.15)
      let split = middle
      for (let y = middle - reach; y <= middle + reach; y++) if (counts[y] < counts[split]) split = y
      return [
        { top: run.start, bottom: split - 1 },
        { top: split + 1, bottom: run.end },
      ]
    })
}

const bitmapOf = (
  mask: Uint8Array,
  width: number,
  left: number,
  right: number,
  top: number,
  bottom: number,
): Bitmap => {
  const boxWidth = right - left + 1
  const boxHeight = bottom - top + 1
  const cells = new Float32Array(GLYPH_WIDTH * GLYPH_HEIGHT)
  for (let cy = 0; cy < GLYPH_HEIGHT; cy++) {
    const y0 = top + (cy * boxHeight) / GLYPH_HEIGHT
    const y1 = top + ((cy + 1) * boxHeight) / GLYPH_HEIGHT
    for (let cx = 0; cx < GLYPH_WIDTH; cx++) {
      const x0 = left + (cx * boxWidth) / GLYPH_WIDTH
      const x1 = left + ((cx + 1) * boxWidth) / GLYPH_WIDTH
      let sum = 0
      let area = 0
      for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
        const wy = Math.min(y + 1, y1) - Math.max(y, y0)
        for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
          const w = wy * (Math.min(x + 1, x1) - Math.max(x, x0))
          sum += w * mask[y * width + x]
          area += w
        }
      }
      cells[cy * GLYPH_WIDTH + cx] = area ? sum / area : 0
    }
  }
  return { cells, aspect: boxWidth / boxHeight }
}

export type ExtractOptions = {
  minHeightRatio?: number
  maxAspect?: number
  shapeSplit?: boolean
  // Strip comma-like columns (only low pixels) from box edges so a comma cannot fuse with a digit.
  dropCommas?: boolean
}

export const extractGlyphs = (
  mask: Uint8Array,
  width: number,
  top: number,
  bottom: number,
  {
    minHeightRatio = MIN_GLYPH_HEIGHT_RATIO,
    maxAspect = MAX_GLYPH_ASPECT,
    shapeSplit = false,
    dropCommas = false,
  }: ExtractOptions = {},
): Bitmap[] => {
  const columns: number[] = []
  for (let x = 0; x < width; x++) {
    let count = 0
    for (let y = top; y <= bottom; y++) count += mask[y * width + x]
    columns.push(count)
  }
  const boxOf = (start: number, end: number) => {
    let first = bottom
    let last = top
    for (let y = top; y <= bottom; y++) {
      for (let x = start; x <= end; x++) {
        if (!mask[y * width + x]) continue
        if (y < first) first = y
        if (y > last) last = y
      }
    }
    return { left: start, right: end, top: first, bottom: last }
  }
  // Blur can fuse two touching digits; cut such a wide box at its thinnest column.
  const split = ({ start, end }: { start: number; end: number }) => {
    const box = boxOf(start, end)
    const boxHeight = box.bottom - box.top + 1
    if ((end - start + 1) / boxHeight <= maxAspect) return [box]
    const span = end - start
    let cut = start + Math.round(span * 0.5)
    for (let x = start + Math.round(span * 0.25); x <= start + Math.round(span * 0.8); x++) {
      if (columns[x] < columns[cut]) cut = x
    }
    if (shapeSplit || columns[cut] > Math.max(...columns.slice(start, end + 1)) * SPLIT_VALLEY_RATIO) {
      // No clear valley (e.g. a "4" crossbar touching a "1"), or valleys inside glyphs are misleading: split where both halves look most like real glyphs.
      const whole = classifyGlyph(bitmapOf(mask, width, box.left, box.right, box.top, box.bottom)).distance
      let best: { score: number; pieces: ReturnType<typeof boxOf>[] } | undefined
      for (let x = start + Math.round(span * 0.25); x <= start + Math.round(span * 0.8); x++) {
        const pieces = [boxOf(start, x - 1), boxOf(x + 1, end)]
        const score =
          pieces.reduce(
            (sum, piece) =>
              sum + classifyGlyph(bitmapOf(mask, width, piece.left, piece.right, piece.top, piece.bottom)).distance,
            0,
          ) / pieces.length
        if (!best || score < best.score) best = { score, pieces }
      }
      return best && best.score < whole * SHAPE_SPLIT_GAIN ? best.pieces : [box]
    }
    return [boxOf(start, cut - 1), boxOf(cut + 1, end)]
  }
  const columnTop = (x: number) => {
    for (let y = top; y <= bottom; y++) if (mask[y * width + x]) return y
    return bottom + 1
  }
  const isLowColumn = (x: number) => columnTop(x) - top > (bottom - top + 1) * COMMA_TOP_RATIO
  const raw = runsOf(columns, 1, 1)
    .map(({ start, end }) => {
      if (!dropCommas) return { start, end }
      while (start < end && isLowColumn(start)) start++
      while (end > start && isLowColumn(end)) end--
      return { start, end }
    })
    .map(({ start, end }) => ({ ...boxOf(start, end), start, end }))
  // Short letters such as "m" are legitimately wide, so only boxes as tall as their neighbours can be fused digits.
  const boxes = raw.flatMap((box) => {
    const height = box.bottom - box.top + 1
    const nearby = raw.filter((other) => Math.abs(other.left - box.left) <= height * 4)
    const tallest = Math.max(...nearby.map((other) => other.bottom - other.top + 1))
    return height >= tallest * FULL_HEIGHT_RATIO ? split(box) : [box]
  })
  const tallest = Math.max(...boxes.map((box) => box.bottom - box.top + 1), 0)
  return boxes
    .filter((box) => box.bottom - box.top + 1 >= tallest * minHeightRatio)
    .map((box) => ({
      ...bitmapOf(mask, width, box.left, box.right, box.top, box.bottom),
      box: { left: box.left, right: box.right, top: box.top, bottom: box.bottom },
    }))
}

export const decodeTemplate = (template: GlyphTemplate): Bitmap => ({
  aspect: template.aspect,
  cells: Float32Array.from(template.cells, (char) => Number(char) / LEVELS),
})

export const encodeTemplate = (bitmaps: Bitmap[]): GlyphTemplate => {
  const cells = new Float32Array(GLYPH_WIDTH * GLYPH_HEIGHT)
  for (const bitmap of bitmaps) bitmap.cells.forEach((value, index) => (cells[index] += value / bitmaps.length))
  const aspect = bitmaps.reduce((sum, bitmap) => sum + bitmap.aspect, 0) / bitmaps.length
  return {
    aspect: Math.round(aspect * 1000) / 1000,
    cells: Array.from(cells, (value) => String(Math.round(value * LEVELS))).join(""),
  }
}

const distance = (glyph: Bitmap, template: Bitmap) => {
  let sum = 0
  for (let i = 0; i < glyph.cells.length; i++) sum += (glyph.cells[i] - template.cells[i]) ** 2
  return sum / glyph.cells.length + ASPECT_WEIGHT * (glyph.aspect - template.aspect) ** 2
}

let decodedTemplates: [string, Bitmap][] | undefined
const templates = () =>
  (decodedTemplates ??= Object.entries(GLYPH_TEMPLATES).map(([label, template]) => [label, decodeTemplate(template)]))

export const classifyGlyph = (glyph: Bitmap) => {
  const ranked = templates()
    .map(([key, template]) => ({ label: key.split("#")[0], distance: distance(glyph, template) }))
    .sort((a, b) => a.distance - b.distance)
  const best = ranked[0]
  // Confidence is how clearly the best template beats the runner-up.
  const confidence = best && ranked[1] ? Math.max(0, Math.round(100 * (1 - best.distance / ranked[1].distance))) : 0
  return { label: best?.label ?? "", distance: best?.distance ?? 1, confidence, runnerUp: ranked[1] }
}

export const readGlyphLines = (image: GrayImage): ReadResult => {
  const mask = toMask(image)
  const lines = findLines(mask, image.width, image.height)
  let confidence = 100
  const text = lines
    .map(({ top, bottom }) =>
      extractGlyphs(mask, image.width, top, bottom)
        .map((glyph) => {
          const result = classifyGlyph(glyph)
          confidence = Math.min(confidence, result.confidence)
          return result.label
        })
        .join(""),
    )
    .join("\n")
  return { text, confidence: lines.length ? confidence : 0 }
}

export type RowGlyph = { label: string; left: number; right: number; confidence: number }

// Last row that is part of the text body rather than a descender: digits end in wide strokes, commas do not.
const findBaseline = (mask: Uint8Array, width: number, line: { top: number; bottom: number }) => {
  const counts = countRows(mask, width, line.top, line.bottom)
  const peak = Math.max(...counts)
  let baseline = counts.length - 1
  while (baseline > 0 && counts[baseline] < peak * BASELINE_ROW_RATIO) baseline--
  return line.top + baseline
}

// Reads the main text line of a crop, keeping short letters such as "e"; returns each glyph with its horizontal position.
export const readGlyphRow = (image: GrayImage, options: ExtractOptions = {}): RowGlyph[] => {
  const mask = toMask(image)
  const lines = findLines(mask, image.width, image.height, false)
  if (!lines.length) return []
  const main = lines.reduce((best, line) => (line.bottom - line.top > best.bottom - best.top ? line : best))
  const baseline = findBaseline(mask, image.width, main)
  // Commas hang below the baseline and can touch the next digit, so drop everything below it.
  for (let y = baseline + 1; y <= main.bottom; y++) mask.fill(0, y * image.width, (y + 1) * image.width)
  return extractGlyphs(mask, image.width, main.top, baseline, options).map((glyph) => {
    const { label, confidence } = classifyGlyph(glyph)
    return { label, left: glyph.box?.left ?? 0, right: glyph.box?.right ?? 0, confidence }
  })
}
