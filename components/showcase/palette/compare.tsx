"use client"

import * as React from "react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  colorName,
  newScale,
  type Nearest,
  type Palette,
} from "@/lib/design-systems/links"
import { inkOn, stepRoles, toCss, type Oklch, type Scale } from "@/lib/palette"

export type Swatch = { label: string; detail?: string; color: Oklch }

export function CompareSwatches({
  items,
  className,
}: {
  items: Swatch[]
  className?: string
}) {
  return (
    <figure className={cn("flex flex-col gap-2", className)}>
      <div className="flex h-20 overflow-hidden rounded-lg border">
        {items.map((item) => (
          <span
            key={item.label}
            className="flex-1"
            style={{ background: toCss(item.color) }}
          />
        ))}
      </div>
      <figcaption className="flex">
        {items.map((item) => (
          <span key={item.label} className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-medium">{item.label}</span>
            {item.detail ? (
              <span className="truncate text-xs text-muted-foreground">
                {item.detail}
              </span>
            ) : null}
          </span>
        ))}
      </figcaption>
    </figure>
  )
}

export function NearestPair({
  color,
  nearest,
}: {
  color: Oklch
  nearest: Nearest
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex h-5 overflow-hidden rounded-sm border" aria-hidden>
        <span className="flex-1" style={{ background: toCss(color) }} />
        <span className="flex-1" style={{ background: toCss(nearest.color) }} />
      </div>
      <div className="flex text-xs text-muted-foreground">
        <span className="flex-1">This colour</span>
        <span className="min-w-0 flex-1 truncate">{nearest.name}</span>
      </div>
    </div>
  )
}

function ScaleColumn({
  title,
  scale,
  mark,
  markLabel,
}: {
  title: string
  scale: Scale
  mark: number
  markLabel: string
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <span className="truncate text-sm font-medium">{title}</span>
      <ol className="flex flex-col overflow-hidden rounded-lg border">
        {scale.steps.map((step, i) => (
          <li
            key={i}
            aria-current={i === mark ? "step" : undefined}
            className={cn(
              "flex h-8 items-center justify-between px-2 font-mono text-xs",
              i === mark && "font-sans font-semibold"
            )}
            style={{ background: toCss(step), color: inkOn(step) }}
          >
            <span>{i + 1}</span>
            {i === mark ? <span>{markLabel}</span> : null}
          </li>
        ))}
      </ol>
    </div>
  )
}

export function AddScaleView({
  color,
  palette,
  nearest,
  tokens,
  onBack,
  onSave,
}: {
  color: Oklch
  palette: Palette
  nearest: Nearest | null
  tokens: string[]
  onBack: () => void
  onSave: (name: string) => void
}) {
  const [name, setName] = React.useState(() => colorName(color))
  const id = React.useId()
  const scale = React.useMemo(
    () => newScale(palette, color, name),
    [palette, color, name]
  )
  const root = scale.generator?.index ?? 0
  const existing = nearest
    ? palette.scales.find((s) => s.id === nearest.scale)
    : undefined
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor={id}>Scale name</Label>
        <Input
          id={id}
          maxLength={40}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="w-64"
        />
        {scale.name !== name.trim() ? (
          <p className="text-sm text-muted-foreground">Saved as {scale.name}</p>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">
        Your colour sits at step {root + 1}, the {stepRoles[root].toLowerCase()}{" "}
        step, where its lightness matches the other scales. The rest are
        generated around it.
      </p>
      <div className="flex gap-4">
        <ScaleColumn
          title={scale.name}
          scale={scale}
          mark={root}
          markLabel="Your colour"
        />
        {existing && nearest ? (
          <ScaleColumn
            title={existing.name}
            scale={existing}
            mark={nearest.step - 1}
            markLabel="Nearest"
          />
        ) : null}
      </div>
      <div className="flex flex-col gap-1 text-sm text-muted-foreground">
        <span>
          Links {tokens.length === 1 ? "1 token" : `${tokens.length} tokens`} to
          step {root + 1}
        </span>
      </div>
      <div className="flex justify-between gap-2">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={() => onSave(scale.name)}>Add {scale.name}</Button>
      </div>
    </div>
  )
}
