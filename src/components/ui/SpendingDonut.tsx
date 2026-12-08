import { createMemo, For, type JSX } from "solid-js"

const COLORS = [
  "#0d9488",
  "#3b82f6",
  "#d97706",
  "#e11d48",
  "#7c3aed",
  "#4d7c0f",
  "#933b20",
  "#475569",
  "#be185d",
  "#0e7490",
  "#854d0e",
  "#4338ca",
  "#166534",
  "#a21caf",
]
const formatAmount = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format

type SpendingDonutProps = {
  sections: { id: string; name: string; spent: number }[]
  currency: string
  compactLegend?: boolean
  legendControl?: JSX.Element
}

export const SpendingDonut = (props: SpendingDonutProps) => {
  const total = () => props.sections.reduce((sum, section) => sum + section.spent, 0)
  const background = createMemo(() => {
    const sum = total()
    if (sum <= 0) return "#94a3b8"
    let position = 0
    const stops = props.sections.map((section, index) => {
      const start = position
      position += (section.spent / sum) * 100
      return `${COLORS[index % COLORS.length]} ${start}% ${position}%`
    })
    return `conic-gradient(${stops.join(", ")})`
  })
  const share = (spent: number) =>
    `${(total() > 0 ? (spent / total()) * 100 : 0).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`

  return (
    <figure
      aria-label={`Spending breakdown in ${props.currency}`}
      class="grid items-center gap-5 sm:grid-cols-[15rem_minmax(0,1fr)]"
    >
      <div class="relative mx-auto aspect-square w-60 max-w-full rounded-full" style={{ background: background() }}>
        <div class="absolute inset-[18%] flex flex-col items-center justify-center rounded-full bg-white px-2 text-center dark:bg-[#182538]">
          <span class="text-xs text-ink/65 dark:text-white/65">Total spent</span>
          <span
            class={`my-1 w-full break-words font-mono font-semibold text-accent dark:text-[#8ce3ff] ${formatAmount(total()).length > 12 ? "text-xs" : "text-base"}`}
          >
            {formatAmount(total())}
          </span>
          <span class="text-xs text-ink/65 dark:text-white/65">{props.currency}</span>
        </div>
      </div>
      <figcaption class="grid min-w-0 self-start justify-items-end gap-2">
        {props.legendControl}
        <ul
          class={
            props.compactLegend
              ? "grid w-full grid-cols-[0.75rem_minmax(0,1fr)_fit-content(32%)_auto] gap-x-2 gap-y-1.5"
              : "grid w-full gap-3"
          }
        >
          <For each={props.sections}>
            {(section, index) => (
              <li
                class={`grid items-baseline gap-x-2 gap-y-0.5 text-sm ${props.compactLegend ? "col-span-full grid-cols-subgrid" : "grid-cols-[0.75rem_minmax(0,1fr)_auto]"}`}
              >
                <span
                  aria-hidden="true"
                  class="h-3 w-3 self-center rounded-sm"
                  style={{ "background-color": COLORS[index() % COLORS.length] }}
                />
                <span class="min-w-0 break-words font-semibold">{section.name}</span>
                <span
                  class={`min-w-0 break-all font-mono tabular-nums ${props.compactLegend ? "text-right" : "col-start-2 col-end-4 row-start-2 text-xs"}`}
                >
                  {formatAmount(section.spent)}
                </span>
                <span
                  class={`text-right font-mono tabular-nums text-ink/65 dark:text-white/65 ${props.compactLegend ? "" : "col-start-3 row-start-1 text-xs"}`}
                >
                  {share(section.spent)}
                </span>
              </li>
            )}
          </For>
        </ul>
      </figcaption>
    </figure>
  )
}
