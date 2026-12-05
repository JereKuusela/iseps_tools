import { getBuildScore } from "./cruiseScore"
import { clamp } from "../../lib/mathUtils"
import {
  CRUISE_NODE_DEFINITIONS,
  CruiseNodeDefinition,
  emptyCruiseNodeLevels,
  type CruiseInputState,
  type CruiseNodeId,
  type CruiseNodeLevels,
} from "./cruiseTypes"
import {
  calculateEchoFactor,
  calculateEffectiveValuesFromBase,
  FIRST_ECHO_TRIGGER_CRUISE_LEVEL,
  getEchoMultiplierValue,
  getEchoTriggerCount,
  getRoomBonus,
  REVIEW_MULTIPLIER,
} from "./cruiseUtils"

export type CruiseEvaluationRow = {
  id: CruiseNodeId
  label: string
  level: number
  maxLevel: number
  unlocked: boolean
  affordable: boolean
  nextCost: number | null
  nextBonusMultiplier: number
  nextBonusPerPoint: number
  relativeBonusPerPoint: number
}

export type CruiseEvaluationResult = {
  totalPoints: number
  spentPoints: number
  availablePoints: number
  rows: CruiseEvaluationRow[]
  bestNodeId: CruiseNodeId | null
}

export type CruiseActionResult = {
  nextLevels: CruiseNodeLevels
  purchasedNodeId: CruiseNodeId | null
  purchasedCost: number
}

type NodeDefinitionMap = Record<CruiseNodeId, CruiseNodeDefinition>

const NODE_MAP = CRUISE_NODE_DEFINITIONS.reduce((accumulator, definition) => {
  accumulator[definition.id] = definition
  return accumulator
}, {} as NodeDefinitionMap)
const NODE_IDS: CruiseNodeId[] = CRUISE_NODE_DEFINITIONS.map((definition) => definition.id)

export type BaseValues = {
  ticket: number
  guestMin: number
  guestMax: number
  roomMin: number
  roomMax: number
}

export type EffectiveValues = {
  ticketPrice: number
  guestSpending: number
  roomCapacity: number
}

export type EffectiveValuesDetailed = {
  ticketPrice: number
  guestMin: number
  guestMax: number
  roomMin: number
  roomMax: number
}

export const normalizeCruiseInputState = (raw: CruiseInputState): CruiseInputState => {
  const guestMin = Math.max(1, sanitizeNumber(raw.guestSpendingMin, 0))
  const guestMax = Math.max(guestMin, sanitizeNumber(raw.guestSpendingMax, guestMin))

  const roomMin = Math.max(1, sanitizeNumber(raw.roomCapacityMin, 0))
  const roomMax = Math.max(roomMin, sanitizeNumber(raw.roomCapacityMax, roomMin))

  return {
    prestigesDone: Math.max(0, Math.floor(sanitizeNumber(raw.prestigesDone, 0))),
    cruiseLevel: Math.max(1, Math.floor(sanitizeNumber(raw.cruiseLevel, 0))),
    ticketPrice: Math.max(1, sanitizeNumber(raw.ticketPrice, 0)),
    guestSpendingMin: guestMin,
    guestSpendingMax: guestMax,
    roomCapacityMin: roomMin,
    roomCapacityMax: roomMax,
  }
}

export const normalizeCruiseNodeLevels = (levels: CruiseNodeLevels): CruiseNodeLevels => {
  const normalized = emptyCruiseNodeLevels()

  for (const id of NODE_IDS) {
    const maxLevel = NODE_MAP[id].maxLevel
    normalized[id] = clamp(Math.floor(sanitizeNumber(levels[id], 0)), 0, maxLevel)
  }

  return normalized
}

const sanitizeNumber = (value: number, fallback = 0) => {
  if (!Number.isFinite(value)) return fallback
  return value
}

export const getTotalPointsFromPrestiges = (prestigesDone: number) => {
  const prestiges = prestigesDone
  return (prestiges * (prestiges + 1)) / 2
}

export const getNodeCostAtLevel = (id: CruiseNodeId, level: number): number => {
  const nextLevel = level

  if (id === "prestigeMultiplier") {
    return Math.floor((nextLevel - 1) / 10) + 1
  }

  if (id === "ticketPrice" || id === "guestSpending") {
    if (nextLevel <= 21) return nextLevel * 2
    return 64 + (nextLevel - 22) * 22
  }

  if (id === "particleOutput") {
    return nextLevel + 1
  }

  if (id === "maxOfflineTimeCap") {
    return 1
  }

  if (id === "betterReviews") {
    return 3
  }

  if (id === "moreSpace") {
    return 15 + (nextLevel - 1) * 3
  }

  if (id === "echoTriggerCount") {
    return 40 + (nextLevel - 1) * 10
  }

  return 30
}

