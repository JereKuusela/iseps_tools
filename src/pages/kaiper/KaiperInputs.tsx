import { For } from "solid-js"
import { InfoCard, MetricRow } from "../../components/layout/contentBlocks"
import { DataTable, GRID_CELL_BORDER_CLASS, TableHead } from "../../components/layout/dataTable"
import { CheckboxField, DecimalField, IntegerField, NumberField } from "../../components/ui/formControls"
import { GRID_LABEL_CELL_CLASS, GRID_VALUE_CELL_CLASS, GridTextInput } from "../../components/ui/GridCellInputs"
import { INPUT_BASE_CLASS } from "../../components/ui/inputStyles"
import { LevelSelectField } from "../../components/ui/LevelSelectField"
import { ResourceLabel } from "../../components/ui/ResourceLabel"
import { SummaryInputModal } from "../../components/ui/SummaryInputModal"
import { fromLog10 } from "../../lib/eta"
import { formatFixed, formatLargeNumber } from "../../lib/numberFormat"
import { parseNumberish } from "../../lib/parseNumber"
import { PARTICLE_ORDER } from "../../lib/particles"
import { capitalize } from "../../lib/textFormat"
import { PARTICLE_GAIN_UNITS, type ParticleGainUnit } from "../../shared/particleInputs"
import { DCM_LEVEL_OPTIONS, RESEARCH_LEVEL_OPTIONS } from "./kaiperData"
import { KaiperImport } from "./KaiperImport"
import { useKaiperContext } from "./kaiperContext"

const RESOURCES = ["kappa", "cash", ...PARTICLE_ORDER.filter((particle) => particle !== "kappa")] as const

const REDUCER_ROWS = [
  { key: "amps", label: "Amplifier" },
  { key: "podAndDc", label: "Pod + DC" },
  { key: "sequencing", label: "Sequencing" },
] as const

const formatDivisor = (log10: number) => (log10 > 0 ? `/${formatLargeNumber(fromLog10(log10), 2)}` : "/1")

const ROW_HEAD_CLASS = `${GRID_LABEL_CELL_CLASS} bg-white text-left font-semibold text-ink dark:bg-[#22344d] dark:text-white`

export const KaiperInputs = () => {
  const kaiper = useKaiperContext()

  const handleTotalExponentInput = (next: string) => {
    const total = Math.max(0, parseNumberish(next))
    const manual = Math.max(0, total - parseNumberish(kaiper.baseExponent()) - kaiper.autoExponent())
    kaiper.setExtraExponent(formatFixed(manual, 3, "0.000"))
  }

  return (
    <>
      <InfoCard>
        <div class="grid gap-1">
          <IntegerField label="Current SE" value={kaiper.se()} onInput={kaiper.setSe} min={0} step={1} />

          <SummaryInputModal
            label="Exponent"
            value={formatFixed(kaiper.totalExponent(), 3, "0.000")}
            onInput={handleTotalExponentInput}
          >
            <div class="space-y-2">
              <NumberField label="Base" value={kaiper.baseExponent()} onInput={kaiper.setBaseExponent} />
              <DecimalField
                label="Manual"
                value={kaiper.extraExponent()}
                onInput={kaiper.setExtraExponent}
                digits={3}
                min={0}
                step={0.001}
              />
              <LevelSelectField
                label="DCM level"
                value={kaiper.dcmLevel()}
                onChange={kaiper.setDcmLevel}
                options={DCM_LEVEL_OPTIONS}
              />
              <LevelSelectField
                label="Research level"
                value={kaiper.researchLevel()}
                onChange={kaiper.setResearchLevel}
                options={RESEARCH_LEVEL_OPTIONS}
              />
              <CheckboxField
                label="Meltdown bundle"
                checked={kaiper.meltdownBundle()}
                onChange={kaiper.setMeltdownBundle}
              />
              <div class="rounded border border-ink/20 bg-white dark:border-white/15 dark:bg-[#253a56]">
                <MetricRow label="Auto" value={formatFixed(kaiper.autoExponent(), 3, "0.000")} withBorder={false} />
              </div>
            </div>
          </SummaryInputModal>

          <SummaryInputModal label="Cost reductions" value={formatDivisor(kaiper.reducerLog10s().amps)}>
            <div class="space-y-2">
              <LevelSelectField
                label="DCM level"
                value={kaiper.dcmLevel()}
                onChange={kaiper.setDcmLevel}
                options={DCM_LEVEL_OPTIONS}
              />
              <For each={Object.entries(kaiper.qaSignals)}>
                {([id, [level, setLevel]]) => (
                  <IntegerField label={`QA ${id}`} value={level()} onInput={setLevel} min={0} step={1} />
                )}
              </For>
              <CheckboxField
                label="Sequencing bundle"
                checked={kaiper.sequencingBundle()}
                onChange={kaiper.setSequencingBundle}
              />
              <div class="rounded border border-ink/20 bg-white dark:border-white/15 dark:bg-[#253a56]">
                <For each={REDUCER_ROWS}>
                  {(row, index) => (
                    <MetricRow
                      label={row.label}
                      value={formatDivisor(kaiper.reducerLog10s()[row.key])}
                      withBorder={index() !== REDUCER_ROWS.length - 1}
                    />
                  )}
                </For>
              </div>
            </div>
          </SummaryInputModal>
        </div>
      </InfoCard>
    </>
  )
}

