# 29. Palette scales and key colours are deleted, not hidden

- Status: Accepted
- Date: 2026-12-02

## Context

Scales and key colours could be hidden. Hiding was meant to unclutter the palette page, but each part of the app treated a hidden scale differently. The page's nearest-step hints skipped it, while the Link tokens dialog and the tuner still offered it as the nearest step. The CSS variables left it out, but Ship kept it if a token used it. People saw a scale they had hidden come back as "Nearest", with no way to tell why.

## Decision

- Hiding is gone. A scale or key colour is either in the palette or deleted. The `hidden` field is no longer part of `Scale` or `KeyColor`. A `hidden` left in an existing `system.json` is ignored, so a scale that was hidden shows again until it's deleted.
- Each row on the palette page shows a delete button, then the name, then the swatches. Clicking the name turns it into a text field: Enter or clicking away saves, and Escape cancels.
- Delete always asks first. The confirmation shows the scale's twelve steps, then lists the system tokens that will become standalone colours, each with its colour. Entry tokens that move to another step are listed separately, with their colour before beside after (ADR 0028). A tooltip says colours can be relinked on the palette page. Cancel is focused, and Delete is the destructive button.
- What deleting a scale does to the tokens linked to it (`deleteScale` in `lib/design-systems/links.ts`):
  - A system token keeps its colour as a raw value and is unlinked. It then shows in the Link tokens banner, where it can be linked again.
  - An entry token can't hold a raw colour (ADR 0027), so it moves to the nearest step left in the palette. If no scale is left, the entry's override is removed.
- A delete is one named step in the undo history.

## Consequences

- Every reader of the palette sees the same scales: the grid, nearest steps, presets, the tuner, the CSS variables and Ship.
- Deleting a scale no longer refuses when tokens use it, and the confirmation shows what changes instead. Seed key colours can be deleted too.
- Exporting the palette no longer has an "include hidden" option.
