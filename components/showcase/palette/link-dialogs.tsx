"use client"

import * as React from "react"
import { RefreshCwIcon, WandSparklesIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useDesignSystems } from "@/components/showcase/design-systems/provider"
import {
  colorName,
  defaultAction,
  finalizeProposals,
  fixAll,
  groupNear,
  offPalette,
  previewScales,
  proposeScales,
  rebuildPalette,
  slotKey,
  slotName,
  unplaced,
  type FixAction,
  type OffPalette,
  type Proposal,
} from "@/lib/design-systems/links"
import { namePattern } from "@/lib/design-systems/schema"
import { toCss, type Oklch, type Scale } from "@/lib/palette"
import { baseTokens } from "@/lib/tokens"

const SHOWN_MEMBERS = 6

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`

const safeName = (name: string, color: Oklch) =>
  namePattern.test(name.trim()) ? name.trim() : colorName(color)

function Swatch({ color }: { color: Oklch }) {
  return (
    <span
      aria-hidden
      className="size-5 shrink-0 rounded-sm border"
      style={{ background: toCss(color) }}
    />
  )
}

function Strip({ scale }: { scale: Scale }) {
  return (
    <span aria-hidden className="flex h-6 overflow-hidden rounded-sm border">
      {scale.steps.map((step, i) => (
        <span key={i} className="flex-1" style={{ background: toCss(step) }} />
      ))}
    </span>
  )
}

function Members({ names }: { names: string[] }) {
  return (
    <ul className="flex flex-col gap-0.5 font-mono text-xs text-muted-foreground">
      {names.slice(0, SHOWN_MEMBERS).map((name) => (
        <li key={name} className="truncate">
          {name}
        </li>
      ))}
      {names.length > SHOWN_MEMBERS ? (
        <li className="font-sans">{names.length - SHOWN_MEMBERS} more</li>
      ) : null}
    </ul>
  )
}

export function OffPaletteBanner() {
  const { active, readOnly } = useDesignSystems()
  const system = active?.system
  const items = React.useMemo(
    () => (system ? offPalette(system) : []),
    [system]
  )
  if (!items.length) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-warning/40 bg-warning/5 p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium">
          {plural(items.length, "token")} not in the palette
        </p>
        <p className="text-sm text-muted-foreground">
          Set by hand, so editing a step doesn&apos;t change them.
        </p>
      </div>
      <FixAllDialog items={items} disabled={readOnly} />
    </div>
  )
}

function FixAllDialog({
  items,
  disabled,
}: {
  items: OffPalette[]
  disabled: boolean
}) {
  const ds = useDesignSystems()
  const [open, setOpen] = React.useState(false)
  const cancel = React.useRef<HTMLButtonElement>(null)
  const [choices, setChoices] = React.useState<Record<string, FixAction>>({})
  const groups = React.useMemo(() => groupNear(items), [items])
  const keyOf = (group: OffPalette[]) => slotKey(group[0].slot)
  const actionFor = (group: OffPalette[]) =>
    choices[keyOf(group)] ?? defaultAction(group)
  const choose = (group: OffPalette[], action: FixAction) =>
    setChoices((current) => ({ ...current, [keyOf(group)]: action }))

  const apply = () => {
    const plan = groups.map((members) => {
      const action = actionFor(members)
      return {
        members,
        action:
          action.kind === "add"
            ? {
                kind: "add" as const,
                name: safeName(action.name, members[0].color),
              }
            : action,
      }
    })
    ds.update((w) => ({ ...w, system: fixAll(w.system, plan) }), {
      title: `Fixed ${plural(items.length, "off-palette token")}`,
    })
    setOpen(false)
    toast(`Linked ${plural(items.length, "token")} to the palette`, {
      action: { label: "Undo", onClick: ds.undo },
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setChoices({})
        setOpen(next)
      }}
    >
      <DialogTrigger render={<Button size="sm" disabled={disabled} />}>
        <WandSparklesIcon data-icon="inline-start" />
        Fix all…
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl" initialFocus={cancel}>
        <DialogHeader>
          <DialogTitle>Link tokens to the palette</DialogTitle>
          <DialogDescription>
            Close colours are grouped. Use a step when one is close, or add a
            scale built around the colour. Translucent colours aren&apos;t
            listed. This is one step you can undo.
          </DialogDescription>
        </DialogHeader>
        <ol className="-mx-6 flex max-h-[55vh] flex-col gap-3 overflow-y-auto px-6 py-1">
          {groups.map((group) => {
            const action = actionFor(group)
            const nearest = group[0].nearest
            const id = keyOf(group)
            return (
              <li
                key={id}
                className="flex flex-col gap-3 rounded-lg border p-3"
              >
                <div className="flex items-start gap-3">
                  <Swatch color={group[0].color} />
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="font-medium">
                      {group.length === 1
                        ? slotName(group[0].slot)
                        : plural(group.length, "token")}
                    </span>
                    {group.length > 1 ? (
                      <Members
                        names={group.map((member) => slotName(member.slot))}
                      />
                    ) : null}
                    {nearest ? (
                      <span className="text-muted-foreground">
                        Nearest is {nearest.name}
                      </span>
                    ) : null}
                    {nearest ? (
                      <span className="text-muted-foreground">
                        ΔE {nearest.distance.toFixed(1)}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={action.kind}
                    onValueChange={(value) =>
                      choose(
                        group,
                        value === "add"
                          ? { kind: "add", name: colorName(group[0].color) }
                          : { kind: "snap" }
                      )
                    }
                  >
                    <SelectTrigger
                      size="sm"
                      aria-label={`Fix for ${slotName(group[0].slot)}`}
                      className="w-52"
                    >
                      <SelectValue>
                        {(value: string) =>
                          value === "add"
                            ? "Add a scale"
                            : "Use the nearest step"
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="snap" disabled={!nearest}>
                        Use the nearest step
                      </SelectItem>
                      <SelectItem value="add">Add a scale</SelectItem>
                    </SelectContent>
                  </Select>
                  {action.kind === "add" ? (
                    <Input
                      aria-label="New scale name"
                      className="h-8 w-44"
                      maxLength={40}
                      value={action.name}
                      onChange={(event) =>
                        choose(group, { kind: "add", name: event.target.value })
                      }
                    />
                  ) : null}
                </div>
              </li>
            )
          })}
        </ol>
        <DialogFooter>
          <DialogClose ref={cancel} render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button onClick={apply}>Fix {plural(items.length, "token")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const KEEP = "keep"

export function RebuildDialog() {
  const ds = useDesignSystems()
  const [open, setOpen] = React.useState(false)
  const cancel = React.useRef<HTMLButtonElement>(null)
  const [proposals, setProposals] = React.useState<Proposal[]>([])
  const [names, setNames] = React.useState<Record<string, string>>({})
  const [into, setInto] = React.useState<Record<string, string>>({})
  const working = ds.active

  const final = React.useMemo(
    () => finalizeProposals(proposals, { names, into }),
    [proposals, names, into]
  )
  const preview = React.useMemo(
    () => (working ? previewScales(working, final) : []),
    [working, final]
  )
  const kept = proposals.filter((proposal) => !into[proposal.id])
  const scaleFor = (proposal: Proposal) =>
    preview[kept.findIndex((k) => k.id === (into[proposal.id] ?? proposal.id))]
  const finalFor = (proposal: Proposal) =>
    final[kept.findIndex((k) => k.id === proposal.id)]
  const lost = (proposal: Proposal) => {
    const index = kept.findIndex((k) => k.id === proposal.id)
    return index < 0 ? [] : unplaced(final[index], preview[index])
  }
  const lostCount = kept.reduce(
    (sum, proposal) => sum + lost(proposal).length,
    0
  )

  const mergeInto = (id: string, target: string) =>
    setInto((current) => {
      const next = { ...current }
      if (target === KEEP) delete next[id]
      else {
        next[id] = target
        for (const [other, to] of Object.entries(next))
          if (to === id) next[other] = target
      }
      return next
    })

  const apply = () => {
    ds.update((w) => rebuildPalette(w, final), {
      title: "Rebuilt the palette from tokens",
    })
    setOpen(false)
    toast("Rebuilt the palette from tokens", {
      action: { label: "Undo", onClick: ds.undo },
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next && working) {
          setProposals(proposeScales(working, baseTokens))
          setNames({})
          setInto({})
        }
        setOpen(next)
      }}
    >
      <DialogTrigger
        render={
          <Button
            size="sm"
            variant="outline"
            disabled={!working || ds.readOnly}
          />
        }
      >
        <RefreshCwIcon data-icon="inline-start" />
        Rebuild from tokens…
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl" initialFocus={cancel}>
        <DialogHeader>
          <DialogTitle>Rebuild the palette from tokens</DialogTitle>
          <DialogDescription>
            Makes a scale for each group of colours your tokens use, keeps each
            token&apos;s exact colour as a step, then links every opaque token
            to its step. The current scales are replaced. Nothing changes until
            you rebuild, and you can undo it.
          </DialogDescription>
        </DialogHeader>
        <ol className="-mx-6 flex max-h-[55vh] flex-col gap-3 overflow-y-auto px-6 py-1">
          {proposals.map((proposal) => {
            const merged = into[proposal.id]
            const target = merged
              ? proposals.find((p) => p.id === merged)
              : undefined
            const scale = scaleFor(proposal)
            const targets = kept.filter((other) => other.id !== proposal.id)
            return (
              <li
                key={proposal.id}
                className="flex flex-col gap-3 rounded-lg border p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Swatch color={proposal.key} />
                  {proposal.semantic ? (
                    <span className="font-medium">{proposal.name}</span>
                  ) : (
                    <Input
                      aria-label={`Name for ${proposal.name}`}
                      className="h-8 w-44"
                      maxLength={40}
                      disabled={!!merged}
                      value={names[proposal.id] ?? proposal.name}
                      onChange={(event) =>
                        setNames((current) => ({
                          ...current,
                          [proposal.id]: event.target.value,
                        }))
                      }
                    />
                  )}
                  <Select
                    value={merged ?? KEEP}
                    onValueChange={(value) =>
                      value && mergeInto(proposal.id, value)
                    }
                  >
                    <SelectTrigger
                      size="sm"
                      aria-label={`Merge ${proposal.name}`}
                      className="ml-auto w-48"
                      disabled={proposal.semantic || targets.length === 0}
                    >
                      <SelectValue>
                        {(value: string) =>
                          value === KEEP
                            ? "Its own scale"
                            : `Merge into ${proposals.find((p) => p.id === value)?.name}`
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={KEEP}>Its own scale</SelectItem>
                      {targets.map((other) => (
                        <SelectItem key={other.id} value={other.id}>
                          Merge into {names[other.id] ?? other.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {target ? (
                  <p className="text-muted-foreground">
                    Merged into {names[target.id] ?? target.name}
                  </p>
                ) : scale ? (
                  <Strip scale={scale} />
                ) : null}
                <p className="text-muted-foreground">
                  {plural(
                    (finalFor(proposal) ?? proposal).members.length,
                    "token"
                  )}
                </p>
                {lost(proposal).length ? (
                  <p className="text-warning">
                    {plural(lost(proposal).length, "token")} won&apos;t fit in
                    twelve steps and will stay unlinked
                  </p>
                ) : null}
                <Members
                  names={(finalFor(proposal) ?? proposal).members.map(
                    (member) => slotName(member.slot)
                  )}
                />
              </li>
            )
          })}
        </ol>
        <div className="flex flex-col gap-0.5 text-sm text-muted-foreground">
          <span>
            Now: {plural(working?.system.palette.scales.length ?? 0, "scale")}
          </span>
          <span>After: {plural(final.length, "scale")}</span>
          {lostCount ? (
            <span>Left unlinked: {plural(lostCount, "token")}</span>
          ) : null}
        </div>
        <DialogFooter>
          <DialogClose ref={cancel} render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button onClick={apply} disabled={!final.length}>
            Rebuild palette
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
