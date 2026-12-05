# 10. Palette maths and theme presets

- Status: Accepted
- Date: 2026-11-23 (recorded from code comments; the decisions are older)

## Decisions

### Two colour modules

- `lib/palette.ts` is the palette maths for `/palette`: OKLCH to and from sRGB without a canvas, gamut checks, contrast (WCAG 2 and APCA), colour-vision simulation and 12-step scale generation. It's all pure functions and safe on the server.
- `lib/color.ts` resolves any CSS colour (oklch, hex, rgb…) to sRGB through a canvas, so it only works in the browser. Its `RGBA` has r, g and b from 0 to 255 and a from 0 to 1. `contrast` lays a translucent foreground over the background first. `hexToOklch` rounds the way shadcn writes tokens.

### Conventions

- `oklchToLinear` is unclamped. Values outside 0 to 1 mean out of gamut.
- `deltaE` is Euclidean distance in OKLab, ×100, so 1 is roughly a just-noticeable step.
- APCA uses a simple 2.4 exponent on the encoded channels. Lc is negative for light text on dark.
- Colour-vision simulation follows Machado et al. 2009, at full severity, in linear RGB.
- Step indexes in code (`Generator.index`) are 0-based. Palette refs (`palette:jade-8`) are 1-based.
- Step roles follow Radix, from "App background" at step 1 to "Text, high contrast" at step 12. They're used as column hints and in the usage preview.

### Scale generation

A scale is built around a key colour:

- The reference lightness curve (the mean of the existing scales) is stretched to the scale's own ends.
- It's then bent so the key step lands exactly on the key's lightness. The bend fades to nothing at both ends, so steps 1 and 12 stay put.
- `chroma` multiplies the reference chroma profile; 1 keeps the key's own chroma.
- `hueShift` is the hue drift in degrees from step 1 to step 12, pivoting on the key.
- Editing the key step also moves the generator's key, so they stay together.

### The seed scales

The neutral and status scales are tuned to sit with the jade palette. The neutral is tinted toward jade. Status hues stay recognisable (red, amber, green, blue), but their chroma is held near the palette's muted range. Danger is cinnabar, the split complement of jade. Warning leans toward vein gold. Info moves aqua toward blue so it can't be mistaken for success.

### Theme presets

Presets are a way to start a design system, not something to apply later. The New design system dialog offers shadcn default, each preset, and Duplicate, and shows each choice's light and dark preview and its scales side by side. The preset is recorded as the system's `origin`. After that the system is tuned like any other, and there's no way to swap presets.

`lib/theme-presets.ts` defines each preset (Signal, Khaki and Cobalt) as its own scales plus a step for each colour role, in light and dark:

- **Its own scales.** A preset brings its scales into the new system along with their key colours, so it never depends on scales a system may have deleted. Each scale is a fixed 12-step ladder with the key at step 9, so the steps shown in the dialog are the ones the system gets.
- **Explicit steps.** Each role (page, card, text, muted text, primary, secondary, accent, border, ring and five chart series) names a step, chosen by eye from reference images. The other tokens follow from those: card and popover share a step, the sidebar mirrors the page roles, and input matches border.
- **Status colours** are picked, not named: each takes the first step of the system's danger, success, warning or info scale that reads at 4.5:1 on the page.
- **Every colour token** becomes a palette ref, so the system starts fully linked.

A few brand pairs fall short of WCAG targets on purpose: Signal's white text on orange, its orange against the light page, Khaki's tan text in dark, and the lime and cobalt chart series on Cobalt's pages. These are the colours the presets are named for. A system can move them once it's created.

### Contrast checks in the showcase

Lines are judged against the page; fills against their own foreground. In the palette grid, fixed surfaces get fixed ink, and on the page the theme decides.
