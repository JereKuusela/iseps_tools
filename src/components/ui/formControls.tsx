import * as Select from "@kobalte/core/select"
import * as TextField from "@kobalte/core/text-field"
import ChevronDown from "lucide-solid/icons/chevron-down"
import { createEffect, createMemo, createSignal, createUniqueId, For, type JSX } from "solid-js"
import {
  formatFixed,
  formatLargeNumberMultiplier,
  formatMultiplier,
  formatPercentFromRatio,
} from "../../lib/numberFormat"
import { LargeNumber } from "../../lib/largeNumber"
import type { TooltipKey } from "../../lib/tooltips"
import { INPUT_BASE_CLASS, TEXT_INPUT_CLASS } from "./inputStyles"
import { setHoverTitle } from "./hoverTitle"
import { Tooltip } from "./Tooltip"

type NumberFieldProps = {
  label: JSX.Element
  value: string
  onInput: (next: string) => void
  placeholder?: string
  min?: number
  max?: number
  step?: number
  tooltip?: TooltipKey
  inlineAccessory?: JSX.Element
  wide?: boolean
}

type NumberFieldWithUnitProps<T extends string = string> = Omit<NumberFieldProps, "inlineAccessory"> & {
  unit: T
  onUnitChange: (next: T) => void
  units: readonly T[]
}

type DecimalFieldProps = NumberFieldProps & {
  digits?: number
}

type IntegerFieldProps = {
  compactLabel?: boolean
  dimmed?: boolean
  title?: () => string | undefined
  label: JSX.Element
  value: string
  onInput: (next: string) => void
  placeholder?: string
  hint?: string
  min?: number
  max?: number
  step?: number
  tooltip?: TooltipKey
  align?: "left" | "right"
  wide?: boolean
}

type TextInputFieldProps = {
  label: string
  value: string
  onInput: (next: string) => void
  placeholder?: string
  tooltip?: TooltipKey
  onFocus?: () => void
  onBlur?: (next: string) => void
  wide?: boolean
}

type PercentFieldProps = {
  label: JSX.Element
  value: string
  onInput: (next: string) => void
  placeholder?: string
  tooltip?: TooltipKey
  wide?: boolean
}

type MultiplierFieldProps = {
  label: string
  value: string
  onInput: (next: string) => void
  placeholder?: string
  tooltip?: TooltipKey
  wide?: boolean
}

type LabelFieldProps = {
  label: string
  value: string
  tooltip?: TooltipKey
}

type DisplayFieldProps = {
  label: string
  value: string
  tooltip?: TooltipKey
  wide?: boolean
}

type MetricFieldProps = {
  label: string
  value: string
  onInput: (next: string) => void
  tooltip?: TooltipKey
  withBorder?: boolean
}

export const sanitizeNumberishInput = (value: string) => {
  let trimmed = value.trim()

  if (trimmed.length >= 2) {
    const first = trimmed[0]
    const last = trimmed[trimmed.length - 1]
    const wrappedInDoubleQuotes = first === '"' && last === '"'
    const wrappedInSingleQuotes = first === "'" && last === "'"

    if (wrappedInDoubleQuotes || wrappedInSingleQuotes) {
      trimmed = trimmed.slice(1, -1).trim()
    }
  }

  // Replace comma with dot for decimal separator
  return trimmed.replace(/,/g, ".")
}

export const isValidNumberishInput = (value: string) => {
  if (value === "") return true
  if (!/^[0-9eE+\-.]+$/.test(value)) return false

  const [mantissa, exponent, ...rest] = value.split(/[eE]/)
  if (rest.length > 0) return false

  if (exponent !== undefined) {
    // Allow transient leading exponent states during typing ("e", "e+", "e-").
    if (mantissa == "") return /^[+-]?\d*$/.test(exponent)
    const hasMantissa = /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(mantissa)
    if (!hasMantissa) return false
    return /^[+-]?\d*$/.test(exponent)
  }

  return /^[+-]?(?:\d*\.?\d*)$/.test(mantissa)
}