export const getSpentPoints = (levels: CruiseNodeLevels): number => {
  return NODE_IDS.reduce((total, id) => {
    const level = levels[id]
    let nodeCost = 0

    for (let current = 1; current <= level; current += 1) {
      nodeCost += getNodeCostAtLevel(id, current)
    }

    return total + nodeCost
  }, 0)
}

export const getAvailablePoints = (input: CruiseInputState, levels: CruiseNodeLevels): number => {
  const total = getTotalPointsFromPrestiges(input.prestigesDone)
  return Math.max(0, total - getSpentPoints(levels))
}

const getNodeUnlockState = (id: CruiseNodeId, input: CruiseInputState, levels: CruiseNodeLevels) => {
  if (id === "echoTriggerCount")
    return input.prestigesDone >= 25 || input.cruiseLevel >= FIRST_ECHO_TRIGGER_CRUISE_LEVEL

  if (id === "echoMultiplier")
    return input.cruiseLevel >= FIRST_ECHO_TRIGGER_CRUISE_LEVEL || levels.echoTriggerCount > 0

  if (input.prestigesDone < NODE_MAP[id].minFillsDone) return false

  if (input.cruiseLevel < NODE_MAP[id].minCruiseLevel) return false

  return true
}

// Guest spending is a dead upgrade (respec every fill) while ticket price is the better base, until ticket is maxed.
export const isNodeAllowed = (id: CruiseNodeId, input: CruiseInputState, levels: CruiseNodeLevels) => {
  if (!getNodeUnlockState(id, input, levels)) return false
  if (id !== "guestSpending") return true
  const ticketIsBetter = input.ticketPrice > (input.guestSpendingMin + input.guestSpendingMax) / 2
  return !ticketIsBetter || levels.ticketPrice >= NODE_MAP.ticketPrice.maxLevel
}

const COST_PREFIX = Object.fromEntries(
  NODE_IDS.map((id) => {
    const prefix = [0]
    for (let level = 1; level <= NODE_MAP[id].maxLevel; level += 1) {
      prefix.push(prefix[level - 1] + getNodeCostAtLevel(id, level))
    }
    return [id, prefix]
  }),
) as Record<CruiseNodeId, number[]>

// Points beyond this cannot be spent, so the search never needs a larger budget.
const MAX_TOTAL_COST = NODE_IDS.reduce((total, id) => total + COST_PREFIX[id][NODE_MAP[id].maxLevel], 0)

type BuildOption = { cost: number; value: number; levels: number[] }

type BuildGroup = {
  ids: CruiseNodeId[]
  logFactor: (input: CruiseInputState, levels: CruiseNodeLevels) => number
}

// getBuildScore + 1 is a product of these independent group factors (must stay in sync with cruiseScore.ts).
const BUILD_GROUPS: BuildGroup[] = [
  { ids: ["prestigeMultiplier"], logFactor: (_, levels) => Math.log(1 + levels.prestigeMultiplier) },
  {
    ids: ["ticketPrice", "guestSpending"],
    logFactor: (input, levels) => {
      const values = calculateEffectiveValuesFromBase(input, levels)
      return Math.log(values.ticketPrice + values.guestSpending)
    },
  },
  {
    ids: ["particleOutput"],
    logFactor: (input, levels) => levels.particleOutput * Math.log(Math.max(1, 1 + input.cruiseLevel * 0.01)),
  },
  { ids: ["betterReviews"], logFactor: (_, levels) => levels.betterReviews * Math.log(REVIEW_MULTIPLIER) },
  {
    ids: ["moreSpace"],
    logFactor: (input, levels) => {
      const roomCapacity = calculateEffectiveValuesFromBase(input, levels).roomCapacity
      return Math.log(1 + (roomCapacity - 1) * getRoomBonus(input.cruiseLevel))
    },
  },
  {
    ids: ["echoTriggerCount", "echoMultiplier"],
    logFactor: (input, levels) =>
      Math.log(calculateEchoFactor(getEchoTriggerCount(input, levels), getEchoMultiplierValue(input, levels))),
  },
]

