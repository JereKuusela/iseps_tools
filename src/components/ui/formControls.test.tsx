// @vitest-environment jsdom

import { createSignal } from "solid-js"
import { render } from "solid-js/web"
import { expect, test } from "vitest"
import { NumberField } from "./formControls"

test.each([
  { keys: "1.75", cursor: 0, expectedValues: ["11.47e1325", "1.e1325", "1.7e1325", "1.75e1325"], finalCaret: 4 },
  { keys: "1,75", cursor: 0, expectedValues: ["11.47e1325", "1.e1325", "1.7e1325", "1.75e1325"], finalCaret: 4 },
  { keys: ".7", cursor: 0, expectedValues: ["1.e1325", "1.7e1325"], finalCaret: 3 },
  { keys: ".7", cursor: 6, expectedValues: ["1.e1325", "1.7e1325"], finalCaret: 3 },
  { keys: ",7", cursor: 9, expectedValues: ["1.e1325", "1.7e1325"], finalCaret: 3 },
  { keys: "e75", cursor: 0, expectedValues: ["1.47e", "1.47e7", "1.47e75"], finalCaret: 7 },
  { keys: "e75", cursor: 4, expectedValues: ["1.47e", "1.47e7", "1.47e75"], finalCaret: 7 },
  { keys: "e75", cursor: 9, expectedValues: ["1.47e", "1.47e7", "1.47e75"], finalCaret: 7 },
  { keys: "E-75", cursor: 3, expectedValues: ["1.4E", "1.4E-", "1.4E-7", "1.4E-75"], finalCaret: 7 },
])(
  "replaces the old number suffix when typing $keys at position $cursor",
  ({ keys, cursor, expectedValues, finalCaret }) => {
    const host = document.createElement("div")
    const [value, setValue] = createSignal("1.47e1325")
    const dispose = render(() => <NumberField label="Amount" value={value()} onInput={setValue} />, host)
    const input = host.querySelector("input")!

    const type = (data: string) => {
      const init = { data, inputType: "insertText", bubbles: true }
      if (input.dispatchEvent(new InputEvent("beforeinput", { ...init, cancelable: true }))) {
        input.setRangeText(data, input.selectionStart!, input.selectionEnd!, "end")
        input.dispatchEvent(new InputEvent("input", init))
      }
    }

    try {
      document.body.append(host)
      input.focus()
      input.setSelectionRange(cursor, cursor)

      expectedValues.forEach((expected, index) => {
        type(keys[index])
        expect(input.value).toBe(expected)
        expect(value()).toBe(expected)
      })
      expect(input.selectionStart).toBe(finalCaret)
    } finally {
      dispose()
      host.remove()
    }
  },
)
