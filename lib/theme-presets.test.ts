import assert from "node:assert/strict"
import { test } from "node:test"

import registry from "../registry.json" with { type: "json" }
import { paletteFromStock, type BaseTokens } from "./design-systems/links.ts"
import { resolveValue } from "./design-systems/resolve.ts"
import { parsePaletteRef, validate, type SystemFile } from "./design-systems/schema.ts"
import { keyIndex, parseColor, STEPS, wcag } from "./palette.ts"
import { applyPreset, ladder, presets, presetScale } from "./theme-presets.ts"

const base = (registry.items.find((item) => item.name === "theme") as unknown as { cssVars: BaseTokens }).cssVars

const blank = (): SystemFile => ({
  version: 1,
  id: "test",
  name: "Test",
  origin: { kind: "preset", preset: "test" },
  tokens: { light: {}, dark: {}, theme: {} },
  palette: paletteFromStock(base),
})

test("each preset scale has twelve steps, darkening, with its key at step 9", () => {
  for (const preset of presets)
    for (const scale of preset.scales) {
      const steps = ladder(scale)
      assert.equal(steps.length, STEPS)
      assert.deepEqual(steps[8], scale.key)
      for (let i = 9; i < STEPS; i++) assert.ok(steps[i].l < steps[i - 1].l, `${scale.id} ${i + 1}`)
      assert.equal(keyIndex(presetScale(scale)), 8, `${scale.id} key colour`)
    }
})

test("a preset links every colour token to a step in its palette and validates", () => {
  for (const preset of presets) {
    const system = applyPreset(preset, blank())
    assert.deepEqual(validate({ system, entries: {} }, base), [], preset.id)
    for (const scheme of ["light", "dark"] as const) {
      const colours = Object.keys(base[scheme]).filter((token) => token !== "radius")
      for (const token of colours) {
        const value = system.tokens[scheme][token]
        assert.ok(value && parsePaletteRef(value), `${preset.id} ${scheme} ${token}`)
        assert.ok(parseColor(resolveValue(value, system.palette)), `${preset.id} ${scheme} ${token} resolves`)
      }
    }
  }
})

test("status colours read on each preset's page", () => {
  for (const preset of presets) {
    const system = applyPreset(preset, blank())
    for (const scheme of ["light", "dark"] as const) {
      const colour = (token: string) => parseColor(resolveValue(system.tokens[scheme][token], system.palette))!
      for (const token of ["destructive", "success", "warning", "info"])
        assert.ok(wcag(colour(token), colour("background")) >= 4.5, `${preset.id} ${scheme} ${token}`)
    }
  }
})
