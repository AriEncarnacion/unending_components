# 32. Values follow the Tailwind scale, and UI follows the design principles

- Status: Accepted
- Date: 2026-12-04

## Context

The catalog exists so that agents stop inventing one-off styling. Whatever it ships, and whatever the showcase and the composed screen show, gets copied by the agents in the apps that install it. An audit found that the catalog was doing what it exists to stop:

- The tuner offered continuous sliders: spacing in ⅛px steps, radius in 0.4px steps, text size in 0.5px steps scaled by one ratio. A system could land on a 4.125px spacing unit, which makes `p-4` 16.5px and `text-xs` 12.86px.
- Hand-written bracket values stood in for scale steps: `gap-[21px] p-[19px] w-[159px]` on the home card, `h-[18.4px]` on the switch, `ring-[3px]` where `ring-3` exists.
- Ship put per-entry `--spacing` and `--radius` overrides into apps, so stock controls inside an entry were a different size from the same controls elsewhere.

No human designer picks values like these without a reason, and none was recorded.

## Decisions

### Every value comes from the scale

Tailwind's spacing unit is `--spacing: 0.25rem` (4px). Utilities are multiples of it, and v4 accepts any quarter step (`h-4.5`, `p-0.75`).

- Use a scale step or a named theme value: `gap-4`, `h-9`, `rounded-lg`, `text-sm`, `duration-200`, `ease-out`, `w-3/4`, `aspect-4/3`.
- A relationship between values is built from theme values, never an unexplained multiplier: `py-[calc(--spacing(4)-1px)]`, `rounded-[calc(var(--radius-xl)-1px)]`. `h-[calc(var(--spacing)*4.6)]` is the example not to follow.
- A bracket value is a rare exception that needs a reason a reviewer can check: a measured optical correction, a value from data, a browser feature with no utility. Without one it is a finding.
- A design decision used in more than one place becomes a theme variable (`--container-*`, `--spacing-*`, `--radius-*`), not a repeated literal.
- Values from data or knobs go in a CSS variable set inline and read by a utility (`duration-(--section-ms)`), or in an inline style when they change continuously (drag positions). Class names are never built from strings.

### The grid

Spacing sits on a 4px grid. Layout spacing (between sections, around cards, between groups) uses even steps, which is the 8-point grid: `gap-2`, `p-4`, `gap-6`, `py-8`. Odd and half steps (`gap-1.5`, `px-2.5`, `h-9`) are for the inside of small controls, as stock shadcn uses them.

### Generated values obey the same rules

What the tuner and Ship generate is held to the same bar as hand-written classes. A system's values resolve to whole pixels at every step that ships. A tuner control that can produce a value off the grid is a bug.

### Stock components can be improved

`components/ui/*` came from `shadcn add`, but it isn't untouchable. When a stock file uses a bracket value that has a scale equivalent, ignores tuning, or breaks a catalog rule (`text-[0.8rem]` against ADR 0030, raw colour maths in `bubble.tsx`), fix it in place. Record each divergence from upstream, so a later `shadcn add` doesn't quietly undo it.

### The design principles

`plugin/skills/unending-flavor/references/principles.md` holds the principles every entry, demo and showcase screen is audited against: hierarchy, whitespace, the grid, the type scale, contrast, optical alignment, empty states, skeletons, micro-interactions, affordance and restraint. The `flavor-reviewer` agent checks them.

### Spacing, radius and type in design systems

Decided by Ari on 2026-12-04, after the audit.

- **Spacing is fixed.** `--spacing` stays at Tailwind's 0.25rem and isn't tunable. A system gets denser or roomier by which steps it uses, not by changing the unit. Flow (`--spacing-flow`) is a choice of spacing step, stored as rem so it reads the same in every context: 0.75rem, 1rem, 1.25rem (stock), 1.5rem or 2rem, which are steps 3, 4, 5, 6 and 8.
- **Radius keeps shadcn's multipliers.** `rounded-sm` to `rounded-4xl` stay 0.6×, 0.8×, 1×, 1.4×, 1.8×, 2.2× and 2.6× of `--radius`, so an app's own `shadcn init` agrees with the system. The tuner offers only the values that give whole pixels at every step: 0, 5, 10 (stock), 15 and 20px.
- **Type is fixed.** Every system uses Tailwind's text sizes and line heights, which are whole pixels. Size and Leading are no longer tunables.
- **Motion uses Tailwind's duration steps:** 75, 100, 150, 200, 300, 500 and 700ms.
- **Entries tune colours, motion and knobs only.** Per-entry `--spacing` and `--radius` are gone, so a stock control is the same size inside an entry as anywhere else. Distance knobs step on the 4px grid.

Existing systems are migrated on load: removed values are dropped and the rest snap to the nearest allowed value.

### Stock components ship from this registry

Fixes to `components/ui` only matter if apps get them. Each stock component is a `registry:ui` item in this registry (`AriEncarnacion/unending_components/button`), and entries depend on those items rather than on upstream shadcn. The registry covers every basic shadcn component. Form-heavy ones (form, input-otp, calendar, combobox, native-select) and niche ones (chart, carousel, attachment, questionnaire, toast, direction) wait. `docs/stock-divergences.md` records each change from upstream.

## Consequences

- The audit's findings get fixed against this ADR: the tuner and Ship, then the bracket values in `components/ui`, the showcase and the entries.
- The lint rules grow to catch what can be caught mechanically: `unending/no-fixed-text-size` catches `text-[clamp(…)]`, and `unending/no-arbitrary-value` flags value brackets. A bracket that stays carries `eslint-disable-next-line unending/no-arbitrary-value -- <reason>`, which is its checkable reason.
- The design rules that Ship sends to apps (`docs/design-system.md`) should carry the scale rule and the principles, so the app's agents work to the same bar.
