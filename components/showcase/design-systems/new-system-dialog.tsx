"use client"

import * as React from "react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldContent,
  FieldLabel,
  FieldSet,
  FieldLegend,
  FieldTitle,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { effectiveTokens } from "@/lib/design-systems/resolve"
import type { SystemFile } from "@/lib/design-systems/schema"
import { toCss, type Scale } from "@/lib/palette"
import { applyPreset, presets, presetScale } from "@/lib/theme-presets"
import { baseTokens } from "@/lib/tokens"

import { newSystem, useDesignSystems } from "./provider"

const STOCK = "stock"
const DUPLICATE = "duplicate"
const DEFAULT_NAME = "New design system"
const RESIZE_MS = 300
const FADE_MS = 200

type View = { start: string; source: string }

function useSwapAfterResize(initial: View) {
  const [view, setView] = React.useState(initial)
  const [ghost, setGhost] = React.useState<{ key: number; view: View } | null>(
    null
  )
  const [fading, setFading] = React.useState(false)
  const [frame, setFrame] = React.useState<HTMLDivElement | null>(null)
  const [content, setContent] = React.useState<HTMLDivElement | null>(null)
  const [height, setHeight] = React.useState<number>()
  const ghosts = React.useRef(0)

  React.useEffect(() => {
    if (!content) return
    const observer = new ResizeObserver(() => setHeight(content.offsetHeight))
    observer.observe(content)
    return () => observer.disconnect()
  }, [content])

  const ghostKey = ghost?.key
  React.useLayoutEffect(() => {
    if (ghostKey === undefined || !frame || !content) return
    const wait = frame.offsetHeight === content.offsetHeight ? 0 : RESIZE_MS
    const fade = window.setTimeout(() => setFading(true), wait)
    const settle = window.setTimeout(() => {
      setGhost(null)
      setFading(false)
    }, wait + FADE_MS)
    return () => {
      window.clearTimeout(fade)
      window.clearTimeout(settle)
    }
  }, [ghostKey, frame, content])

  const select = (next: View) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return setView(next)
    ghosts.current += 1
    setGhost({
      key: ghosts.current,
      view: ghost && !fading ? ghost.view : view,
    })
    setFading(false)
    setView(next)
  }

  return { view, ghost, fading, select, setFrame, setContent, height }
}

type Colors = Record<string, string>

function Preview({ colors, label }: { colors: Colors; label: string }) {
  const c = (token: string) => colors[token]
  return (
    <figure
      aria-label={`${label} preview`}
      className="flex min-w-0 flex-1 flex-col rounded-lg p-4"
      style={{
        background: c("background"),
        boxShadow:
          "inset 0 0 0 1px color-mix(in oklch, currentColor 12%, transparent)",
      }}
    >
      <div
        className="flex flex-col gap-3 rounded-md p-4"
        style={{
          background: c("card"),
          color: c("card-foreground"),
          boxShadow: `inset 0 0 0 1px ${c("border")}`,
        }}
      >
        <div className="flex flex-col">
          <span className="text-sm font-medium">Invoices</span>
          <span className="text-xs" style={{ color: c("muted-foreground") }}>
            12 due this week
          </span>
        </div>
        <div className="flex h-10 items-end gap-1" aria-hidden>
          {[0.6, 1, 0.45, 0.8, 0.7].map((height, i) => (
            <span
              key={i}
              className="flex-1 rounded-xs"
              style={{
                height: `${height * 100}%`,
                background: c(`chart-${i + 1}`),
              }}
            />
          ))}
        </div>
        <div className="flex gap-1.5" aria-hidden>
          <span
            className="rounded-md px-2.5 py-1 text-xs font-medium"
            style={{ background: c("primary"), color: c("primary-foreground") }}
          >
            Pay
          </span>
          <span
            className="rounded-md px-2.5 py-1 text-xs"
            style={{
              background: c("secondary"),
              color: c("secondary-foreground"),
            }}
          >
            Later
          </span>
        </div>
      </div>
    </figure>
  )
}

function ScaleStrips({ scales }: { scales: Scale[] }) {
  return (
    <div className="grid grid-cols-[max-content_minmax(0,1fr)] items-center gap-x-4 gap-y-2">
      {scales.map((scale) => (
        <React.Fragment key={scale.id}>
          <span className="text-sm text-muted-foreground">{scale.name}</span>
          <div
            className="grid h-6 grid-cols-12 overflow-hidden rounded-sm"
            aria-hidden
          >
            {scale.steps.map((step, i) => (
              <span key={i} style={{ background: toCss(step) }} />
            ))}
          </div>
        </React.Fragment>
      ))}
    </div>
  )
}

