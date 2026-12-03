"use client"

import * as React from "react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { effectiveTokens } from "@/lib/design-systems/resolve"
import type { SystemFile } from "@/lib/design-systems/schema"
import { toCss, type Scale } from "@/lib/palette"
import { applyPreset, presets, presetScale } from "@/lib/theme-presets"
import { baseTokens } from "@/lib/tokens"

import { newSystem, useDesignSystems } from "./provider"

const STOCK = "stock"
const DUPLICATE = "duplicate"
const DEFAULT_NAME = "New design system"

type Colors = Record<string, string>

function Preview({ colors, label }: { colors: Colors; label: string }) {
  const c = (token: string) => colors[token]
  return (
    <figure
      aria-label={`${label} preview`}
      className="flex min-w-0 flex-1 flex-col rounded-lg p-3"
      style={{ background: c("background"), boxShadow: "inset 0 0 0 1px color-mix(in oklch, currentColor 12%, transparent)" }}
    >
      <div
        className="flex flex-col gap-2 rounded-md p-3"
        style={{ background: c("card"), color: c("card-foreground"), boxShadow: `inset 0 0 0 1px ${c("border")}` }}
      >
        <div className="flex flex-col">
          <span className="text-sm font-medium">Invoices</span>
          <span className="text-xs" style={{ color: c("muted-foreground") }}>
            12 due this week
          </span>
        </div>
        <div className="flex h-10 items-end gap-1" aria-hidden>
          {[0.6, 1, 0.45, 0.8, 0.7].map((height, i) => (
            <span key={i} className="flex-1 rounded-xs" style={{ height: `${height * 100}%`, background: c(`chart-${i + 1}`) }} />
          ))}
        </div>
        <div className="flex gap-1.5" aria-hidden>
          <span className="rounded-md px-2.5 py-1 text-xs font-medium" style={{ background: c("primary"), color: c("primary-foreground") }}>
            Pay
          </span>
          <span className="rounded-md px-2.5 py-1 text-xs" style={{ background: c("secondary"), color: c("secondary-foreground") }}>
            Later
          </span>
        </div>
      </div>
    </figure>
  )
}

function ScaleStrip({ scale }: { scale: Scale }) {
  return (
    <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3">
      <span className="truncate text-sm text-muted-foreground">{scale.name}</span>
      <div className="grid h-6 grid-cols-12 overflow-hidden rounded-sm" aria-hidden>
        {scale.steps.map((step, i) => (
          <span key={i} style={{ background: toCss(step) }} />
        ))}
      </div>
    </div>
  )
}

export function NewSystemDialog({
  open,
  onOpenChange,
  from,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  from?: { id: string; name: string }
  onCreated: (id: string) => void
}) {
  const ds = useDesignSystems()
  const [start, setStart] = React.useState(from ? DUPLICATE : STOCK)
  const [source, setSource] = React.useState(from?.id ?? ds.systems[0]?.id ?? "")
  const sourceName = ds.systems.find((s) => s.id === source)?.name ?? ""
  const suggested = start === DUPLICATE && sourceName ? `${sourceName} copy` : DEFAULT_NAME
  const [typed, setTyped] = React.useState<string | null>(null)
  const name = typed ?? ds.uniqueName(suggested)
  const preset = presets.find((p) => p.id === start)

  const preview = React.useMemo(() => {
    if (start === DUPLICATE) {
      const system = ds.workingFor(source)?.system ?? null
      return { colors: effectiveTokens(baseTokens, system, "css"), scales: system?.palette.scales.filter((s) => !s.semantic) ?? [] }
    }
    const blank = newSystem("preview", "Preview", { kind: "stock" })
    const system: SystemFile = preset ? applyPreset(preset, blank) : blank
    return {
      colors: effectiveTokens(baseTokens, system, "css"),
      scales: preset ? preset.scales.map(presetScale) : blank.palette.scales.filter((s) => s.id === "neutral"),
    }
  }, [start, source, preset, ds])

  const options = [
    { value: STOCK, label: "shadcn default" },
    ...presets.map((p) => ({ value: p.id, label: p.name })),
    ...(ds.systems.length ? [{ value: DUPLICATE, label: "Duplicate" }] : []),
  ]

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    const unique = ds.uniqueName(trimmed)
    const id =
      start === DUPLICATE
        ? ds.create(unique, { kind: "duplicate", from: source })
        : preset
          ? ds.create(unique, { kind: "preset", preset: preset.id, build: (system) => applyPreset(preset, system) })
          : ds.create(unique, { kind: "stock" })
    onOpenChange(false)
    onCreated(id)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>New design system</DialogTitle>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="new-system-name">Name</FieldLabel>
            <Input id="new-system-name" value={name} onChange={(e) => setTyped(e.target.value)} autoFocus />
          </Field>
          <div className="grid grid-cols-[10rem_minmax(0,1fr)] gap-6">
            <div role="radiogroup" aria-label="Start from" className="flex flex-col gap-0.5">
              {options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={start === option.value}
                  onClick={() => setStart(option.value)}
                  className={cn(
                    "rounded-md px-2.5 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                    start === option.value && "bg-muted font-medium"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              {start === DUPLICATE ? (
                <Select value={source} onValueChange={(next) => next && setSource(next)}>
                  <SelectTrigger aria-label="System to duplicate" className="w-full min-w-0">
                    <SelectValue>{(value: string) => ds.systems.find((s) => s.id === value)?.name ?? value}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {ds.systems.map((system) => (
                      <SelectItem key={system.id} value={system.id}>
                        {system.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}
              <div className="flex gap-3">
                <Preview colors={preview.colors.light} label="Light" />
                <Preview colors={preview.colors.dark} label="Dark" />
              </div>
              {preview.scales.length ? (
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">Scales</span>
                  {preview.scales.map((scale) => (
                    <ScaleStrip key={scale.id} scale={scale} />
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!name.trim() || (start === DUPLICATE && !source)}>
              {start === DUPLICATE ? "Duplicate" : "Create new design system"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
