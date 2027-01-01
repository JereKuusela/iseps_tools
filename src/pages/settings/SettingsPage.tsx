import { For } from "solid-js"
import { Panel } from "../../components/layout/Panel"
import { SyncControl } from "../../components/ui/SyncControl"
import {
  notesTextOnly,
  resourceTextOnly,
  setNotesTextOnly,
  setResourceTextOnly,
  setTooltipsTextOnly,
  tooltipsTextOnly,
} from "../../lib/resourceDisplay"
import { Credits } from "./Credits"

export const SettingsPage = () => {
  return (
    <Panel title="Settings">
      <div class="space-y-6">
        <SyncControl />
        <section class="space-y-3">
          <h3 class="text-lg font-bold text-ink dark:text-white">Display</h3>
          <For
            each={[
              { label: "Text-only labels", checked: resourceTextOnly, setChecked: setResourceTextOnly },
              { label: "Text-only notes", checked: notesTextOnly, setChecked: setNotesTextOnly },
              { label: "Text-only tooltips", checked: tooltipsTextOnly, setChecked: setTooltipsTextOnly },
            ]}
          >
            {(option) => (
              <label class="flex w-fit items-center gap-2 text-sm text-ink dark:text-white">
                <input
                  type="checkbox"
                  checked={option.checked()}
                  onChange={(event) => option.setChecked(event.currentTarget.checked)}
                />
                {option.label}
              </label>
            )}
          </For>
        </section>
        <section class="space-y-3">
          <h3 class="text-lg font-bold text-ink dark:text-white">Credits</h3>
          <Credits />
        </section>
      </div>
    </Panel>
  )
}
