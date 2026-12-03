# 26. Undo history

- Status: Accepted
- Date: 2026-12-02

## Context

Undo used to live in the provider's React state: up to 100 whole copies of a system's working document, with edits under the same key merged when they came within 800ms. Steps had no names and nothing showed them. Only the palette page listened for Cmd+Z. Each preview iframe mounted its own provider and wrote drafts itself, so its edits landed in a history nobody could see. When a draft changed in another tab or a frame, the parent re-read it without recording anything, so the next undo restored an older copy and silently threw that change away.

Upcoming palette features change many values at once: editing a step that tokens link to, fixing every off-palette token, and rebuilding the palette from tokens. Each needs to undo as one named step. The research behind this ADR compared Photoshop, Affinity, Penpot, Figma, tldraw, Excalidraw, Yjs, ProseMirror, CodeMirror and Lexical.

## Decisions

### What the user sees

- One history per design system for the session. It isn't saved: it clears when the tab closes or reloads, and the draft, which is saved, keeps the work. The board says so.
- History is linear. An edit after undo throws away the undone steps.
- Undo, Redo and the History board sit in the top bar on every system page. The board lists Session start, then each step oldest first. A row is the state after its step, so clicking one undoes or redoes until it's current. The current row is marked. Undone rows stay, dimmed and labelled "Undone", until a new edit replaces them.
- Each row shows its name, then where it happened (Palette, Colours, Theme, Components, System), then a "N changes" disclosure when it touched more than one value. Each datum gets its own line.
- Undo, redo and jumps are announced in a polite status region that the provider renders.
- Cmd+Z and Shift+Cmd+Z work everywhere on a Mac, and Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z elsewhere. Text fields, textareas, selects and contenteditable keep their own undo. The handler skips events already handled and only takes the key when there was something to undo.
- Discard is a step that can be undone, not a wipe. Save isn't a step: it marks the row that matches the saved files. Deleting a system clears its history.

### Names come from the change

`lib/design-systems/history.ts` names a step by comparing the document before and after it: "Changed Jade 5", "Hid Aqua", "Changed --primary", "Tuned review-deck", or "Changed 7 values" when the changes are spread out. Callers don't have to name ordinary edits. Bulk actions pass a title ("Reset palette to the starting colours", "Applied the Jade preset"), which wins over the derived name. The list of changes comes from the same comparison.

### A step ends with the gesture, not a timer

`update(recipe, step)` takes a key. An edit merges into the open step when it has the same key and system and the gesture hasn't ended. A gesture ends on pointer up, focus leaving a control, Enter, Escape or Tab. While nothing is held and no text field has focus, keyboard nudges under the same key also merge when they come within 500ms of each other. So a slow drag is one step, two drags are two steps, and typing in a name field is one step until you leave it. If a merged step ends where it started, the step is dropped. A step that's marked as saved never merges.

### Whole documents with shared structure

Each step stores the whole working document. Recipes rebuild only the path they change, so steps share everything else and stay small. Whole documents make jumps simple (moving a pointer) and need no hand-written inverse for bulk actions. History keeps 100 steps, and trims from the start in batches of 20 so it doesn't reslice on every edit. If history ever needs to survive a reload or replay over another tab's changes, the next step is patches (Immer's `produceWithPatches`), not bigger snapshots.

### One writer, and changes from elsewhere are barriers

- History lives in a module-level store next to the drafts (`history-store.ts`), read with `useSyncExternalStore`. It's changed only from event handlers, never inside state updaters, so StrictMode's double calls can't add steps twice.
- The top-level page is the only writer. A provider inside an iframe whose parent is a provider page runs as a frame: its edits, undo and redo are sent to the parent with `postMessage`, and the parent records and writes them. The parent accepts messages only from its own origin. A frame opened on its own in a tab writes for itself as before.
- When a system's draft no longer matches its history (another tab edited it), the history records a "Changed in another tab" step before anything else happens. Undo stops at that step, so undoing can never throw away someone else's change.
- A jump writes the draft once, so frames and other tabs never see the steps in between.

## Considered

- Libraries. zundo needs zustand and has no names or grouping. redux-undo needs redux and hasn't shipped since 2023. use-undo is local to one component. travels is capable but new and lightly used. The store here is small and fits the drafts store that already exists.
- Branching history, as in Photoshop's non-linear mode or Vim's undo tree. People find it confusing. Named pins ("Before rebuild") are the planned safety net if one is needed.
- Undo toasts alone. A toast disappears and is easy to miss with a screen reader, so the board is the lasting way back.
