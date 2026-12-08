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

const MAX_STANDOUTS = 10
const MIN_STANDOUT_GAP = 0.01

export const getSpendingChartSlices = (report: SpendingReport) => {
  if (report.total <= 0) return report.sections

  const sections = report.sections.filter((section) => section.spent > 0)
  const candidates = sections
    .flatMap((section) => section.rows.filter((row) => row.spent > 0))
    .sort((left, right) => right.spent - left.spent)

  const isNearTie = (higher: SpendingReportRow, lower: SpendingReportRow) =>
    higher.spent - lower.spent < higher.spent * MIN_STANDOUT_GAP
  const selected = new Set<SpendingReportRow>()
  for (const [index, row] of candidates.slice(0, MAX_STANDOUTS).entries()) {
    const lower = candidates[index + 1]
    if (lower && isNearTie(row, lower)) break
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
