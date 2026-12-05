import {
  getNodeCostAtLevel,
  getTotalPointsFromPrestiges,
  isNodeAllowed,
  normalizeCruiseInputState,
} from "./cruiseCalculator"
import { getBuildScore } from "./cruiseScore"
import {
  CRUISE_NODE_DEFINITIONS,
  emptyCruiseNodeLevels,
  type CruiseInputState,
  type CruiseNodeId,
  type CruiseNodeLevels,
} from "./cruiseTypes"

// Test/tooling only: independent exact optimum (full respec) used to validate calculateBuild.

export const NODE_IDS = CRUISE_NODE_DEFINITIONS.map((definition) => definition.id)

const DEFINITIONS = Object.fromEntries(
  CRUISE_NODE_DEFINITIONS.map((definition) => [definition.id, definition]),
) as Record<CruiseNodeId, (typeof CRUISE_NODE_DEFINITIONS)[number]>

// Mirrors the inputs of the UI when advanced mode is off.
export const getNonAdvancedInput = (fills: number): CruiseInputState =>
  normalizeCruiseInputState({
    prestigesDone: fills,
    cruiseLevel: fills,
    ticketPrice: 1000,
    guestSpendingMin: 1,
    guestSpendingMax: 1,
    roomCapacityMin: 100,
    roomCapacityMax: 100,
  })

export const costToReach = (id: CruiseNodeId, level: number) => {
  let total = 0
  for (let current = 1; current <= level; current += 1) total += getNodeCostAtLevel(id, current)
  return total
}

type Option = { cost: number; value: number; levels: Partial<CruiseNodeLevels> }

// Score + 1 is a product of these independent groups.
const GROUPS: CruiseNodeId[][] = [
  ["prestigeMultiplier"],
  ["ticketPrice", "guestSpending"],
  ["particleOutput"],
  ["betterReviews"],
  ["moreSpace"],
  ["echoTriggerCount", "echoMultiplier"],
]

// Level-0 factor is not 1 when cruise level grants free echo triggers; subtract it so group values multiply.
const baseLog = (input: CruiseInputState) => Math.log(getBuildScore(input, emptyCruiseNodeLevels()) + 1)

const buildOptions = (input: CruiseInputState, group: CruiseNodeId[]): Option[] => {
  let options: Option[] = [{ cost: 0, value: 0, levels: {} }]
  for (const id of group) {
    const next: Option[] = []
    for (const option of options) {
      for (let level = 0; level <= DEFINITIONS[id].maxLevel; level += 1) {
        next.push({ cost: option.cost + costToReach(id, level), value: 0, levels: { ...option.levels, [id]: level } })
      }
    }
    options = next
  }

  return options
    .filter((option) => {
      const levels = { ...emptyCruiseNodeLevels(), ...option.levels }
      return group.every((id) => levels[id] === 0 || isNodeAllowed(id, input, levels))
    })
    .map((option) => {
      const levels = { ...emptyCruiseNodeLevels(), ...option.levels }
      return { ...option, value: Math.log(getBuildScore(input, levels) + 1) - baseLog(input) }
    })
}

export const findOptimalBuild = (input: CruiseInputState) => {
  const budget = getTotalPointsFromPrestiges(input.prestigesDone)
  let best = new Array<number>(budget + 1).fill(0)
  const choices: Option[][] = []

  for (const group of GROUPS) {
    const options = buildOptions(input, group).filter((option) => option.cost <= budget)
    const next = new Array<number>(budget + 1).fill(Number.NEGATIVE_INFINITY)
    const picked = new Array<Option>(budget + 1)
    for (let spend = 0; spend <= budget; spend += 1) {
      for (const option of options) {
        if (option.cost > spend) continue
        const total = best[spend - option.cost] + option.value
        if (total > next[spend]) {
          next[spend] = total
          picked[spend] = option
        }
      }
    }
    choices.push(picked)
    best = next
  }

  const levels = emptyCruiseNodeLevels()
  let remaining = budget
  for (let index = GROUPS.length - 1; index >= 0; index -= 1) {
    const option = choices[index][remaining]
    Object.assign(levels, option.levels)
    remaining -= option.cost
  }

  return { levels, score: getBuildScore(input, levels), dpScore: Math.exp(best[budget] + baseLog(input)) - 1 }
}

// Exhaustive search over all nodes; only practical for a small point budget.
export const findOptimalBuildExhaustive = (input: CruiseInputState) => {
  const budget = getTotalPointsFromPrestiges(input.prestigesDone)
  const levels = emptyCruiseNodeLevels()
  let bestScore = Number.NEGATIVE_INFINITY

  const visit = (index: number, remaining: number) => {
    if (index === NODE_IDS.length) {
      bestScore = Math.max(bestScore, getBuildScore(input, levels))
      return
    }
    const id = NODE_IDS[index]
    let remainingAfter = remaining
    for (let level = 0; level <= DEFINITIONS[id].maxLevel; level += 1) {
      if (level > 0) {
        remainingAfter -= getNodeCostAtLevel(id, level)
        if (remainingAfter < 0) break
        levels[id] = level
        if (!isNodeAllowed(id, input, levels)) break
      }
      visit(index + 1, remainingAfter)
    }
    levels[id] = 0
  }

  visit(0, budget)
  return bestScore
}
