import { readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"

const repoRoot = resolve(import.meta.dirname, "..")
const definitionsPath = resolve(repoRoot, "data", "token_upgrade_definitions.json")
const targetsPath = resolve(repoRoot, "data", "token_resource_targets.csv")
const outputPath = resolve(repoRoot, "data", "token_upgrade_levels.csv")

const SUPPLIES_MAX = 80
const MINUTES_PER_DAY = 1440
const TERM_OUTPUT_MULTIPLIER = 100000000
const OUTPUT_MAX_LEVEL = 1800

const asNumber = (value, fallback = 0) => {
  const parsedNumber = Number(value)
  return Number.isFinite(parsedNumber) ? parsedNumber : fallback
}

const upgrades = (JSON.parse(readFileSync(definitionsPath, "utf8"))?.upgrades ?? []).map((upgrade) => ({
  ...upgrade,
  maxLevel: Math.max(1, Math.floor(asNumber(upgrade.maxLevel, 1))),
  costAnchors: (upgrade.costAnchors ?? [])
    .map((anchor) => ({
      level: Math.max(1, Math.floor(asNumber(anchor.level, 1))),
      cost: Math.max(0, asNumber(anchor.cost, 0)),
      step: Math.max(0, asNumber(anchor.step, 0)),
    }))
    .sort((left, right) => left.level - right.level),
}))

// Sorted, positive target levels per resource column.
const parseTargets = (rawCsv) => {
  const [header, ...rows] = rawCsv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => line.split(","))

  return new Map(
    header.map((resource, index) => [
      resource,
      rows
        .map((row) => asNumber(row[index], 0))
        .filter((value) => value > 0)
        .sort((left, right) => left - right),
    ]),
  )
}

const getCostForLevel = ({ costAnchors }, level) => {
  if (costAnchors.length === 0) return 0
  const anchor = costAnchors.findLast((candidate) => candidate.level <= level) ?? costAnchors[0]
  return Math.max(0, anchor.cost + (level - anchor.level) * anchor.step)
}

const getOutputMultiplier = (level) => {
  if (level <= 0) return 1
  if (level <= 1000) return 1 + level * 0.01
  return 11 * Math.pow(1.01, level - 1000)
}

const getSuppliesMultiplier = (supplies) => 1 + (2 * supplies * SUPPLIES_MAX) / 60 / MINUTES_PER_DAY

const getMarginalGain = (upgrade, level) => {
  if (upgrade.group === "output") return getOutputMultiplier(level) / getOutputMultiplier(level - 1) - 1

  if (upgrade.group === "bbbot") {
    const baseline = Math.max(1, asNumber(upgrade.baseline, 100))
    return (baseline + level) / (baseline + level - 1) - 1
  }

  return getSuppliesMultiplier(level) / getSuppliesMultiplier(level - 1) - 1
}

const getPriorityForOutputLevel = (targets, level) => {
  if (targets.length === 0) return 1

  const stageCount = targets.length

  if (level <= targets[0]) {
    // Keep level-1 valuation higher and decay toward the first target breakpoint.
    return stageCount + (1 - level / Math.max(1, targets[0]))
  }

  for (let index = 0; index < stageCount - 1; index += 1) {
    const start = targets[index]
    const end = targets[index + 1]
    if (level > end) continue

    const fromValue = stageCount - index
    const toValue = stageCount - index - 1
    const ratio = (level - start) / Math.max(1, end - start)
    return fromValue + (toValue - fromValue) * ratio
  }

  const tailStart = targets[stageCount - 1]
  const decay = (level - tailStart) / Math.max(1, OUTPUT_MAX_LEVEL - tailStart)
  return Math.max(0, 1 - decay)
}

// First level <= 1000 whose per-cost is beaten by the best average of buying through to some level > 1000; end is that best level.
const findBridge = (perCost) => {
  const maxLevel = perCost.length - 1
  if (maxLevel < 1001) return null

  const prefix = [0]
  for (let level = 1; level <= maxLevel; level += 1) prefix[level] = prefix[level - 1] + perCost[level]
  const average = (start, end) => (prefix[end] - prefix[start - 1]) / (end - start + 1)

  for (let level = 1; level <= 1000; level += 1) {
    if (!(perCost[level] < perCost[1001])) continue

    let best = average(level, 1001)
    let bestEnd = 1001
    for (let end = 1002; end <= maxLevel; end += 1) {
      const candidate = average(level, end)
      if (candidate > best) {
        best = candidate
        bestEnd = end
      }
    }
    if (best > perCost[level]) return { start: level, end: bestEnd }
  }

  return null
}

