"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { paletteFromStock } from "@/lib/design-systems/links"
import { migrateWorking } from "@/lib/design-systems/theme-values"
import { baseTokens } from "@/lib/tokens"

import {
  emptyEntryTuning,
  idPattern,
  isEmptyTuning,
  reservedSystemIds,
  scalesOnly,
  STOCK_ID,
  type Committed,
  type Draft,
  type EntryTuningFile,
  type Origin,
  type ProposalFile,
  type SystemFile,
  type Working,
} from "@/lib/design-systems/schema"
import {
  canRedo as historyCanRedo,
  canUndo as historyCanUndo,
  commit as commitStep,
  discard as discardStep,
  jump as jumpHistory,
  markSaved,
  present,
  redo as redoHistory,
  remote as remoteStep,
  replacePresent,
  sameWorking,
  start as startHistory,
  undo as undoHistory,
  type History,
} from "@/lib/design-systems/history"
import { slug } from "@/lib/palette"

import {
  continuesGesture,
  endGesture,
  historySnapshot,
  isTextField,
  openGesture,
  setHistory,
  subscribeHistories,
  watchGestures,
} from "./history-store"

const DRAFT_PREFIX = "unending:draft:"
const HOST_FLAG = "__unendingHistoryHost"
const MESSAGE = "unending:history"

export const stockPalette: SystemFile["palette"] = paletteFromStock(baseTokens)

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T

export function newSystem(id: string, name: string, origin: Origin): SystemFile {
  return { version: 1, id, name, origin, tokens: { light: {}, dark: {}, theme: {} }, palette: clone(stockPalette) }
}

export type CreateFrom =
  | { kind: "stock"; build?: (system: SystemFile) => SystemFile }
  | { kind: "duplicate"; from: string }
  | { kind: "preset"; preset: string; build: (system: SystemFile) => SystemFile }

export type StepOptions = string | { key?: string; title?: string }

type FrameMessage =
  | { type: typeof MESSAGE; action: "commit"; id: string; working: Working; step?: StepOptions }
  | { type: typeof MESSAGE; action: "undo" | "redo" }

type HostWindow = Window & { [HOST_FLAG]?: boolean }

function findHost(): HostWindow | null {
  if (window.parent === window) return null
  try {
    const parent = window.parent as HostWindow
    return parent[HOST_FLAG] ? parent : null
  } catch {
    return null
  }
}

const subscribeNothing = () => () => {}
const noHost = () => null

const isMac = () => /Mac|iPhone|iPad/.test(navigator.userAgent)

export type SaveResult =
  | { ok: true }
  | { ok: false; error: string; issues?: { where: string; message: string }[]; conflict?: boolean }

export type SystemSummary = { id: string; name: string; saved: boolean; dirty: boolean }

type Api = {
  restored: boolean
  committed: Committed[]
  systems: SystemSummary[]
  activeId: string
  active: Working | null
  workingFor: (id: string) => Working | null
  missing: boolean
  readOnly: boolean
  update: (recipe: (working: Working) => Working, step?: StepOptions) => void
  undo: () => void
  redo: () => void
  jumpTo: (position: number) => void
  canUndo: boolean
  canRedo: boolean
  history: History | null
  select: (id: string) => void
  href: (path?: string) => string
  create: (name: string, start: CreateFrom) => string
  rename: (name: string) => void
  renameSystem: (id: string, name: string) => void
  remove: (id: string) => Promise<SaveResult>
  discard: (id: string) => void
  save: (force?: boolean) => Promise<SaveResult>
  committedFor: (id: string) => Committed | undefined
  proposals: Record<string, ProposalFile>
  acceptProposal: (entry: string) => Promise<SaveResult>
  rejectProposal: (entry: string) => Promise<SaveResult>
  setReadOnlyHandler: (handler: (() => void) | null) => void
  uniqueName: (base: string) => string
}

const Context = React.createContext<Api | null>(null)

export function useDesignSystems() {
  const api = React.useContext(Context)
  if (!api) throw new Error("useDesignSystems must be used inside DesignSystemsProvider")
  return api
}

function readDrafts(): Record<string, Draft> {
  const drafts: Record<string, Draft> = {}
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key?.startsWith(DRAFT_PREFIX)) continue
      const draft = JSON.parse(localStorage.getItem(key) ?? "null") as Draft | null
      if (draft?.version === 1 && draft.system?.id)
        drafts[draft.system.id] = { ...draft, ...migrateWorking({ system: scalesOnly(draft.system), entries: draft.entries ?? {} }) }
    }
  } catch {}
  return drafts
}

const noDrafts: Record<string, Draft> = {}
const draftListeners = new Set<() => void>()
let draftCache: Record<string, Draft> | null = null

function draftSnapshot() {
  draftCache ??= readDrafts()
  return draftCache
}

