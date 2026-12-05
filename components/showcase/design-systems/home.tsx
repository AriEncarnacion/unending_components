"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  BuildingIcon,
  ChevronDownIcon,
  CircleCheckIcon,
  CopyIcon,
  EllipsisIcon,
  GlobeIcon,
  InfoIcon,
  LaptopIcon,
  LayersIcon,
  LockIcon,
  MoonIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  SunIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from "lucide-react"
import { cn } from "cn"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import type { FontOption } from "@/components/showcase/token-overrides"
import { effectiveTokens } from "@/lib/design-systems/resolve"
import type { Working } from "@/lib/design-systems/schema"
import { toCss } from "@/lib/palette"
import { baseTokens } from "@/lib/tokens"

import { UnendingMark } from "@/components/showcase/unending-mark"

import { IsoStack, type IsoStackHandle } from "./iso-stack"
import { NewSystemDialog } from "./new-system-dialog"
import { useDesignSystems, type SystemSummary } from "./provider"
import { PullButton, ShipProvider, useShip } from "./ship"
import {
  DeleteDialog,
  MigrationDialog,
  RenameDialog,
  UnsavedDot,
} from "./switcher"

type Dialog =
  | { kind: "new"; from?: { id: string; name: string } }
  | { kind: "rename"; system: { id: string; name: string } }
  | { kind: "delete"; system: { id: string; name: string; saved: boolean } }

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Toggle dark mode"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <SunIcon className="dark:hidden" />
      <MoonIcon className="hidden dark:block" />
    </Button>
  )
}

const STATUS = [
  { token: "destructive", Icon: Trash2Icon },
  { token: "warning", Icon: TriangleAlertIcon },
  { token: "success", Icon: CircleCheckIcon },
  { token: "info", Icon: InfoIcon },
]

const KIT = {
  "--py": "0.4em",
  "--hl": "calc((1lh - 1cap) / 2)",
  "--u": "calc(var(--py) + var(--hl))",
} as React.CSSProperties

function SampleButton({
  radius,
  background,
  color,
  children,
}: {
  radius: string
  background: string
  color: string
  children: React.ReactNode
}) {
  return (
    <span
      className="border border-transparent px-(--u) py-(--py) font-medium whitespace-nowrap"
      style={{ borderRadius: radius, background, color }}
    >
      {children}
    </span>
  )
}

function Thumbnail({
  working,
  fonts,
  title,
  className,
}: {
  working: Working
  fonts: FontOption[]
  title?: string
  className?: string
}) {
  const { resolvedTheme } = useTheme()
  const scheme = resolvedTheme === "dark" ? "dark" : "light"
  const tokens = effectiveTokens(baseTokens, working.system, "css")[scheme]
  const t = (token: string) => tokens[token]
  const family = (role: "heading" | "sans") =>
    fonts.find((f) => f.id === working.system.tokens.theme[`--font-${role}`])
      ?.family ?? `var(--font-${role})`
  const radius =
    working.system.tokens.theme["--radius"] ?? baseTokens.light.radius
  const shown = working.system.palette.scales
  const brand = shown.filter((s) => !s.semantic)
  const scales = (brand.length ? brand : shown).slice(0, 5)
  return (
    <div
      aria-hidden
      className={cn(
        "flex aspect-[4/3] gap-[21px] p-[19px] text-left",
        className
      )}
      style={{ background: t("background"), color: t("foreground") }}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-[21px]">
        <span
          className="my-[calc((1cap_-_1lh)/2)] truncate text-2xl leading-[1.2] font-semibold"
          style={{ fontFamily: family("heading") }}
        >
          {title ?? "Aa"}
        </span>
        <div className="flex min-h-0 flex-1 justify-end">
          <div
            className="mt-auto flex w-[159px] shrink-0 flex-col gap-4"
            style={{ fontFamily: family("sans") }}
          >
            <span
              className="my-[calc((1cap_-_1lh)/2)] px-[calc((1lh_-_1cap)/2)] text-sm leading-[1.3] [overflow-wrap:anywhere]"
              style={{ color: t("muted-foreground") }}
            >
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
            </span>
            <div
              className="flex flex-wrap items-center gap-(--u) text-xs leading-[1.2]"
              style={KIT}
            >
              {STATUS.map(({ token, Icon }) => (
                <span
                  key={token}
                  className="inline-grid place-items-center border border-transparent p-(--py)"
                  style={{
                    borderRadius: radius,
                    color: t(token),
                    background: `color-mix(in oklch, ${t(token)} 14%, transparent)`,
                  }}
                >
                  <Icon className="size-[1lh]" strokeWidth={2.2} />
                </span>
              ))}
            </div>
            <div
              className="flex flex-col gap-(--u) border p-[calc(var(--u)*2)] text-xs leading-[1.2]"
              style={{
                ...KIT,
                background: t("card"),
                color: t("card-foreground"),
                borderColor: t("border"),
                borderRadius: `calc(${radius} * 1.4)`,
              }}
            >
              <span
                className="block h-[1cap] w-2/3 rounded-full"
                style={{ background: t("muted") }}
              />
              <div className="flex flex-wrap items-center gap-(--u)">
                <SampleButton
                  radius={radius}
                  background={t("primary")}
                  color={t("primary-foreground")}
                >
                  Approve
                </SampleButton>
                <SampleButton
                  radius={radius}
                  background={t("secondary")}
                  color={t("secondary-foreground")}
                >
                  Later
                </SampleButton>
              </div>
              <div className="flex items-center gap-(--u)">
                <span
                  className="min-w-0 flex-1 truncate border px-(--u) py-(--py)"
                  style={{
                    borderRadius: radius,
                    borderColor: t("input"),
                    color: t("muted-foreground"),
                  }}
                >
                  name@studio
                </span>
                <SampleButton
                  radius={radius}
                  background={t("primary")}
                  color={t("primary-foreground")}
                >
                  Invite
                </SampleButton>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div
        className="flex w-3 shrink-0 flex-col overflow-hidden"
        style={{ borderRadius: radius }}
      >
        {scales.flatMap((scale) =>
          scale.steps.map((step, i) => (
            <span
              key={`${scale.id}-${i}`}
              className="flex-1"
              style={{ background: toCss(step) }}
            />
          ))
        )}
      </div>
    </div>
  )
}

