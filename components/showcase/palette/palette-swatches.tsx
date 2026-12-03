"use client"

import { cn } from "cn"

import { toStored, useTokens } from "@/components/showcase/token-overrides"
import { paletteRef, parsePaletteRef } from "@/lib/design-systems/schema"
import { deltaE, parseColor, toCss, toHex, type Oklch } from "@/lib/palette"

import { usePalette } from "./use-palette"

export function PaletteSwatches({ token, scheme }: { token: string; scheme: "light" | "dark" }) {
  const tokens = useTokens()
  const { state } = usePalette()
  const current = parseColor(tokens[scheme][token] ?? "")
  const linked = parsePaletteRef(tokens.stored[scheme][token] ?? "")
  const match = (c: Oklch, ref?: string) =>
    linked ? ref === paletteRef(linked.scale, linked.step) : !!current && deltaE(c, current) < 0.3
  const set = (c: Oklch, ref?: string) => tokens.setColor(scheme, token, ref ?? toStored(toCss(c), state))
  const scales = state.scales
  const keys = state.keys
  const swatch = (c: Oklch, name: string, ref?: string) => (
    <button
      key={name}
      type="button"
      aria-label={`Set ${token} to ${name}, ${toHex(c)}`}
      aria-pressed={match(c, ref)}
      title={`${name} · ${toHex(c)}`}
      onClick={() => set(c, ref)}
      className={cn(
        "aspect-square min-w-0 rounded-[3px] outline-none ring-offset-1 ring-offset-card hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-transform",
        match(c, ref) && "ring-2 ring-foreground"
      )}
      style={{ background: toCss(c), boxShadow: "inset 0 0 0 1px color-mix(in oklch, currentColor 12%, transparent)" }}
    />
  )
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-muted-foreground">From the palette</span>
      <div className="flex flex-col gap-1">
        {scales.map((scale) => (
          <div key={scale.id} className="grid grid-cols-[3.75rem_minmax(0,1fr)] items-center gap-1.5">
            <span className="truncate text-xs text-muted-foreground" title={scale.name}>
              {scale.name}
            </span>
            <div className="grid grid-cols-12 gap-0.5">{scale.steps.map((c, i) => swatch(c, `${scale.name} ${i + 1}`, paletteRef(scale.id, i + 1)))}</div>
          </div>
        ))}
        {keys.length ? (
          <div className="grid grid-cols-[3.75rem_minmax(0,1fr)] items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Keys</span>
            <div className="grid grid-cols-12 gap-0.5">{keys.map((k) => swatch(k.color, k.name))}</div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
