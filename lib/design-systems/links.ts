import {
  STEPS,
  defaultCurves,
  deltaE,
  generate,
  nearestIndex,
  parseColor,
  referenceCurves,
  scaleFromKey,
  slug,
  toCss,
  type KeyColor,
  type Oklch,
  type Scale,
} from "../palette.ts"
import { resolveValue } from "./resolve.ts"
import {
  namePattern,
  paletteRef,
  parsePaletteRef,
  safeScaleId,
  semanticScaleIds,
  type SystemFile,
  type Working,
} from "./schema.ts"

export type Scheme = "light" | "dark"
export type TokenSlot = { scheme: Scheme; token: string; entry?: string }
export type Palette = SystemFile["palette"]
export type BaseTokens = Record<Scheme, Record<string, string>>

export const SNAP_DISTANCE = 2
export const LINK_DISTANCE = 0.25
export const NEUTRAL_CHROMA = 0.03
const GROUP_DISTANCE = 2
const HUE_SPREAD = 25
const TINT_CHROMA = 0.002
const TINT_HUE_SPREAD = 60

const schemes: Scheme[] = ["light", "dark"]

export const stepKey = (scale: string, step: number) => `${scale}-${step}`
export const slotKey = (slot: TokenSlot) =>
  `${slot.entry ?? ""}:${slot.scheme}:${slot.token}`
export const slotName = (slot: TokenSlot) =>
  `${slot.entry ? `${slot.entry} ` : ""}${slot.token} (${slot.scheme})`

export function isTranslucent(value: string) {
  return value.includes("/")
}

export function linkedSlots(
  system: SystemFile,
  entries: Working["entries"] = {}
): Map<string, TokenSlot[]> {
  const links = new Map<string, TokenSlot[]>()
  const add = (
    values: Record<string, string>,
    scheme: Scheme,
    entry?: string
  ) => {
    for (const [token, value] of Object.entries(values)) {
      const ref = parsePaletteRef(value)
      if (!ref) continue
      const key = stepKey(ref.scale, ref.step)
      links.set(key, [
        ...(links.get(key) ?? []),
        entry ? { scheme, token, entry } : { scheme, token },
      ])
    }
  }
  for (const scheme of schemes) {
    add(system.tokens[scheme], scheme)
    for (const [entry, tuning] of Object.entries(entries))
      add(tuning.tokens[scheme], scheme, entry)
  }
  return links
}

export function slotsLinkedTo(
  system: SystemFile,
  scale: string,
  step: number,
  entries: Working["entries"] = {}
) {
  return linkedSlots(system, entries).get(stepKey(scale, step)) ?? []
}

export const sameSlot = (a: TokenSlot, b: TokenSlot) =>
  slotKey(a) === slotKey(b)

export type Nearest = {
  scale: string
  step: number
  name: string
  color: Oklch
  distance: number
}

export function nearestStep(palette: Palette, color: Oklch): Nearest | null {
  let best: Nearest | null = null
  for (const scale of palette.scales)
    scale.steps.forEach((step, i) => {
      const distance = deltaE(step, color)
      if (!best || distance < best.distance - 1e-9)
        best = {
          scale: scale.id,
          step: i + 1,
          name: `${scale.name} ${i + 1}`,
          color: step,
          distance,
        }
    })
  return best
}

export type OffPalette = {
  slot: TokenSlot
  value: string
  color: Oklch
  nearest: Nearest | null
}

export function offPalette(system: SystemFile): OffPalette[] {
  const found: OffPalette[] = []
  for (const scheme of schemes)
    for (const [token, value] of Object.entries(system.tokens[scheme])) {
      if (
        value.startsWith("palette:") ||
        value.startsWith("token:") ||
        isTranslucent(value)
      )
        continue
      const color = parseColor(value)
      if (!color) continue
      found.push({
        slot: { scheme, token },
        value,
        color,
        nearest: nearestStep(system.palette, color),
      })
    }
  return found
}