const buildGroupOptions = (input: CruiseInputState, group: BuildGroup, minLevels: CruiseNodeLevels): BuildOption[] => {
  const { ids } = group
  const levels = emptyCruiseNodeLevels()
  // Level-0 factor can be above 1 (free echo triggers); subtract it so group values add up.
  const baseLog = group.logFactor(input, levels)
  const result: BuildOption[] = []

  const enumerate = (index: number, cost: number) => {
    if (index === ids.length) {
      if (!ids.every((id) => levels[id] === minLevels[id] || isNodeAllowed(id, input, levels))) return
      result.push({ cost, value: group.logFactor(input, levels) - baseLog, levels: ids.map((id) => levels[id]) })
      return
    }
    const id = ids[index]
    const prefix = COST_PREFIX[id]
    for (let level = minLevels[id]; level <= NODE_MAP[id].maxLevel; level += 1) {
      levels[id] = level
      enumerate(index + 1, cost + prefix[level] - prefix[minLevels[id]])
    }
    levels[id] = 0
  }
  enumerate(0, 0)

  // Keep only the Pareto frontier: options that cost more must also be worth more.
  result.sort((a, b) => a.cost - b.cost || b.value - a.value)
  const frontier: BuildOption[] = []
  for (const option of result) {
    if (frontier.length === 0 || option.value > frontier[frontier.length - 1].value) frontier.push(option)
  }
  return frontier
}

// Exact optimum when only buying upward from minLevels (pass empty levels for a full respec).
export const calculateBuild = (input: CruiseInputState, minLevels: CruiseNodeLevels) => {
  const budget = Math.min(getAvailablePoints(input, minLevels), MAX_TOTAL_COST)
  let best = new Float64Array(budget + 1)
  const picks: BuildOption[][] = []

  for (const group of BUILD_GROUPS) {
    const options = buildGroupOptions(input, group, minLevels)
    const next = new Float64Array(budget + 1).fill(Number.NEGATIVE_INFINITY)
    const picked = new Array<BuildOption>(budget + 1)
    for (let spend = 0; spend <= budget; spend += 1) {
      for (const option of options) {
        if (option.cost > spend) break
        const total = best[spend - option.cost] + option.value
        if (total > next[spend]) {
          next[spend] = total
          picked[spend] = option
        }
      }
    }
    picks.push(picked)
    best = next
  }

  const levels = { ...minLevels }
  let remaining = budget
  for (let index = BUILD_GROUPS.length - 1; index >= 0; index -= 1) {
    const option = picks[index][remaining]
    BUILD_GROUPS[index].ids.forEach((id, position) => (levels[id] = option.levels[position]))
    remaining -= option.cost
  }

  return { levels, score: getBuildScore(input, levels) }
}

const calculateLongTermScore = (bonusMultiplier: number, cost: number) => {
  if (!Number.isFinite(bonusMultiplier) || bonusMultiplier <= 0) return 0
  if (!Number.isFinite(cost) || cost <= 0) return 0
  return Math.log(bonusMultiplier) / cost
}

const evaluateNodeScore = (
  input: CruiseInputState,
  levels: CruiseNodeLevels,
  id: CruiseNodeId,
  values: EffectiveValues,
) => {
  const nextLevel = levels[id] + 1
  const nextCost = getNodeCostAtLevel(id, nextLevel)

  let nextBonusMultiplier = 1

  // Calculate marginal impact for each node type directly
  if (id === "prestigeMultiplier") {
    // (1 + nextLevel) / (1 + currentLevel)
    nextBonusMultiplier = (1 + nextLevel) / (1 + levels[id])
  } else if (id === "ticketPrice") {
    // Ticket price only affects part of earnings: bonus = 1 + 0.4 * (ticket / total)
    const ticketRatio = values.ticketPrice / (values.ticketPrice + values.guestSpending)
    nextBonusMultiplier = 1 + 0.4 * ticketRatio
  } else if (id === "guestSpending") {
    // Guest spending only affects part of earnings: bonus = 1 + 0.35 * (guest / total)
    const guestRatio = values.guestSpending / (values.ticketPrice + values.guestSpending)
    nextBonusMultiplier = 1 + 0.35 * guestRatio
  } else if (id === "particleOutput") {
    // Multiply by particlePerLevel
    const particlePerLevel = 1 + input.cruiseLevel * 0.01
    nextBonusMultiplier = particlePerLevel
  } else if (id === "betterReviews") {
    nextBonusMultiplier = REVIEW_MULTIPLIER
  } else if (id === "moreSpace") {
    // Adding +1 to min, +2 to max: average increases by +1.5
    const currentRoomCapacity = values.roomCapacity
    const nextRoomCapacity = currentRoomCapacity + 1.5

    const roomBonus = getRoomBonus(input.cruiseLevel)
    const currentMultiplier = 1 + (currentRoomCapacity - 1) * roomBonus
    const nextMultiplier = 1 + (nextRoomCapacity - 1) * roomBonus
    nextBonusMultiplier = nextMultiplier / Math.max(currentMultiplier, Number.EPSILON)
  } else if (id === "echoTriggerCount") {
    const currentEchoTrigger = getEchoTriggerCount(input, levels)
    const currentEchoMult = getEchoMultiplierValue(input, levels)
    const currentEchoFactor = calculateEchoFactor(currentEchoTrigger, currentEchoMult)

    const nextEchoFactor = calculateEchoFactor(currentEchoTrigger + 1, currentEchoMult)

    nextBonusMultiplier = nextEchoFactor / currentEchoFactor
  } else if (id === "echoMultiplier") {
    const currentEchoTrigger = getEchoTriggerCount(input, levels)
    const currentEchoMult = getEchoMultiplierValue(input, levels)
    const currentEchoFactor = calculateEchoFactor(currentEchoTrigger, currentEchoMult)

    const nextEchoFactor = calculateEchoFactor(currentEchoTrigger, currentEchoMult + 0.1)

    nextBonusMultiplier = nextEchoFactor / currentEchoFactor
  }

  const nextBonusPerPoint = calculateLongTermScore(nextBonusMultiplier, nextCost)

  return { nextCost, nextBonusMultiplier, nextBonusPerPoint }
}

