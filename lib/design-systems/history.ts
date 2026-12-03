import type { KeyColor, Scale } from "../palette.ts"
import type { EntryTuningFile, Working } from "./schema.ts"

export const HISTORY_LIMIT = 100
export const TRIM_BATCH = 20

export type Area = "system" | "palette" | "colors" | "theme" | "components"

export const areaNames: Record<Area, string> = {
  system: "System",
  palette: "Palette",
  colors: "Colours",
  theme: "Theme",
  components: "Components",
}

export type StepLabel = { title: string; areas: Area[]; changes: string[] }

export type StepKind = "edit" | "remote" | "discard"

export type Step = { id: number; kind: StepKind; label: StepLabel; state: Working }

export type History = {
  root: Working
  steps: Step[]
  position: number
  saved: number | null
  nextId: number
}

type Change = { area: Area; item: string; title: string; group?: string; groupTitle?: string }

export function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (Array.isArray(a)) {
    const other = b as unknown[]
    return a.length === other.length && a.every((value, i) => equal(value, other[i]))
  }
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  const keys = Object.keys(left)
  if (keys.length !== Object.keys(right).length) return false
  return keys.every((key) => Object.hasOwn(right, key) && equal(left[key], right[key]))
}

export const sameWorking = (a: Working, b: Working) => a === b || (equal(a.system, b.system) && equal(a.entries, b.entries))

function changedKeys(a: Record<string, unknown>, b: Record<string, unknown>) {
  if (a === b) return []
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((key) => !equal(a[key], b[key]))
}

function byId<T extends { id: string }>(list: T[]) {
  return new Map(list.map((item) => [item.id, item]))
}

function scaleChanges(before: Scale[], after: Scale[]): Change[] {
  if (before === after) return []
  const changes: Change[] = []
  const old = byId(before)
  const next = byId(after)
  for (const scale of after) {
    const prior = old.get(scale.id)
    if (!prior) {
      changes.push({ area: "palette", item: scale.name, title: `Added ${scale.name}` })
      continue
    }
    if (prior === scale) continue
    if (prior.name !== scale.name)
      changes.push({ area: "palette", item: `${prior.name} name`, title: `Renamed ${prior.name} to ${scale.name}` })
    if (prior.hidden !== scale.hidden)
      changes.push({ area: "palette", item: scale.name, title: `${scale.hidden ? "Hid" : "Showed"} ${scale.name}` })
    const rebuilt = !equal(prior.generator, scale.generator)
    scale.steps.forEach((step, i) => {
      if (equal(prior.steps[i], step)) return
      changes.push({
        area: "palette",
        item: `${scale.name} ${i + 1}`,
        title: `Changed ${scale.name} ${i + 1}`,
        group: `scale:${scale.id}`,
        groupTitle: `${rebuilt ? "Rebuilt" : "Changed"} ${scale.name}`,
      })
    })
  }
  for (const scale of before) if (!next.has(scale.id)) changes.push({ area: "palette", item: scale.name, title: `Deleted ${scale.name}` })
  if (!changes.length && before.map((s) => s.id).join() !== after.map((s) => s.id).join())
    changes.push({ area: "palette", item: "Scale order", title: "Reordered scales" })
  return changes
}

function keyChanges(before: KeyColor[], after: KeyColor[]): Change[] {
  if (before === after) return []
  const changes: Change[] = []
  const old = byId(before)
  const next = byId(after)
  for (const key of after) {
    const prior = old.get(key.id)
    if (!prior) changes.push({ area: "palette", item: `Key ${key.name}`, title: `Added key ${key.name}` })
    else if (prior.name !== key.name)
      changes.push({ area: "palette", item: `Key ${prior.name} name`, title: `Renamed key ${prior.name} to ${key.name}` })
    else if (prior.hidden !== key.hidden)
      changes.push({ area: "palette", item: `Key ${key.name}`, title: `${key.hidden ? "Hid" : "Showed"} key ${key.name}` })
    else if (!equal(prior.color, key.color))
      changes.push({ area: "palette", item: `Key ${key.name}`, title: `Changed key ${key.name}` })
  }
  for (const key of before) if (!next.has(key.id)) changes.push({ area: "palette", item: `Key ${key.name}`, title: `Deleted key ${key.name}` })
  return changes
}

function tokenChanges(before: Working["system"]["tokens"], after: Working["system"]["tokens"]): Change[] {
  if (before === after) return []
  const changes: Change[] = []
  for (const scheme of ["light", "dark"] as const)
    for (const token of changedKeys(before[scheme], after[scheme]))
      changes.push({ area: "colors", item: `${token} (${scheme})`, title: `Changed ${token}`, group: "colors", groupTitle: "Changed colours" })
  for (const name of changedKeys(before.theme, after.theme))
    changes.push({ area: "theme", item: name, title: `Changed ${name}`, group: "theme", groupTitle: "Changed theme values" })
  return changes
}

const emptyTuning = (entry: string): EntryTuningFile => ({ version: 1, entry, tokens: { light: {}, dark: {}, theme: {} }, knobs: {} })

