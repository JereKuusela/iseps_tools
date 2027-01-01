import { For, Show } from "solid-js"
import { splitTooltipResources } from "../../lib/tooltipResources"
import { ResourceLabel } from "./ResourceLabel"

export const ResourceText = (props: { text: string; textOnly: boolean; compactLists?: boolean }) => (
  <span class="[&_img]:mx-px [&_img]:align-[-0.2em]">
    <For each={splitTooltipResources(props.text, props.compactLists && !props.textOnly)}>
      {({ text, resource }) => (
        <Show when={resource} fallback={text}>
          <ResourceLabel resource={resource} textOnly={props.textOnly}>
            {text}
          </ResourceLabel>
        </Show>
      )}
    </For>
  </span>
)
