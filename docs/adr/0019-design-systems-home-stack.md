# 19. The design systems home stack

- Status: Accepted
- Date: 2026-12-01

## Context

The design systems home at `/` shows every local system. It was a grid of cards with an Import step. With a handful of systems per GitHub organization, a grid gave each one little presence, and Import duplicated what Pull already does. The new home was mocked and tuned in the home carousel artifact (claude.ai/artifact/JDUeNDBNdz5rqY8PPFBq7j) before being built. `components/showcase/design-systems/iso-stack.tsx` is the stack and `home.tsx` is the page around it.

## Decisions

### An isometric stack, one organization at a time

- Cards sit on the window's diagonal. The focused card is in the middle, the cards ahead run up toward the top-right corner, and the cards already passed run out toward the bottom-left.
- One organization shows at a time, picked from a menu beside the caption, with a search. Organizations come from each system's GitHub repo. Systems that have never shipped have no owner and are grouped as "On this Mac only". Until Ship's status arrives, every system shows.
- "All", at the top of the menu, stacks every system in one stack, grouped by organization in the menu's order. It's the default, and the view it falls back to when the chosen organization has no systems left.
- The stack stops at its first and last card. With a few systems, looping only confuses.
- There's no Import dialog. Pull clones and updates systems (ADR 0008).

### Geometry

`TUNE` holds the values from the mock, in these units:

- `skew`, `rotation` (around each card's vertical axis) and `tilt` (around its horizontal axis) are degrees.
- `gap` is the distance between cards along the diagonal, as a share of a card's width. `passedGap` multiplies it for cards already passed, so they clear the focused one.
- `offsetX` and `offsetY` move the whole stack, as a share of the window.
- `cardShare` is a card's width as a share of the window, with `minCard` px as the floor.
- A card is tall enough to read as square once turned and tilted: its visible width is `w · 0.9 · cos(rotation)` and its visible height is `h · cos(tilt)`.
- Card contents render at `BASE_WIDTH` (320) and scale to the card, so they look the same at any size.
- `slide` is how far a hovered card slides out along its own top edge, as a share of its width. The slide is the last transform, so it happens in the card's own frame.

### The card shows its details on the right

When a card slides out, the cards in front still cover its lower left. At 1440 × 900 that's roughly the left 28% below the top 29%. Hiding things on cards that aren't hovered is fine. The layout was tuned in the Card Lab artifact (claude.ai/artifact/Ab1awK4PCJMZG4HP3h1cgr).

- The card has 19px padding and a 21px gap, in its 320 base px.
- The name runs along the top, which every card in the stack shows. There are no status dots; the status colours are icon tiles in the column instead.
- The vertical palette band, 12px wide, sits on the right edge and shows all 12 steps of the first five scales.
- Everything else is in a column against the band, at the bottom of the card: a subtitle that wraps, the four status colours as icon tiles, and the sample components, 16px apart. The column is 159px, 64% of the space left of the band. Its left edge is at 109px, and the cards in front cover at most the left 94px between 1280 and 2560 px windows.
- The stack draws each card inside a button, so the card sets its own text alignment.
- Spacing inside the column comes from the font, not from fixed values. `--py` is 0.4em, `--hl` is the half-leading `(1lh - 1cap) / 2`, and `--u` is `--py + --hl`. Controls are padded `--py` by `--u`, so a label's visible space is the same on all four sides. Gaps between controls are `--u`, and the sample box's padding is `2 × --u`. Text is trimmed to its capitals and baseline with a negative `(1cap - 1lh) / 2` margin, so the space around it is the space you see.

### Motion

- Every wheel or trackpad tick moves the stack by its own amount, `pxPerCard` px per card.
- When scrolling stops for `settleMs`, the stack commits to the next card once you've scrolled `commit` of a card in that direction. Otherwise it settles back.
- Movement eases out over `duration` ms (cubic) and restarts from wherever the stack is on every change.

### Hover

A card's plane maps to the stage through a homography taken from its computed transform, and the inverse takes the pointer back into the card's own frame. Hover follows these rules, checked every frame:

1. Inside the hovered card's safe area, keep it. `SHAPE` is that area, a polygon drawn in the mock's editor on a slid-out card, in shares of the card's width and height.
2. Otherwise the candidate is the front card under the pointer, judged where the cards rest, so a card sliding out can never change which card is under the pointer.
3. In a gap, keep the hovered card while the pointer is within `release` (a share of card width) of its safe area. Then take the nearest card within `reach`, or nothing, and the focused card leads.
4. A new candidate has to hold for `dwellMs` before it takes over.

A click opens the hovered card, which may not be the one under the pointer while the pointer is in the safe area.

### Caption

The large caption beside the stack shows one piece of data per line, then the system's actions. It changes once, after the stack and the pointer settle: the wanted card has to hold for `captionSettle` seconds while the stack moves slower than `captionSlow` cards per second. So a fast scroll or a quick sweep across cards doesn't flicker through every name.

### Rendering

- Only cards close enough to the window are drawn, clamped to the list. The range is clamped again when rendering, because a render can still carry the previous list's range after the list shrinks.
- A card registers with the frame loop and is placed at once, so a new card never flashes unplaced.