function entryChanges(before: Working["entries"], after: Working["entries"]): Change[] {
  if (before === after) return []
  const changes: Change[] = []
  for (const entry of changedKeys(before, after)) {
    const prior = before[entry] ?? emptyTuning(entry)
    const next = after[entry] ?? emptyTuning(entry)
    const group = { group: `entry:${entry}`, groupTitle: `Tuned ${entry}` }
    for (const knob of changedKeys(prior.knobs, next.knobs))
      changes.push({ area: "components", item: `${entry} ${knob}`, title: `Changed ${entry} ${knob}`, ...group })
    for (const scheme of ["light", "dark"] as const)
      for (const token of changedKeys(prior.tokens[scheme], next.tokens[scheme]))
        changes.push({ area: "components", item: `${entry} ${token} (${scheme})`, title: `Changed ${entry} ${token}`, ...group })
    for (const name of changedKeys(prior.tokens.theme, next.tokens.theme))
      changes.push({ area: "components", item: `${entry} ${name}`, title: `Changed ${entry} ${name}`, ...group })
  }
  return changes
}

export function describe(before: Working, after: Working, title?: string): StepLabel | null {
  if (sameWorking(before, after)) return null
  const changes: Change[] = []
  if (before.system.name !== after.system.name)
    changes.push({ area: "system", item: "Name", title: `Renamed to ${after.system.name}` })
  changes.push(
    ...scaleChanges(before.system.palette.scales, after.system.palette.scales),
    ...keyChanges(before.system.palette.keys, after.system.palette.keys),
    ...tokenChanges(before.system.tokens, after.system.tokens),
    ...entryChanges(before.entries, after.entries)
  )
  const areas = [...new Set(changes.map((change) => change.area))]
  const groups = new Set(changes.map((change) => change.group))
  const derived =
    changes.length === 0
      ? "Changed the system"
      : changes.length === 1
        ? changes[0].title
        : groups.size === 1 && changes[0].group
          ? changes[0].groupTitle!
          : `Changed ${changes.length} values`
  return { title: title ?? derived, areas: areas.length ? areas : ["system"], changes: changes.map((change) => change.item) }
}

export function start(root: Working): History {
  return { root, steps: [], position: 0, saved: null, nextId: 1 }
}

export const present = (history: History) => (history.position === 0 ? history.root : history.steps[history.position - 1].state)

export function floor(history: History) {
  for (let i = history.position; i > 0; i--) if (history.steps[i - 1].kind === "remote") return i
  return 0
}

export const canUndo = (history: History) => history.position > floor(history)
export const canRedo = (history: History) => history.position < history.steps.length

function cap(history: History): History {
  const overflow = history.steps.length - HISTORY_LIMIT
  if (overflow < TRIM_BATCH) return history
  const dropped = Math.min(overflow, history.position)
  if (dropped <= 0) return history
  return {
    ...history,
    root: history.steps[dropped - 1].state,
    steps: history.steps.slice(dropped),
    position: history.position - dropped,
    saved: history.saved === null || history.saved < dropped ? null : history.saved - dropped,
  }
}

function push(history: History, kind: StepKind, label: StepLabel, state: Working): History {
  const steps = [...history.steps.slice(0, history.position), { id: history.nextId, kind, label, state }]
  return cap({
    ...history,
    steps,
    position: steps.length,
    saved: history.saved !== null && history.saved > history.position ? null : history.saved,
    nextId: history.nextId + 1,
  })
}

export function commit(history: History, next: Working, options: { merge?: boolean; title?: string } = {}): History {
  const current = present(history)
  const last = history.steps[history.position - 1]
  const merging =
    options.merge === true && last?.kind === "edit" && history.position === history.steps.length && history.saved !== history.position
  if (merging) {
    const base = history.position === 1 ? history.root : history.steps[history.position - 2].state
    const label = describe(base, next, options.title)
    if (!label) return { ...history, steps: history.steps.slice(0, -1), position: history.position - 1 }
    return { ...history, steps: [...history.steps.slice(0, -1), { ...last, label, state: next }] }
  }
  const label = describe(current, next, options.title)
  if (!label) return history
  return push(history, "edit", label, next)
}

export function discard(history: History, next: Working): History {
  const label = describe(present(history), next, "Discarded changes")
  return label ? push(history, "discard", label, next) : history
}

export function remote(history: History, next: Working): History {
  const label = describe(present(history), next, "Changed in another tab")
  return label ? push(history, "remote", label, next) : history
}

export function jump(history: History, position: number): History {
  const target = Math.max(floor(history), Math.min(history.steps.length, position))
  if (target === history.position) return history
  return { ...history, position: target }
}

export const undo = (history: History) => (canUndo(history) ? jump(history, history.position - 1) : history)
export const redo = (history: History) => (canRedo(history) ? jump(history, history.position + 1) : history)
export const markSaved = (history: History): History => (history.saved === history.position ? history : { ...history, saved: history.position })

export function replacePresent(history: History, state: Working): History {
  if (present(history) === state) return history
  if (history.position === 0) return { ...history, root: state }
  const steps = [...history.steps]
  steps[history.position - 1] = { ...steps[history.position - 1], state }
  return { ...history, steps }
}
