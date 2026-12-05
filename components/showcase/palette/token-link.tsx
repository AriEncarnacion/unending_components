"use client"

import * as React from "react"
import { Link2Icon, PlusIcon, Unlink2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useDesignSystems } from "@/components/showcase/design-systems/provider"
import { useTokens } from "@/components/showcase/token-overrides"
import {
  addScale,
  detach,
  isTranslucent,
  moveStep,
  nearestStep,
  sameSlot,
  setStepColor,
  slotName,
  slotsLinkedTo,
  snap,
  type Scheme,
  type TokenSlot,
} from "@/lib/design-systems/links"
import { parsePaletteRef, parseTokenRef } from "@/lib/design-systems/schema"
import { parseColor, toCss, type Oklch } from "@/lib/palette"

import { AddScaleView, CompareSwatches } from "./compare"

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`

export function useTokenLink(scheme: Scheme, token: string) {
  const ds = useDesignSystems()
  const tokens = useTokens()
  const working = ds.active
  const slot: TokenSlot = { scheme, token }
  const stored = tokens.stored[scheme][token]
  const resolved = tokens[scheme][token] ?? ""
  const color = parseColor(resolved)
  const ref = stored ? parsePaletteRef(stored) : null
  const scale = ref
    ? working?.system.palette.scales.find((s) => s.id === ref.scale)
    : undefined

  const linked =
    working && ref && scale
      ? {
          scale: scale.id,
          step: ref.step,
          name: `${scale.name} ${ref.step}`,
          color: scale.steps[ref.step - 1] as Oklch | undefined,
          others: slotsLinkedTo(
            working.system,
            ref.scale,
            ref.step,
            working.entries
          ).filter((other) => !sameSlot(other, slot)),
        }
      : null

  const offPalette =
    working &&
    !linked &&
    stored !== undefined &&
    !isTranslucent(stored) &&
    !parseTokenRef(stored) &&
    color
      ? { color, nearest: nearestStep(working.system.palette, color) }
      : null

  const nearestShared =
    working && offPalette?.nearest
      ? slotsLinkedTo(
          working.system,
          offPalette.nearest.scale,
          offPalette.nearest.step,
          working.entries
        )
      : []

  const set = (next: string | undefined) => {
    const parsed =
      next === undefined || isTranslucent(next) ? null : parseColor(next)
    if (!linked || !parsed || next?.startsWith("palette:"))
      return tokens.setColor(scheme, token, next)
    ds.update(
      (w) => ({
        ...w,
        system: {
          ...w.system,
          palette: setStepColor(
            w.system.palette,
            linked.scale,
            linked.step,
            parsed
          ),
        },
      }),
      { key: `palette:linked-${linked.scale}-${linked.step}` }
    )
  }

  const change = (
    recipe: (
      system: NonNullable<typeof working>["system"]
    ) => NonNullable<typeof working>["system"],
    title: string
  ) => ds.update((w) => ({ ...w, system: recipe(w.system) }), { title })

  return {
    slot,
    stored,
    resolved,
    linked,
    offPalette,
    nearestShared,
    set,
    detach: () =>
      linked &&
      change(
        (system) => detach(system, slot, resolved),
        `Unlinked ${slotName(slot)} from ${linked.name}`
      ),
    snap: () => {
      const nearest = offPalette?.nearest
      if (nearest)
        change(
          (system) => snap(system, [slot], nearest),
          `Linked ${slotName(slot)} to ${nearest.name}`
        )
    },
    moveStep: () => {
      const nearest = offPalette?.nearest
      if (nearest && offPalette)
        change(
          (system) => moveStep(system, [slot], nearest, offPalette.color),
          `Changed ${nearest.name} to ${slotName(slot)}`
        )
    },
    addScale: (name: string) => {
      if (offPalette)
        change(
          (system) => addScale(system, [slot], offPalette.color, name),
          `Added a ${name} scale for ${slotName(slot)}`
        )
    },
  }
}

function Swatch({ color }: { color: Oklch | string }) {
  return (
    <span
      aria-hidden
      className="size-10 shrink-0 rounded-md border"
      style={{ background: typeof color === "string" ? color : toCss(color) }}
    />
  )
}

export function TokenLinkStatus({
  link,
}: {
  link: ReturnType<typeof useTokenLink>
}) {
  const ds = useDesignSystems()
  const [adding, setAdding] = React.useState(false)
  if (link.linked)
    return (
      <div className="flex flex-col gap-4 rounded-md border p-4">
        <div className="flex items-center gap-4">
          {link.linked.color ? <Swatch color={link.linked.color} /> : null}
          <div className="flex min-w-0 flex-col">
            <span className="font-medium">Linked</span>
            <span className="text-muted-foreground">{link.linked.name}</span>
          </div>
        </div>
        <p className="text-muted-foreground">
          {link.linked.others.length
            ? `Editing changes the step, so ${plural(link.linked.others.length, "other token")} change too.`
            : "Editing changes the step. No other token uses it."}
        </p>
        {link.linked.others.length ? (
          <ul className="flex flex-col gap-0.5">
            {link.linked.others.map((other) => (
              <li
                key={slotName(other)}
                className="font-mono text-xs text-muted-foreground"
              >
                {slotName(other)}
              </li>
            ))}
          </ul>
        ) : null}
        <Button
          size="sm"
          variant="outline"
          className="w-fit"
          onClick={link.detach}
        >
          <Unlink2Icon data-icon="inline-start" />
          Unlink
        </Button>
      </div>
    )

  if (!link.offPalette) return null
  const { nearest, color } = link.offPalette
  return (
    <div className="flex flex-col gap-4 rounded-md border border-warning/40 bg-warning/5 p-4">
      <span className="font-medium">Not in the palette</span>
      {nearest ? (
        <CompareSwatches
          items={[
            { label: "Current", color },
            { label: "Nearest", detail: nearest.name, color: nearest.color },
          ]}
        />
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        {nearest ? (
          <Button size="sm" variant="outline" onClick={link.snap}>
            <Link2Icon data-icon="inline-start" />
            Use nearest
          </Button>
        ) : null}
        {nearest ? (
          <Button size="sm" variant="outline" onClick={link.moveStep}>
            Make nearest match
          </Button>
        ) : null}
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <PlusIcon data-icon="inline-start" />
          Add to palette
        </Button>
      </div>
      {nearest && link.nearestShared.length ? (
        <p className="text-muted-foreground">
          Making the nearest step match also changes{" "}
          {plural(link.nearestShared.length, "token")} linked to it.
        </p>
      ) : null}
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add to the palette</DialogTitle>
            <DialogDescription>
              A new scale of twelve steps built around this colour, shown beside
              the scale it&apos;s nearest to.
            </DialogDescription>
          </DialogHeader>
          {ds.active ? (
            <div className="-mx-6 max-h-overlay overflow-y-auto px-6 py-1">
              <AddScaleView
                color={color}
                palette={ds.active.system.palette}
                nearest={nearest}
                tokens={[slotName(link.slot)]}
                onBack={() => setAdding(false)}
                onSave={(name) => {
                  link.addScale(name)
                  setAdding(false)
                }}
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
