# Data schema

Explains what each field is.

## cycles.json

Rules for calculating ZAT cycle cost.

- `cycle`: The cycle number where this rule become active.
- `mult`: Additional multiplier applies to exponent.

Base cost is 1, so level 1 costs 1e5, level 2 costs 1e10, level 3 costs 1e20 and so on.

## talents.json

Talent guide definitions.

- `grid`: Per side (`PP`, `IC`), 6 rows x 3 columns of talent ids (`null` for empty cells).
- `talents`: `id`, `side`, `row`, `col`, `name`, `max` level and `tooltip` (name and effect).
- `connections`: Linked talent pairs, used for drawing lines.
- `pathByLp`: Non-zero talent levels for each total LP from 0 to 47 (fixed path).
- `base`: Levels at 48 LP. Used as the minimum from 48 LP; PP1-1 and PP2-1 are replaced by SE extras.
- `extrasBySe`: Per-SE changes to the extra target levels for PP1-1, PP2-1, PP3-1, IC2-2, IC2-3 and IC3-3 (used from 48 LP). The target at an SE is the sum of all `add` values up to it.
  - `se`: SE number.
  - `add`: Talent token or list of tokens. `"PP1-1"` adds 1 level, `"3 PP1-1"` adds 3 (amount can be negative).
- `lpTargets`: Minimum levels for a talent once total LP reaches `lp` (`lp`, `id`, `level`). Applied on top of the SE extras.
- `lpNotes`: Notes shown for a total LP range (`from`, optional `to`, `text`).

## credits.json

Entries for the Credits tab.

- `name`: Credit group or person name.
- `credits`: List of credit lines to display under the name.

## factory_production_items.json

Product catalog used by the Factory Production planner.

- `id`: Stable product identifier.
- `name`: Product display name.
- `category`: Product category (`household`, `electronics`, `industrial`, `consumables`).
- `baseSellPrice`: Base sell price before additive base and multipliers.
- `costs`: Resource cost map per item.
  - `orange`: SynthRubber cost per unit.
  - `blue`: Gravium cost per unit.
  - `green`: Fluxstone cost per unit.
  - `purple`: Nanofoam cost per unit.
  - `gray`: Netherstar cost per unit.

Rarity is derived from the number of ingredient types with positive costs: 1 = Common (1x), 2 = Uncommon (1.5x), 3 = Rare (2x), 4 = Exotic (2.5x), 5 = Legendary (assumed 3x). This sell value multiplier is applied after additive base bonuses, along with global and category multipliers.

## cruise.json

Cruise node definitions used by the Cruise optimizer.

- `id`: Stable node identifier.
- `label`: Display name for the node.
- `maxLevel`: Maximum level the node can reach.
- `minFillsDone`: Optional minimum fills/prestiges completed before the node unlocks.
- `minCruiseLevel`: Optional minimum cruise level required before the node unlocks.

## cruise_levels.json

Cruise level bonuses used by Cruise prestige echo calculations.

- `level`: Cruise level where this bonus becomes active.
- `echoTriggerCount`: Optional additive base echo trigger count at and above this level.
- `echoMultiplier`: Optional additive base echo multiplier at and above this level.

## juno_exponent.json

Rules for calculating Juno exponent.

- `type`: The type of source.
  - `qa`: Quantum addon.
  - `se`: SE item.
  - `player`: Player level.
  - `research`: Research level.
  - `dcm`: DC milestone.
  - `crystal`: Crystal shop.
- `level`: The level where this exponent becomes active.
- `exp`: The exponent value.

## juno_premium.json

Available premium purchases that affect Juno output.

- `name`: Name of the purchase.
- `min`: Minimum input value.
- `max`: Maximum input value.
- `value`: Value of each level.
- `mode`: How the total value is calculated.
  - `add`: Total value is `level * value`.
  - `mul`: Total value is `value ^ level`.

Tokens are special case, with the mode changing after 1000 tokens.

## premium.json

Rules and base values for Premium tab calculations.

- `crystalToken`: Data for Crystal and Token calculations.
  - `dailyRewards`: Daily rewards included by optional checkbox.
    - `tokens`: Base daily token rewards before modifiers.
    - `crystals`: Base daily crystal rewards.
  - `seDailyTokenMultipliers`: Token multiplier by selected SE item.
    - `se`: SE item value.
    - `mult`: Multiplier applied to daily reward tokens.
  - `methods`: Premium methods shown in output table.
    - `id`: Stable method identifier.
    - `name`: Display name.
    - `seconds`: Base interval in seconds.
    - `tokens`: Base token output per interval.
    - `crystals`: Base crystal output per interval.
    - `tokenBooster`: Whether token booster affects this method.
    - `chestEnhancer`: Whether module #17 affects this method.
    - `luckyLeafClover`: Whether lucky leaf clover affects this method.
    - `tokenUpgradePerLevel`: Optional additive token bonus per level.
    - `crystalUpgradePerLevel`: Optional additive crystal bonus per level.
    - `durationTokenPerLevel`: Optional BB-Bot additive token bonus per duration level.
    - `tokenUpgradeUnlockLevel`: Optional BB-Bot duration level required before token upgrade applies.
