"use client"

import * as React from "react"

import { stockPalette, useDesignSystems } from "@/components/showcase/design-systems/provider"
import { LINK_DISTANCE } from "@/lib/design-systems/links"
import { paletteVars, resolveValue, scopedCss, type Palette } from "@/lib/design-systems/resolve"
import { paletteRef, type ThemeVar } from "@/lib/design-systems/schema"
import { stockDuration, stockFlow, stockRadius } from "@/lib/design-systems/theme-values"
import { deltaE, parseColor } from "@/lib/palette"
import { baseTokens } from "@/lib/tokens"
import { EntryTuningContext } from "@/lib/tuning"

export type FontOption = { id: string; label: string; family: string }

export type { ThemeVar }

export type Overrides = {
  light: Record<string, string>
  dark: Record<string, string>
  theme: Partial<Record<ThemeVar, string>>
}

export const themeDefaults: Record<ThemeVar, string> = {
  "--radius": baseTokens.light.radius ?? stockRadius,
  "--font-sans": "",
  "--font-heading": "",
  "--font-mono": "",
  "--spacing-flow": stockFlow,
  "--default-transition-duration": stockDuration,
  "--default-transition-timing-function": "cubic-bezier(0.4, 0, 0.2, 1)",
}

const STORAGE_KEY = "unending:token-overrides"

type Context = {
  overrides: Overrides
  light: Record<string, string>
  dark: Record<string, string>
  theme: Record<ThemeVar, string>
  fonts: { sans: FontOption[]; heading: FontOption[]; mono: FontOption[] }
  setColor: (scheme: "light" | "dark", token: string, value: string | undefined, title?: string) => void
  setTheme: (name: ThemeVar, value: string | undefined) => void
  setColors: (colors: { light: Record<string, string>; dark: Record<string, string> }, title?: string) => void
  reset: () => void
  changed: number
  stored: { light: Record<string, string>; dark: Record<string, string> }
}

const TokenContext = React.createContext<Context | null>(null)

export function useTokens() {
  const context = React.useContext(TokenContext)
  if (!context) throw new Error("useTokens must be used inside TokenOverridesProvider")
  return context
}

function block(selector: string, vars: Record<string, string | undefined>) {
  const body = Object.entries(vars)
    .filter(([, value]) => value)
    .map(([name, value]) => `  ${name.startsWith("--") ? name : `--${name}`}: ${value};`)
    .join("\n")
  return body ? `${selector} {\n${body}\n}` : ""
}

export function toStored(value: string, palette: Palette): string {
  if (value.startsWith("palette:") || value.startsWith("token:")) return value
  if (value.includes("/")) return value
  const color = parseColor(value)
  if (!color) return value
  for (const scale of palette.scales) {
    const i = scale.steps.findIndex((step) => deltaE(step, color) < LINK_DISTANCE)
    if (i >= 0) return paletteRef(scale.id, i + 1)
  }
  return value
}

