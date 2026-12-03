import { paletteRef, parsePaletteRef, type SystemFile } from "./design-systems/schema.ts"
import { clampToGamut, STEPS, wcag, type KeyColor, type Oklch, type Scale } from "./palette.ts"

type Palette = SystemFile["palette"]
type Scheme = "light" | "dark"
type Ref = `${string}-${number}`

export type PresetScale = { id: string; name: string; key: Oklch; darkest?: number }

type Roles = {
  background: Ref
  card: Ref
  foreground: Ref
  muted: Ref
  "muted-foreground": Ref
  primary: Ref
  "primary-foreground": Ref
  secondary: Ref
  "secondary-foreground"?: Ref
  accent: Ref
  "accent-foreground": Ref
  border: Ref
  ring: Ref
  charts: [Ref, Ref, Ref, Ref, Ref]
}

export type Preset = {
  id: string
  name: string
  scales: PresetScale[]
  light: Roles
  dark: Roles
}

export const presets: Preset[] = [
  {
    id: "signal",
    name: "Signal",
    scales: [
      { id: "signal", name: "Signal", key: { l: 0.66, c: 0.21, h: 35 } },
      { id: "ash", name: "Ash", key: { l: 0.55, c: 0.006, h: 270 } },
      { id: "slate", name: "Slate", key: { l: 0.45, c: 0.035, h: 245 } },
    ],
    light: {
      background: "ash-3",
      card: "ash-1",
      foreground: "ash-12",
      muted: "ash-4",
      "muted-foreground": "ash-11",
      primary: "signal-9",
      "primary-foreground": "ash-1",
      secondary: "ash-4",
      accent: "ash-4",
      "accent-foreground": "ash-12",
      border: "ash-6",
      ring: "signal-9",
      charts: ["signal-9", "slate-9", "ash-12", "signal-11", "slate-10"],
    },
    dark: {
      background: "ash-12",
      card: "ash-12",
      foreground: "ash-2",
      muted: "ash-11",
      "muted-foreground": "ash-5",
      primary: "signal-9",
      "primary-foreground": "ash-12",
      secondary: "ash-11",
      accent: "ash-11",
      "accent-foreground": "ash-1",
      border: "ash-11",
      ring: "signal-9",
      charts: ["signal-9", "slate-8", "ash-6", "signal-7", "slate-6"],
    },
  },
  {
    id: "khaki",
    name: "Khaki",
    scales: [
      { id: "khaki", name: "Khaki", key: { l: 0.66, c: 0.045, h: 78 } },
      { id: "umber", name: "Umber", key: { l: 0.42, c: 0.012, h: 60 } },
    ],
    light: {
      background: "khaki-7",
      card: "khaki-6",
      foreground: "umber-12",
      muted: "khaki-8",
      "muted-foreground": "umber-11",
      primary: "umber-12",
      "primary-foreground": "khaki-5",
      secondary: "khaki-8",
      accent: "khaki-8",
      "accent-foreground": "umber-12",
      border: "khaki-9",
      ring: "umber-11",
      charts: ["umber-12", "khaki-11", "umber-9", "khaki-12", "umber-11"],
    },
    dark: {
      background: "umber-12",
      card: "umber-12",
      foreground: "khaki-9",
      muted: "umber-11",
      "muted-foreground": "khaki-8",
      primary: "khaki-9",
      "primary-foreground": "umber-12",
      secondary: "umber-11",
      accent: "umber-11",
      "accent-foreground": "khaki-7",
      border: "umber-11",
      ring: "khaki-9",
      charts: ["khaki-9", "khaki-7", "khaki-6", "umber-8", "khaki-5"],
    },
  },
  {
    id: "cobalt",
    name: "Cobalt",
    scales: [
      { id: "cobalt", name: "Cobalt", key: { l: 0.47, c: 0.27, h: 272 } },
      { id: "volt", name: "Volt", key: { l: 0.93, c: 0.21, h: 122 } },
      { id: "carbon", name: "Carbon", key: { l: 0.5, c: 0, h: 0 }, darkest: 0.15 },
    ],
    light: {
      background: "carbon-4",
      card: "carbon-3",
      foreground: "carbon-12",
      muted: "carbon-5",
      "muted-foreground": "carbon-11",
      primary: "cobalt-9",
      "primary-foreground": "carbon-1",
      secondary: "volt-9",
      "secondary-foreground": "carbon-12",
      accent: "carbon-5",
      "accent-foreground": "carbon-12",
      border: "carbon-6",
      ring: "cobalt-9",
      charts: ["cobalt-9", "volt-9", "carbon-12", "cobalt-11", "carbon-10"],
    },
    dark: {
      background: "carbon-12",
      card: "carbon-12",
      foreground: "carbon-1",
      muted: "carbon-11",
      "muted-foreground": "carbon-7",
      primary: "volt-9",
      "primary-foreground": "carbon-12",
      secondary: "cobalt-9",
      "secondary-foreground": "carbon-1",
      accent: "carbon-11",
      "accent-foreground": "carbon-1",
      border: "carbon-11",
      ring: "volt-9",
      charts: ["cobalt-9", "volt-9", "carbon-6", "cobalt-7", "volt-10"],
    },
  },
]