function PreviewPanel({
  view,
  onSelect,
}: {
  view: View
  onSelect?: (view: View) => void
}) {
  const ds = useDesignSystems()
  const preset = presets.find((p) => p.id === view.start)

  const preview = React.useMemo(() => {
    if (view.start === DUPLICATE) {
      const system = ds.workingFor(view.source)?.system ?? null
      return {
        colors: effectiveTokens(baseTokens, system, "css"),
        scales: system?.palette.scales.filter((s) => !s.semantic) ?? [],
      }
    }
    const blank = newSystem("preview", "Preview", { kind: "stock" })
    const system: SystemFile = preset ? applyPreset(preset, blank) : blank
    return {
      colors: effectiveTokens(baseTokens, system, "css"),
      scales: preset
        ? preset.scales.map(presetScale)
        : blank.palette.scales.filter((s) => s.id === "neutral"),
    }
  }, [view, preset, ds])

  return (
    <div className="flex flex-col gap-6">
      {view.start === DUPLICATE ? (
        <Select
          value={view.source}
          onValueChange={(next) =>
            next && onSelect?.({ start: DUPLICATE, source: next })
          }
        >
          <SelectTrigger
            aria-label="System to duplicate"
            className="w-full min-w-0"
          >
            <SelectValue>
              {(value: string) =>
                ds.systems.find((s) => s.id === value)?.name ?? value
              }
            </SelectValue>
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
      <div className="flex gap-4">
        <Preview colors={preview.colors.light} label="Light" />
        <Preview colors={preview.colors.dark} label="Dark" />
      </div>
      {preview.scales.length ? (
        <div className="flex flex-col gap-3">
          <span className="text-sm font-medium">Scales</span>
          <ScaleStrips scales={preview.scales} />
        </div>
      ) : null}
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
  const { view, ghost, fading, select, setFrame, setContent, height } =
    useSwapAfterResize({
      start: from ? DUPLICATE : STOCK,
      source: from?.id ?? ds.systems[0]?.id ?? "",
    })
  const { start, source } = view
  const sourceName = ds.systems.find((s) => s.id === source)?.name ?? ""
  const suggested =
    start === DUPLICATE && sourceName ? `${sourceName} copy` : DEFAULT_NAME
  const [typed, setTyped] = React.useState<string | null>(null)
  const name = typed ?? ds.uniqueName(suggested)
  const preset = presets.find((p) => p.id === start)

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
          ? ds.create(unique, {
              kind: "preset",
              preset: preset.id,
              build: (system) => applyPreset(preset, system),
            })
          : ds.create(unique, { kind: "stock" })
    onOpenChange(false)
    onCreated(id)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl">
        <form onSubmit={submit} className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle>New design system</DialogTitle>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="new-system-name">Name</FieldLabel>
            <Input
              id="new-system-name"
              value={name}
              onChange={(e) => setTyped(e.target.value)}
              autoFocus
            />
          </Field>
          <div
            ref={setFrame}
            style={{ height }}
            className="overflow-clip transition-[height] duration-300 ease-out [overflow-clip-margin:0.25rem] motion-reduce:transition-none"
          >
            <div
              ref={setContent}
              className="grid items-start gap-6 sm:grid-cols-3"
            >
              <FieldSet>
                <FieldLegend variant="label">Start from</FieldLegend>
                <RadioGroup
                  value={start}
                  onValueChange={(next) =>
                    select({ start: String(next), source })
                  }
                  className="gap-3"
                >
                  {options.map((option) => (
                    <FieldLabel
                      key={option.value}
                      htmlFor={`start-${option.value}`}
                    >
                      <Field orientation="horizontal">
                        <FieldContent>
                          <FieldTitle>{option.label}</FieldTitle>
                        </FieldContent>
                        <RadioGroupItem
                          value={option.value}
                          id={`start-${option.value}`}
                          aria-label={option.label}
                        />
                      </Field>
                    </FieldLabel>
                  ))}
                </RadioGroup>
              </FieldSet>
              <div className="relative min-w-0 sm:col-span-2">
                <div
                  className={cn(
                    "transition-opacity ease-out motion-reduce:transition-none",
                    ghost && !fading
                      ? "opacity-0 duration-0"
                      : "opacity-100 duration-200"
                  )}
                >
                  <PreviewPanel view={view} onSelect={select} />
                </div>
                {ghost ? (
                  <div
                    key={ghost.key}
                    inert
                    aria-hidden
                    className={cn(
                      "absolute inset-x-0 top-0 transition-opacity duration-200 ease-out",
                      fading ? "opacity-0" : "opacity-100"
                    )}
                  >
                    <PreviewPanel view={ghost.view} />
                  </div>
                ) : null}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!name.trim() || (start === DUPLICATE && !source)}
            >
              {start === DUPLICATE ? "Duplicate" : "Create new design system"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
