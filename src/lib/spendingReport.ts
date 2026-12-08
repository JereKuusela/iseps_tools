export type SpendingReportRow = {
  id: string
  name: string
  group: string
  level: number
  maxLevel: number
  spent: number
}

export type SpendingReportSection = {
  id: string
  name: string
  rows: SpendingReportRow[]
  spent: number
}

export type SpendingReport = {
  sections: SpendingReportSection[]
  total: number
}

const MAX_CHART_SLICES = 8
const MIN_STANDOUT_GAP = 0.01
const MIN_STANDOUT_SHARE = 0.01

export const getSpendingChartSlices = (report: SpendingReport) => {
  if (report.total <= 0) return report.sections

  const sections = report.sections.filter((section) => section.spent > 0)
  const remainingByGroup = new Map<string, number>()
  const candidates = sections
    .flatMap((section) => {
      const purchased = section.rows.filter((row) => row.spent > 0)
      remainingByGroup.set(section.id, purchased.length)
      return purchased
    })
    .sort((left, right) => right.spent - left.spent)

  const isNearTie = (higher: SpendingReportRow, lower: SpendingReportRow) =>
    higher.spent - lower.spent < higher.spent * MIN_STANDOUT_GAP
  const selected = new Set<SpendingReportRow>()
  const minimumSpent = report.total * MIN_STANDOUT_SHARE
  let sliceCount = sections.length
  for (const [index, row] of candidates.entries()) {
    if (row.spent < minimumSpent) break
    const lower = candidates[index + 1]
    if (lower && isNearTie(row, lower)) break
    const remaining = remainingByGroup.get(row.group) ?? 0
    if (remaining > 1) {
      if (sliceCount >= MAX_CHART_SLICES) break
      sliceCount += 1
    }
    remainingByGroup.set(row.group, remaining - 1)
    selected.add(row)
  }

  const chartSlices = sections.flatMap<Pick<SpendingReportSection, "id" | "name" | "spent">>((section) => {
    const standouts = section.rows.filter((row) => selected.has(row))
    if (standouts.length === 0) return [section]

    const remaining = section.rows.reduce((sum, row) => sum + (selected.has(row) ? 0 : row.spent), 0)
    const slices = standouts.map((row) => ({
      id: row.id,
      name: `${section.name}: ${row.name}`,
      spent: row.spent,
    }))
    if (remaining > 0) slices.push({ id: section.id, name: `${section.name} (other)`, spent: remaining })
    return slices
  })
  return chartSlices.sort((left, right) => right.spent - left.spent)
}

export type SpendingReportSort = {
  column: "name" | "level" | "spent"
  direction: "ascending" | "descending"
}

export const sortSpendingRows = (rows: SpendingReportRow[], sort: SpendingReportSort | null) => {
  const purchased = rows.filter((row) => row.level > 0)
  if (!sort) return purchased
  const direction = sort.direction === "ascending" ? 1 : -1
  return purchased.sort(
    (left, right) =>
      direction *
      (sort.column === "name" ? left.name.localeCompare(right.name) : left[sort.column] - right[sort.column]),
  )
}

export const buildSpendingReport = (
  rows: SpendingReportRow[],
  groups: readonly { id: string; name: string }[],
): SpendingReport => {
  const sections = groups.map((group) => {
    const sectionRows = rows.filter((row) => row.group === group.id)
    return { ...group, rows: sectionRows, spent: sectionRows.reduce((total, row) => total + row.spent, 0) }
  })
  return { sections, total: sections.reduce((total, section) => total + section.spent, 0) }
}