- `haulerMine`: Data for Hauler Mine calculations.
  - `layerHours`: Duration of one completed layer.
  - `layers`: Per-layer base and optional rewards.
    - `layer`: Layer index.
    - `rareDirt`: Base rare dirt reward.
    - `tokens`: Optional token reward.
    - `crystals`: Optional crystal reward.
    - `exoticDirt`: Optional exotic dirt reward.
    - `rareDirtBonus`: Optional extra rare dirt reward.
    - `tokenToggle`: Optional toggle key required to apply token reward.
    - `crystalToggle`: Optional toggle key required to apply crystal reward.
    - `exoticToggle`: Optional toggle key required to apply exotic dirt reward.
    - `rareBonusToggle`: Optional toggle key required to apply rare dirt bonus.

## sc.json

Rules for calculating SC tool values.

- `replicators`: Replicator formulas and thresholds.
  - `dc`: Rules for DC replicator boost.
    - `unlockMinutes`: Minutes in SE required before polynomial boost is active.
    - `rules`: Per-SE polynomial coefficients.
      - `se`: SE level where this rule becomes active.
      - `base`: Base multiplier value.
      - `linear`: Linear coefficient applied to minutes in SE.
      - `quadratic`: Quadratic coefficient applied to minutes in SE squared.
  - `se`: Rules for SC replicator boost.
    - `stepMinutes`: Minute step used when counting boost increments.
    - `rules`: Per-SE step and cap values.
      - `se`: SE level where this rule becomes active.
      - `perStep`: Boost increment per `stepMinutes` block.
      - `cap`: Maximum SC replicator multiplier.
- `dailyBoost`: Daily multiplicative boost by SE.
  - `se`: SE level where this rule becomes active.
  - `dailyMultiplier`: Daily multiplicative factor for projected values.
- `batteryGoalMultipliers`: Extra DC multipliers applied to battery goals.
  - `se`: SE level where this multiplier becomes active.
  - `mult`: Multiplier applied cumulatively at and above this SE.

## token_upgrade_definitions.json

Upgrade definitions for the Token calculator.

- `upgrades`: List of token upgrade tracks.
  - `id`: Stable upgrade identifier.
  - `label`: Display name.
  - `group`: Upgrade group (`output`, `supplies`, `bbbot`, `special`).
  - `resource`: Optional resource key used for target-weight mapping.
  - `maxLevel`: Maximum level.
  - `baseline`: Optional baseline for additive tracks (such as BB-Bot percentage baselines).
  - `requires`: Optional prerequisite rule.
    - `se`: Optional minimum SE needed for unlock.
    - `id`: Optional required upgrade ID.
    - `minLevel`: Minimum level needed for the required upgrade.
  - `costAnchors`: Piecewise linear cost anchors.
    - `level`: Anchor level.
    - `cost`: Cost at this anchor level.
    - `step`: Per-level linear increment from this level until next anchor.

## token_upgrade_levels.csv

Precomputed per-level values for Token recommendations.

- `upgradeId`: Upgrade identifier matching `token_upgrade_definitions.json`.
- `level`: Upgrade level represented by this row.
- `cost`: Cost for buying this level, stored with 2 decimals.
- `accumulatedCost`: Total cost of buying all levels up to and including this one.
- `value`: Recommendation score scaled by `100000000`. Regular upgrades use the Balanced score, averaging immediate and long-term estimates where applicable. Special scores are based on reward per active hour per token and rounded to whole numbers.

This file is generated from definitions by `scripts/generateTokenUpgradeCsv.mjs`.

## token_resource_targets.csv

Resource output target weights used to bias recommendations by progression stage.

- Columns: Resource-specific target weights in this fixed order:
  - `cash`, `alpha`, `beta`, `ceti`, `delta`, `epsilon`, `fenix`, `gamma`, `helion`, `ixion`, `juno`, `kappa`
- Row order maps to fixed output breakpoints:
  - Alpha: 350, 1100, 1150, 1200, 1250, 1300, 1350, 1400, 1500, 1600, 1700, 1800
  - After Alpha is maxed, rows follow Kappa: 1300, 1400, 1500, 1600, 1700, 1800
- Rows after the 1400 Alpha stage are extrapolated. From Kappa 1100 onward, other particles are set so that 1% Kappa costs about 10× the tokens of 1% particle output at Kappa 1150, dropping linearly to 8× at Kappa 1800 (Delta +30, Gamma +50, Ixion +15 levels).

## techs.json

Rules for calculating tech cost and tech value.

- `id`: Tech number. Used as reference and name as well.
- `initCost`: Initial cost of the tech.
- `costCurve`: Array of cost multipliers.
  - `level`: Tech level where this multiplier become active.
  - `mult`: Multiplier applies to tech cost.
- `maxLevel`: Maximum level of the tech. Default is 999 if not specified.
- `dcBoost`: Fixed tech value for DC mode.
- `junoBase`: Base tech value for Juno mode.
- `extraJunoBase`: Extra multiplier for Juno mode.
- `extraJunoExp`: Exponent for the extra multiplier.
- `seMultiplier`: Multiplier to the SE effect.
- `seAdditive`: Addition to the SE effect.