const findClosestOutputLevelByPerCost = (targetPerCost, perCost) => {
  if (!Number.isFinite(targetPerCost) || targetPerCost <= 0) return null

  let bestLevel = null
  let bestDelta = Number.POSITIVE_INFINITY
  const upper = Math.min(1000, perCost.length - 1)

  for (let level = 1; level <= upper; level += 1) {
    const currentPerCost = perCost[level]
    if (!Number.isFinite(currentPerCost) || currentPerCost <= 0) continue

    const delta = Math.abs(currentPerCost - targetPerCost)
    if (delta < bestDelta) {
      bestDelta = delta
      bestLevel = level
    }
  }

  return bestLevel
}

// Value of the output row with the highest per-cost that is still <= target; falls back to the last row.
const findOutputValueBelowPerCost = (targetPerCost, perCost, values) => {
  let bestLevel = perCost.length - 1
  let bestPerCost = -1
  for (let level = 1; level < perCost.length; level += 1) {
    if (perCost[level] <= targetPerCost && perCost[level] > bestPerCost) {
      bestPerCost = perCost[level]
      bestLevel = level
    }
  }
  return values[bestLevel]
}

const toFixedCost = (value) => {
  if (!Number.isFinite(value)) return "0"
  return value
    .toFixed(2)
    .replace(/\.0+$/, "")
    .replace(/(\.\d*?)0+$/, "$1")
}

const toTermPrecision = (value) => (Number.isFinite(value) && value > 0 ? Number(value.toPrecision(4)) : 0)

const buildRows = (upgrade, getValue) => {
  const rows = []
  let accumulatedCost = 0
  for (let level = 1; level <= upgrade.maxLevel; level += 1) {
    const cost = getCostForLevel(upgrade, level)
    // Sum the rounded values so the column matches what the CSV shows.
    accumulatedCost += Number(toFixedCost(cost))
    rows.push([upgrade.id, level, toFixedCost(cost), toFixedCost(accumulatedCost), getValue(level, cost)].join(","))
  }
  return rows
}

const resourceTargetMap = parseTargets(readFileSync(targetsPath, "utf8"))
const rowsByUpgrade = new Map()
const outputPerCostByResource = new Map()
const outputValueByResource = new Map()
const alphaScores = []
const outputCurveCache = new Map()

// Outputs with identical cost curves share per-cost, closest-match and bridge results.
const getOutputCurve = (upgrade) => {
  const key = JSON.stringify([upgrade.maxLevel, upgrade.costAnchors])
  const cached = outputCurveCache.get(key)
  if (cached) return cached

  const perCost = [0]
  for (let level = 1; level <= upgrade.maxLevel; level += 1) {
    const cost = getCostForLevel(upgrade, level)
    perCost[level] = cost <= 0 ? 0 : getMarginalGain(upgrade, level) / cost
  }
  const matchLevels = []
  for (let level = 1001; level <= upgrade.maxLevel; level += 1) {
    matchLevels[level] = findClosestOutputLevelByPerCost(perCost[level], perCost)
  }
  const curve = { perCost, matchLevels, bridge: findBridge(perCost) }
  outputCurveCache.set(key, curve)
  return curve
}

for (const upgrade of upgrades) {
  if (upgrade.group !== "output") continue

  const targets = resourceTargetMap.get(upgrade.resource) ?? []
  const { perCost, matchLevels, bridge } = getOutputCurve(upgrade)
  const priority = [0]
  for (let level = 1; level <= upgrade.maxLevel; level += 1) {
    priority[level] = getPriorityForOutputLevel(targets, level)
  }
  for (let level = 1001; level <= upgrade.maxLevel; level += 1) {
    const matchLevel = matchLevels[level]
    if (matchLevel != null) priority[level] = Math.min(priority[level], priority[matchLevel])
  }

  const values = []
  rowsByUpgrade.set(
    upgrade,
    buildRows(upgrade, (level) => {
      const longTermPriority =
        bridge != null && level >= bridge.start && level <= bridge.end ? priority[bridge.start] : priority[level]
      if (upgrade.id === "output.alpha") {
        alphaScores.push(((priority[level] + longTermPriority) * TERM_OUTPUT_MULTIPLIER) / 2)
      }
      values[level] =
        (toTermPrecision(priority[level] * TERM_OUTPUT_MULTIPLIER) +
          toTermPrecision(longTermPriority * TERM_OUTPUT_MULTIPLIER)) /
        2
      return values[level]
    }),
  )
  outputPerCostByResource.set(upgrade.resource, perCost)
  outputValueByResource.set(upgrade.resource, values)
}

