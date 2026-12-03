# 27. Tokens link to palette steps, both ways

- Status: Accepted
- Date: 2026-12-02

## Context

A token could already point at a step (`palette:jade-8`, ADR 0006), but only by accident: `setColor` turned any value that happened to equal a step into a reference, and anything else stayed raw with no sign. Nothing showed which tokens used a step, editing a token never changed the palette, and a palette could drift away from the theme it was meant to describe. claude theme v1 shows the result: its palette is still the Jade seed, so its home card band is green, while all 54 of its colour tokens are raw values that no step matches.

## Decisions

### A link is a stored reference, made on purpose

- Choosing a step stores `palette:<scale>-<n>`: the palette swatches in the tuner, Nearest steps and "Use in theme" on the palette page, and Link tokens. `setColor` no longer snaps a raw value to a step that happens to match.
- A linked token's colour controls edit the step, not the token. Every token linked to that step changes with it, and the status block lists them before you drag. The text field shows the reference, so typing a colour there, or Unlink, makes the token raw again.
- An opaque raw override is "not in the palette". Its row shows the colour beside the nearest step and offers Use nearest, Make nearest match (move that step to this colour, keeping it linked) and Add to palette (a new scale and key colour built around it, previewed first). Stock values aren't flagged, and neither are translucent colours or `token:` references.

### The palette page shows both directions

- Each step shows how many tokens link to it, and the step inspector lists them, entry tokens included.
- A banner counts the tokens not in the palette and opens Link tokens. It groups colours within ΔE 2 of each other and shows each group's value, the tokens it's used for, and its colour beside the step it would link to (ADR 0028). That step starts as the nearest one. Pick another step opens the whole palette, with the nearest step marked N, and a pick replaces the step in the comparison. Nothing is linked until Link to <step> is pressed. Add to palette first previews the new scale beside the nearest existing one. Each choice is one history step (ADR 0026).

### Rebuild from tokens

- "Rebuild from tokens" proposes a scale for each family of colours the tokens use: Neutral, one scale per status token, and hue clusters 25° wide for the rest. The preview can rename a scale or merge it into another, and nothing is written until you apply it.
- A scale is generated from the family's key colour on the palette's current curves. The family's distinct colours then replace the generated steps nearest in lightness, kept in lightness order, so every token keeps its exact colour as a step. Tokens set by the system win over stock values when steps run short.
- Neutrals that don't fit in twelve steps split by tint: pure greys, then greys clustered by hue 60° wide. The family with the most tokens set by the system is Neutral. claude theme v1 splits into its own warm neutrals, the stock greys shadcn left behind, and one blue grey.
- When a merge still leaves more than twelve colours, the closest pair merges until twelve are left, and the preview counts the tokens that will stay unlinked. Link tokens then picks them up.
- Applying replaces the scales and key colours, relinks every system and entry token within ΔE 0.25 of a step, and is one history step.

### New systems start from stock

A new system's palette, and the Stock view's, is `paletteFromStock`: shadcn's twelve greys as Neutral, plus Danger, Warning, Success and Info generated from the stock status colours. Every stock token then matches a step. Reset all on the palette page goes back to it.

## Considered

- Snapping on every edit, as before. It linked tokens by coincidence and silently broke the link on the next nudge.
- Linking at ΔE 2 instead of 0.25. A rebuild would then change colours the user had set, which it promises not to do. Link tokens is where a small change is shown and accepted.
- One neutral scale per scheme, as Radix does. It would double every neutral reference and the theme presets' maths.
- Placing the root colour at a fixed step, such as step 9. A dark colour would pull the whole scale dark, and step N would stop meaning the same lightness in every scale, which the theme presets rely on. The root goes at the step whose lightness matches it, and the preview shows where.