## tech_costs.csv

Precomputed per-level tech costs, used to avoid recalculating the `costCurve` growth loop at runtime.

- `id`: Tech identifier matching `techs.json`.
- `level`: Tech level represented by this row.
- `cost`: Cost for buying this level, stored as `mantissa e exponent` (parseable by `LargeNumber.parse`).

This file is generated from `techs.json` by `scripts/generateTechCostCsv.mjs`. It is loaded asynchronously
(via `src/shared/techCostData.ts`) and `calculateNextThreeTechCosts` in `src/shared/zatCalculator.ts` falls back to
recomputing costs from `techs.json` until the precomputed data has finished loading.

## techs_se_effect.json

Rules for calculating SE effect on tech value for Juno mode.

For mul, sheet had `LOG(1 + X*0.000776)` where X depends on SE level.
For div, sheet had `LOG(1.3^X)` where X depends on SE level.

- `se`: SE value where this rule is active.
- `kind`: Which part the rule affects.
  - `mul`: Sets the multiplier.
  - `div`: Sets the divider.

## zat_nodes.json

Rules for calculating ZAT node boost. Also used to draw the tree.

- `id`: Node number. Used as reference and name as well.
- `name`: Name of the node.
- `maxLv`: Maximum level of the node. Default is 1 if not specified.
- `cost`: Cost of the node. Default is 1 if not specified.
- `shareMul`: Multiplier for share value. Default is 0 if not specified.
- `junoMul`: Multiplier for Juno value. Default is 0 if not specified.
- `dcMul`: Multiplier for DC value. Default is 1 if not specified.
- `sqrt`: Whether the node uses square root for juno multiplier. Default is false if not specified.
- `x`: X position of the node.
- `y`: Y position of the node.
- `req`: Required node ID to unlock this node.

## zat_guides.json

Entries for the ZAT guide.

- `cycle`: Amount of cycles.
- `run`: The type of run.
- `title`: Optional guide title shown when there are multiple guides for the same cycle and run.
- `nodes`: Array of nodes.
- `note`: Optional note.

## crystal_upgrades.json

All crystal shop upgrades. The id doubles as the storage key suffix (`crystal.<id>`); every upgrade is stored as a numeric level (one-timers are 0 or 1).

- `id`: `<group>.<name>`.
- `name`: Display name.
- `group`: `output`, `cost`, `special` or `oneTimer`.
- `particle`: Optional. Puts the upgrade in that particle's row of the input table (outputs, costs and single-particle bundles only).
- `baseCost`: Crystals per level. `null` when unknown.
- `costStep`: Optional. Extra crystals added per owned level. Default is 0.
- `costs`: Optional. Explicit crystals per level (first entry is level 1); overrides `baseCost` and `costStep`.
- `maxLevel`: Optional. Maximum level. Default is 1.
- `requires`: Optional.
  - `particle`: Unlocked particle needed (locks the upgrade).
  - `se`: SE needed (locks the upgrade).
  - `playerLevel`: Player level needed (locks the upgrade).
  - `upgrades`: `{ id, level }` prerequisites. `level` defaults to 1, and a plain id string is shorthand for level 1. Not a lock; the guide buys these first.

## crystal_guide.json

Ordered list of guide entries. Eligible entries are kept in file order. The first entry with an unmet, unlocked target is the current step.

When no current target is actionable, the calculator scans future entries in file order, ignoring their minimum SE and player thresholds. Completed and blocked entries do not stop the search. Actual upgrade unlock requirements and maximum SE/player bounds remain enforced. Recommendation previews continue through future entries in the same way; blocked targets remain saving goals. Future entries do not produce completion notes before their thresholds are met.

- `id`: Optional step label. When omitted, an internal id is generated from the entry's position to preserve purchase boundaries.
- `se`: Optional inclusive minimum SE. The legacy name `minSe` is also accepted.
- `maxSe`: Optional inclusive maximum SE, retained for bounded tier plans.
- `player`: Optional inclusive minimum player level. The legacy name `minPlayer` is also accepted.
- `particle`: Optional minimum unlocked particle (such as `kappa`). Like `se` and `player`, it is ignored when scanning future entries.
- `maxPlayer`: Optional inclusive maximum player level. Expired entries contribute no purchases, saving goals, or completion notes.
- `doneNote`: Optional text shown once every target of the step is met.
- `totalOutputLevels`: Optional total level target across upgrades in the `output` group. Requires an Output target in `add`; the first such target supplies any shortfall while retaining its own minimum level. Recalculated during recommendation simulation.
- `add`: A single string such as `"output.alpha 50"` or an ordered array of such strings, added to the end of the existing target list when the step is active. An id without a level, such as `"special.bulkGp"`, means max level. Complete each unlocked target before advancing to the next; locked targets are skipped. Bulk Extractions, Bulk Researches and Bulk DC Milestones (ERM) are balanced by listing them round-robin in 5-level targets. Purchases remain separate across step boundaries, even for the same upgrade. Legacy `[upgradeId, level]` entries are also accepted.
