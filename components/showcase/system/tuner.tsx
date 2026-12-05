"use client"

import * as React from "react"
import { RotateCcwIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Field, FieldContent, FieldLabel, FieldTitle } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { formatOklch, hexToOklch, parseOklch, toHex, toRGBA } from "@/lib/color"
import { colorGroups, easings } from "@/lib/tokens"
import { themeDefaults, useTokens, type ThemeVar } from "@/components/showcase/token-overrides"
import { InspectorPanel, InspectorRow, InspectorSection } from "@/registry/unending/inspector-panel/inspector-panel"
import { PaletteSwatches } from "@/components/showcase/palette/palette-swatches"
import { TokenLinkStatus, useTokenLink } from "@/components/showcase/palette/token-link"
import { useDesignSystems } from "@/components/showcase/design-systems/provider"
import { durationOptions, flowOptions, lengthPx, radiusOptions, type Option } from "@/lib/design-systems/theme-values"

import { formatPx, Readout, useMounted } from "./section"

const single = (value: number | readonly number[]) => (Array.isArray(value) ? value[0] : value) as number

function ColorEditor({ token, scheme }: { token: string; scheme: "light" | "dark" }) {
  const tokens = useTokens()
  const values = scheme === "dark" ? tokens.dark : tokens.light
  const value = values[token] ?? ""
  const parsed = parseOklch(value)
  const rgba = toRGBA(value)
  const changed = tokens.overrides[scheme][token] !== undefined
  const link = useTokenLink(scheme, token)
  const set = link.set
  const id = (part: string) => `tune-${scheme}-${token}-${part}`
  const channel = (name: "l" | "c" | "h" | "alpha", label: string, max: number, step: number, display: (n: number) => string) =>
    parsed ? (
      <InspectorRow label={label} htmlFor={id(name)}>
        <div className="flex items-center gap-3">
          <Slider
            id={id(name)}
            aria-label={`${token} ${label}`}
            min={0}
            max={max}
            step={step}
            value={parsed[name]}
            onValueChange={(next) => set(formatOklch({ ...parsed, [name]: single(next) }))}
          />
          <Readout value={display(parsed[name])} className="w-12 text-right" />
        </div>
      </InspectorRow>
    ) : null

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <label
          className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border focus-within:ring-3 focus-within:ring-ring/50"
          style={{ background: value }}
        >
          <span className="sr-only">Pick {token}</span>
          <input
            type="color"
            className="absolute inset-0 cursor-pointer opacity-0"
            value={rgba ? toHex(rgba) : "#000000"}
            onChange={(event) => set(hexToOklch(event.target.value))}
          />
        </label>
        <Input
          aria-label={`${token} value`}
          className="font-mono text-xs"
          value={link.stored ?? value}
          onChange={(event) => set(event.target.value)}
        />
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={`Reset ${token}`}
          disabled={!changed}
          onClick={() => set(undefined)}
        >
          <RotateCcwIcon />
        </Button>
      </div>
      {channel("l", "Lightness", 1, 0.005, (n) => n.toFixed(3))}
      {channel("c", "Chroma", 0.37, 0.002, (n) => n.toFixed(3))}
      {channel("h", "Hue", 360, 1, (n) => `${Math.round(n)}°`)}
      {parsed && parsed.alpha < 1 ? channel("alpha", "Alpha", 1, 0.01, (n) => `${Math.round(n * 100)}%`) : null}
      {!parsed ? (
        <p className="text-xs text-muted-foreground">Not an oklch() value, so only the picker and text field apply.</p>
      ) : null}
      <TokenLinkStatus link={link} />
    </div>
  )
}

