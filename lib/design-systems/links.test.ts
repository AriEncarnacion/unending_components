import assert from "node:assert/strict"
import { test } from "node:test"

import { deltaE, parseColor, toCss } from "../palette.ts"
import {
  addScale,
  colorName,
  defaultAction,
  deleteScale,
  finalizeProposals,
  fixAll,
  groupNear,
  linkedSlots,
  mergeProposals,
  moveStep,
  nearestStep,
  offPalette,
  paletteFromStock,
  previewScales,
  proposeScales,
  rebuildPalette,
  scaleDeletion,
  snap,
  unplaced,
  type BaseTokens,
} from "./links.ts"
import { resolveValue } from "./resolve.ts"
import {
  parsePaletteRef,
  validate,
  type SystemFile,
  type Working,
} from "./schema.ts"

const base: BaseTokens = {
  light: {
    background: "oklch(1 0 0)",
    foreground: "oklch(0.145 0 0)",
    primary: "oklch(0.205 0 0)",
    muted: "oklch(0.97 0 0)",
    "muted-foreground": "oklch(0.556 0 0)",
    destructive: "oklch(0.577 0.245 27.325)",
    success: "oklch(0.527 0.154 150.069)",
    warning: "oklch(0.555 0.163 48.998)",
    info: "oklch(0.546 0.245 262.881)",
    border: "oklch(0.922 0 0)",
    accent: "oklch(0.97 0 0)",
    ring: "oklch(0.708 0 0)",
  },
  dark: {
    background: "oklch(0.145 0 0)",
    foreground: "oklch(0.985 0 0)",
    primary: "oklch(0.922 0 0)",
    muted: "oklch(0.269 0 0)",
    "muted-foreground": "oklch(0.708 0 0)",
    destructive: "oklch(0.704 0.191 22.216)",
    success: "oklch(0.792 0.209 151.711)",
    warning: "oklch(0.828 0.189 84.429)",
    info: "oklch(0.707 0.165 254.624)",
    border: "oklch(1 0 0 / 10%)",
    accent: "oklch(0.269 0 0)",
    ring: "oklch(0.556 0 0)",
  },
}

function system(
  light: Record<string, string>,
  dark: Record<string, string> = {}
): SystemFile {
  return {
    version: 1,
    id: "test",
    name: "Test",
    origin: { kind: "stock" },
    tokens: { light, dark, theme: {} },
    palette: paletteFromStock(base),
  }
}

test("the stock palette has the twelve shadcn greys and the four status scales", () => {
  const palette = paletteFromStock(base)
  assert.deepEqual(
    palette.scales.map((s) => s.id),
    ["neutral", "danger", "warning", "success", "info"]
  )
  for (const scheme of ["light", "dark"] as const)
    for (const value of Object.values(base[scheme])) {
      const color = parseColor(value)!
      if (value.includes("/") || color.c > 0) continue
      assert.ok(
        nearestStep(palette, color)!.distance < 0.25,
        `${value} should be a neutral step`
      )
    }
  assert.equal(
    nearestStep(palette, parseColor(base.light.destructive)!)!.distance < 0.25,
    true
  )
})

test("linked slots group tokens by the step they use", () => {
  const links = linkedSlots(
    system({
      primary: "palette:neutral-11",
      ring: "palette:neutral-11",
      accent: "palette:info-5",
    })
  )
  assert.equal(links.get("neutral-11")!.length, 2)
  assert.equal(links.get("info-5")!.length, 1)
})

test("off-palette skips refs, translucent colours and values that aren't colours", () => {
  const found = offPalette(
    system({
      primary: "palette:neutral-11",
      ring: "oklch(0.6 0.15 40)",
      input: "oklch(1 0 0 / 15%)",
      radius: "token:ring",
    })
  )
  assert.deepEqual(
    found.map((f) => f.slot.token),
    ["ring"]
  )
})

test("snap links the token to the nearest step", () => {
  const sys = system({ ring: "oklch(0.21 0.001 0)" })
  const [item] = offPalette(sys)
  const next = snap(sys, [item.slot], item.nearest!)
  assert.equal(next.tokens.light.ring, "palette:neutral-11")
})

test("changing the nearest step keeps the token's colour exactly", () => {
  const sys = system({
    ring: "oklch(0.3 0.02 250)",
    primary: "palette:neutral-10",
  })
  const [item] = offPalette(sys)
  const next = moveStep(sys, [item.slot], item.nearest!, item.color)
  assert.equal(
    resolveValue(next.tokens.light.ring, next.palette),
    toCss(item.color)
  )
  assert.equal(
    parsePaletteRef(next.tokens.light.ring)!.step,
    item.nearest!.step
  )
})