export const blurOnEnterOrEscape = (event: KeyboardEvent) => {
  if (event.key !== "Enter" && event.key !== "Escape") return

  if (event.currentTarget instanceof HTMLElement) {
    event.currentTarget.blur()
  }
}

export const NumberField = (props: NumberFieldProps) => {
  const onChange = (next: string) => {
    const normalized = sanitizeNumberishInput(next)
    if (!isValidNumberishInput(normalized)) return
    props.onInput(normalized)
  }

  const replaceNumberSuffix = (event: InputEvent & { currentTarget: HTMLInputElement }) => {
    if (!event.cancelable || event.isComposing || event.inputType !== "insertText") return
    const separator = event.data === "," ? "." : event.data
    if (separator !== "." && separator !== "e" && separator !== "E") return

    const input = event.currentTarget
    const cursor = input.selectionStart
    if (cursor === null || cursor !== input.selectionEnd) return

    const value = input.value
    const exponentIndex = value.search(/[eE]/)
    const mantissa = exponentIndex === -1 ? value : value.slice(0, exponentIndex)
    const decimalIndex = mantissa.indexOf(".")
    const separatorIndex = separator === "." ? decimalIndex : exponentIndex
    if (separatorIndex === -1) return

    let prefix = value.slice(0, Math.min(cursor, separatorIndex))
    const preserved = separator === "." && exponentIndex !== -1 ? value.slice(exponentIndex) : ""
    if (!/\d/.test(prefix)) {
      if (separator !== ".") {
        prefix = mantissa
      } else if (preserved) {
        prefix = mantissa.slice(0, decimalIndex).replace(/^([+-]?)$/, "$10")
      }
    }
    const next = `${prefix}${separator}${preserved}`
    if (!isValidNumberishInput(next)) return

    event.preventDefault()
    props.onInput(next)
    const nextCursor = prefix.length + 1
    input.setSelectionRange(nextCursor, nextCursor)
  }

  return (
    <TextField.Root value={props.value} onChange={onChange} class="grid gap-1.5">
      <div
        class={`grid items-center gap-2 ${
          props.wide
            ? "grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
            : "grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
        }`}
      >
        <div class={"min-w-0 flex items-center gap-2"}>
          <TextField.Label class="text-xs font-semibold uppercase tracking-[0.12em] text-ink/75 dark:text-white/75">
            {props.label}
          </TextField.Label>
          {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
        </div>
        <div class={"min-w-0"}>
          <div class={props.inlineAccessory ? "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1" : undefined}>
            <TextField.Input
              type="text"
              autocapitalize="off"
              autocomplete="off"
              autocorrect="off"
              spellcheck={false}
              placeholder={props.placeholder}
              on:beforeinput={replaceNumberSuffix}
              onKeyDown={blurOnEnterOrEscape}
              class={TEXT_INPUT_CLASS}
            />
            {props.inlineAccessory}
          </div>
        </div>
      </div>
    </TextField.Root>
  )
}

type NumberRangeFieldProps = {
  label: string
  minValue: string
  maxValue: string
  onMinInput: (next: string) => void
  onMaxInput: (next: string) => void
  tooltip?: TooltipKey
}

export const NumberRangeField = (props: NumberRangeFieldProps) => {
  const handleInput = (setter: (value: string) => void) => (value: string) => {
    const normalized = sanitizeNumberishInput(value)
    if (!isValidNumberishInput(normalized)) return
    setter(normalized)
  }

  return (
    <div class="grid gap-1.5">
      <div class={"grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-2"}>
        <div class={"min-w-0 flex items-center gap-2"}>
          <label class="text-xs font-semibold uppercase tracking-[0.12em] text-ink/75 dark:text-white/75">
            {props.label}
          </label>
          {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
        </div>
        <div class={"min-w-0 flex items-center gap-2"}>
          <input
            type="text"
            value={props.minValue}
            onInput={(event) => handleInput(props.onMinInput)(event.currentTarget.value)}
            onKeyDown={blurOnEnterOrEscape}
            autocapitalize="off"
            autocomplete="off"
            autocorrect="off"
            spellcheck={false}
            class={TEXT_INPUT_CLASS}
          />
          <span class="text-ink/50 dark:text-white/50">-</span>
          <input
            type="text"
            value={props.maxValue}
            onInput={(event) => handleInput(props.onMaxInput)(event.currentTarget.value)}
            onKeyDown={blurOnEnterOrEscape}
            autocapitalize="off"
            autocomplete="off"
            autocorrect="off"
            spellcheck={false}
            class={TEXT_INPUT_CLASS}
          />
        </div>
      </div>
    </div>
  )
}

export const NumberFieldWithUnit = <T extends string = string>(props: NumberFieldWithUnitProps<T>) => (
  <NumberField
    label={props.label}
    value={props.value}
    onInput={props.onInput}
    placeholder={props.placeholder}
    min={props.min}
    max={props.max}
    step={props.step}
    tooltip={props.tooltip}
    wide={props.wide}
    inlineAccessory={
      <div class="flex items-center gap-1">
        <span class="text-xs font-semibold uppercase tracking-[0.1em] text-ink/70 dark:text-white/70">/</span>
        <select
          value={props.unit}
          onChange={(event) => props.onUnitChange(event.currentTarget.value as T)}
          onKeyDown={blurOnEnterOrEscape}
          class={`w-[3.5rem] ${INPUT_BASE_CLASS} px-2 py-1.5 text-sm font-medium`}
        >
          <For each={props.units}>
            {(opt) => (
              <>
                <option hidden value={opt}>
                  {opt.substring(0, 1)}
                </option>
                <option value={opt}>{opt}</option>
              </>
            )}
          </For>
        </select>
      </div>
    }
  />
)

export const MetricField = (props: MetricFieldProps) => {
  const onChange = (next: string) => {
    const normalized = sanitizeNumberishInput(next)
    if (!isValidNumberishInput(normalized)) return
    props.onInput(normalized)
  }

  const rowClass = `grid grid-cols-[1fr_auto] px-2 py-1.5 font-mono text-md font-bold dark:text-white ${props.withBorder === false ? "" : "border-b border-ink/15 dark:border-white/15"}`

  return (
    <TextField.Root value={props.value} onChange={onChange} class="grid gap-0">
      <div class={rowClass}>
        <div class="min-w-0 flex items-center gap-2">
          <TextField.Label>{props.label}</TextField.Label>
          {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
        </div>
        <TextField.Input
          type="text"
          autocapitalize="off"
          autocomplete="off"
          autocorrect="off"
          spellcheck={false}
          value={props.value}
          onKeyDown={blurOnEnterOrEscape}
          class={`w-[10ch] min-w-[10ch] max-w-[12ch] ${INPUT_BASE_CLASS} px-2 py-0.5 text-right`}
        />
      </div>
    </TextField.Root>
  )
}

const zeroDecimalString = (digits: number) => {
  if (digits <= 0) return "0"
  return `0.${"0".repeat(digits)}`
}

const formatDecimalValue = (value: string, digits = 2) => {
  const normalized = sanitizeNumberishInput(value)
  const fallback = zeroDecimalString(digits)
  if (normalized === "") return fallback
  if (!isValidNumberishInput(normalized)) return fallback

  const parsed = Number(normalized)
  return formatFixed(parsed, digits, fallback)
}

export const DecimalField = (props: DecimalFieldProps) => {
  const [isFocused, setIsFocused] = createSignal(false)
  const [editingValue, setEditingValue] = createSignal("")
  const digits = () => props.digits ?? 2
  const fallback = () => zeroDecimalString(digits())

  const displayedValue = createMemo(() => {
    if (isFocused()) return editingValue()
    return formatDecimalValue(props.value, digits())
  })

  const onInput = (next: string) => {
    const normalized = sanitizeNumberishInput(next)
    if (!isValidNumberishInput(normalized)) return

    setEditingValue(normalized)
    props.onInput(normalized)
  }

  const onBlur = (next: string) => {
    const normalized = sanitizeNumberishInput(next)
    if (normalized === "") {
      props.onInput(fallback())
      setEditingValue(fallback())
      setIsFocused(false)
      return
    }

    if (!isValidNumberishInput(normalized)) {
      const normalizedFallback = formatDecimalValue(props.value, digits())
      setEditingValue(normalizedFallback)
      props.onInput(normalizedFallback)
      setIsFocused(false)
      return
    }

    const parsed = Number(normalized)
    const fixed = formatFixed(parsed, digits(), fallback())
    props.onInput(fixed)
    setEditingValue(fixed)
    setIsFocused(false)
  }

  return (
    <TextField.Root value={displayedValue()} class="grid gap-1.5">
      <div
        class={`grid items-center gap-2 ${
          props.wide
            ? "grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
            : "grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
        }`}
      >
        <div class={"min-w-0 flex items-center gap-2"}>
          <TextField.Label class="text-xs font-semibold uppercase tracking-[0.12em] text-ink/75 dark:text-white/75">
            {props.label}
          </TextField.Label>
          {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
        </div>
        <div class={"min-w-0"}>
          <div class={props.inlineAccessory ? "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1" : undefined}>
            <TextField.Input
              type="text"
              autocapitalize="off"
              autocomplete="off"
              autocorrect="off"
              spellcheck={false}
              value={displayedValue()}
              placeholder={props.placeholder}
              min={props.min}
              max={props.max}
              step={props.step}
              onInput={(event) => onInput(event.currentTarget.value)}
              onKeyDown={blurOnEnterOrEscape}
              onBlur={(event) => onBlur(event.currentTarget.value)}
              onFocus={() => {
                setEditingValue(sanitizeNumberishInput(props.value))
                setIsFocused(true)
              }}
              class={TEXT_INPUT_CLASS}
            />
            {props.inlineAccessory}
          </div>
        </div>
      </div>
    </TextField.Root>
  )
}

const isValidIntegerInput = (value: string) => {
  if (value === "") return true
  return /^[+-]?\d*$/.test(value)
}

export const IntegerField = (props: IntegerFieldProps) => {
  const onChange = (next: string) => {
    const normalized = sanitizeNumberishInput(next)
    if (!isValidIntegerInput(normalized)) return
    props.onInput(normalized)
  }

  const onBlur = (next: string) => {
    if (sanitizeNumberishInput(next) !== "") return
    props.onInput("0")
  }

  const isRightAligned = () => props.align === "right"

  return (
    <TextField.Root value={props.value} onChange={onChange} class="grid gap-1.5">
      <div
        class={`grid items-center ${
          props.compactLabel
            ? "grid-cols-[auto_minmax(0,1fr)] gap-1.5"
            : props.wide
              ? "grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2"
              : "grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
        }`}
      >
        <div class={"min-w-0 flex items-center gap-2"}>
          <TextField.Label class="text-xs font-semibold uppercase tracking-[0.12em] text-ink/75 dark:text-white/75">
            {props.label}
          </TextField.Label>
          {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
        </div>
        <div class={isRightAligned() ? "min-w-0 justify-self-end" : "min-w-0"}>
          <TextField.Input
            type="number"
            inputMode="numeric"
            autocapitalize="off"
            autocomplete="off"
            autocorrect="off"
            spellcheck={false}
            min={props.min}
            max={props.max}
            step={props.step}
            placeholder={props.placeholder}
            onMouseEnter={(event) => setHoverTitle(event.currentTarget, props.title)}
            onKeyDown={blurOnEnterOrEscape}
            onBlur={(event) => onBlur(event.currentTarget.value)}
            class={`${INPUT_BASE_CLASS} px-2.5 py-1.5 text-sm font-medium ${
              isRightAligned() ? "w-[4rem] min-w-[4rem]" : "w-full"
            }${props.dimmed ? " opacity-40" : ""}`}
          />
        </div>
      </div>
    </TextField.Root>
  )
}

export const TextInputField = (props: TextInputFieldProps) => {
  return (
    <TextField.Root value={props.value} onChange={props.onInput} class="grid gap-1.5">
      <div
        class={`grid items-center gap-2 ${
          props.wide
            ? "grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
            : "grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
        }`}
      >
        <div class={"min-w-0 flex items-center gap-2"}>
          <TextField.Label class="text-xs font-semibold uppercase tracking-[0.12em] text-ink/75 dark:text-white/75">
            {props.label}
          </TextField.Label>
          {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
        </div>
        <div class={"min-w-0"}>
          <TextField.Input
            type="text"
            autocapitalize="off"
            autocomplete="off"
            autocorrect="off"
            spellcheck={false}
            placeholder={props.placeholder}
            onKeyDown={blurOnEnterOrEscape}
            onFocus={props.onFocus}
            onBlur={(event) => props.onBlur?.(event.currentTarget.value)}
            class={TEXT_INPUT_CLASS}
          />
        </div>
      </div>
    </TextField.Root>
  )
}

const normalizePercentInput = (value: string) => {
  return sanitizeNumberishInput(value.replace(/%/g, ""))
}

const formatPercentValue = (value: string) => {
  const normalized = sanitizeNumberishInput(value)
  if (normalized === "") return "0%"
  if (!isValidNumberishInput(normalized)) return normalized

  const parsed = Number(normalized)
  return formatPercentFromRatio(parsed, undefined, "0%")
}

const toEditablePercentValue = (value: string) => {
  const normalized = sanitizeNumberishInput(value)
  if (normalized === "") return ""
  if (!isValidNumberishInput(normalized)) return ""

  const parsed = Number(normalized)
  if (!Number.isFinite(parsed)) return ""
  return (parsed * 100).toString()
}

export const PercentField = (props: PercentFieldProps) => {
  const [isFocused, setIsFocused] = createSignal(false)
  const [editingValue, setEditingValue] = createSignal("")

  const displayedValue = createMemo(() => {
    if (isFocused()) return editingValue()
    return formatPercentValue(props.value)
  })

  const onInput = (next: string) => {
    const normalized = normalizePercentInput(next)
    if (normalized === "") {
      setEditingValue("")
      props.onInput("")
      return
    }

    if (!isValidNumberishInput(normalized)) return

    setEditingValue(normalized)

    const parsed = Number(normalized)
    if (!Number.isFinite(parsed)) return
    props.onInput((parsed / 100).toString())
  }

  return (
    <TextField.Root value={displayedValue()} class="grid gap-1.5">
      <div
        class={`grid items-center gap-2 ${
          props.wide
            ? "grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
            : "grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
        }`}
      >
        <div class={"min-w-0 flex items-center gap-2"}>
          <TextField.Label class="text-xs font-semibold uppercase tracking-[0.12em] text-ink/75 dark:text-white/75">
            {props.label}
          </TextField.Label>
          {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
        </div>
        <div class={"min-w-0"}>
          <TextField.Input
            type="text"
            autocapitalize="off"
            autocomplete="off"
            autocorrect="off"
            spellcheck={false}
            value={displayedValue()}
            onInput={(event) => onInput(event.currentTarget.value)}
            onKeyDown={blurOnEnterOrEscape}
            onFocus={() => {
              setEditingValue(toEditablePercentValue(props.value))
              setIsFocused(true)
            }}
            onBlur={() => setIsFocused(false)}
            placeholder={props.placeholder}
            class={TEXT_INPUT_CLASS}
          />
        </div>
      </div>
    </TextField.Root>
  )
}

const normalizeMultiplierInput = (value: string) => {
  return sanitizeNumberishInput(value.replace(/^x/i, ""))
}

export const formatMultiplierValue = (value: string) => {
  const normalized = sanitizeNumberishInput(value)
  if (normalized === "") return "x0.00"
  if (!isValidNumberishInput(normalized)) return normalized

  try {
    return formatLargeNumberMultiplier(LargeNumber.parse(normalized))
  } catch {
    // Fall through to numeric formatter for transient inputs.
  }

  const parsed = Number(normalized)
  return formatMultiplier(parsed, 2, "x0.00")
}

const toEditableMultiplierValue = (value: string) => {
  const normalized = sanitizeNumberishInput(value)
  if (normalized === "") return ""
  if (!isValidNumberishInput(normalized)) return ""
  return normalized
}

export const MultiplierField = (props: MultiplierFieldProps) => {
  const [isFocused, setIsFocused] = createSignal(false)
  const [editingValue, setEditingValue] = createSignal("")

  const displayedValue = createMemo(() => {
    if (isFocused()) return editingValue()
    return formatMultiplierValue(props.value)
  })

  const onInput = (next: string) => {
    const normalized = normalizeMultiplierInput(next)
    if (normalized === "") {
      setEditingValue("")
      props.onInput("")
      return
    }

    if (!isValidNumberishInput(normalized)) return

    setEditingValue(normalized)
    props.onInput(normalized)
  }

  return (
    <TextField.Root value={displayedValue()} class="grid gap-1.5">
      <div
        class={`grid items-center gap-2 ${
          props.wide
            ? "grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
            : "grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
        }`}
      >
        <div class={"min-w-0 flex items-center gap-2"}>
          <TextField.Label class="text-xs font-semibold uppercase tracking-[0.12em] text-ink/75 dark:text-white/75">
            {props.label}
          </TextField.Label>
          {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
        </div>
        <div class={"min-w-0"}>
          <TextField.Input
            type="text"
            autocapitalize="off"
            autocomplete="off"
            autocorrect="off"
            spellcheck={false}
            value={displayedValue()}
            onInput={(event) => onInput(event.currentTarget.value)}
            onKeyDown={blurOnEnterOrEscape}
            onFocus={() => {
              setEditingValue(toEditableMultiplierValue(props.value))
              setIsFocused(true)
            }}
            onBlur={() => setIsFocused(false)}
            placeholder={props.placeholder}
            class={TEXT_INPUT_CLASS}
          />
        </div>
      </div>
    </TextField.Root>
  )
}

export const LabelField = (props: LabelFieldProps) => {
  return (
    <div class="grid gap-1.5">
      <div class={"grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-2"}>
        <div class={"min-w-0 flex items-center gap-2"}>
          <label class="text-xs font-semibold uppercase tracking-[0.12em] text-ink/75 dark:text-white/75">
            {props.label}
          </label>
          {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
        </div>
        <div class={"min-w-0"}>
          <p class="w-full bg-white px-2.5 py-1.5 text-sm font-medium text-ink dark:bg-[#1a2638] dark:text-white">
            {props.value}
          </p>
        </div>
      </div>
    </div>
  )
}

export const DisplayField = (props: DisplayFieldProps) => {
  return (
    <div class="grid gap-1.5">
      <div
        class={`grid items-center gap-2 ${
          props.wide
            ? "grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
            : "grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
        }`}
      >
        <div class={"min-w-0 flex items-center gap-2"}>
          <label class="text-xs font-semibold uppercase tracking-[0.12em] text-ink/75 dark:text-white/75">
            {props.label}
          </label>
          {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
        </div>
        <div class={"min-w-0"}>
          <p class="rounded-xl border border-transparent bg-white px-2.5 py-1.5 text-sm font-medium text-ink dark:bg-[#1a2638] dark:text-white">
            {props.value}
          </p>
        </div>
      </div>
    </div>
  )
}

type CheckboxFieldProps = {
  dimmed?: boolean
  title?: () => string | undefined
  label: JSX.Element
  checked: boolean
  onChange: (checked: boolean) => void
  tooltip?: TooltipKey
}

export const CheckboxField = (props: CheckboxFieldProps) => {
  return (
    <label
      onMouseEnter={(event) => setHoverTitle(event.currentTarget, props.title)}
      class={`flex min-h-[34px] cursor-pointer items-center justify-between gap-2${props.dimmed ? " opacity-40" : ""}`}
    >
      {/* Input must come first: a label activates its first labelable descendant, and the tooltip trigger is a button. */}
      <input
        type="checkbox"
        checked={props.checked}
        onChange={(event) => props.onChange(event.currentTarget.checked)}
        onKeyDown={blurOnEnterOrEscape}
        class="peer sr-only"
      />
      <div class="min-w-0 flex items-center gap-2">
        <span class="text-xs font-semibold uppercase tracking-[0.12em] text-ink/75 dark:text-white/75">
          {props.label}
        </span>
        {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
      </div>
      <span class="relative h-5 w-9 shrink-0 rounded-full bg-ink/25 transition after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition-transform after:content-[''] peer-checked:bg-accent peer-checked:after:translate-x-4 peer-focus-visible:ring peer-focus-visible:ring-brand/40 dark:bg-white/25" />
    </label>
  )
}

type SelectOption = {
  value: string
  label: string
}

type SelectFieldProps = {
  label: string
  value: string
  onChange: (next: string) => void
  options: SelectOption[]
  renderOption?: (option: SelectOption) => JSX.Element
  tooltip?: TooltipKey
  wide?: boolean
}

export const SelectField = (props: SelectFieldProps) => {
  const id = createUniqueId()
  const labelId = `${id}-label`

  return (
    <div class="grid gap-1.5">
      <div
        class={`grid items-center gap-2 ${
          props.wide
            ? "grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
            : "grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
        }`}
      >
        <div class={"min-w-0 flex items-center gap-2"}>
          <label
            id={labelId}
            for={id}
            class="text-xs font-semibold uppercase tracking-[0.12em] text-ink/75 dark:text-white/75"
          >
            {props.label}
          </label>
          {props.tooltip ? <Tooltip content={props.tooltip} /> : null}
        </div>
        <div class={"min-w-0"}>
          {props.renderOption ? (
            <Select.Root<SelectOption>
              options={props.options}
              optionValue="value"
              optionTextValue="label"
              value={props.options.find((option) => option.value === props.value) ?? null}
              onChange={(option) => option && props.onChange(option.value)}
              disallowEmptySelection
              sameWidth
              itemComponent={(itemProps) => (
                <Select.Item
                  item={itemProps.item}
                  class="cursor-default rounded px-2.5 py-1.5 outline-none data-[highlighted]:bg-mist data-[selected]:font-semibold dark:data-[highlighted]:bg-white/15"
                >
                  <Select.ItemLabel class="flex items-center gap-2">
                    {props.renderOption?.(itemProps.item.rawValue)}
                  </Select.ItemLabel>
                </Select.Item>
              )}
            >
              <Select.Trigger
                id={id}
                aria-labelledby={labelId}
                class={`${TEXT_INPUT_CLASS} flex items-center justify-between gap-2 text-left`}
              >
                <Select.Value<SelectOption> class="flex items-center gap-2">
                  {(state) => props.renderOption?.(state.selectedOption())}
                </Select.Value>
                <Select.Icon class="transition-transform duration-150 data-[expanded]:rotate-180">
                  <ChevronDown size={16} aria-hidden="true" />
                </Select.Icon>
              </Select.Trigger>
              <Select.Portal>
                <Select.Content class="z-50 origin-top animate-popup-out rounded border border-ink/20 bg-white text-sm text-ink shadow-lg data-[expanded]:animate-popup-in dark:border-white/15 dark:bg-[#253a56] dark:text-white">
                  <Select.Listbox class="max-h-64 overflow-y-auto p-1" />
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          ) : (
            <select
              id={id}
              value={props.value}
              onChange={(event) => props.onChange(event.currentTarget.value)}
              onKeyDown={blurOnEnterOrEscape}
              class={TEXT_INPUT_CLASS}
            >
              {props.options.map((option) => (
                <option value={option.value}>{option.label}</option>
              ))}
            </select>
          )}
        </div>
      </div>
    </div>
  )
}
