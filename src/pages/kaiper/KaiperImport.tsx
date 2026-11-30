import * as Dialog from "@kobalte/core/dialog"
import { Show, batch, createMemo, createSignal } from "solid-js"
import { ActionButton } from "../../components/ui/ActionButton"
import { ImportImageButton } from "../../components/ui/ImportImageButton"
import { PARTICLE_ORDER } from "../../lib/particles"
import { readResourceList, type ResourceRow } from "../../lib/screenshotImport/resourceList"
import { loadImageData } from "../../lib/screenshotImport/scan"
import type { ParticleGainUnit } from "../../shared/particleInputs"
import { useKaiperContext } from "./kaiperContext"

const OPTIONS = [
  { label: "All", hint: "Levels affordable with the current amounts", seconds: undefined },
  { label: "5 min", hint: "Levels affordable with 5 minutes of gain", seconds: 300 },
  { label: "1 hour", hint: "Levels affordable with 1 hour of gain", seconds: 3600 },
] as const

const isComplete = (
  row: ResourceRow | undefined,
): row is ResourceRow & Required<Pick<ResourceRow, "amount" | "gain" | "unit">> =>
  !!row?.amount && !!row.gain && !!row.unit

export const KaiperImport = () => {
  const kaiper = useKaiperContext()
  const [open, setOpen] = createSignal(false)

  const plans = createMemo(() => (open() ? OPTIONS.map((option) => kaiper.planPurchases(option.seconds)) : []))

  const importScreenshot = async (file: Blob) => {
    const [cashRow, ...rest] = readResourceList(await loadImageData(file))
    const particleRows = rest.filter((row) => !row.isGp)
    if (!isComplete(cashRow) || !particleRows.length)
      return "No resource list found. Use a screenshot of the resource list."

    batch(() => {
      kaiper.cash.setCurrent(cashRow.amount)
      kaiper.cash.setGain(cashRow.gain)
      kaiper.cash.setUnit(cashRow.unit as ParticleGainUnit)
      particleRows.slice(0, PARTICLE_ORDER.length).forEach((row, index) => {
        if (!isComplete(row)) return
        const inputs = kaiper.particleInputs[PARTICLE_ORDER[index]]
        inputs.setCurrent(row.amount)
        inputs.setGain(row.gain)
        inputs.setUnit(row.unit as ParticleGainUnit)
      })
    })
    setOpen(true)
    return `Imported ${particleRows.length + 1} resources`
  }

  const buy = (index: number) => {
    kaiper.applyPurchases(plans()[index])
    setOpen(false)
  }

  return (
    <>
      <ImportImageButton label="Import resource list screenshot" onImport={importScreenshot} />
      <Dialog.Root open={open()} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay class="fixed inset-0 z-[60] bg-black/50" />
          <Dialog.Content class="fixed left-1/2 top-1/2 z-[60] w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-ink/20 bg-white p-4 text-ink shadow-2xl dark:border-white/20 dark:bg-[#182538] dark:text-white">
            <Dialog.Title class="text-lg font-bold">Upgrades to purchase</Dialog.Title>
            <Dialog.Description class="mt-1 text-xs text-ink/70 dark:text-white/70">
              Raises each upgrade to the highest level its budget covers. Nothing is spent; resource amounts stay as
              imported.
            </Dialog.Description>
            <div class="mt-3 grid gap-2">
              {OPTIONS.map((option, index) => (
                <ActionButton
                  size="sm"
                  class="flex items-center justify-between gap-3 normal-case tracking-normal"
                  title={option.hint}
                  disabled={!plans()[index]?.total}
                  onClick={() => buy(index)}
                >
                  <span>{option.label}</span>
                  <span class="font-normal">
                    <Show when={plans()[index]} fallback="-">
                      {(plan) => `${plan().total}${plan().capped ? "+" : ""} upgrade${plan().total === 1 ? "" : "s"}`}
                    </Show>
                  </span>
                </ActionButton>
              ))}
              <ActionButton size="sm" onClick={() => setOpen(false)}>
                Skip
              </ActionButton>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
