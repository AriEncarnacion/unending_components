"use client"

import * as React from "react"
import { ChevronRightIcon, HistoryIcon, Redo2Icon, Undo2Icon } from "lucide-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { areaNames, floor, type History, type Step } from "@/lib/design-systems/history"

import { useDesignSystems } from "./provider"

const SHOWN_CHANGES = 12

const subscribeNothing = () => () => {}
const onMac = () => /Mac|iPhone|iPad/.test(navigator.userAgent)
const notOnMac = () => false

export function HistoryControls() {
  const ds = useDesignSystems()
  const mac = React.useSyncExternalStore(subscribeNothing, onMac, notOnMac)
  const shortcut = (redo: boolean) => (mac ? (redo ? "⇧⌘Z" : "⌘Z") : redo ? "Ctrl+Y" : "Ctrl+Z")
  if (!ds.active) return null
  return (
    <div className="flex items-center gap-1">
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Undo"
        title={`Undo (${shortcut(false)})`}
        disabled={!ds.canUndo}
        onClick={ds.undo}
      >
        <Undo2Icon />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Redo"
        title={`Redo (${shortcut(true)})`}
        disabled={!ds.canRedo}
        onClick={ds.redo}
      >
        <Redo2Icon />
      </Button>
      <HistoryBoard history={ds.history} onJump={ds.jumpTo} />
    </div>
  )
}

function HistoryBoard({ history, onJump }: { history: History | null; onJump: (position: number) => void }) {
  const [open, setOpen] = React.useState(false)
  const list = React.useRef<HTMLOListElement>(null)
  const position = history?.position ?? 0
  const steps = history?.steps ?? []
  const lowest = history ? floor(history) : 0

  React.useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() =>
      list.current?.querySelector('[aria-current="step"]')?.scrollIntoView({ block: "nearest" })
    )
    return () => cancelAnimationFrame(frame)
  }, [open, position])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button size="icon-sm" variant="ghost" aria-label="History" title="History" />}>
        <HistoryIcon />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-88 gap-0 p-0">
        <div className="flex flex-col gap-1 px-4 pt-4 pb-3">
          <PopoverTitle>History</PopoverTitle>
          <PopoverDescription>Clears when you close this tab.</PopoverDescription>
        </div>
        <ol ref={list} aria-label="Steps" className="flex max-h-overlay flex-col gap-1 overflow-y-auto border-t p-2">
          <Row
            title="Session start"
            detail="As it was when you opened it"
            current={position === 0}
            undone={false}
            disabled={lowest > 0}
            onSelect={() => onJump(0)}
          />
          {steps.map((step, i) => (
            <StepRow
              key={step.id}
              step={step}
              current={position === i + 1}
              undone={i + 1 > position}
              saved={history?.saved === i + 1}
              disabled={i + 1 < lowest}
              onSelect={() => onJump(i + 1)}
            />
          ))}
        </ol>
        {steps.length === 0 ? (
          <p className="border-t px-4 py-3 text-muted-foreground">Edits you make appear here.</p>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}

function StepRow({
  step,
  current,
  undone,
  saved,
  disabled,
  onSelect,
}: {
  step: Step
  current: boolean
  undone: boolean
  saved: boolean
  disabled: boolean
  onSelect: () => void
}) {
  const [expanded, setExpanded] = React.useState(false)
  const id = React.useId()
  const { changes, areas } = step.label
  const where = areas.length === 1 ? areaNames[areas[0]] : "Several areas"
  const notes = [
    undone ? "Undone" : null,
    saved ? "Saved" : null,
    step.kind === "remote" ? "Undo stops here" : null,
  ].filter((note): note is string => note !== null)
  return (
    <Row
      title={step.label.title}
      detail={where}
      notes={notes}
      current={current}
      undone={undone}
      disabled={disabled}
      onSelect={onSelect}
    >
      {changes.length > 1 ? (
        <div className="flex flex-col gap-1 pl-7">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={id}
            onClick={() => setExpanded((value) => !value)}
            className="flex w-fit items-center gap-1 rounded-sm py-0.5 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <ChevronRightIcon className={cn("size-3.5 transition-transform", expanded && "rotate-90")} />
            {changes.length} changes
          </button>
          {expanded ? (
            <ul id={id} className="flex flex-col gap-0.5 pb-1 pl-4.5 text-muted-foreground">
              {changes.slice(0, SHOWN_CHANGES).map((change) => (
                <li key={change} className="truncate font-mono text-xs">
                  {change}
                </li>
              ))}
              {changes.length > SHOWN_CHANGES ? <li>{changes.length - SHOWN_CHANGES} more</li> : null}
            </ul>
          ) : null}
        </div>
      ) : null}
    </Row>
  )
}

function Row({
  title,
  detail,
  notes = [],
  current,
  undone,
  disabled,
  onSelect,
  children,
}: {
  title: string
  detail: string
  notes?: string[]
  current: boolean
  undone: boolean
  disabled: boolean
  onSelect: () => void
  children?: React.ReactNode
}) {
  return (
    <li
      aria-current={current ? "step" : undefined}
      className={cn("flex flex-col gap-1 rounded-md", current && "bg-muted", (undone || (disabled && !current)) && "opacity-60")}
    >
      <button
        type="button"
        disabled={disabled || current}
        onClick={onSelect}
        className="flex items-start gap-3 rounded-md px-2 py-2 text-left not-disabled:hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-default"
      >
        <span
          aria-hidden
          className={cn(
            "mt-1.5 size-2 shrink-0 rounded-full border border-muted-foreground/50",
            current && "border-primary bg-primary"
          )}
        />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate font-medium">{title}</span>
          <span className="text-muted-foreground">{detail}</span>
          {current ? <span className="sr-only">Current step</span> : null}
          {notes.map((note) => (
            <span key={note} className="text-muted-foreground">
              {note}
            </span>
          ))}
        </span>
      </button>
      {children}
    </li>
  )
}
