import { Show, createSignal } from "solid-js"
import type { JSX, ParentProps } from "solid-js"
import { createSyncedSignal } from "../../lib/persistedSignal"
import type { TooltipKey } from "../../lib/tooltips"
import { Tooltip } from "../ui/Tooltip"

type InfoCardProps = ParentProps<{
  title?: string
  tooltip?: TooltipKey
  closable?: boolean
  // Keeps the collapse toggle available on wide screens too.
  alwaysClosable?: boolean
  closedHint?: JSX.Element
  headerActions?: JSX.Element
  class?: string
  titleClass?: string
  contentClass?: string
}>

export const InfoCard = (props: InfoCardProps) => {
  const persistKey = props.title
    ?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  const [isClosed, setIsClosed] = persistKey
    ? createSyncedSignal(`info-card:${persistKey}:closed`, false)
    : createSignal(false)
  const cardClass = `rounded-2xl border border-ink/15 bg-white/70 p-3 dark:border-white/15 dark:bg-[#182538]/75 ${props.class ?? ""}`
  const headingClass = `text-sm font-bold uppercase tracking-[0.12em] text-ink/80 dark:text-white/80 ${props.titleClass ?? ""}`
  const closeClass = `rounded border border-ink/20 bg-white px-2 py-1 text-xs font-bold text-ink transition hover:bg-ink/5 dark:border-white/20 dark:bg-[#233752] dark:text-white dark:hover:bg-[#2f496b] ${isClosed() || props.alwaysClosable ? "" : "xl:hidden"}`

  // Content must stay overflow-visible at rest so dropdowns and tooltips are not clipped.
  const [settled, setSettled] = createSignal(true)

  const handleToggleClosed = () => {
    setSettled(false)
    setIsClosed((current) => !current)
  }

  return (
    <div class={cardClass.trim()}>
      {props.title || props.closable ? (
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            {props.closable && props.title ? (
              <>
                <button
                  type="button"
                  class={`flex items-center gap-2 text-left ${props.alwaysClosable ? "" : "xl:hidden"}`}
                  onClick={handleToggleClosed}
                  aria-label={isClosed() ? "Expand section" : "Collapse section"}
                >
                  <h3 class={headingClass.trim()}>{props.title}</h3>
                  {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
                </button>
                <div class={`hidden items-center gap-2 ${props.alwaysClosable ? "" : "xl:flex"}`}>
                  <h3 class={headingClass.trim()}>{props.title}</h3>
                  {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
                </div>
              </>
            ) : (
              <>
                {props.title ? <h3 class={headingClass.trim()}>{props.title}</h3> : null}
                {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
              </>
            )}
          </div>
          <div class="flex items-center gap-2">
            {props.headerActions}
            {props.closable ? (
              <button
                type="button"
                class={closeClass.trim()}
                onClick={handleToggleClosed}
                aria-label={isClosed() ? "Expand section" : "Collapse section"}
              >
                <span aria-hidden="true">{isClosed() ? "▼" : "▲"}</span>
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      <Show when={isClosed() && props.closedHint}>
        <div class="mt-1 text-xs text-ink/60 dark:text-white/60">{props.closedHint}</div>
      </Show>
      <div
        class={`grid transition-[grid-template-rows,opacity] duration-300 ${isClosed() ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"}`}
        aria-hidden={isClosed() || undefined}
        inert={isClosed()}
        onTransitionEnd={(event) => {
          if (event.target === event.currentTarget) setSettled(true)
        }}
      >
        <div class={`min-h-0 ${isClosed() || !settled() ? "overflow-hidden" : ""}`}>
          <div class={props.contentClass ?? (props.title || props.closable ? "mt-3" : "")}>{props.children}</div>
        </div>
      </div>
    </div>
  )
}

type MetricRowProps = {
  label: JSX.Element | string
  value: JSX.Element | string
  withBorder?: boolean
  class?: string
  labelClass?: string
  valueClass?: string
}

export const MetricRow = (props: MetricRowProps) => {
  const rowClass = `grid grid-cols-[1fr_auto] px-2 py-1.5 font-mono text-md font-bold dark:text-white ${props.withBorder === false ? "" : "border-b border-ink/15 dark:border-white/15"} ${props.class ?? ""}`

  return (
    <div class={rowClass.trim()}>
      <span class={props.labelClass}>{props.label}</span>
      <span class={props.valueClass ?? "text-accent dark:text-[#8ce3ff]"}>{props.value}</span>
    </div>
  )
}