const LOCAL = "__local"
const ALL = "__all"
const orgLabel = (org: string) =>
  org === LOCAL ? "On this Mac only" : org === ALL ? "All" : org

function OrgAvatar({ org, person }: { org: string; person: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-5 shrink-0 items-center justify-center bg-muted text-xs font-medium text-muted-foreground",
        person ? "rounded-full" : "rounded-md"
      )}
    >
      {org === LOCAL ? (
        <LaptopIcon className="size-3" />
      ) : org === ALL ? (
        <LayersIcon className="size-3" />
      ) : (
        org[0]?.toUpperCase()
      )}
    </span>
  )
}

function Caption({
  id,
  onOpen,
  onDialog,
}: {
  id: string
  onOpen: (id: string) => void
  onDialog: (dialog: Dialog) => void
}) {
  const ds = useDesignSystems()
  const { state } = useShip()
  const summary = ds.systems.find((s) => s.id === id)
  if (!summary) return null
  const status = state.status[id]
  const visibility = status?.repo?.visibility
  const line =
    "flex items-center gap-2 text-[clamp(16px,0.94vw,20px)] text-muted-foreground [&_svg]:size-[0.9em]"
  return (
    <div className="flex animate-in flex-col items-start gap-2.5 duration-200 fade-in-0 slide-in-from-bottom-2">
      <h1 className="mb-1.5 text-[clamp(40px,4.52vw,96px)] leading-[1.05] font-medium tracking-tight text-balance">
        {summary.name}
      </h1>
      {visibility === "private" ? (
        <span className={line}>
          <LockIcon />
          Private
        </span>
      ) : visibility === "public" ? (
        <span className={line}>
          <GlobeIcon />
          Public
        </span>
      ) : visibility === "internal" ? (
        <span className={line}>
          <BuildingIcon />
          Internal
        </span>
      ) : null}
      {status?.version ? (
        <span className={line}>v{status.version}</span>
      ) : state.ready && (!status || status.status === "unshipped") ? (
        <span className={line}>
          <LaptopIcon />
          Not shipped
        </span>
      ) : null}
      {summary.dirty ? (
        <span className={line}>
          <UnsavedDot />
          Unsaved changes
        </span>
      ) : null}
      <div className="mt-3 flex items-center gap-1.5">
        <Button size="sm" onClick={() => onOpen(id)}>
          Open
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`${summary.name} actions`}
              />
            }
          >
            <EllipsisIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44">
            <DropdownMenuGroup>
              <DropdownMenuItem
                onClick={() =>
                  onDialog({ kind: "new", from: { id, name: summary.name } })
                }
              >
                <CopyIcon />
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  onDialog({
                    kind: "rename",
                    system: { id, name: summary.name },
                  })
                }
              >
                <PencilIcon />
                Rename
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                variant="destructive"
                onClick={() =>
                  onDialog({
                    kind: "delete",
                    system: { id, name: summary.name, saved: summary.saved },
                  })
                }
              >
                <Trash2Icon />
                Delete
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

