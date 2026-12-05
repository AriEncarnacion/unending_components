# 30. Text sizes come from the type scale

- Status: Accepted
- Date: 2026-12-02

## Context

A design system tunes its type through the `--text-*` variables (`lib/design-systems/type-scale.ts`). Changing the base size scales every step, so `text-xs` through `text-9xl` follow the system. The showcase and one entry had sizes like `text-[0.6rem]`, `text-[9px]` and `fontSize: 12` that bypass those variables. They stayed the same whatever the system set, so the showcase showed type the system didn't ask for, and an installed entry would too.

## Decision

- Text sizes are type scale steps: `text-xs` through `text-9xl`. The smallest is `text-xs`. There is no smaller step, and none is invented.
- A size relative to the surrounding text, such as `text-[0.85em]`, is allowed, because it still follows the scale it sits in.
- The `unending/no-fixed-text-size` ESLint rule (`lint/no-fixed-text-size.mjs`) rejects arbitrary absolute text sizes (`text-[11px]`, `text-[0.6rem]`) and absolute `fontSize` values in style objects and JSX attributes, everywhere, with no suppressions.

## Consequences

- Every label, caption and badge changes size with the system's type setting.
- Text that used to sit below `text-xs` is now `text-xs`. Places that were tight, like the palette grid cells and the home page thumbnails, were checked for overflow at the new size.
- Something that genuinely needs to be smaller than `text-xs` goes in the entry README under "Not yet decided" for Ari, rather than in a fixed size.