function emitDrafts() {
  for (const listener of draftListeners) listener()
}

function onDraftStorage(event: StorageEvent) {
  if (event.key !== null && !event.key.startsWith(DRAFT_PREFIX)) return
  draftCache = readDrafts()
  emitDrafts()
}

function subscribeDrafts(listener: () => void) {
  if (!draftListeners.size) window.addEventListener("storage", onDraftStorage)
  draftListeners.add(listener)
  return () => {
    draftListeners.delete(listener)
    if (draftListeners.size) return
    window.removeEventListener("storage", onDraftStorage)
    draftCache = null
  }
}

function setDraft(id: string, draft: Draft | null) {
  const next = { ...draftSnapshot() }
  if (draft) next[id] = draft
  else delete next[id]
  draftCache = next
  try {
    if (draft) localStorage.setItem(DRAFT_PREFIX + id, JSON.stringify(draft))
    else localStorage.removeItem(DRAFT_PREFIX + id)
  } catch {}
  emitDrafts()
}

function tidy(working: Working): Working {
  const entries = Object.fromEntries(Object.entries(working.entries).filter(([, tuning]) => !isEmptyTuning(tuning)))
  return Object.keys(entries).length === Object.keys(working.entries).length ? working : { ...working, entries }
}

export function DesignSystemsProvider({
  initial,
  activeId = STOCK_ID,
  children,
}: {
  initial: Committed[]
  activeId?: string
  children: React.ReactNode
}) {
  const router = useRouter()
  const [committed, setCommitted] = React.useState(initial)
  const stored = React.useSyncExternalStore(subscribeDrafts, draftSnapshot, () => null)
  const restored = stored !== null
  const drafts = stored ?? noDrafts
  const histories = React.useSyncExternalStore(subscribeHistories, historySnapshot, historySnapshot)
  const frameHost = React.useSyncExternalStore(subscribeNothing, findHost, noHost)
  const [announcement, setAnnouncement] = React.useState("")
  const onReadOnlyEdit = React.useRef<(() => void) | null>(null)
  const setReadOnlyHandler = React.useCallback((handler: (() => void) | null) => {
    onReadOnlyEdit.current = handler
  }, [])

  const committedFor = React.useCallback((id: string) => committed.find((c) => c.system.id === id), [committed])

  const workingFor = React.useCallback(
    (id: string): Working | null => {
      if (id === STOCK_ID) return null
      const draft = drafts[id]
      if (draft) return { system: draft.system, entries: draft.entries }
      const saved = committedFor(id)
      return saved ? { system: saved.system, entries: saved.entries } : null
    },
    [drafts, committedFor]
  )

  const resolvedActiveId = activeId
  const active = workingFor(activeId)
  const missing = activeId !== STOCK_ID && !active

  const select = React.useCallback(
    (id: string) => {
      endGesture()
      router.push(`/${id}/system`)
    },
    [router]
  )
  const href = React.useCallback((path = "") => `/${activeId}${path}`, [activeId])

  const putWorking = React.useCallback(
    (id: string, working: Working, savedHash?: string) => {
      const saved = committedFor(id)
      if (saved && sameWorking(saved, working)) {
        setDraft(id, null)
        return
      }
      setDraft(id, {
        version: 1,
        savedHash: savedHash ?? draftSnapshot()[id]?.savedHash ?? saved?.hash ?? "",
        system: working.system,
        entries: working.entries,
      })
    },
    [committedFor]
  )

  const synced = React.useCallback((id: string, current: Working): History => {
    const history = historySnapshot()[id]
    if (!history) return startHistory(current)
    const now = present(history)
    if (now.system === current.system && now.entries === current.entries) return history
    return sameWorking(now, current) ? replacePresent(history, current) : remoteStep(history, current)
  }, [])

  const commitTo = React.useCallback(
    (id: string, next: Working, step: StepOptions = {}) => {
      const current = workingFor(id)
      if (!current) return
      const { key, title } = typeof step === "string" ? { key: step, title: undefined } : step
      const tidied = tidy(next)
      if (tidied === current || sameWorking(tidied, current)) return
      const history = commitStep(synced(id, current), tidied, { merge: continuesGesture(id, key), title })
      openGesture(id, key)
      setHistory(id, history)
      putWorking(id, tidied)
    },
    [workingFor, synced, putWorking]
  )

  const update = React.useCallback(
    (recipe: (working: Working) => Working, step?: StepOptions) => {
      if (!active) {
        onReadOnlyEdit.current?.()
        return
      }
      const next = recipe(active)
      if (next === active) return
      if (frameHost) {
        const message: FrameMessage = { type: MESSAGE, action: "commit", id: active.system.id, working: next, step }
        frameHost.postMessage(message, window.location.origin)
        return
      }
      commitTo(active.system.id, next, step)
    },
    [active, frameHost, commitTo]
  )

  const activeKey = active?.system.id
  const history = activeKey ? (histories[activeKey] ?? null) : null

  const move = React.useCallback(
    (change: (history: History) => History) => {
      if (!active) return false
      const id = active.system.id
      if (!historySnapshot()[id]) return false
      const before = synced(id, active)
      const after = change(before)
      endGesture()
      setHistory(id, after)
      if (after.position === before.position) return false
      putWorking(id, present(after))
      const forward = after.position > before.position
      const moved = Math.abs(after.position - before.position)
      const step = forward ? after.steps[after.position - 1] : before.steps[before.position - 1]
      const landed = after.position === 0 ? "Session start" : after.steps[after.position - 1].label.title
      setAnnouncement(
        moved > 1 ? `${forward ? "Went forward" : "Went back"} to ${landed}` : `${forward ? "Redid" : "Undid"} ${step.label.title}`
      )
      return true
    },
    [active, synced, putWorking]
  )

  const toHost = React.useCallback(
    (action: "undo" | "redo") => {
      if (!frameHost) return false
      const message: FrameMessage = { type: MESSAGE, action }
      frameHost.postMessage(message, window.location.origin)
      return true
    },
    [frameHost]
  )

  const undoStep = React.useCallback(() => toHost("undo") || move(undoHistory), [toHost, move])
  const redoStep = React.useCallback(() => toHost("redo") || move(redoHistory), [toHost, move])
  const undo = React.useCallback(() => void undoStep(), [undoStep])
  const redo = React.useCallback(() => void redoStep(), [redoStep])
  const jumpTo = React.useCallback((position: number) => void move((h) => jumpHistory(h, position)), [move])

  React.useEffect(() => watchGestures(), [])

  React.useEffect(() => {
    if (!active || frameHost) return
    const id = active.system.id
    const current = historySnapshot()[id]
    if (!current) return
    const next = synced(id, active)
    if (next !== current) setHistory(id, next)
  }, [active, frameHost, synced])

  const onFrameMessage = React.useEffectEvent((event: MessageEvent) => {
    if (event.origin !== window.location.origin) return
    const data = event.data as FrameMessage | null
    if (data?.type !== MESSAGE) return
    if (data.action === "commit") commitTo(data.id, data.working, data.step)
    else if (data.action === "undo") undoStep()
    else redoStep()
  })

  React.useEffect(() => {
    if (frameHost) return
    const self = window as HostWindow
    self[HOST_FLAG] = true
    const listener = (event: MessageEvent) => onFrameMessage(event)
    window.addEventListener("message", listener)
    return () => {
      self[HOST_FLAG] = false
      window.removeEventListener("message", listener)
    }
  }, [frameHost])

  const onShortcut = React.useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || event.altKey) return
    const mac = isMac()
    if (mac ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) return
    const key = event.key.toLowerCase()
    const wantsUndo = key === "z" && !event.shiftKey
    const wantsRedo = (key === "z" && event.shiftKey) || (!mac && key === "y" && !event.shiftKey)
    if ((!wantsUndo && !wantsRedo) || isTextField(event.target)) return
    if (wantsRedo ? redoStep() : undoStep()) event.preventDefault()
  })

  React.useEffect(() => {
    const listener = (event: KeyboardEvent) => onShortcut(event)
    window.addEventListener("keydown", listener)
    return () => window.removeEventListener("keydown", listener)
  }, [])

  const ids = React.useMemo(() => {
    const all = new Set([...committed.map((c) => c.system.id), ...Object.keys(drafts)])
    return [...all]
  }, [committed, drafts])

  const systems: SystemSummary[] = React.useMemo(
    () =>
      ids
        .map((id) => {
          const working = workingFor(id)!
          return { id, name: working.system.name, saved: !!committedFor(id), dirty: !!drafts[id] }
        })
        .sort((a, b) => a.name.localeCompare(b.name)),
    [ids, workingFor, committedFor, drafts]
  )

  const uniqueName = React.useCallback(
    (base: string) => {
      const names = new Set(systems.map((s) => s.name.toLowerCase()))
      let name = base
      for (let n = 2; names.has(name.toLowerCase()); n++) name = `${base} ${n}`
      return name
    },
    [systems]
  )

  const uniqueId = React.useCallback(
    (name: string) => {
      const base = slug(name) || "system"
      const taken = new Set([...ids, ...reservedSystemIds])
      let id = idPattern.test(base) ? base : "system"
      for (let n = 2; taken.has(id); n++) id = `${base}-${n}`
      return id
    },
    [ids]
  )

  const create: Api["create"] = React.useCallback(
    (name, start) => {
      const id = uniqueId(name)
      let working: Working
      if (start.kind === "duplicate") {
        const source = start.from === STOCK_ID ? null : workingFor(start.from)
        working = source
          ? { system: { ...clone(source.system), id, name, origin: { kind: "duplicate", from: start.from } }, entries: clone(source.entries) }
          : { system: newSystem(id, name, { kind: "stock" }), entries: {} }
      } else if (start.kind === "preset") {
        working = { system: start.build(newSystem(id, name, { kind: "preset", preset: start.preset })), entries: {} }
      } else {
        const system = newSystem(id, name, { kind: "stock" })
        working = { system: start.build ? start.build(system) : system, entries: {} }
      }
      putWorking(id, working, "")
      return id
    },
    [uniqueId, workingFor, putWorking]
  )

  const rename = React.useCallback(
    (name: string) => update((w) => ({ ...w, system: { ...w.system, name: name.trim() || w.system.name } }), "rename"),
    [update]
  )

  const renameSystem = React.useCallback(
    (id: string, name: string) => {
      const working = workingFor(id)
      if (!working || !name.trim()) return
      commitTo(id, { ...working, system: { ...working.system, name: name.trim() } })
    },
    [workingFor, commitTo]
  )

  const discard = React.useCallback(
    (id: string) => {
      const saved = committedFor(id)
      const current = workingFor(id)
      endGesture()
      setHistory(id, saved && current ? discardStep(synced(id, current), { system: saved.system, entries: saved.entries }) : null)
      setDraft(id, null)
    },
    [committedFor, workingFor, synced]
  )

  const request = React.useCallback(async (body: unknown): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> => {
    try {
      const response = await fetch("/api/design-systems", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      })
      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>
      if (Array.isArray(data.committed)) setCommitted(data.committed as Committed[])
      return { ok: response.ok, status: response.status, data }
    } catch {
      return { ok: false, status: 0, data: { error: "Couldn't reach the dev server. Saving only works while npm run dev is running." } }
    }
  }, [])

  const failure = (data: Record<string, unknown>, status: number): SaveResult => ({
    ok: false,
    error: String(data.error ?? `Request failed (${status})`),
    issues: data.issues as { where: string; message: string }[] | undefined,
    conflict: data.conflict === true,
  })

  const save = React.useCallback(
    async (force = false): Promise<SaveResult> => {
      if (!active) return { ok: false, error: "Stock is read-only." }
      const id = active.system.id
      const { ok, status, data } = await request({
        action: "save",
        working: active,
        expectedHash: drafts[id]?.savedHash ?? committedFor(id)?.hash ?? "",
        force,
      })
      if (!ok) return failure(data, status)
      endGesture()
      setHistory(id, markSaved(synced(id, active)))
      setDraft(id, null)
      return { ok: true }
    },
    [active, drafts, committedFor, request, synced]
  )

  const remove = React.useCallback(
    async (id: string): Promise<SaveResult> => {
      if (committedFor(id)) {
        const { ok, status, data } = await request({ action: "delete", id })
        if (!ok) return failure(data, status)
      }
      setHistory(id, null)
      setDraft(id, null)
      return { ok: true }
    },
    [committedFor, request]
  )

  const proposals = React.useMemo(
    () => (active ? (committedFor(active.system.id)?.proposals ?? {}) : {}),
    [active, committedFor]
  )

  const rejectProposal = React.useCallback(
    async (entry: string): Promise<SaveResult> => {
      if (!active) return { ok: false, error: "Stock is read-only." }
      const { ok, status, data } = await request({ action: "dismiss-proposal", id: active.system.id, entry })
      return ok ? { ok: true } : failure(data, status)
    },
    [active, request]
  )

  const acceptProposal = React.useCallback(
    async (entry: string): Promise<SaveResult> => {
      const proposal = proposals[entry]
      if (!active || !proposal) return { ok: false, error: "No proposal to accept." }
      const { note: _note, ...tuning } = proposal
      void _note
      update((w) => ({ ...w, entries: { ...w.entries, [entry]: { ...emptyEntryTuning(entry), ...tuning } as EntryTuningFile } }))
      return rejectProposal(entry)
    },
    [active, proposals, update, rejectProposal]
  )

  const value: Api = {
    restored,
    committed,
    systems,
    activeId: resolvedActiveId,
    active,
    workingFor,
    missing,
    readOnly: !active,
    update,
    undo,
    redo,
    jumpTo,
    canUndo: !!history && historyCanUndo(history),
    canRedo: !!history && historyCanRedo(history),
    history,
    select,
    href,
    create,
    rename,
    renameSystem,
    remove,
    discard,
    save,
    committedFor,
    proposals,
    acceptProposal,
    rejectProposal,
    setReadOnlyHandler,
    uniqueName,
  }

  return (
    <Context.Provider value={value}>
      {children}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </Context.Provider>
  )
}
