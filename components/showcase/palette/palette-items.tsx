"use client"

import * as React from "react"
import { ArrowRightIcon, Trash2Icon } from "lucide-react"
import { cn } from "cn"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useDesignSystems } from "@/components/showcase/design-systems/provider"
import {
  deleteScale,
  scaleDeletion,
  slotName,
  type Relink,
} from "@/lib/design-systems/links"
import { namePattern } from "@/lib/design-systems/schema"
import { toCss, type KeyColor, type Oklch, type Scale } from "@/lib/palette"

export function InlineName({
  value,
  noun,
  onRename,
  className,
}: {
  value: string
  noun: string
  onRename: (name: string) => void
  className?: string
}) {
  const [draft, setDraft] = React.useState<string | null>(null)
  const valid = draft !== null && namePattern.test(draft.trim())
  const finish = (save: boolean) => {
    if (save && valid && draft.trim() !== value) onRename(draft.trim())
    setDraft(null)
  }
  if (draft === null)
    return (
      <button
        type="button"
        title={`Rename ${value}`}
        aria-label={`Rename ${noun} ${value}`}
        onClick={() => setDraft(value)}
        className={cn(
          "min-w-0 cursor-text rounded px-1 -mx-1 text-left break-words outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
          className
        )}
      >
        {value}
      </button>
    )
  return (
    <Input
      autoFocus
      aria-label={`${noun} name`}
      aria-invalid={!valid}
      maxLength={40}
      value={draft}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        if (event.key === "Enter") finish(true)
        if (event.key === "Escape") finish(false)
      }}
      className="h-7 min-w-0 px-1.5 text-sm"
    />
  )
}

export function DeleteButton({
  name,
  onClick,
  className,
}: {
  name: string
  onClick: () => void
  className?: string
}) {
  return (
    <Button
      size="icon-xs"
      variant="ghost"
      aria-label={`Delete ${name}`}
      title={`Delete ${name}`}
      className={cn("shrink-0 text-muted-foreground hover:text-destructive", className)}
      onClick={onClick}
    >
      <Trash2Icon />
    </Button>
  )
}

function Chip({ color, className }: { color: Oklch; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("size-6 shrink-0 rounded-sm border", className)}
      style={{ background: toCss(color) }}
    />
  )
}

function RelinkRow({ relink }: { relink: Relink }) {
  const after = relink.slot.entry ? relink.to?.color : relink.before
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
      <div className="flex min-w-0 flex-col">
        <span className="truncate font-mono text-xs">{slotName(relink.slot)}</span>
        <span className="text-xs text-muted-foreground">
          {relink.slot.entry
            ? relink.to
              ? `Moves to ${relink.to.name}`
              : "Falls back to the system colour"
            : "Keeps its colour, unlinked"}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <Chip color={relink.before} />
        <ArrowRightIcon aria-hidden className="size-3.5 text-muted-foreground" />
        {after ? <Chip color={after} /> : <span className="size-6 rounded-sm border border-dashed" />}
      </div>
    </li>
  )
}

function ConfirmDelete({
  open,
  onOpenChange,
  title,
  description,
  onDelete,
  wide,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  onDelete: () => void
  wide?: boolean
  children: React.ReactNode
}) {
  const cancel = React.useRef<HTMLButtonElement>(null)
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent initialFocus={cancel} className={cn(wide && "sm:max-w-lg")}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancel}>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => {
              onDelete()
              onOpenChange(false)
            }}
          >
            Delete
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function DeleteScaleDialog({
  scale,
  onOpenChange,
  onDeleted,
}: {
  scale: Scale | null
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}) {
  const ds = useDesignSystems()
  const [shown, setShown] = React.useState(scale)
  if (scale && scale !== shown) setShown(scale)
  const current = scale ?? shown
  const relinks = React.useMemo(
    () => (ds.active && current ? scaleDeletion(ds.active, current.id) : []),
    [ds.active, current]
  )
  if (!current) return null
  return (
    <ConfirmDelete
      open={!!scale}
      onOpenChange={onOpenChange}
      wide={relinks.length > 0}
      title={`Delete ${current.name}?`}
      description={
        relinks.length
          ? `Its 12 steps leave the palette. ${relinks.length === 1 ? "One token links" : `${relinks.length} tokens link`} to it; each is shown before and after.`
          : "Its 12 steps leave the palette. No token links to it."
      }
      onDelete={() => {
        ds.update((working) => deleteScale(working, current.id), {
          title: `Deleted ${current.name}`,
        })
        onDeleted?.()
      }}
    >
      <div className="flex h-8 overflow-hidden rounded-md border" aria-hidden>
        {current.steps.map((step, i) => (
          <span key={i} className="flex-1" style={{ background: toCss(step) }} />
        ))}
      </div>
      {relinks.length ? (
        <ul className="-mx-4 flex max-h-72 flex-col divide-y overflow-y-auto px-4">
          {relinks.map((relink) => (
            <RelinkRow key={slotName(relink.slot)} relink={relink} />
          ))}
        </ul>
      ) : null}
    </ConfirmDelete>
  )
}

export function DeleteKeyDialog({
  item,
  onOpenChange,
  onDelete,
}: {
  item: KeyColor | null
  onOpenChange: (open: boolean) => void
  onDelete: (item: KeyColor) => void
}) {
  const [shown, setShown] = React.useState(item)
  if (item && item !== shown) setShown(item)
  const current = item ?? shown
  if (!current) return null
  return (
    <ConfirmDelete
      open={!!item}
      onOpenChange={onOpenChange}
      title={`Delete ${current.name}?`}
      description="This key colour leaves the palette. Scales made from it stay."
      onDelete={() => onDelete(current)}
    >
      <div className="h-12 rounded-md border" aria-hidden style={{ background: toCss(current.color) }} />
    </ConfirmDelete>
  )
}
