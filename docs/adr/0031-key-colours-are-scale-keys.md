# 31. Key colours are their scales' key steps

- Status: Accepted
- Date: 2026-12-02

## Context

Key colours were a list of their own in `palette.keys`, next to the scales. A key could exist without a scale (the seed keys Mutton-fat, Celadon and others), and a scale without a key. Deleting a scale left its key behind. The page tried to tie them together with a "nearest step" hint under each key, which pointed at whatever step happened to be closest, often in an unrelated scale.

## Decision

- A key colour is a step of a scale, not a stored colour. `palette.keys` and the `KeyColor` type are gone. `keyIndex(scale)` in `lib/palette.ts` names the step: the generator's key step for a generated scale, the step with the most chroma for a hand-made one, and step 9 for a grey.
- The Key colours section shows one card per scale: the key step's colour, the scale's name and the scale's 12 steps with the key step marked. Clicking a card selects that step in the inspector. Renaming a card renames the scale. Deleting a card deletes the scale, with the usual confirmation (ADR 0029).
- Keys with no scale are dropped. A `keys` list left in a `system.json` or a draft is ignored and removed on the next Save. Its hash is still taken from the file as stored, so an open draft still saves without a conflict.
- Presets, Add to palette and Rebuild palette make scales only.
- The palette export has no separate key colour variables. Each key is already a step.

## Consequences

- A scale and its key colour can't drift apart. Deleting a scale deletes its key colour.
- A hand-made scale's key step is derived, so editing that scale's steps can move its key to another step.
- The Key colours section repeats the scales at a glance.
