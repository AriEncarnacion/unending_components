# Design principles

Every entry, demo and showcase screen is held to these. Each one says what it asks for, what it looks like in this stack, and what to look for when auditing. The Unending catalog's ADR 0032 records why.

## Values come from the scale

Every size, space, radius, duration and easing is a step on a scale or a named theme value. Tailwind's unit is `--spacing: 0.25rem` (4px), and v4 takes any quarter step (`h-4.5`, `p-0.75`).

- **Do:** `gap-4`, `h-9`, `rounded-lg`, `ring-3`, `w-3/4`, `aspect-4/3`, `scale-97`, `duration-200`. Relationships use theme values: `py-[calc(--spacing(4)-1px)]`, `rounded-[calc(var(--radius-xl)-1px)]`.
- **Audit:** every `-[…]` bracket value with a length, percentage or number. A bracket is a finding unless a scale step can't express it and the reason is checkable (an optical correction, a value from data, a browser feature with no utility). Also flag unexplained multipliers inside `calc()`, private spacing units (`--u`), inline `style` sizes that aren't from data, and class names built from strings.

## The grid

Spacing sits on the 4px grid. Layout spacing (between sections, around cards, between groups) uses even steps, which is the 8-point grid: 8, 16, 24, 32px. Odd and half steps are for the inside of small controls.

- **Do:** `gap-6` between sections, `p-4` inside a card, `gap-1.5` between an icon and its label.
- **Audit:** layout gaps and padding on odd or half steps, and neighbouring elements whose spacing differs for no reason.

## Type scale

Text uses a small, fixed set of sizes. A screen rarely needs more than four or five.

- **Do:** `text-xs` to `text-3xl` from the system's scale. Weight and colour (`font-medium`, `text-muted-foreground`) separate levels before size does.
- **Audit:** fixed sizes (`text-[13px]`, `text-[clamp(…)]`, `fontSize`), and screens that use many sizes where weight or colour would do.

## Visual hierarchy

The most important thing on a screen looks the most important: one headline, one primary action, everything else quieter.

- **Do:** one `variant="default"` button per view, with the rest `outline`, `ghost` or `secondary`. A clear title. Supporting text in `text-muted-foreground`.
- **Audit:** several primary buttons in one view, competing headings, and everything at the same size and weight.

## Whitespace

Space is part of the design, not what's left over. Groups breathe, and related things sit closer than unrelated things.

- **Do:** more space between groups than within them. Let a card's padding match the space around it.
- **Audit:** cramped edges, equal spacing everywhere so nothing groups, and content pushed to the edges of its container.

## Contrast

Text has to be readable. Body text meets WCAG AA, at least 4.5:1 against its background, and large text 3:1.

- **Do:** `text-foreground` and `text-muted-foreground` on their intended surfaces. Status colours are checked for contrast against the page they sit on.
- **Audit:** muted text on muted surfaces, text on tints, low-opacity text (`text-foreground/40`), and placeholder text used as a label.

## Optical alignment

Things should look aligned and centred to the eye, even when the numbers say otherwise. A play triangle sits a little right of the box's centre. A round icon next to text sits a little lower.

- **Do:** correct with the smallest step that works (`translate-x-px`, `-mt-0.5`) or a size relative to the text (`em`, `lh`, `cap`). Record why in the entry README, since code has no comments.
- **Audit:** icons and glyphs that look off-centre, and corrections done with bracket pixel values.

## Affordance

An element looks like what it does. Buttons look pressable, links look like links, and anything draggable shows it can move.

- **Do:** use `Button`, `Toggle` and the other stock controls, with their hover, pressed and `focus-visible` states. The pointer changes over draggable things.
- **Audit:** clickable text with no button or link styling, controls with no pressed or hover state, and look-alike elements that aren't interactive.

## Micro-interactions

Motion answers what someone did. It doesn't perform. One short, eased response is enough.

- **Do:** 120–300ms, eased out, on the property that changed (`transition-transform`, `transition-colors`). Respect `prefers-reduced-motion`.
- **Audit:** things that animate without a cause, long or bouncy motion on everyday controls, and several effects at once.

## Empty states

The first screen someone sees is often empty. It says what goes here and offers one action to start.

- **Do:** use the `Empty` component. A short explanation, then one button.
- **Audit:** blank areas when there's no data, and empty states with no way forward.

## Skeletons

While content loads, show its shape, not a spinner on a blank page.

- **Do:** `Skeleton` blocks shaped and sized like the content they stand for, so nothing shifts when it arrives.
- **Audit:** spinners where the layout is known, and skeletons that don't match the content's size.

## Restraint

Premium design is mostly what's left out. Each component gets the fewest effects that do the job.

- **Do:** borders or shadows, not both. One accent colour per view. Badges only where they carry information.
- **Audit:** stacked shadows, gradients, glows and badges, decoration with no purpose, and anything that could be removed without losing meaning.
