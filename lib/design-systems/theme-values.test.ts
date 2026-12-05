import assert from "node:assert/strict"
import { test } from "node:test"

import { emptyEntryTuning, themeValueProblem, type EntryTuningFile, type SystemFile } from "./schema.ts"
import {
  durationOptions,
  flowOptions,
  knobDeclarationProblems,
  knobValueProblem,
  lengthPx,
  migrateEntry,
  migrateSystem,
  nearestDuration,
  nearestRadius,
  radiusOptions,
} from "./theme-values.ts"

const systemWith = (theme: Record<string, string>): SystemFile => ({
  version: 1,
  id: "test",
  name: "Test",
  origin: { kind: "stock" },
  tokens: { light: {}, dark: {}, theme: theme as SystemFile["tokens"]["theme"] },
  palette: { scales: [] },
})

test("every radius option gives whole pixels at every shadcn radius step", () => {
  const factors = [0.6, 0.8, 1, 1.4, 1.8, 2.2, 2.6]
  for (const option of radiusOptions)
    for (const factor of factors) {
      const px = lengthPx(option.value) * factor
      assert.ok(Math.abs(px - Math.round(px)) < 1e-9, `${option.value} × ${factor} = ${px}px`)
    }
})

test("every flow option is a step on the 4px grid", () => {
  for (const option of flowOptions) assert.equal(lengthPx(option.value) % 4, 0, option.value)
})

test("claude theme v1 drops spacing and type, and its radius snaps to 5px", () => {
  const migrated = migrateSystem(
    systemWith({ "--leading-body": "1.5", "--radius": "0.45rem", "--spacing": "0.2578rem", "--text-sm": "0.9375rem" })
  )
  assert.deepEqual(migrated.tokens.theme, { "--radius": "0.3125rem" })
})

test("jade drops spacing, and its radius snaps to stock, which isn't stored", () => {
  const migrated = migrateSystem(systemWith({ "--radius": "0.65rem", "--spacing": "0.2656rem" }))
  assert.deepEqual(migrated.tokens.theme, {})
})

test("old em flows and off-step durations snap to the nearest step", () => {
  const migrated = migrateSystem(
    systemWith({ "--spacing-flow": "1.5em", "--default-transition-duration": "180ms", "--font-sans": "inter" })
  )
  assert.deepEqual(migrated.tokens.theme, {
    "--spacing-flow": "1.5rem",
    "--default-transition-duration": "200ms",
    "--font-sans": "inter",
  })
})

test("entries keep only scoped motion, snapped to a duration step", () => {
  const tuning: EntryTuningFile = {
    ...emptyEntryTuning("review-deck"),
    tokens: {
      light: {},
      dark: {},
      theme: { "--radius": "1rem", "--spacing": "0.3rem", "--default-transition-duration": "0.33s" } as EntryTuningFile["tokens"]["theme"],
    },
  }
  assert.deepEqual(migrateEntry(tuning).tokens.theme, { "--default-transition-duration": "300ms" })
})

test("nearest helpers measure px, rem and seconds", () => {
  assert.equal(nearestRadius("16px"), "0.9375rem")
  assert.equal(nearestRadius("not a length"), null)
  assert.equal(nearestDuration("0.08s"), "75ms")
})

test("validation accepts only the allowed values", () => {
  for (const option of radiusOptions) assert.equal(themeValueProblem("--radius", option.value), null)
  for (const option of flowOptions) assert.equal(themeValueProblem("--spacing-flow", option.value), null)
  for (const option of durationOptions) assert.equal(themeValueProblem("--default-transition-duration", option.value), null)
  assert.match(themeValueProblem("--radius", "0.45rem") ?? "", /whole pixel/)
  assert.match(themeValueProblem("--spacing-flow", "1.25em") ?? "", /spacing step/)
  assert.match(themeValueProblem("--default-transition-duration", "170ms") ?? "", /duration step/)
  assert.match(themeValueProblem("--spacing", "0.25rem") ?? "", /isn't a theme variable/)
  assert.match(themeValueProblem("--text-sm", "0.875rem") ?? "", /isn't a theme variable/)
})

test("duration knobs stay on duration steps and distance knobs on the 4px grid", () => {
  const duration = { key: "ms", label: "ms", kind: "duration", default: 200, min: 75, max: 500 } as const
  const distance = { key: "px", label: "px", kind: "distance", default: 112, min: 40, max: 240, step: 4 } as const
  assert.deepEqual(knobDeclarationProblems(duration), [])
  assert.deepEqual(knobDeclarationProblems(distance), [])
  assert.match(knobDeclarationProblems({ ...duration, default: 180 }).join(), /duration step/)
  assert.match(knobDeclarationProblems({ ...duration, step: 10 }).join(), /can't set step/)
  assert.match(knobDeclarationProblems({ ...distance, default: 110, step: 5 }).join(), /default must be on the 4px grid,step must be on the 4px grid/)
  assert.equal(knobValueProblem(duration, 300), null)
  assert.match(knobValueProblem(distance, 18) ?? "", /4px grid/)
})
