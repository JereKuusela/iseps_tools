import { describe, expect, it } from "vitest"
import {
  buildSpendingReport,
  getSpendingChartSlices,
  sortSpendingRows,
  type SpendingReportRow,
  type SpendingReportSort,
} from "./spendingReport"

const rows: SpendingReportRow[] = [
  { id: "beta", name: "Beta", group: "output", level: 2, maxLevel: 10, spent: 30 },
  { id: "alpha", name: "Alpha", group: "output", level: 5, maxLevel: 10, spent: 10 },
  { id: "zero", name: "Zero", group: "output", level: 0, maxLevel: 10, spent: 0 },
  { id: "gamma", name: "Gamma", group: "output", level: 1, maxLevel: 10, spent: 20 },
]

describe("getSpendingChartSlices", () => {
  const groups = [
    { id: "output", name: "Output" },
    { id: "supplies", name: "Supplies" },
  ]

  it("breaks out standout upgrades and sorts all slices by spending", () => {
    const supply = { ...rows[0], id: "supply", group: "supplies", spent: 40 }
    const report = buildSpendingReport([...rows, supply], groups)
    const slices = getSpendingChartSlices(report)

    expect(slices).toEqual([
      { id: "supply", name: "Supplies: Beta", spent: 40 },
      { id: "beta", name: "Output: Beta", spent: 30 },
      { id: "gamma", name: "Output: Gamma", spent: 20 },
      { id: "alpha", name: "Output: Alpha", spent: 10 },
    ])
    expect(slices.reduce((sum, slice) => sum + slice.spent, 0)).toBe(report.total)
    expect(report.sections[0].spent).toBe(60)
  })

  it("keeps the default categories when nothing was spent", () => {
    const empty = buildSpendingReport([], groups)
    expect(getSpendingChartSlices(empty)).toEqual(empty.sections)
  })

  it("keeps upgrades at exactly one percent and groups smaller upgrades", () => {
    const upgrades = [980, 10, 9, 1].map((spent, index) => ({
      ...rows[0],
      id: `upgrade-${index}`,
      spent,
    }))
    const report = buildSpendingReport(upgrades, groups)
    const slices = getSpendingChartSlices(report)

    expect(slices.map(({ id, spent }) => [id, spent])).toEqual([
      ["upgrade-0", 980],
      ["upgrade-1", 10],
      ["output", 10],
    ])
  })

  it("caps the chart at eight slices including category remainders", () => {
    const upgrades = Array.from({ length: 12 }, (_, index) => ({
      ...rows[0],
      id: `upgrade-${index}`,
      group: groups[index % groups.length].id,
      spent: 40 - 3 * index,
    }))
    const report = buildSpendingReport(upgrades, groups)
    const slices = getSpendingChartSlices(report)

    expect(slices).toHaveLength(8)
    expect(slices.filter((slice) => slice.id.startsWith("upgrade-")).map((slice) => slice.id)).toEqual(
      upgrades.slice(0, 6).map((row) => row.id),
    )
    expect(slices.reduce((sum, slice) => sum + slice.spent, 0)).toBe(report.total)
  })

  it("keeps clear leaders but groups near-tied upgrades and everything cheaper", () => {
    const upgrades = [100000, 67895, 67880, 67860, 45427].map((spent, index) => ({
      ...rows[0],
      id: `upgrade-${index}`,
      group: groups[index % groups.length].id,
      spent,
    }))
    const report = buildSpendingReport(upgrades, groups)
    const slices = getSpendingChartSlices(report)

    expect(slices.map(({ id, spent }) => [id, spent])).toEqual([
      ["supplies", 135755],
      ["output", 113307],
      ["upgrade-0", 100000],
    ])
    expect(slices.reduce((sum, slice) => sum + slice.spent, 0)).toBe(report.total)
  })

  it("does not single out the eighth upgrade when the ninth is a near-tie", () => {
    const upgrades = [200, 190, 180, 170, 160, 150, 140, 130, 129.5, 110, 109.5].map((spent, index) => ({
      ...rows[0],
      id: `upgrade-${index}`,
      spent,
    }))
    const report = buildSpendingReport(upgrades, groups)
    const slices = getSpendingChartSlices(report)

    expect(slices[0]).toEqual({ id: "output", name: "Output (other)", spent: 479 })
    expect(slices.slice(1).map((slice) => slice.id)).toEqual(upgrades.slice(0, 7).map((row) => row.id))
  })
})

describe("sortSpendingRows", () => {
  it("keeps game order by default and excludes unpurchased upgrades", () => {
    expect(sortSpendingRows(rows, null).map((row) => row.id)).toEqual(["beta", "alpha", "gamma"])
    expect(sortSpendingRows([], null)).toEqual([])
  })

  it.each<{ column: SpendingReportSort["column"]; expected: string[] }>([
    { column: "name", expected: ["alpha", "beta", "gamma"] },
    { column: "level", expected: ["gamma", "beta", "alpha"] },
    { column: "spent", expected: ["alpha", "gamma", "beta"] },
  ])("sorts $column in both directions without changing source rows", ({ column, expected }) => {
    expect(sortSpendingRows(rows, { column, direction: "ascending" }).map((row) => row.id)).toEqual(expected)
    expect(sortSpendingRows(rows, { column, direction: "descending" }).map((row) => row.id)).toEqual(
      [...expected].reverse(),
    )
    expect(rows.map((row) => row.id)).toEqual(["beta", "alpha", "zero", "gamma"])
  })
})