const specialReferenceOutputLevel = 50
const supplyClaimsPerHour = 60 / 7
const tokensPerCrystal = 3
const crystalUpgrade = upgrades.find((upgrade) => upgrade.id === "supplies.crystalBonus")
const specialGainPerHour = {
  "supplies.tokenBonus": supplyClaimsPerHour * 0.1,
  "supplies.crystalBonus": supplyClaimsPerHour * tokensPerCrystal,
  "bbbot.tokenBonus": 0.5,
}
const alphaEfficiency = outputPerCostByResource.get("alpha").slice(1)
for (let index = 1; index < alphaEfficiency.length; index += 1) {
  alphaEfficiency[index] = Math.min(alphaEfficiency[index], alphaEfficiency[index - 1])
}
const alphaReferenceEfficiency =
  (alphaEfficiency[specialReferenceOutputLevel - 1] + alphaEfficiency[specialReferenceOutputLevel]) / 2
const specialEfficiencyScale =
  (alphaReferenceEfficiency * getCostForLevel(crystalUpgrade, 1)) / specialGainPerHour[crystalUpgrade.id]

const getSpecialValue = (gainPerCost) => {
  const efficiency = gainPerCost * specialEfficiencyScale
  if (efficiency <= 0) return 0
  const upper = alphaEfficiency.findIndex((value) => value <= efficiency)
  if (upper === -1) return Math.round((alphaScores.at(-1) * efficiency) / alphaEfficiency.at(-1))
  if (upper === 0) return Math.round((alphaScores[0] * efficiency) / alphaEfficiency[0])

  const lower = upper - 1
  const fraction = (alphaEfficiency[lower] - efficiency) / (alphaEfficiency[lower] - alphaEfficiency[upper])
  return Math.round(alphaScores[lower] + fraction * (alphaScores[upper] - alphaScores[lower]))
}

const getSpecialGainPerCost = (upgrade, level, cost) => {
  if (cost <= 0) return 0
  if (upgrade.id !== "bbbot.duration") return (specialGainPerHour[upgrade.id] ?? 0) / cost

  const bonus = upgrades.find((candidate) => candidate.id === "bbbot.tokenBonus")
  if (bonus?.requires?.id !== upgrade.id || level > bonus.requires.minLevel) return 0

  let bundleCost = 0
  for (let target = level; target <= bonus.requires.minLevel; target += 1) {
    bundleCost += getCostForLevel(upgrade, target)
  }
  let best = 0
  for (let target = 1; target <= bonus.maxLevel; target += 1) {
    bundleCost += getCostForLevel(bonus, target)
    if (bundleCost > 0) best = Math.max(best, (target * specialGainPerHour[bonus.id]) / bundleCost)
  }
  return best
}

for (const upgrade of upgrades) {
  if (upgrade.group === "output") continue

  if (upgrade.group === "special") {
    rowsByUpgrade.set(
      upgrade,
      buildRows(upgrade, (level, cost) => getSpecialValue(getSpecialGainPerCost(upgrade, level, cost))),
    )
    continue
  }

  // Supplies and bbbot take the value of the matching output row.
  const perCost = outputPerCostByResource.get(upgrade.resource)
  const values = outputValueByResource.get(upgrade.resource)
  rowsByUpgrade.set(
    upgrade,
    buildRows(upgrade, (level, cost) =>
      findOutputValueBelowPerCost(cost <= 0 ? 0 : getMarginalGain(upgrade, level) / cost, perCost, values),
    ),
  )
}

const lines = [
  "upgradeId,level,cost,accumulatedCost,value",
  ...upgrades.flatMap((upgrade) => rowsByUpgrade.get(upgrade)),
]
writeFileSync(outputPath, lines.join("\n") + "\n", "utf8")
console.log(`Generated ${lines.length - 1} token rows to ${outputPath}`)
