import { fromLog10 } from "../../lib/eta"
import type { LargeNumber } from "../../lib/largeNumber"
import type { buildKaiperRows } from "./kaiperRows"

const MAX_LEVELS = 5000

export type AutoBuyPurchase = { id: string; label: string; count: number }
export type AutoBuyPlan = { purchases: AutoBuyPurchase[]; total: number; capped: boolean }

type AutoBuyInput = {
  buildRows: (levels: Record<string, number>) => ReturnType<typeof buildKaiperRows>
  levels: Record<string, number>
  // Budget per resource; missing resources count as zero.
  budgets: Record<string, LargeNumber>
}

// Raises every upgrade to the highest level whose cost fits its resource budget; nothing is spent.
export const planAutoBuy = ({ buildRows, levels, budgets }: AutoBuyInput): AutoBuyPlan => {
  const current = { ...levels }
  const bought = new Map<string, AutoBuyPurchase>()
  let total = 0

  while (total < MAX_LEVELS) {
    const { ampRows, particleRows, otherRows } = buildRows(current)
    let progressed = false
    for (const row of [...ampRows, ...particleRows, ...otherRows]) {
      if (row.locked || row.costLog10 === null) continue
      if (row.maxLevel !== undefined && row.level >= row.maxLevel) continue
      const budget = budgets[row.resource]
      if (!budget || budget.compare(fromLog10(row.costLog10)) < 0) continue

      current[row.id] = row.level + 1
      const entry = bought.get(row.id) ?? { id: row.id, label: row.label, count: 0 }
      entry.count++
      bought.set(row.id, entry)
      total++
      progressed = true
    }
    if (!progressed) break
  }

  return { purchases: [...bought.values()], total, capped: total >= MAX_LEVELS }
}