const NEW_CARD = { id: "new", name: "New design system" } as const
type Card = SystemSummary | typeof NEW_CARD

function NewCard() {
  return (
    <span className="grid size-full place-items-center rounded-xl border-2 border-dashed border-foreground/25 bg-background/40 text-foreground/50 backdrop-blur-[2px]">
      <PlusIcon aria-hidden strokeWidth={1.25} className="size-24" />
    </span>
  )
}

function NewCaption({ onDialog }: { onDialog: (dialog: Dialog) => void }) {
  return (
    <div className="flex animate-in flex-col items-start gap-2.5 duration-200 fade-in-0 slide-in-from-bottom-2">
      <h1 className="mb-1.5 text-[clamp(40px,4.52vw,96px)] leading-[1.05] font-medium tracking-tight text-balance">
        {NEW_CARD.name}
      </h1>
      <div className="mt-3 flex items-center gap-1.5">
        <Button size="sm" onClick={() => onDialog({ kind: "new" })}>
          <PlusIcon data-icon="inline-start" />
          Create
        </Button>
      </div>
    </div>
  )
}

function SystemsStack({
  fonts,
  onOpen,
  onDialog,
}: {
  fonts: FontOption[]
  onOpen: (id: string) => void
  onDialog: (dialog: Dialog) => void
}) {
  const ds = useDesignSystems()
  const { state } = useShip()
  const stack = React.useRef<IsoStackHandle>(null)
  const [org, setOrg] = React.useState<string | null>(null)
  const [query, setQuery] = React.useState("")
  const [focus, setFocus] = React.useState(0)
  const [caption, setCaption] = React.useState(0)

  const loaded = !!state.ready
  const me = state.ready?.owners[0]
  const groups = new Map<string, SystemSummary[]>()
  for (const system of ds.systems) {
    const owner = state.status[system.id]?.repo?.repo.split("/")[0] ?? LOCAL
    groups.set(owner, [...(groups.get(owner) ?? []), system])
  }
  const known = state.ready?.owners ?? []
  const options = [
    ...known.filter((o) => groups.has(o)),
    ...[...groups.keys()]
      .filter((o) => o !== LOCAL && !known.includes(o))
      .sort(),
    ...(groups.has(LOCAL) ? [LOCAL] : []),
  ]
  const active = loaded ? (org && groups.has(org) ? org : ALL) : null
  const inOrg =
    active === ALL
      ? options.flatMap((option) => groups.get(option) ?? [])
      : active
        ? (groups.get(active) ?? [])
        : ds.systems
  const needle = query.trim().toLowerCase()
  const items: Card[] = needle
    ? inOrg.filter((s) => s.name.toLowerCase().includes(needle))
    : [NEW_CARD, ...inOrg]
  const shown = items[caption] ?? items[0]

  return (
    <>
      <IsoStack
        ref={stack}
        items={items}
        itemKey={(s) => s.id}
        itemLabel={(s) => s.name}
        onOpen={(s) => (s === NEW_CARD ? onDialog({ kind: "new" }) : onOpen(s.id))}
        onFocusChange={setFocus}
        onCaptionChange={setCaption}
        renderCard={(s) => {
          if (s === NEW_CARD) return <NewCard />
          const copy = ds.workingFor(s.id)
          return copy ? (
            <span className="block size-full overflow-hidden rounded-xl border bg-card shadow-lg">
              <Thumbnail
                working={copy}
                fonts={fonts}
                title={s.name}
                className="aspect-auto size-full"
              />
            </span>
          ) : null
        }}
      />
      {!items.length ? (
        <div className="pointer-events-none fixed inset-0 grid place-items-center text-center text-sm text-muted-foreground">
          <div className="flex flex-col gap-1">
            <span className="font-medium text-foreground">
              {needle
                ? `No design systems match "${query.trim()}"`
                : "No design systems here"}
            </span>
            <span>Try another name, or switch organization.</span>
          </div>
        </div>
      ) : null}
      <div
        className="fixed z-20 flex flex-col items-start gap-8"
        style={{ left: "67vw", top: "53vh", width: "calc(33vw - 2rem)" }}
      >
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  className="gap-2 pl-1.5"
                  disabled={!loaded}
                />
              }
            >
              {active ? (
                <OrgAvatar org={active} person={active === me} />
              ) : null}
              <span>{active ? orgLabel(active) : "Loading…"}</span>
              <ChevronDownIcon data-icon="inline-end" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuRadioGroup
                value={active ?? ""}
                onValueChange={(value) => setOrg(String(value))}
              >
                <DropdownMenuRadioItem value={ALL} closeOnClick className="gap-2">
                  <OrgAvatar org={ALL} person={false} />
                  <span className="truncate">{orgLabel(ALL)}</span>
                  <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                    {ds.systems.length}
                  </span>
                </DropdownMenuRadioItem>
                <DropdownMenuSeparator />
                {options.map((option) => (
                  <React.Fragment key={option}>
                    {option === LOCAL && options.length > 1 ? (
                      <DropdownMenuSeparator />
                    ) : null}
                    <DropdownMenuRadioItem
                      value={option}
                      closeOnClick
                      className="gap-2"
                    >
                      <OrgAvatar org={option} person={option === me} />
                      <span className="truncate">{orgLabel(option)}</span>
                      <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                        {groups.get(option)?.length}
                      </span>
                    </DropdownMenuRadioItem>
                  </React.Fragment>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <InputGroup className="w-64 bg-background">
            <InputGroupInput
              id="search-design-systems"
              placeholder="Search design systems"
              aria-label="Search design systems"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
          </InputGroup>
        </div>
        {shown === NEW_CARD ? (
          <NewCaption onDialog={onDialog} />
        ) : shown ? (
          <Caption
            key={shown.id}
            id={shown.id}
            onOpen={onOpen}
            onDialog={onDialog}
          />
        ) : null}
      </div>
      {items.length > 1 ? (
        <div className="fixed right-8 bottom-6 z-20 flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            className="rounded-full"
            aria-label="Previous design system"
            disabled={focus <= 0}
            onClick={() => stack.current?.step(-1)}
          >
            <ArrowDownLeftIcon />
          </Button>
          <span className="min-w-16 text-center text-xs text-muted-foreground tabular-nums">
            {Math.min(focus, items.length - 1) + 1} of {items.length}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="rounded-full"
            aria-label="Next design system"
            disabled={focus >= items.length - 1}
            onClick={() => stack.current?.step(1)}
          >
            <ArrowUpRightIcon />
          </Button>
        </div>
      ) : null}
    </>
  )
}

export function SystemsHome({ fonts }: { fonts: FontOption[] }) {
  const ds = useDesignSystems()
  const router = useRouter()
  const [dialog, setDialog] = React.useState<Dialog | null>(null)
  const [opened, setOpened] = React.useState(0)
  const open = (next: Dialog) => {
    setOpened((n) => n + 1)
    setDialog(next)
  }
  const close = (isOpen: boolean) => !isOpen && setDialog(null)
  const goTo = (id: string) => router.push(`/${id}/system`)

  return (
    <ShipProvider>
      <div className="h-svh overflow-hidden bg-background">
        {!ds.restored ? null : ds.systems.length ? (
          <SystemsStack fonts={fonts} onOpen={goTo} onDialog={open} />
        ) : (
          <div className="grid h-full place-items-center px-8">
            <Empty className="max-w-lg border border-dashed">
              <EmptyHeader>
                <EmptyTitle>No design systems yet</EmptyTitle>
                <EmptyDescription>
                  Start one on the shadcn base, then tune its palette, tokens
                  and entries.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={() => open({ kind: "new" })}>
                  <PlusIcon data-icon="inline-start" />
                  New design system
                </Button>
              </EmptyContent>
            </Empty>
          </div>
        )}
        <header className="fixed top-6 left-8 z-30 flex items-center gap-6">
          <span role="img" aria-label="Unending">
            <UnendingMark className="text-foreground" />
          </span>
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <PullButton />
            <Button size="sm" onClick={() => open({ kind: "new" })}>
              <PlusIcon data-icon="inline-start" />
              New design system
            </Button>
          </div>
        </header>
      </div>
      {dialog?.kind === "new" ? (
        <NewSystemDialog
          key={opened}
          open
          onOpenChange={close}
          from={dialog.from}
          onCreated={goTo}
        />
      ) : null}
      {dialog?.kind === "rename" ? (
        <RenameDialog
          key={opened}
          open
          onOpenChange={close}
          system={dialog.system}
        />
      ) : null}
      {dialog?.kind === "delete" ? (
        <DeleteDialog
          key={opened}
          open
          onOpenChange={close}
          system={dialog.system}
        />
      ) : null}
      <MigrationDialog fonts={fonts} onCreated={goTo} />
    </ShipProvider>
  )
}
