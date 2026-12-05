# Stock divergences

`components/ui/*` starts from `shadcn add` (base-nova, neutral, shadcn 4.23.0) and is fixed in place where upstream breaks a catalog rule (ADR 0032). This file lists every change from upstream, so that a later `shadcn add --overwrite` can be diffed against it and the fixes put back.

Apps get these copies from this registry (`AriEncarnacion/unending_components/<name>`), not from upstream.

## Theme values the fixes rely on

Declared in `app/globals.css` and shipped in the `theme` item:

| Value | Replaces |
| --- | --- |
| `--ease-drawer` | `cubic-bezier(0.32,0.72,0,1)` in drawer |
| `--ease-out-quint` | `cubic-bezier(0.22,1,0.36,1)` in drawer and navigation-menu |
| `--ease-out-strong` | `cubic-bezier(0.23,1,0.32,1)` in message-scroller |
| `--ease-in-expo` | `cubic-bezier(0.7,0,0.84,0)` in message-scroller |
| `--ease-overshoot` | `cubic-bezier(0.45,1.005,0,1.005)` in drawer |
| `--drawer-swipe-duration` | `400ms`, the base the drawer's release speed scales, repeated 4 times in drawer |
| `--radius-control-xs` | `min(var(--radius-md),10px)`, repeated in button, select and toggle-group |
| `--radius-control-sm` | `min(var(--radius-md),12px)`, repeated in button and toggle |

The radius caps keep small controls from turning into pills at the larger radius options.

## Changes by file

| File | Upstream | Here | Renders |
| --- | --- | --- | --- |
| badge | `ring-[3px]` | `ring-3` | same |
| bubble | `max-w-[80%]` | `max-w-4/5` | same |
| bubble | tinted: `oklch(from var(--primary) …)` backgrounds | `bg-primary/10`, `/20` dark and hover, `/30` dark hover, like `destructive` | slightly different tint |
| button | `rounded-[min(var(--radius-md),10px\|12px)]` | `rounded-control-xs`, `rounded-control-sm` | same |
| button | sm: `text-[0.8rem]` | `text-xs` | 12.8px → 12px |
| checkbox | `rounded-[4px]` | `rounded-[calc(var(--radius-sm)-2px)]` | same at stock, follows the system radius |
| dialog | `max-w-[calc(100%-2rem)]` | `max-w-[calc(100%-(--spacing(8)))]` | same |
| drawer | three `ease-[cubic-bezier(…)]` | `ease-drawer`, `ease-out-quint`, `ease-overshoot` | same |
| drawer | `duration-[calc(var(--drawer-swipe-strength)*400ms)]` | `…*var(--drawer-swipe-duration))]` | same |
| dropdown-menu | `min-w-[96px]` | `min-w-24` | same |
| input-group | `ml/mr-[-0.3rem]`, `ml/mr-[-0.15rem]` | `-ml/-mr-1.25`, `-ml/-mr-0.75` | +0.2px and +0.6px, so side insets match the vertical ones |
| input-group | `rounded-[calc(var(--radius)-5px\|3px)]` | `rounded-[calc(var(--radius)-(--spacing(1.25\|0.75)))]`, the inset each pairs with | same |
| item | `ring-[3px]` | `ring-3` | same |
| menubar | `p-[3px]`, `py-[2px]` | `p-0.75`, `py-0.5` | same |
| message-scroller | two `ease-[cubic-bezier(…)]` | `ease-in-expo`, `ease-out-strong` | same |
| navigation-menu | `before:top-[-10px]`, `top-[60%]`, `translate-x-[±50%]` | `before:-top-2.5`, `top-3/5`, `±translate-x-1/2` | same |
| navigation-menu | `duration-[0.35s]`, `ease-[cubic-bezier(0.22,1,0.36,1)]` | `duration-350`, `ease-out-quint` | same |
| navigation-menu | `data-[ending-style]:easing-[ease]` | removed (not a Tailwind utility, so it did nothing) | same |
| scroll-area | `ring-[3px]` | `ring-3` | same |
| select | `rounded-[min(var(--radius-md),10px)]` | `rounded-control-xs` | same |
| sheet | `translate-x/y-[±2.5rem]` | `±translate-x/y-10` | same |
| sidebar | widths `"16rem"`, `"18rem"`, `"3rem"` | `calc(var(--spacing) * 64 \| 72 \| 12)` | same |
| sidebar | `left/right-[calc(var(--sidebar-width)*-1)]` | `-left/-right-(--sidebar-width)` | same |
| sidebar | `after:w-[2px]` | `after:w-0.5` | same |
| switch | `h-[18.4px] w-[32px]`, `h-[14px] w-[24px]` | `h-4.5 w-8`, `h-3.5 w-6` | default track 0.4px shorter, so the 16px thumb sits flush |
| tabs | `p-[3px]`, `after:bottom-[-5px]`, `ring-[3px]` | `p-0.75`, `after:-bottom-1.25`, `ring-3` | same |
| toggle | `rounded-[min(var(--radius-md),12px)]`, `text-[0.8rem]`, `ring-[3px]` | `rounded-control-sm`, `text-xs`, `ring-3` | sm text 12.8px → 12px |
| toggle-group | `rounded-[min(var(--radius-md),10px)]` | `rounded-control-xs` | same |
| tooltip | `rounded-[2px]` | `rounded-xs` | same |
| tooltip | arrow `translate-y-[calc(-50%-2px)]` | kept, with a lint reason | same |

Brackets that stay carry `eslint-disable-next-line unending/no-arbitrary-value -- <reason>` where `unending/no-arbitrary-value` can't tell they're fine on its own.
