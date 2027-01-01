import { createRoot } from "solid-js"
import { createPersistedSignal } from "./persistedSignal"

export const [resourceTextOnly, setResourceTextOnly] = createRoot(() =>
  createPersistedSignal("ui.resourceTextOnly", false),
)

export const [notesTextOnly, setNotesTextOnly] = createRoot(() => createPersistedSignal("ui.notesTextOnly", false))

export const [tooltipsTextOnly, setTooltipsTextOnly] = createRoot(() =>
  createPersistedSignal("ui.tooltipsTextOnly", false),
)