export const evaluateNextNodeValues = (
  input: CruiseInputState,
  levels: CruiseNodeLevels,
  optimalLevels?: CruiseNodeLevels,
): CruiseEvaluationResult => {
  const values = calculateEffectiveValuesFromBase(input, levels)
  const totalPoints = getTotalPointsFromPrestiges(input.prestigesDone)
  const spentPoints = getSpentPoints(levels)
  const availablePoints = Math.max(0, totalPoints - spentPoints)

  const evaluated = {} as Record<CruiseNodeId, CruiseEvaluationRow>
  for (const id of NODE_IDS) {
    const row = evaluateNode(id, input, levels, availablePoints, values)
    evaluated[id] = row
  }
  const rows = Object.values(evaluated)

  // Calculate relative bonus per point (normalized against best option)
  const maxBonusPerPoint = Math.max(
    ...rows.filter((row) => row.unlocked && row.nextCost).map((row) => row.nextBonusPerPoint),
    0,
  )
  if (maxBonusPerPoint > 0) {
    for (const row of rows) {
      if (row.nextCost && row.unlocked) {
        row.relativeBonusPerPoint = row.nextBonusPerPoint / maxBonusPerPoint
      }
    }
  }

  // A full-respec optimum that already contains the current levels is also the best upward build.
  const target =
    optimalLevels && NODE_IDS.every((id) => levels[id] <= optimalLevels[id])
      ? optimalLevels
      : calculateBuild(input, levels).levels
  const bestNode = rows
    .filter((row) => row.affordable && row.nextBonusPerPoint > 0 && target[row.id] > row.level)
    .slice()
    .sort((a, b) => {
      if (b.nextBonusPerPoint !== a.nextBonusPerPoint) return b.nextBonusPerPoint - a.nextBonusPerPoint
      if ((a.nextCost ?? Number.POSITIVE_INFINITY) !== (b.nextCost ?? Number.POSITIVE_INFINITY)) {
        return (a.nextCost ?? Number.POSITIVE_INFINITY) - (b.nextCost ?? Number.POSITIVE_INFINITY)
      }
      return a.id.localeCompare(b.id)
    })[0]

  return {
    totalPoints,
    spentPoints,
    availablePoints,
    rows,
    bestNodeId: bestNode?.id ?? null,
  }
}

const evaluateNode = (
  id: CruiseNodeId,
  input: CruiseInputState,
  levels: CruiseNodeLevels,
  availablePoints: number,
  values: EffectiveValues,
) => {
  const definition = NODE_MAP[id]
  const level = levels[id]
  const unlocked = getNodeUnlockState(id, input, levels)
  const canLevel = level < definition.maxLevel

  const nextCost = canLevel ? getNodeCostAtLevel(id, level + 1) : null
  const affordable = Boolean(unlocked && nextCost !== null && nextCost <= availablePoints)

  if (!unlocked || !canLevel || nextCost === null) {
    return {
      id,
      label: definition.label,
      level,
      maxLevel: definition.maxLevel,
      unlocked,
      affordable,
      nextCost,
      nextBonusMultiplier: 1,
      nextBonusPerPoint: 0,
      relativeBonusPerPoint: 0,
    }
  }

  const score = evaluateNodeScore(input, levels, id, values)

  if (!isNodeAllowed(id, input, levels)) score.nextBonusPerPoint = 0

  return {
    id,
    label: definition.label,
    level,
    maxLevel: definition.maxLevel,
    unlocked,
    affordable,
    nextCost,
    nextBonusMultiplier: score.nextBonusMultiplier,
    nextBonusPerPoint: score.nextBonusPerPoint,
    relativeBonusPerPoint: 0,
  }
}
