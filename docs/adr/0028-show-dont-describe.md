# 28. Show visual choices side by side, don't describe them

- Status: Accepted
- Date: 2026-12-02

## Context

The first palette link UI (ADR 0027) asked people to decide from text. "Nearest is Info 12" and "ΔE 2.3" were meant to explain how far off a token was, and the key colour cards still said "≈ Obsidian 3 · ΔE 1.9". Nobody can picture a ΔE, and nobody remembers what Obsidian 3 looks like well enough to compare it with a colour on another part of the screen. The same goes for a radius in rem, a lightness value or a font name.

## Decision

- When a UI asks someone to choose or tune something visual (colour, radius, spacing, layout, type), it renders the options next to each other: the current value beside each proposal, the before beside the after.
- Swatches and previews are big enough to compare, and they sit edge to edge or in one row, so the eye doesn't have to travel.
- A name or number may label a preview, on its own line (one datum per line). It never stands in for the preview, and a bare metric like ΔE isn't shown.
- Confirmations for changes that add or move visual values preview the result, such as the whole new scale with the root colour marked, before anything is written.

## Consequences

- The Link tokens dialog, the tuner's link status and the palette page's nearest-step hints show current and nearest swatches side by side, and ΔE is gone from the UI. Adding a scale previews all twelve steps first.
- New tuning UI is reviewed against this rule. It's in `CLAUDE.md` with the other invariants.
