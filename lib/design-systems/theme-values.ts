import {
  scopedThemeVars,
  themeVars,
  type EntryTuningFile,
  type Knob,
  type ScopedThemeVar,
  type SystemFile,
  type ThemeVar,
  type Working,
} from "./schema.ts"

export type Option = { name: string; value: string }

export const radiusOptions: Option[] = [
  { name: "Square", value: "0rem" },
  { name: "Subtle", value: "0.3125rem" },
  { name: "Regular", value: "0.625rem" },
  { name: "Soft", value: "0.9375rem" },
  { name: "Round", value: "1.25rem" },
]

export const flowOptions: Option[] = [
  { name: "Tight", value: "0.75rem" },
  { name: "Snug", value: "1rem" },
  { name: "Regular", value: "1.25rem" },
  { name: "Relaxed", value: "1.5rem" },
  { name: "Loose", value: "2rem" },
]

export const durationStepsMs = [75, 100, 150, 200, 300, 500, 700]
export const durationOptions: Option[] = durationStepsMs.map((ms) => ({ name: `${ms}ms`, value: `${ms}ms` }))
export const gridPx = 4

export function knobValueProblem(knob: Knob, value: number): string | null {
  if (knob.kind === "duration" && !durationStepsMs.includes(value))
    return `must be a Tailwind duration step: ${durationStepsMs.join(", ")}ms`
  if (knob.kind === "distance" && value % gridPx) return `must be on the ${gridPx}px grid`
  return null
}

export function knobDeclarationProblems(knob: Knob): string[] {
  if (typeof knob.default !== "number") return []
  const problems = [knobValueProblem(knob, knob.default)].filter((p): p is string => p !== null).map((p) => `default ${p}`)
  if (knob.kind === "duration" && knob.step !== undefined) problems.push("takes its steps from the duration scale, so it can't set step")
  if (knob.kind === "distance") {
    for (const [name, bound] of [["min", knob.min], ["max", knob.max], ["step", knob.step]] as const)
      if (bound !== undefined && bound % gridPx) problems.push(`${name} must be on the ${gridPx}px grid`)
  }
  if (knob.min !== undefined && knob.default < knob.min) problems.push("default is below min")
  if (knob.max !== undefined && knob.default > knob.max) problems.push("default is above max")
  return problems
}

export const stockRadius = "0.625rem"
export const stockFlow = "1.25rem"
export const stockDuration = "150ms"

const remPx = 16

export function lengthPx(value: string): number {
  const n = parseFloat(value)
  if (!Number.isFinite(n)) return NaN
  return /px\s*$/.test(value) ? n : n * remPx
}

export function durationMs(value: string): number {
  const n = parseFloat(value)
  if (!Number.isFinite(n)) return NaN
  return /ms\s*$/.test(value) ? n : n * 1000
}

export function isOption(options: Option[], value: string) {
  return options.some((option) => option.value === value)
}

function nearest(options: Option[], measure: (value: string) => number, value: string): string | null {
  const target = measure(value)
  if (!Number.isFinite(target)) return null
  return options.reduce((best, option) =>
    Math.abs(measure(option.value) - target) < Math.abs(measure(best.value) - target) ? option : best
  ).value
}

export const nearestRadius = (value: string) => nearest(radiusOptions, lengthPx, value)
export const nearestFlow = (value: string) => nearest(flowOptions, lengthPx, value)
export const nearestDuration = (value: string) => nearest(durationOptions, durationMs, value)

const stockValues: Partial<Record<ThemeVar, string>> = {
  "--radius": stockRadius,
  "--spacing-flow": stockFlow,
  "--default-transition-duration": stockDuration,
}

const snappers: Partial<Record<ThemeVar, (value: string) => string | null>> = {
  "--radius": nearestRadius,
  "--spacing-flow": nearestFlow,
  "--default-transition-duration": nearestDuration,
}

function snap(name: ThemeVar, value: string) {
  const snapper = snappers[name]
  return snapper ? snapper(value) : value
}

export function migrateTheme(theme: Record<string, string | undefined>): Partial<Record<ThemeVar, string>> {
  const next: Partial<Record<ThemeVar, string>> = {}
  for (const [name, value] of Object.entries(theme)) {
    if (!themeVars.includes(name as ThemeVar) || value === undefined) continue
    const snapped = snap(name as ThemeVar, value)
    if (snapped !== null && snapped !== stockValues[name as ThemeVar]) next[name as ThemeVar] = snapped
  }
  return next
}

export function migrateScopedTheme(theme: Record<string, string | undefined>): Partial<Record<ScopedThemeVar, string>> {
  const next: Partial<Record<ScopedThemeVar, string>> = {}
  for (const [name, value] of Object.entries(theme)) {
    if (!scopedThemeVars.includes(name as ScopedThemeVar) || value === undefined) continue
    const snapped = snap(name as ThemeVar, value)
    if (snapped !== null) next[name as ScopedThemeVar] = snapped
  }
  return next
}

export function migrateSystem(system: SystemFile): SystemFile {
  return { ...system, tokens: { ...system.tokens, theme: migrateTheme(system.tokens.theme) } }
}

export function migrateEntry<T extends EntryTuningFile>(tuning: T): T {
  return { ...tuning, tokens: { ...tuning.tokens, theme: migrateScopedTheme(tuning.tokens.theme) } }
}

export function migrateWorking<T extends Working>(working: T): T {
  return {
    ...working,
    system: migrateSystem(working.system),
    entries: Object.fromEntries(Object.entries(working.entries).map(([name, tuning]) => [name, migrateEntry(tuning)])),
  }
}