test("adding to the palette makes a scale and key whose key step is the token's colour", () => {
  const sys = system({ primary: "oklch(0.55 0.18 300)" })
  const [item] = offPalette(sys)
  const next = addScale(sys, [item.slot], item.color)
  const scale = next.palette.scales.at(-1)!
  assert.equal(scale.name, "Violet")
  assert.equal(next.palette.keys.at(-1)!.name, "Violet")
  assert.equal(
    deltaE(
      parseColor(resolveValue(next.tokens.light.primary, next.palette))!,
      item.color
    ) < 1e-6,
    true
  )
  assert.deepEqual(validate({ system: next, entries: {} }, base), [])
})

test("near colours group together and the default action follows the distance", () => {
  const sys = system({
    a: "oklch(0.2 0.002 0)",
    b: "oklch(0.201 0.003 0)",
    c: "oklch(0.6 0.2 140)",
  })
  const groups = groupNear(offPalette(sys))
  assert.equal(groups.length, 2)
  assert.deepEqual(defaultAction(groups[0]), { kind: "snap" })
  assert.equal(defaultAction(groups[1]).kind, "add")
})

test("fix all links every token in one pass", () => {
  const sys = system({
    a: "oklch(0.2 0.002 0)",
    b: "oklch(0.201 0.003 0)",
    c: "oklch(0.6 0.2 140)",
  })
  const groups = groupNear(offPalette(sys)).map((members) => ({
    members,
    action: defaultAction(members),
  }))
  const next = fixAll(sys, groups)
  assert.equal(offPalette(next).length, 0)
  assert.equal(next.palette.scales.length, sys.palette.scales.length + 1)
})

test("colour names cover greys and wrap red around the hue circle", () => {
  assert.equal(colorName({ l: 0.5, c: 0.01, h: 250 }), "Blue grey")
  assert.equal(colorName({ l: 0.5, c: 0, h: 0 }), "Grey")
  assert.equal(colorName({ l: 0.5, c: 0.2, h: 5 }), "Red")
  assert.equal(colorName({ l: 0.5, c: 0.2, h: 355 }), "Red")
  assert.equal(colorName({ l: 0.5, c: 0.2, h: 40 }), "Orange")
})

function warmTheme(): Working {
  const warm = [0.97, 0.9, 0.8, 0.7, 0.62, 0.55, 0.45, 0.35].map(
    (l, i) => `oklch(${l} ${0.05 + i * 0.015} 45)`
  )
  return {
    system: {
      ...system(
        {
          background: "oklch(0.98 0.005 80)",
          foreground: "oklch(0.2 0.01 80)",
          primary: warm[5],
          accent: warm[1],
          ring: warm[4],
        },
        {
          background: "oklch(0.2 0.01 80)",
          foreground: "oklch(0.95 0.005 80)",
          primary: warm[3],
          accent: warm[6],
          border: "oklch(1 0 0 / 10%)",
        }
      ),
      palette: { scales: paletteFromStock(base).scales, keys: [] },
    },
    entries: {
      "review-deck": {
        version: 1,
        entry: "review-deck",
        tokens: { light: { primary: "palette:danger-9" }, dark: {}, theme: {} },
        knobs: {},
      },
    },
  }
}

test("proposals group neutrals and hues, and name status colours", () => {
  const names = proposeScales(warmTheme(), base).map((p) => p.name)
  assert.ok(names.includes("Neutral"))
  assert.ok(names.includes("Orange"))
  assert.ok(names.includes("Danger"))
  assert.ok(names.includes("Info"))
})

test("rebuilding links every opaque token and keeps the system valid", () => {
  const working = warmTheme()
  const next = rebuildPalette(working, proposeScales(working, base))
  for (const scheme of ["light", "dark"] as const)
    for (const [token, value] of Object.entries(next.system.tokens[scheme])) {
      if (value.includes("/")) continue
      assert.ok(
        parsePaletteRef(value),
        `${scheme} ${token} should link, got ${value}`
      )
    }
  assert.ok(parsePaletteRef(next.entries["review-deck"].tokens.light.primary))
  assert.deepEqual(validate(next, base), [])
  const before = resolveValue(
    working.system.tokens.light.primary,
    working.system.palette
  )
  const after = resolveValue(
    next.system.tokens.light.primary,
    next.system.palette
  )
  assert.ok(deltaE(parseColor(before)!, parseColor(after)!) < 0.25)
})

test("merging proposals moves their tokens into the target", () => {
  const proposals = proposeScales(warmTheme(), base)
  const orange = proposals.find((p) => p.name === "Orange")!
  const danger = proposals.find((p) => p.name === "Danger")!
  const merged = mergeProposals(proposals, { [danger.id]: orange.id })
  assert.equal(merged.length, proposals.length - 1)
  assert.equal(
    merged.find((p) => p.id === orange.id)!.members.length,
    orange.members.length + danger.members.length
  )
})