export const KaiperParticles = () => {
  const kaiper = useKaiperContext()

  const inputsOf = (resource: (typeof RESOURCES)[number]) =>
    resource === "cash" ? kaiper.cash : kaiper.particleInputs[resource]

  const resourceLabel = (resource: (typeof RESOURCES)[number]) => (
    <ResourceLabel resource={resource}>{capitalize(resource)}</ResourceLabel>
  )

  const cell = (resource: (typeof RESOURCES)[number], field: "gain" | "current") => (
    <td class={GRID_VALUE_CELL_CLASS}>
      <GridTextInput
        value={inputsOf(resource)[field]()}
        onInput={field === "gain" ? inputsOf(resource).setGain : inputsOf(resource).setCurrent}
        placeholder="0"
      />
    </td>
  )

  return (
    <InfoCard
      title="Particles"
      alwaysClosable
      headerActions={<KaiperImport />}
      closedHint="Import a resource list screenshot (or paste one) to fill these in."
    >
      <label class="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink/75 dark:text-white/75">
        Gain per
        <select
          value={kaiper.kappa.unit()}
          onChange={(event) => kaiper.kappa.setUnit(event.currentTarget.value as ParticleGainUnit)}
          class={`${INPUT_BASE_CLASS} px-2 py-1 text-sm font-medium normal-case tracking-normal`}
        >
          <For each={PARTICLE_GAIN_UNITS}>{(unit) => <option value={unit}>{unit}</option>}</For>
        </select>
      </label>

      <div class="overflow-x-auto lg:hidden">
        <DataTable>
          <TableHead tight>
            <tr>
              <th class={`${GRID_LABEL_CELL_CLASS} bg-mist/80 dark:bg-[#1a2a3f]`}>Resource</th>
              <th class={`${GRID_CELL_BORDER_CLASS} px-1 py-1.5 text-center`}>Gain</th>
              <th class={`${GRID_CELL_BORDER_CLASS} px-1 py-1.5 text-center`}>Current</th>
            </tr>
          </TableHead>
          <tbody>
            <For each={RESOURCES}>
              {(resource) => (
                <tr>
                  <th scope="row" class={ROW_HEAD_CLASS}>
                    {resourceLabel(resource)}
                  </th>
                  {cell(resource, "gain")}
                  {cell(resource, "current")}
                </tr>
              )}
            </For>
          </tbody>
        </DataTable>
      </div>

      <div class="hidden overflow-x-auto lg:block">
        <DataTable>
          <TableHead tight>
            <tr>
              <th class={`${GRID_LABEL_CELL_CLASS} bg-mist/80 dark:bg-[#1a2a3f]`} />
              <For each={RESOURCES}>
                {(resource) => (
                  <th class={`${GRID_CELL_BORDER_CLASS} px-1 py-1.5 text-center`}>{resourceLabel(resource)}</th>
                )}
              </For>
            </tr>
          </TableHead>
          <tbody>
            <tr>
              <th scope="row" class={ROW_HEAD_CLASS}>
                Gain
              </th>
              <For each={RESOURCES}>{(resource) => cell(resource, "gain")}</For>
            </tr>
            <tr>
              <th scope="row" class={ROW_HEAD_CLASS}>
                Current
              </th>
              <For each={RESOURCES}>{(resource) => cell(resource, "current")}</For>
            </tr>
          </tbody>
        </DataTable>
      </div>
    </InfoCard>
  )
}
