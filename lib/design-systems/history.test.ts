import assert from "node:assert/strict"
import { test } from "node:test"

import {
  HISTORY_LIMIT,
  TRIM_BATCH,
  canRedo,
  canUndo,
  commit,
  describe,
  discard,
  jump,
  markSaved,
  present,
  redo,
  remote,
  replacePresent,
  start,
  undo,
  type History,
} from "./history.ts"
import type { Working } from "./schema.ts"

const step = (l: number) => ({ l, c: 0.1, h: 160 })

function base(): Working {
  const steps = Array.from({ length: 12 }, (_, i) => step(1 - i / 20))
  return deepFreeze({
    system: {
      version: 1,
      id: "jade",
      name: "Jade",
      origin: { kind: "stock" },
      tokens: { light: { "--primary": "palette:jade-9" }, dark: {}, theme: {} },
      palette: {
        scales: [{ id: "jade", name: "Jade", steps, original: steps, hidden: false }],
        keys: [],
      },
    },
    entries: {},
  } as Working)
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) deepFreeze(child)
    Object.freeze(value)
  }
  return value
}

const withToken = (working: Working, token: string, value: string): Working =>
  deepFreeze({
    ...working,
    system: { ...working.system, tokens: { ...working.system.tokens, light: { ...working.system.tokens.light, [token]: value } } },
  })

const withStep = (working: Working, index: number, l: number): Working => {
  const [scale] = working.system.palette.scales
  const steps = scale.steps.map((s, i) => (i === index ? step(l) : s))
  return deepFreeze({
    ...working,
    system: { ...working.system, palette: { ...working.system.palette, scales: [{ ...scale, steps }] } },
  })
}

function edits(count: number) {
  let history: History = start(base())
  for (let i = 0; i < count; i++) history = commit(history, withToken(present(history), "--ring", `oklch(0.${i + 10} 0 0)`))
  return history
}

test("undo then redo returns the same state", () => {
  const history = edits(3)
  assert.equal(present(redo(undo(history))), present(history))
})

test("n commits then n undos return the root", () => {
  let history = edits(5)
  for (let i = 0; i < 5; i++) history = undo(history)
  assert.equal(present(history), history.root)
  assert.equal(canUndo(history), false)
})

test("a commit after undo discards the redo steps", () => {
  let history = undo(undo(edits(4)))
  assert.equal(canRedo(history), true)
  history = commit(history, withToken(present(history), "--accent", "palette:jade-3"))
  assert.equal(canRedo(history), false)
  assert.equal(history.steps.length, 3)
})

test("a commit that changes nothing adds no step", () => {
  const history = edits(2)
  assert.equal(commit(history, present(history)), history)
})

test("undo and redo at the ends return the same history", () => {
  const empty = start(base())
  assert.equal(undo(empty), empty)
  assert.equal(redo(empty), empty)
})

test("a merged commit keeps one step and labels the whole gesture", () => {
  let history = start(base())
  history = commit(history, withStep(present(history), 4, 0.5))
  history = commit(history, withStep(present(history), 4, 0.45), { merge: true })
  history = commit(history, withStep(present(history), 4, 0.4), { merge: true })
  assert.equal(history.steps.length, 1)
  assert.equal(history.steps[0].label.title, "Changed Jade 5")
  assert.equal(present(undo(history)), history.root)
})

test("a merged commit back to the start removes the step", () => {
  let history = start(base())
  const original = present(history).system.palette.scales[0].steps[4].l
  history = commit(history, withStep(present(history), 4, 0.5))
  history = commit(history, withStep(present(history), 4, original), { merge: true })
  assert.equal(history.steps.length, 0)
})

test("a commit never merges into a saved step", () => {
  let history = commit(start(base()), withStep(base(), 4, 0.5))
  history = markSaved(history)
  history = commit(history, withStep(present(history), 4, 0.4), { merge: true })
  assert.equal(history.steps.length, 2)
})

test("a remote change is a step undo stops at", () => {
  let history = edits(2)
  history = remote(history, withToken(present(history), "--primary", "oklch(0.5 0.2 30)"))
  assert.equal(history.steps.at(-1)!.kind, "remote")
  assert.equal(history.steps.at(-1)!.label.title, "Changed in another tab")
  assert.equal(canUndo(history), false)
  assert.equal(undo(history), history)
  history = commit(history, withToken(present(history), "--ring", "palette:jade-6"))
  history = undo(undo(history))
  assert.equal(history.position, 3)
})

test("jump clamps to the barrier and the last step", () => {
  let history = remote(edits(2), withToken(present(edits(2)), "--primary", "x"))
  history = commit(history, withToken(present(history), "--ring", "y"))
  assert.equal(jump(history, 0).position, 3)
  assert.equal(jump(undo(history), 99).position, 4)
})

test("discard is an undoable step", () => {
  let history = edits(2)
  history = discard(history, history.root)
  assert.equal(history.steps.at(-1)!.label.title, "Discarded changes")
  assert.equal(present(history), history.root)
  assert.notEqual(present(undo(history)), history.root)
})

test("history keeps at most the limit plus a batch, trimming from the start", () => {
  const history = edits(HISTORY_LIMIT + TRIM_BATCH + 5)
  assert.ok(history.steps.length <= HISTORY_LIMIT + TRIM_BATCH)
  assert.ok(history.steps.length >= HISTORY_LIMIT)
  assert.equal(history.position, history.steps.length)
  assert.equal(present(history).system.tokens.light["--ring"], `oklch(0.${HISTORY_LIMIT + TRIM_BATCH + 14} 0 0)`)
})

test("trimming moves the saved mark with the steps", () => {
  let history = edits(HISTORY_LIMIT)
  history = markSaved(history)
  const savedState = present(history)
  for (let i = 0; i < TRIM_BATCH; i++) history = commit(history, withToken(present(history), "--accent", `v${i}`))
  assert.notEqual(history.saved, null)
  assert.equal(history.steps[history.saved! - 1].state, savedState)
})

test("labels name a single palette step, a scale and a token", () => {
  assert.equal(describe(base(), withStep(base(), 0, 0.9))!.title, "Changed Jade 1")
  assert.equal(describe(base(), withStep(withStep(base(), 0, 0.9), 3, 0.6))!.title, "Changed Jade")
  const token = describe(base(), withToken(base(), "--primary", "oklch(0.5 0.2 30)"))!
  assert.equal(token.title, "Changed --primary")
  assert.deepEqual(token.areas, ["colors"])
  assert.deepEqual(token.changes, ["--primary (light)"])
})

test("a label counts changes across areas and keeps an explicit title", () => {
  const both = withToken(withStep(base(), 2, 0.7), "--ring", "palette:jade-3")
  const label = describe(base(), both)!
  assert.equal(label.title, "Changed 2 values")
  assert.deepEqual(label.areas, ["palette", "colors"])
  assert.equal(describe(base(), both, "Fixed off-palette tokens")!.title, "Fixed off-palette tokens")
})

test("replacing the present swaps the state without adding a step", () => {
  const history = edits(2)
  const saved = withToken(present(history), "--ring", "oklch(0.11 0 0)")
  const next = replacePresent(history, saved)
  assert.equal(next.steps.length, 2)
  assert.equal(present(next), saved)
  assert.equal(present(replacePresent(start(base()), saved)), saved)
})