function ThemeChoice({
  name,
  label,
  options,
  sample,
}: {
  name: ThemeVar
  label: string
  options: Option[]
  sample: (value: string) => React.ReactNode
}) {
  const { theme, setTheme, overrides } = useTokens()
  const id = (value: string) => `tune-${name.slice(2)}-${value}`
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{label}</span>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={`Reset ${label}`}
          disabled={overrides.theme[name] === undefined}
          onClick={() => setTheme(name, undefined)}
        >
          <RotateCcwIcon />
        </Button>
      </div>
      <RadioGroup value={theme[name]} onValueChange={(next) => setTheme(name, String(next))} aria-label={label} className="gap-2">
        {options.map((option) => (
          <FieldLabel key={option.value} htmlFor={id(option.value)}>
            <Field orientation="horizontal">
              {sample(option.value)}
              <FieldContent>
                <FieldTitle>{option.name}</FieldTitle>
                <Readout value={`${option.value} · ${formatPx(lengthPx(option.value))}`} />
              </FieldContent>
              <RadioGroupItem value={option.value} id={id(option.value)} aria-label={option.name} />
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
    </div>
  )
}

function RadiusSample({ value }: { value: string }) {
  return (
    <div className="flex shrink-0 items-center gap-2" style={{ "--radius": value } as React.CSSProperties} aria-hidden>
      <div className="size-8 rounded-xl border bg-card" />
      <div className="flex h-6 items-center rounded-md bg-primary px-2 text-xs text-primary-foreground">Save</div>
    </div>
  )
}

function FlowSample({ value }: { value: string }) {
  return (
    <div className="flex w-12 shrink-0 flex-col space-y-flow" style={{ "--spacing-flow": value } as React.CSSProperties} aria-hidden>
      <div className="h-1 rounded-full bg-muted-foreground/40" />
      <div className="h-1 rounded-full bg-muted-foreground/40" />
    </div>
  )
}

function PresetSelect({
  name,
  label,
  options,
  stock,
}: {
  name: ThemeVar
  label: string
  options: { name: string; value: string }[]
  stock?: string
}) {
  const { theme, setTheme, overrides } = useTokens()
  const id = `tune-${name.slice(2)}`
  const current = theme[name] || "stock"
  const describe = (value: string) => {
    if (value === "stock") return stock ?? "Stock"
    const option = options.find((o) => o.value === value)
    return option ? (option.name === option.value ? option.value : `${option.name} (${option.value})`) : value
  }
  return (
    <InspectorRow label={label} htmlFor={id}>
      <div className="flex items-center gap-2">
        <Select value={current} onValueChange={(value) => value && setTheme(name, value === "stock" ? undefined : value)}>
          <SelectTrigger id={id} className="min-w-0 flex-1">
            <SelectValue>{describe}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {stock ? <SelectItem value="stock">{stock}</SelectItem> : null}
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.name}
                <span className="ml-auto font-mono text-xs text-muted-foreground">{option.value}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={`Reset ${label}`}
          disabled={overrides.theme[name] === undefined}
          onClick={() => setTheme(name, undefined)}
        >
          <RotateCcwIcon />
        </Button>
      </div>
    </InspectorRow>
  )
}

export function Tuner({
  token,
  onTokenChange,
  scheme,
  onSchemeChange,
  className,
}: {
  token: string
  onTokenChange: (token: string) => void
  scheme: "light" | "dark"
  onSchemeChange: (scheme: "light" | "dark") => void
  className?: string
}) {
  const tokens = useTokens()
  const ds = useDesignSystems()
  const mounted = useMounted()
  const { theme, fonts, setTheme, changed, reset } = tokens
  const fontValue = (role: "sans" | "heading" | "mono") => theme[`--font-${role}`] || fonts[role][0].family
  const fontLabel = (role: "sans" | "heading" | "mono") =>
    fonts[role].find((f) => f.family === fontValue(role))?.label

  return (
    <InspectorPanel
      className={className}
      kind={ds.active ? `${ds.active.system.name} tokens` : "Stock · read-only"}
      title={changed ? `${changed} change${changed === 1 ? "" : "s"} from stock` : "Matches stock"}
      dirty={changed > 0}
      onRevert={reset}
    >
      {!mounted ? (
        <p className="p-4 text-sm text-muted-foreground">Loading tuner…</p>
      ) : (
        <>

          <InspectorSection title="Colour" summary={token} defaultOpen>
            <div className="flex items-center gap-2">
              <Select value={token} onValueChange={(value) => value && onTokenChange(value)}>
                <SelectTrigger className="min-w-0 flex-1 font-mono text-xs" aria-label="Token">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {colorGroups.map((group) => (
                    <SelectGroup key={group.title}>
                      <SelectLabel>{group.title}</SelectLabel>
                      {group.roles.flatMap((role) => [role.token, ...(role.on ? [role.on] : [])]).map((name) => (
                        <SelectItem key={name} value={name} className="font-mono text-xs">
                          {name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
              <ToggleGroup
                variant="outline"
                size="sm"
                value={[scheme]}
                onValueChange={(value) => value[0] && onSchemeChange(value[0] as "light" | "dark")}
                aria-label="Scheme"
              >
                <ToggleGroupItem value="light">Light</ToggleGroupItem>
                <ToggleGroupItem value="dark">Dark</ToggleGroupItem>
              </ToggleGroup>
            </div>
            <ColorEditor key={`${scheme}-${token}`} token={token} scheme={scheme} />
            <PaletteSwatches token={token} scheme={scheme} />
          </InspectorSection>

          <InspectorSection
            title="Shape"
            summary={radiusOptions.find((option) => option.value === theme["--radius"])?.name ?? theme["--radius"]}
            defaultOpen={false}
          >
            <ThemeChoice name="--radius" label="Radius" options={radiusOptions} sample={(value) => <RadiusSample value={value} />} />
            <p className="text-xs text-muted-foreground text-pretty">
              Every rounded-* step is a whole pixel at these radii. Spacing is Tailwind’s 4px unit in every system.
            </p>
          </InspectorSection>

          <InspectorSection
            title="Type"
            summary={`${fontLabel("heading")} · ${fontLabel("sans")} · ${fontLabel("mono")}`}
            defaultOpen={false}
          >
            {(["heading", "sans", "mono"] as const).map((role) => (
              <InspectorRow
                key={role}
                label={{ heading: "Headings", sans: "Body", mono: "Mono" }[role]}
                htmlFor={`tune-font-${role}`}
              >
                <Select
                  value={fontValue(role)}
                  onValueChange={(value) =>
                    value && setTheme(`--font-${role}`, value === fonts[role][0].family ? undefined : value)
                  }
                >
                  <SelectTrigger id={`tune-font-${role}`} className="w-full">
                    <SelectValue>{(value: string) => fonts[role].find((f) => f.family === value)?.label}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {fonts[role].map((font) => (
                      <SelectItem key={font.id} value={font.family}>
                        <span style={{ fontFamily: font.family }}>{font.label}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </InspectorRow>
            ))}
            <ThemeChoice name="--spacing-flow" label="Flow" options={flowOptions} sample={(value) => <FlowSample value={value} />} />
            <p className="text-xs text-muted-foreground text-pretty">
              Flow is the space between paragraphs (space-y-flow), a spacing step. Text sizes and line heights are
              Tailwind’s in every system.
            </p>
          </InspectorSection>

          <InspectorSection
            title="Motion"
            summary={`${theme["--default-transition-duration"]} · ${easings.find((e) => e.value === theme["--default-transition-timing-function"])?.name ?? "custom"}`}
            defaultOpen={false}
          >
            <PresetSelect name="--default-transition-duration" label="Duration" options={durationOptions} />
            <InspectorRow label="Curve" htmlFor="tune-curve">
              <Select
                value={theme["--default-transition-timing-function"]}
                onValueChange={(value) => value && setTheme("--default-transition-timing-function", value)}
              >
                <SelectTrigger id="tune-curve" className="w-full">
                  <SelectValue>{(value: string) => easings.find((e) => e.value === value)?.name ?? "custom"}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {easings.map((easing) => (
                    <SelectItem key={easing.name} value={easing.value}>
                      {easing.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </InspectorRow>
            <p className="text-xs text-muted-foreground">
              Applies to transition-* utilities without their own duration. Default {themeDefaults["--default-transition-duration"]}, ease-in-out.
            </p>
          </InspectorSection>

          <div className="flex shrink-0 flex-col gap-2 p-4">
            <p className="text-xs text-muted-foreground">
              Changes are kept in this browser and apply across the catalog until you revert.
            </p>
          </div>
        </>
      )}
    </InspectorPanel>
  )
}