test("linked slots include entry tokens when entries are given", () => {
  const working = warmTheme()
  const sys = {
    ...working.system,
    tokens: {
      ...working.system.tokens,
      light: { primary: "palette:danger-9" },
    },
  }
  assert.equal(linkedSlots(sys).get("danger-9")!.length, 1)
  assert.equal(linkedSlots(sys, working.entries).get("danger-9")!.length, 2)
})

test("finalising renames, merges and keeps status scales fixed", () => {
  const working = warmTheme()
  const proposals = proposeScales(working, base)
  const orange = proposals.find((p) => p.name === "Orange")!
  const neutral = proposals.find((p) => p.name === "Neutral")!
  const info = proposals.find((p) => p.name === "Info")!
  const final = finalizeProposals(proposals, {
    names: {
      [orange.id]: "Brand",
      [neutral.id]: "Grey",
      [info.id]: "not\nvalid",
    },
    into: {},
  })
  assert.ok(final.some((p) => p.id === "brand" && p.name === "Brand"))
  assert.ok(final.some((p) => p.id === "neutral" && p.name === "Neutral"))
  const next = rebuildPalette(working, final)
  assert.deepEqual(validate(next, base), [])
})

test("neutrals that don't fit twelve steps split into grey families", () => {
  const warm = [1, 0.97, 0.94, 0.9, 0.85, 0.75, 0.6, 0.45, 0.3, 0.2, 0.12].map(
    (l) => `oklch(${l} 0.012 80)`
  )
  const pure = [0.985, 0.708, 0.556, 0.439, 0.371, 0.269].map(
    (l) => `oklch(${l} 0 0)`
  )
  const light = Object.fromEntries(
    [...warm, ...pure].map((value, i) => [`tone-${i}`, value])
  )
  const working: Working = { system: system(light), entries: {} }
  const proposals = proposeScales(working, base)
  const neutral = proposals.find((p) => p.name === "Neutral")!
  assert.ok(neutral.members.every((m) => (m.stored ? m.color.c > 0 : true)))
  assert.ok(proposals.some((p) => p.name === "Grey"))
  const scales = previewScales(working, proposals)
  proposals.forEach((p, i) =>
    assert.equal(unplaced(p, scales[i]).length, 0, `${p.name} should fit`)
  )
})

test("merging past twelve steps keeps every step in lightness order and reports what is left", () => {
  const working = warmTheme()
  const tones = Array.from({ length: 16 }, (_, i) => [
    `tone-${i}`,
    `oklch(${(0.98 - i * 0.055).toFixed(3)} 0.01 80)`,
  ])
  working.system = {
    ...working.system,
    tokens: { ...working.system.tokens, light: Object.fromEntries(tones) },
  }
  const neutral = proposeScales(working, base).find(
    (p) => p.name === "Neutral"
  )!
  const [scale] = previewScales(working, [neutral])
  assert.ok(
    scale.steps.every((step, i) => i === 0 || step.l <= scale.steps[i - 1].l)
  )
  assert.ok(unplaced(neutral, scale).length >= 4)
})

test("proposals list brand scales before the neutral and status scales", () => {
  const proposals = proposeScales(warmTheme(), base)
  const firstSemantic = proposals.findIndex((p) => p.semantic)
  assert.ok(firstSemantic > 0)
  assert.ok(proposals.slice(firstSemantic).every((p) => p.semantic))
})

test("deleting a scale keeps system tokens' colours and moves entry tokens to the nearest remaining step", () => {
  const sys = system({ primary: "palette:info-9", ring: "palette:neutral-8" })
  const info = sys.palette.scales.find((s) => s.id === "info")!
  const working: Working = {
    system: sys,
    entries: {
      button: {
        version: 1,
        entry: "button",
        tokens: { light: { primary: "palette:info-9" }, dark: {}, theme: {} },
        knobs: {},
      },
    },
  }
  const next = deleteScale(working, "info")
  assert.ok(!next.system.palette.scales.some((s) => s.id === "info"))
  assert.equal(next.system.tokens.light.primary, toCss(info.steps[8]))
  assert.equal(next.system.tokens.light.ring, "palette:neutral-8")
  const moved = parsePaletteRef(next.entries.button.tokens.light.primary)!
  assert.notEqual(moved.scale, "info")
  assert.deepEqual(
    scaleDeletion(working, "info").map((r) => [r.slot.entry ?? "", r.to?.scale ?? ""]),
    [["", ""], ["button", moved.scale]]
  )
  assert.deepEqual(validate(next, base).filter((i) => i.message.includes("info")), [])
})
