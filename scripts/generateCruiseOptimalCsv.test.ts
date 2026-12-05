import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { calculateBuild } from "../src/pages/cruise/cruiseCalculator"
import {
  findOptimalBuild,
  findOptimalBuildExhaustive,
  getNonAdvancedInput,
  NODE_IDS,
} from "../src/pages/cruise/cruiseBruteForce"
import { getTotalPointsFromPrestiges } from "../src/pages/cruise/cruiseCalculator"
import { emptyCruiseNodeLevels } from "../src/pages/cruise/cruiseTypes"

const MAX_FILLS = 70
const outputPath = resolve(import.meta.dirname, "..", "data", "cruise_optimal_builds.csv")

// Run with: $env:GENERATE_CRUISE_BASELINE=1; npx vitest run scripts/generateCruiseOptimalCsv.test.ts
describe.skipIf(!process.env.GENERATE_CRUISE_BASELINE)("generate cruise optimal builds", () => {
  it("writes data/cruise_optimal_builds.csv and reports greedy gaps", () => {
    const lines = [`fills,totalPoints,${NODE_IDS.join(",")},optimalScore`]
    const gaps: string[] = []

    for (let fills = 1; fills <= MAX_FILLS; fills += 1) {
      const input = getNonAdvancedInput(fills)
      const optimal = findOptimalBuild(input)
      expect(Math.abs(optimal.score / optimal.dpScore - 1)).toBeLessThan(1e-9)

      if (fills <= 8) {
        const exhaustive = findOptimalBuildExhaustive(input)
        expect(optimal.score).toBeCloseTo(exhaustive, 9)
      }

      lines.push(
        [
          fills,
          getTotalPointsFromPrestiges(fills),
          ...NODE_IDS.map((id) => optimal.levels[id]),
          optimal.score.toPrecision(17),
        ].join(","),
      )

      const greedy = calculateBuild(input, emptyCruiseNodeLevels())
      if (greedy.score < optimal.score * (1 - 1e-9)) {
        const diffs = NODE_IDS.filter((id) => greedy.levels[id] !== optimal.levels[id])
          .map((id) => `${id} ${greedy.levels[id]}->${optimal.levels[id]}`)
          .join(", ")
        const gap = ((optimal.score + 1) / (greedy.score + 1) - 1) * 100
        gaps.push(
          `fills ${fills}: total gap ${gap.toFixed(3)}%, bonus ratio ${((optimal.score / greedy.score - 1) * 100).toFixed(3)}% (${diffs})`,
        )
      }
    }

    writeFileSync(outputPath, lines.join("\n") + "\n")
    console.log(gaps.length ? `Greedy gaps:\n${gaps.join("\n")}` : "No greedy gaps found")
  })
})
