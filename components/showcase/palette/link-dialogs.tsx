"use client"

import * as React from "react"
import {
  Link2Icon,
  PaletteIcon,
  RefreshCwIcon,
  WandSparklesIcon,
} from "lucide-react"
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useDesignSystems } from "@/components/showcase/design-systems/provider"
import {
  addScale,
  finalizeProposals,
  groupNear,
  offPalette,
  previewScales,
  proposeScales,
  rebuildPalette,
  slotKey,
  snap,
  slotName,
  unplaced,
  type OffPalette,
  type Palette,
  type Proposal,
} from "@/lib/design-systems/links"
import { toCss, type Oklch, type Scale } from "@/lib/palette"

import {
  AddScaleView,
  CompareSwatches,
  PalettePicker,
  sameStep,
  stepOf,
  type Step,
} from "./compare"
import { baseTokens } from "@/lib/tokens"

const SHOWN_MEMBERS = 6

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`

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
  const [open, setOpen] = React.useState(false)
  if (!items.length && !open) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-warning/40 bg-warning/5 p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium">
          {items.length
            ? `${plural(items.length, "token")} not in the palette`
            : "Every token is in the palette"}
        </p>
        <p className="text-sm text-muted-foreground">
          Set by hand, so editing a step doesn&apos;t change them.
        </p>
      </div>
      <LinkTokensDialog
        items={items}
        open={open}
        onOpenChange={setOpen}
        disabled={readOnly}
      />
    </div>
  )
}

function LinkTokensDialog({
  items,
  open,
  onOpenChange,
  disabled,
}: {
  items: OffPalette[]
  open: boolean
  onOpenChange: (open: boolean) => void
  disabled: boolean
}) {
  const ds = useDesignSystems()
  const done = React.useRef<HTMLButtonElement>(null)
  const [adding, setAdding] = React.useState<string | null>(null)
  const groups = React.useMemo(() => groupNear(items), [items])
  const keyOf = (group: OffPalette[]) => slotKey(group[0].slot)
  const tokensOf = (group: OffPalette[]) =>
    group.map((member) => slotName(member.slot))
  const group = adding
    ? groups.find((candidate) => keyOf(candidate) === adding)
    : undefined

  const [choices, setChoices] = React.useState<Record<string, Step>>({})

  const link = (members: OffPalette[], step: Step) => {
    const chosen = ds.active ? stepOf(ds.active.system.palette, step) : null
    if (!chosen) return
    ds.update(
      (w) => ({
        ...w,
        system: snap(
          w.system,
          members.map((member) => member.slot),
          chosen
        ),
      }),
      {
        title:
          members.length === 1
            ? `Linked ${slotName(members[0].slot)} to ${chosen.name}`
            : `Linked ${plural(members.length, "token")} to ${chosen.name}`,
      }
    )
  }

  const add = (members: OffPalette[], name: string) => {
    ds.update(
      (w) => ({
        ...w,
        system: addScale(
          w.system,
          members.map((member) => member.slot),
          members[0].color,
          name
        ),
      }),
      { title: `Added a ${name} scale` }
    )
    setAdding(null)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setAdding(null)
          setChoices({})
        }
        onOpenChange(next)
      }}
    >
      <DialogTrigger
        render={<Button size="sm" disabled={disabled || !items.length} />}
      >
        <WandSparklesIcon data-icon="inline-start" />
        Link tokens…
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl" initialFocus={done}>
        {group && ds.active ? (
          <>
            <DialogHeader>
              <DialogTitle>Add to the palette</DialogTitle>
              <DialogDescription>
                A new scale of twelve steps built around this colour, shown
                beside the scale it&apos;s nearest to.
              </DialogDescription>
            </DialogHeader>
            <div className="-mx-6 max-h-overlay overflow-y-auto px-6 py-1">
              <AddScaleView
                color={group[0].color}
                palette={ds.active.system.palette}
                nearest={group[0].nearest}
                tokens={tokensOf(group)}
                onBack={() => setAdding(null)}
                onSave={(name) => add(group, name)}
              />
            </div>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Link tokens to the palette</DialogTitle>
              <DialogDescription>
                Each colour beside the step it would link to, the nearest one
                to start with. Pick another step to compare, or add a new scale
                built around the colour. Close colours are grouped, and
                translucent ones aren&apos;t listed. Each link is a step you can
                undo.
              </DialogDescription>
            </DialogHeader>
            {groups.length && ds.active ? (
              <ol className="-mx-6 flex max-h-overlay flex-col gap-4 overflow-y-auto px-6 py-1">
                {groups.map((members) => (
                  <LinkCard
                    key={keyOf(members)}
                    members={members}
                    palette={ds.active!.system.palette}
                    choice={choices[keyOf(members)] ?? members[0].nearest}
                    onChoose={(step) =>
                      setChoices((prev) => ({ ...prev, [keyOf(members)]: step }))
                    }
                    onAdd={() => setAdding(keyOf(members))}
                    onLink={(step) => link(members, step)}
                  />
                ))}
              </ol>
            ) : (
              <p className="text-muted-foreground">
                Every token is in the palette.
              </p>
            )}
            <DialogFooter>
              <DialogClose ref={done} render={<Button />}>
                Done
              </DialogClose>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function LinkCard({
  members,
  palette,
  choice,
  onChoose,
  onAdd,
  onLink,
}: {
  members: OffPalette[]
  palette: Palette
  choice: Step | null
  onChoose: (step: Step) => void
  onAdd: () => void
  onLink: (step: Step) => void
}) {
  const [picking, setPicking] = React.useState(false)
  const nearest = members[0].nearest
  const chosen = choice ? stepOf(palette, choice) : null
  const isNearest = sameStep(choice, nearest)
  return (
    <li className="flex flex-col gap-4 rounded-lg border p-4">
      <div className="flex flex-wrap gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <span className="font-mono text-sm break-all">{members[0].value}</span>
          <div className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">Used for</span>
            <Members names={members.map((member) => slotName(member.slot))} />
          </div>
        </div>
        {chosen ? (
          <CompareSwatches
            className="w-60 shrink-0"
            items={[
              { label: "Current", color: members[0].color },
              {
                label: isNearest ? "Nearest" : "Picked",
                detail: chosen.name,
                color: chosen.color,
              },
            ]}
          />
        ) : null}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onAdd}>
          Add to palette
        </Button>
        <Popover open={picking} onOpenChange={setPicking}>
          <PopoverTrigger
            render={<Button variant="outline" disabled={!palette.scales.length} />}
          >
            <PaletteIcon data-icon="inline-start" />
            Pick another step
          </PopoverTrigger>
          <PopoverContent align="end" className="w-96">
            <PalettePicker
              palette={palette}
              nearest={nearest}
              value={choice}
              onPick={(step) => {
                onChoose(step)
                setPicking(false)
              }}
            />
          </PopoverContent>
        </Popover>
        <Button disabled={!chosen} onClick={() => chosen && onLink(chosen)}>
          <Link2Icon data-icon="inline-start" />
          {chosen ? `Link to ${chosen.name}` : "Link"}
        </Button>
      </div>
    </li>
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
        <ol className="-mx-6 flex max-h-overlay flex-col gap-4 overflow-y-auto px-6 py-1">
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
                className="flex flex-col gap-4 rounded-lg border p-4"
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