export function groupNear(
  items: OffPalette[],
  within = GROUP_DISTANCE
): OffPalette[][] {
  const groups: OffPalette[][] = []
  for (const item of items) {
    const group = groups.find(
      (members) => deltaE(members[0].color, item.color) < within
    )
    if (group) group.push(item)
    else groups.push([item])
  }
  return groups
}

function setTokens(
  system: SystemFile,
  slots: TokenSlot[],
  value: string
): SystemFile {
  const tokens = {
    ...system.tokens,
    light: { ...system.tokens.light },
    dark: { ...system.tokens.dark },
  }
  for (const slot of slots) tokens[slot.scheme][slot.token] = value
  return { ...system, tokens }
}

export function setStepColor(
  palette: Palette,
  scaleId: string,
  step: number,
  color: Oklch
): Palette {
  return {
    ...palette,
    scales: palette.scales.map((scale) =>
      scale.id !== scaleId
        ? scale
        : {
            ...scale,
            steps: scale.steps.map((c, i) => (i === step - 1 ? color : c)),
            generator:
              scale.generator && scale.generator.index === step - 1
                ? { ...scale.generator, key: color }
                : scale.generator,
          }
    ),
  }
}

export function snap(
  system: SystemFile,
  slots: TokenSlot[],
  to: Pick<Nearest, "scale" | "step">
): SystemFile {
  return setTokens(system, slots, paletteRef(to.scale, to.step))
}

export function moveStep(
  system: SystemFile,
  slots: TokenSlot[],
  to: Pick<Nearest, "scale" | "step">,
  color: Oklch
): SystemFile {
  return snap(
    {
      ...system,
      palette: setStepColor(system.palette, to.scale, to.step, color),
    },
    slots,
    to
  )
}

export function detach(
  system: SystemFile,
  slot: TokenSlot,
  css: string
): SystemFile {
  return setTokens(system, [slot], css)
}

export type Relink = { slot: TokenSlot; before: Oklch; to: Nearest | null }

export function scaleDeletion(working: Working, scaleId: string): Relink[] {
  const scale = working.system.palette.scales.find((s) => s.id === scaleId)
  if (!scale) return []
  const rest = {
    ...working.system.palette,
    scales: working.system.palette.scales.filter((s) => s.id !== scaleId),
  }
  const found: Relink[] = []
  const scan = (
    values: Record<string, string>,
    scheme: Scheme,
    entry?: string
  ) => {
    for (const [token, value] of Object.entries(values)) {
      const ref = parsePaletteRef(value)
      const before = ref?.scale === scaleId ? scale.steps[ref.step - 1] : null
      if (!before) continue
      found.push(
        entry
          ? { slot: { scheme, token, entry }, before, to: nearestStep(rest, before) }
          : { slot: { scheme, token }, before, to: null }
      )
    }
  }
  for (const scheme of schemes) {
    scan(working.system.tokens[scheme], scheme)
    for (const [entry, tuning] of Object.entries(working.entries))
      scan(tuning.tokens[scheme], scheme, entry)
  }
  return found
}

export function deleteScale(working: Working, scaleId: string): Working {
  const relinks = scaleDeletion(working, scaleId)
  let system: SystemFile = {
    ...working.system,
    palette: {
      ...working.system.palette,
      scales: working.system.palette.scales.filter((s) => s.id !== scaleId),
    },
  }
  const entries = { ...working.entries }
  for (const { slot, before, to } of relinks) {
    if (!slot.entry) {
      system = setTokens(system, [slot], toCss(before))
      continue
    }
    const tuning = entries[slot.entry]
    const values = { ...tuning.tokens[slot.scheme] }
    if (to) values[slot.token] = paletteRef(to.scale, to.step)
    else delete values[slot.token]
    entries[slot.entry] = {
      ...tuning,
      tokens: { ...tuning.tokens, [slot.scheme]: values },
    }
  }
  return { ...working, system, entries }
}