export function TokenOverridesProvider({
  fonts,
  children,
}: {
  fonts: { sans: FontOption[]; heading: FontOption[]; mono: FontOption[] }
  children: React.ReactNode
}) {
  const ds = useDesignSystems()
  const { active, update } = ds
  const palette = active?.system.palette ?? stockPalette
  const stored = React.useMemo(
    () => ({ light: active?.system.tokens.light ?? {}, dark: active?.system.tokens.dark ?? {} }),
    [active]
  )

  const allFonts = React.useMemo(() => [...fonts.sans, ...fonts.heading, ...fonts.mono], [fonts])
  const familyOf = React.useCallback((id: string) => allFonts.find((font) => font.id === id)?.family ?? id, [allFonts])
  const idOf = React.useCallback((family: string) => allFonts.find((font) => font.family === family)?.id ?? family, [allFonts])

  const resolve = (values: Record<string, string>) =>
    Object.fromEntries(Object.entries(values).map(([token, value]) => [token, resolveValue(value, palette)]))
  const themeStored = active?.system.tokens.theme ?? {}
  const overrides: Overrides = {
    light: resolve(stored.light),
    dark: resolve(stored.dark),
    theme: Object.fromEntries(
      Object.entries(themeStored).map(([name, value]) => [name, name.startsWith("--font-") ? familyOf(value!) : value])
    ) as Overrides["theme"],
  }

  const light = { ...baseTokens.light, ...overrides.light }
  const dark = { ...baseTokens.dark, ...overrides.dark }
  const theme = { ...themeDefaults, ...overrides.theme } as Record<ThemeVar, string>

  const css = [
    active ? block("html:root", paletteVars(palette)) : "",
    block("html:root:not(.dark)", overrides.light),
    block(".dark", overrides.dark),
    block("html:root", overrides.theme),
    block(".ds-light", light),
    block(".ds-dark", dark),
    ...Object.entries(active?.entries ?? {}).map(([entry, tuning]) => scopedCss(entry, tuning, palette)),
  ]
    .filter(Boolean)
    .join("\n")

  const setScheme = (scheme: "light" | "dark", values: Record<string, string>, token: string, next: string | undefined) => {
    const copy = { ...values }
    if (next === undefined) delete copy[token]
    else if (resolveValue(next, palette) === baseTokens[scheme][token]) delete copy[token]
    else copy[token] = next
    return copy
  }

  const value: Context = {
    overrides,
    stored,
    light,
    dark,
    theme,
    fonts,
    changed:
      Object.keys(overrides.light).length +
      Object.keys(overrides.dark).length +
      Object.keys(overrides.theme).length,
    setColor: (scheme, token, next, title) =>
      update(
        (w) => ({
          ...w,
          system: {
            ...w.system,
            tokens: { ...w.system.tokens, [scheme]: setScheme(scheme, w.system.tokens[scheme], token, next) },
          },
        }),
        { key: `color:${scheme}:${token}`, title }
      ),
    setTheme: (name, next) =>
      update((w) => {
        const values = { ...w.system.tokens.theme }
        const stock = name.startsWith("--font-") ? undefined : themeDefaults[name]
        const isDefault = name.startsWith("--font-") ? next === undefined : next === stock
        if (next === undefined || isDefault) delete values[name]
        else values[name] = name.startsWith("--font-") ? idOf(next) : next
        return { ...w, system: { ...w.system, tokens: { ...w.system.tokens, theme: values } } }
      }, `theme:${name}`),
    setColors: (colors, title) =>
      update((w) => {
        const diff = (scheme: "light" | "dark") =>
          Object.fromEntries(
            Object.entries(colors[scheme])
              .map(([token, raw]) => [token, toStored(raw, w.system.palette)] as const)
              .filter(([token, value]) => resolveValue(value, w.system.palette) !== baseTokens[scheme][token])
          )
        return { ...w, system: { ...w.system, tokens: { ...w.system.tokens, light: diff("light"), dark: diff("dark") } } }
      }, { title }),
    reset: () =>
      update((w) => ({ ...w, system: { ...w.system, tokens: { light: {}, dark: {}, theme: {} } } }), { title: "Reset every token" }),
  }

  const knobValues = React.useMemo(
    () =>
      active
        ? Object.fromEntries(Object.entries(active.entries).map(([entry, tuning]) => [entry, tuning.knobs]))
        : null,
    [active]
  )

  return (
    <TokenContext.Provider value={value}>
      <style data-token-overrides="">{css}</style>
      <EntryTuningContext.Provider value={knobValues}>{children}</EntryTuningContext.Provider>
    </TokenContext.Provider>
  )
}

export function readLegacyOverrides(): Overrides | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = { light: {}, dark: {}, theme: {}, ...JSON.parse(raw) } as Overrides
    const count = Object.keys(parsed.light).length + Object.keys(parsed.dark).length + Object.keys(parsed.theme).length
    return count ? parsed : null
  } catch {
    return null
  }
}

export function clearLegacyOverrides() {
  try {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem("unending:palette")
  } catch {}
}
