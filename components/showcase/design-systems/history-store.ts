"use client"

import type { History } from "@/lib/design-systems/history"

const KEY_NUDGE_MS = 500

let histories: Record<string, History> = {}
const listeners = new Set<() => void>()

export function historySnapshot() {
  return histories
}

export function subscribeHistories(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function setHistory(id: string, history: History | null) {
  if ((histories[id] ?? null) === history) return
  const next = { ...histories }
  if (history) next[id] = history
  else delete next[id]
  histories = next
  for (const listener of listeners) listener()
}

type OpenStep = { id: string; key: string; at: number }

let open: OpenStep | null = null
let pointerHeld = false
let boundaryUsers = 0

const close = () => {
  open = null
}

const onPointerDown = () => {
  pointerHeld = true
}

const onPointerUp = () => {
  pointerHeld = false
  setTimeout(close)
}

const onKeyDown = (event: KeyboardEvent) => {
  if (event.key === "Enter" || event.key === "Escape" || event.key === "Tab") close()
}

export function isTextField(element: EventTarget | null) {
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) return true
  if (element instanceof HTMLInputElement) return !["range", "checkbox", "radio", "color", "button"].includes(element.type)
  return element instanceof HTMLElement && element.isContentEditable
}

export function watchGestures() {
  if (!boundaryUsers++) {
    window.addEventListener("pointerdown", onPointerDown, true)
    window.addEventListener("pointerup", onPointerUp, true)
    window.addEventListener("pointercancel", onPointerUp, true)
    window.addEventListener("focusout", close, true)
    window.addEventListener("keydown", onKeyDown, true)
    window.addEventListener("blur", onPointerUp)
  }
  return () => {
    if (--boundaryUsers) return
    window.removeEventListener("pointerdown", onPointerDown, true)
    window.removeEventListener("pointerup", onPointerUp, true)
    window.removeEventListener("pointercancel", onPointerUp, true)
    window.removeEventListener("focusout", close, true)
    window.removeEventListener("keydown", onKeyDown, true)
    window.removeEventListener("blur", onPointerUp)
  }
}

export function continuesGesture(id: string, key: string | undefined) {
  if (key === undefined || !open || open.id !== id || open.key !== key) return false
  return pointerHeld || isTextField(document.activeElement) || Date.now() - open.at < KEY_NUDGE_MS
}

export function openGesture(id: string, key: string | undefined) {
  open = key === undefined ? null : { id, key, at: Date.now() }
}

export const endGesture = close