const chromaProfile = [0.06, 0.12, 0.25, 0.38, 0.5, 0.6, 0.72, 0.88, 1, 1, 0.85, 0.45]
const keyStep = 8
const lightest = 0.985

export function ladder({ key, darkest = 0.19 }: PresetScale): Oklch[] {
  const top = key.l > 0.8 ? key.l + 0.015 : 0.68
  const lightness = [
    ...Array.from({ length: keyStep }, (_, i) => lightest - ((lightest - top) * i) / (keyStep - 1)),
    key.l,
    key.l - 0.06,
    Math.min(key.l - 0.15, 0.42),
    darkest,
  ]
  return lightness.map((l, i) => (i === keyStep ? { ...key } : clampToGamut({ l, c: key.c * chromaProfile[i], h: key.h })))
}

export function presetScale(scale: PresetScale): Scale {
  const steps = ladder(scale)
  return { id: scale.id, name: scale.name, steps, original: steps }
}

const statusTokens = [
  ["destructive", "danger"],
  ["success", "success"],
  ["warning", "warning"],
  ["info", "info"],
] as const

function nearestStep(scale: Scale, l: number) {
  return scale.steps.reduce((best, step, i) => (Math.abs(step.l - l) < Math.abs(scale.steps[best].l - l) ? i : best), 0)
}

function statusStep(scale: Scale, background: Oklch, scheme: Scheme) {
  const direction = scheme === "light" ? 1 : -1
  for (let i = nearestStep(scale, scheme === "light" ? 0.55 : 0.75); i >= 0 && i < STEPS; i += direction)
    if (wcag(scale.steps[i], background) >= 4.5) return i + 1
  return scheme === "light" ? STEPS : 1
}

const ref = (value: Ref) => {
  const parsed = parsePaletteRef(`palette:${value}`)!
  return paletteRef(parsed.scale, parsed.step)
}

function tokensFor(roles: Roles, scheme: Scheme, scales: Scale[]): Record<string, string> {
  const foreground = ref(roles.foreground)
  const charts = Object.fromEntries(roles.charts.map((value, i) => [`chart-${i + 1}`, ref(value)]))
  const parsed = parsePaletteRef(ref(roles.background))!
  const background = scales.find((s) => s.id === parsed.scale)!.steps[parsed.step - 1]
  const status = Object.fromEntries(
    statusTokens.flatMap(([token, id]) => {
      const scale = scales.find((s) => s.id === id)
      return scale ? [[token, paletteRef(id, statusStep(scale, background, scheme))]] : []
    })
  )
  return {
    background: ref(roles.background),
    foreground,
    card: ref(roles.card),
    "card-foreground": foreground,
    popover: ref(roles.card),
    "popover-foreground": foreground,
    primary: ref(roles.primary),
    "primary-foreground": ref(roles["primary-foreground"]),
    secondary: ref(roles.secondary),
    "secondary-foreground": ref(roles["secondary-foreground"] ?? roles.foreground),
    muted: ref(roles.muted),
    "muted-foreground": ref(roles["muted-foreground"]),
    accent: ref(roles.accent),
    "accent-foreground": ref(roles["accent-foreground"]),
    ...status,
    border: ref(roles.border),
    input: ref(roles.border),
    ring: ref(roles.ring),
    ...charts,
    sidebar: ref(roles.card),
    "sidebar-foreground": foreground,
    "sidebar-primary": ref(roles.primary),
    "sidebar-primary-foreground": ref(roles["primary-foreground"]),
    "sidebar-accent": ref(roles.accent),
    "sidebar-accent-foreground": ref(roles["accent-foreground"]),
    "sidebar-border": ref(roles.border),
    "sidebar-ring": ref(roles.ring),
  }
}

export function presetPalette(preset: Preset, base: Palette): Palette {
  const added = preset.scales.map(presetScale)
  const keys: KeyColor[] = preset.scales.map((s) => ({ id: s.id, name: s.name, color: s.key, original: s.key }))
  return {
    scales: [...added, ...base.scales.filter((s) => !added.some((a) => a.id === s.id))],
    keys: [...keys, ...base.keys.filter((k) => !keys.some((a) => a.id === k.id))],
  }
}

export function applyPreset(preset: Preset, system: SystemFile): SystemFile {
  const palette = presetPalette(preset, system.palette)
  return {
    ...system,
    palette,
    tokens: {
      ...system.tokens,
      light: { ...system.tokens.light, ...tokensFor(preset.light, "light", palette.scales) },
      dark: { ...system.tokens.dark, ...tokensFor(preset.dark, "dark", palette.scales) },
    },
  }
}