const hueNames: [number, string][] = [
  [15, "Red"],
  [55, "Orange"],
  [75, "Amber"],
  [100, "Yellow"],
  [135, "Lime"],
  [165, "Green"],
  [195, "Teal"],
  [225, "Cyan"],
  [260, "Blue"],
  [290, "Indigo"],
  [320, "Violet"],
  [345, "Pink"],
  [360, "Red"],
]

const hueName = (h: number) => {
  const hue = ((h % 360) + 360) % 360
  return hueNames.find(([limit]) => hue < limit)![1]
}

export function colorName(color: Oklch) {
  if (color.c >= NEUTRAL_CHROMA) return hueName(color.h)
  return color.c < TINT_CHROMA ? "Grey" : `${hueName(color.h)} grey`
}

function uniqueScaleId(name: string, taken: Set<string>) {
  const base = safeScaleId(slug(name))
  let id = base
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`
  return id
}

function uniqueName(name: string, taken: Set<string>) {
  let next = name
  for (let n = 2; taken.has(next.toLowerCase()); n++) next = `${name} ${n}`
  return next
}

const curvesFor = (palette: Palette) => {
  const chromatic = palette.scales.filter(
    (scale) =>
      Math.max(...scale.steps.map((step) => step.c)) >= NEUTRAL_CHROMA
  )
  return chromatic.length ? referenceCurves(chromatic) : defaultCurves
}

export function newScale(
  palette: Palette,
  color: Oklch,
  name = colorName(color)
): Scale {
  const asked = name.trim()
  const finalName = uniqueName(
    namePattern.test(asked) ? asked : colorName(color),
    new Set(palette.scales.map((scale) => scale.name.toLowerCase()))
  )
  const id = uniqueScaleId(finalName, new Set(palette.scales.map((s) => s.id)))
  return scaleFromKey(id, finalName, color, curvesFor(palette))
}

export function addScale(
  system: SystemFile,
  slots: TokenSlot[],
  color: Oklch,
  name = colorName(color)
): SystemFile {
  const scale = newScale(system.palette, color, name)
  const { id, name: finalName } = scale
  const keyIds = new Set(system.palette.keys.map((key) => key.id))
  let keyId = id
  for (let n = 2; keyIds.has(keyId); n++) keyId = `${id}-${n}`
  const key: KeyColor = {
    id: keyId,
    name: finalName,
    color,
    original: color,
  }
  const palette = {
    scales: [...system.palette.scales, scale],
    keys: [...system.palette.keys, key],
  }
  return snap({ ...system, palette }, slots, {
    scale: id,
    step: scale.generator!.index + 1,
  })
}

export type FixAction = { kind: "snap" } | { kind: "add"; name: string }
export type FixGroup = { members: OffPalette[]; action: FixAction }

export function defaultAction(group: OffPalette[]): FixAction {
  const nearest = group[0].nearest
  return nearest && nearest.distance < SNAP_DISTANCE
    ? { kind: "snap" }
    : { kind: "add", name: colorName(group[0].color) }
}

export function fixAll(system: SystemFile, groups: FixGroup[]): SystemFile {
  let next = system
  for (const group of groups) {
    const slots = group.members.map((member) => member.slot)
    if (group.action.kind === "add") {
      next = addScale(next, slots, group.members[0].color, group.action.name)
      continue
    }
    for (const member of group.members) {
      const nearest = nearestStep(next.palette, member.color)
      if (nearest) next = snap(next, [member.slot], nearest)
    }
  }
  return next
}

const stockGreys = [
  1, 0.985, 0.97, 0.922, 0.87, 0.708, 0.556, 0.439, 0.371, 0.269, 0.205, 0.145,
]

const statusScales: {
  id: string
  name: string
  token: string
  hueShift: number
}[] = [
  { id: "danger", name: "Danger", token: "destructive", hueShift: 6 },
  { id: "warning", name: "Warning", token: "warning", hueShift: -14 },
  { id: "success", name: "Success", token: "success", hueShift: 0 },
  { id: "info", name: "Info", token: "info", hueShift: 0 },
]

export function paletteFromStock(base: BaseTokens): Palette {
  const greys = stockGreys.map((l) => ({ l, c: 0, h: 0 }))
  const neutral: Scale = {
    id: "neutral",
    name: "Neutral",
    steps: greys,
    original: greys,
    semantic: true,
  }
  const scales: Scale[] = [neutral]
  const keys: KeyColor[] = []
  for (const status of statusScales) {
    const color = parseColor(base.light[status.token] ?? "")
    if (!color) continue
    scales.push(
      scaleFromKey(status.id, status.name, color, defaultCurves, {
        semantic: true,
        hueShift: status.hueShift,
      })
    )
    keys.push({
      id: status.id,
      name: status.name,
      color,
      original: color,
    })
  }
  return { scales, keys }
}

export type Member = { slot: TokenSlot; color: Oklch; stored: boolean }
export type Proposal = {
  id: string
  name: string
  key: Oklch
  members: Member[]
  semantic: boolean
}

const hueDistance = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

const statusNames: Record<string, string> = {
  destructive: "Danger",
  warning: "Warning",
  success: "Success",
  info: "Info",
}

function effectiveColors(working: Working, base: BaseTokens) {
  const { system } = working
  const colors: Member[] = []
  for (const scheme of schemes)
    for (const token of new Set([
      ...Object.keys(base[scheme]),
      ...Object.keys(system.tokens[scheme]),
    ])) {
      const stored = system.tokens[scheme][token] ?? base[scheme][token]
      const value = resolveValue(stored, system.palette)
      if (isTranslucent(value)) continue
      const color = parseColor(value)
      if (color)
        colors.push({
          slot: { scheme, token },
          color,
          stored: token in system.tokens[scheme],
        })
    }
  for (const [entry, tuning] of Object.entries(working.entries))
    for (const scheme of schemes)
      for (const [token, stored] of Object.entries(tuning.tokens[scheme])) {
        const value = resolveValue(stored, system.palette)
        const color = isTranslucent(value) ? null : parseColor(value)
        if (color)
          colors.push({ slot: { scheme, token, entry }, color, stored: true })
      }
  return colors
}

function clusterByHue(members: Member[], spread: number) {
  const clusters: { hue: number; members: Member[] }[] = []
  for (const member of [...members].sort((a, b) => b.color.c - a.color.c)) {
    const cluster = clusters.find(
      (c) => hueDistance(c.hue, member.color.h) < spread
    )
    if (cluster) cluster.members.push(member)
    else clusters.push({ hue: member.color.h, members: [member] })
  }
  return clusters
}

function distinctCount(members: Member[]) {
  const seen: Oklch[] = []
  for (const { color } of members)
    if (!seen.some((other) => deltaE(other, color) < LINK_DISTANCE))
      seen.push(color)
  return seen.length
}

function neutralGroups(
  members: Member[]
): { name: string; members: Member[] }[] {
  if (distinctCount(members) <= STEPS) return [{ name: "Neutral", members }]
  const pure = members.filter(({ color }) => color.c < TINT_CHROMA)
  const families = [
    ...(pure.length ? [{ name: "Grey", members: pure }] : []),
    ...clusterByHue(
      members.filter(({ color }) => color.c >= TINT_CHROMA),
      TINT_HUE_SPREAD
    ).map((cluster) => ({
      name: colorName(cluster.members[0].color),
      members: cluster.members,
    })),
  ]
  const score = (family: { members: Member[] }) =>
    family.members.filter((m) => m.stored).length * members.length +
    family.members.length
  families.sort((a, b) => score(b) - score(a))
  return families.map((family, i) =>
    i === 0 ? { ...family, name: "Neutral" } : family
  )
}

export function proposeScales(working: Working, base: BaseTokens): Proposal[] {
  const colors = effectiveColors(working, base)
  const groups: { name?: string; members: typeof colors }[] = []
  const neutral = colors.filter(({ color }) => color.c < NEUTRAL_CHROMA)
  if (neutral.length) groups.push(...neutralGroups(neutral))
  const chromatic = colors.filter(({ color }) => color.c >= NEUTRAL_CHROMA)
  for (const [token, name] of Object.entries(statusNames)) {
    const members = chromatic.filter((entry) => entry.slot.token === token)
    if (members.length) groups.push({ name, members })
  }
  groups.push(
    ...clusterByHue(
      chromatic.filter((entry) => !statusNames[entry.slot.token]),
      HUE_SPREAD
    )
  )
  const names = new Set<string>()
  const ids = new Set<string>()
  const proposals: Proposal[] = groups.map((group) => {
    const key = [...group.members].sort(
      (a, b) =>
        b.color.c - a.color.c ||
        Math.abs(a.color.l - 0.55) - Math.abs(b.color.l - 0.55)
    )[0].color
    const name = uniqueName(group.name ?? colorName(key), names)
    names.add(name.toLowerCase())
    const id = uniqueScaleId(name, ids)
    ids.add(id)
    return {
      id,
      name,
      key,
      members: group.members,
      semantic: semanticScaleIds.includes(id),
    }
  })
  return [
    ...proposals.filter((proposal) => !proposal.semantic),
    ...proposals.filter((proposal) => proposal.semantic),
  ]
}

export function mergeProposals(
  proposals: Proposal[],
  into: Record<string, string>
): Proposal[] {
  const target = (id: string): string =>
    into[id] && into[id] !== id ? target(into[id]) : id
  const kept = proposals.filter(
    (proposal) => target(proposal.id) === proposal.id
  )
  return kept.map((proposal) => ({
    ...proposal,
    members: proposals
      .filter((other) => target(other.id) === proposal.id)
      .flatMap((other) => other.members),
  }))
}

export type ProposalEdits = {
  names: Record<string, string>
  into: Record<string, string>
}

export function finalizeProposals(
  proposals: Proposal[],
  { names, into }: ProposalEdits
): Proposal[] {
  const ids = new Set(proposals.filter((p) => p.semantic).map((p) => p.id))
  const taken = new Set(
    proposals.filter((p) => p.semantic).map((p) => p.name.toLowerCase())
  )
  return mergeProposals(proposals, into).map((proposal) => {
    if (proposal.semantic) return proposal
    const asked = names[proposal.id]?.trim()
    const name = uniqueName(
      asked && namePattern.test(asked) ? asked : proposal.name,
      taken
    )
    taken.add(name.toLowerCase())
    const id = uniqueScaleId(name, ids)
    ids.add(id)
    return { ...proposal, id, name }
  })
}

export function previewScales(
  working: Working,
  proposals: Proposal[]
): Scale[] {
  const curves = curvesFor(working.system.palette)
  return proposals.map((proposal) => scaleFromProposal(proposal, curves))
}

const STORED_WEIGHT = 1000

function representatives(members: Member[], limit = STEPS): Oklch[] {
  const picks: { color: Oklch; weight: number }[] = []
  for (const member of members) {
    const weight = member.stored ? STORED_WEIGHT : 1
    const same = picks.find(
      (pick) => deltaE(pick.color, member.color) < LINK_DISTANCE
    )
    if (same) same.weight += weight
    else picks.push({ color: member.color, weight })
  }
  while (picks.length > limit) {
    let closest = { a: 0, b: 1, distance: Infinity }
    for (let a = 0; a < picks.length; a++)
      for (let b = a + 1; b < picks.length; b++) {
        const distance = deltaE(picks[a].color, picks[b].color)
        if (distance < closest.distance) closest = { a, b, distance }
      }
    const [keep, drop] =
      picks[closest.a].weight >= picks[closest.b].weight
        ? [closest.a, closest.b]
        : [closest.b, closest.a]
    picks[keep].weight += picks[drop].weight
    picks.splice(drop, 1)
  }
  return picks.map((pick) => pick.color)
}

function placeInOrder(steps: Oklch[], colors: Oklch[]): Oklch[] {
  const sorted = [...colors].sort((a, b) => b.l - a.l)
  const rows = sorted.length
  const cols = steps.length
  const cost = Array.from({ length: rows + 1 }, (_, i) =>
    Array<number>(cols + 1).fill(i ? Infinity : 0)
  )
  const used = Array.from({ length: rows + 1 }, () =>
    Array<boolean>(cols + 1).fill(false)
  )
  for (let i = 1; i <= rows; i++)
    for (let j = i; j <= cols; j++) {
      const skip = cost[i][j - 1]
      const take =
        cost[i - 1][j - 1] + Math.abs(steps[j - 1].l - sorted[i - 1].l)
      cost[i][j] = Math.min(skip, take)
      used[i][j] = take <= skip
    }
  const result = [...steps]
  for (let i = rows, j = cols; i > 0; j--)
    if (used[i][j]) {
      result[j - 1] = sorted[i - 1]
      i--
    }
  return result
}

export function unplaced(proposal: Proposal, scale: Scale): Member[] {
  return proposal.members.filter(
    (member) =>
      !scale.steps.some((step) => deltaE(step, member.color) < LINK_DISTANCE)
  )
}

export function scaleFromProposal(
  proposal: Proposal,
  curves: ReturnType<typeof referenceCurves>
): Scale {
  const neutral = proposal.key.c < NEUTRAL_CHROMA
  const lightness = proposal.members.map((m) => m.color.l)
  const generator = {
    key: proposal.key,
    index: nearestIndex(proposal.key, curves.lightness),
    lightest: Math.max(curves.lightness[0], ...lightness),
    darkest: Math.min(curves.lightness[STEPS - 1], ...lightness),
    chroma: 1,
    hueShift: 0,
    gamut: "srgb" as const,
  }
  const steps = generate(generator, curves).map((step) =>
    neutral
      ? { ...step, c: Math.min(step.c, proposal.key.c), h: proposal.key.h }
      : step
  )
  const placed = placeInOrder(steps, representatives(proposal.members))
  placed.sort((a, b) => b.l - a.l)
  return {
    id: proposal.id,
    name: proposal.name,
    steps: placed,
    original: placed,
    ...(proposal.semantic ? { semantic: true } : {}),
  }
}

export function rebuildPalette(
  working: Working,
  proposals: Proposal[]
): Working {
  const { system } = working
  const scales = previewScales(working, proposals)
  const keys: KeyColor[] = proposals.map((proposal) => ({
    id: proposal.id,
    name: proposal.name,
    color: proposal.key,
    original: proposal.key,
  }))
  const palette = { scales, keys }
  const relink = (values: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(values).map(([token, value]) => {
        if (
          !parsePaletteRef(value) &&
          (value.startsWith("token:") || !parseColor(value))
        )
          return [token, value]
        const css = resolveValue(value, system.palette)
        const color = isTranslucent(css) ? null : parseColor(css)
        const nearest = color ? nearestStep(palette, color) : null
        return [
          token,
          nearest && nearest.distance < LINK_DISTANCE
            ? paletteRef(nearest.scale, nearest.step)
            : css,
        ]
      })
    )
  const entries = Object.fromEntries(
    Object.entries(working.entries).map(([name, tuning]) => [
      name,
      {
        ...tuning,
        tokens: {
          ...tuning.tokens,
          light: relink(tuning.tokens.light),
          dark: relink(tuning.tokens.dark),
        },
      },
    ])
  )
  return {
    system: {
      ...system,
      palette,
      tokens: {
        ...system.tokens,
        light: relink(system.tokens.light),
        dark: relink(system.tokens.dark),
      },
    },
    entries,
  }
}
