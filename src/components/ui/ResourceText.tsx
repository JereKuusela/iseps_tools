import { For, Show } from "solid-js"
import { resourceTextOnly } from "../../lib/resourceDisplay"
import { splitTooltipResources } from "../../lib/tooltipResources"
import { ResourceLabel } from "./ResourceLabel"

export const ResourceText = (props: { text: string; compactLists?: boolean; hideIcons?: boolean }) => (
  <span class="[&_img]:mx-px [&_img]:align-[-0.2em]">
    <For each={splitTooltipResources(props.text, props.compactLists && !resourceTextOnly())}>
      {({ text, resource }) => (
        <Show when={resource && !props.hideIcons} fallback={text}>
          <ResourceLabel resource={resource}>{text}</ResourceLabel>
        </Show>
      )}
    </For>
  </span>
)
