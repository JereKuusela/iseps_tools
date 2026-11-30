import { describe, expect, it } from "vitest"
import { parseResourceText } from "./resourceList"

describe("parseResourceText", () => {
  it("splits amount, gain and unit even when the numbers touch", () => {
    expect(parseResourceText("620e1442301e1444/h")).toEqual({ amount: "6.20e1442", gain: "3.01e1444", unit: "hour" })
    expect(parseResourceText("620e14425" + "02e1442/m")).toEqual({
      amount: "6.20e1442",
      gain: "5.02e1442",
      unit: "min",
    })
    expect(parseResourceText("941e49418e50/s")).toEqual({ amount: "9.41e49", gain: "4.18e50", unit: "sec" })
  })

  it("rejects text that is not a resource row", () => {
    expect(parseResourceText("1664")).toBeUndefined()
    expect(parseResourceText("620e1442/h")).toBeUndefined()
  })
})
