import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"
import { registrySchema, type Registry, type RegistryItem } from "shadcn/schema"
import ts from "typescript"

import { hashOf, readCommitted, systemsDir, writeWorking } from "../lib/design-systems/load.ts"
import { fontById, fontItem, fontRoles, stockFonts } from "../lib/design-systems/fonts.ts"
import { paletteVars, scopedSelectors, scopedVars, toVar } from "../lib/design-systems/resolve.ts"
import { validate, type Knob, type SystemFile, type Working } from "../lib/design-systems/schema.ts"
import { knobDeclarationProblems } from "../lib/design-systems/theme-values.ts"
import { previewFiles } from "../lib/ship/preview.ts"

const root = process.cwd()
const argument = (flag: string) => {
  const at = process.argv.indexOf(flag)
  return at === -1 ? undefined : process.argv[at + 1]
}
const onlySystem = argument("--system")
const address = argument("--address")
const version = argument("--version")
const registry: Registry = JSON.parse(readFileSync(path.join(root, "registry.json"), "utf8"))
registrySchema.parse(registry)
const ADDRESS = new URL(registry.homepage).pathname.slice(1)

const BUILT = ["registry.json", "registry", "components", "hooks", "lib", "docs", "eslint", "README.md"]

type Item = RegistryItem
const items: Item[] = registry.items
const themeItem = items.find((item) => item.name === "theme")
if (!themeItem?.cssVars?.light || !themeItem.cssVars.dark) throw new Error("registry.json needs a theme item with light and dark cssVars")
const themeVars = { theme: themeItem.cssVars.theme ?? {}, light: themeItem.cssVars.light, dark: themeItem.cssVars.dark }
const stock = { light: themeVars.light, dark: themeVars.dark }
const entryItems = items.filter((item) => item.meta?.entry)
const stockItems = items.filter((item) => item.meta?.stock)

const problems: string[] = []

async function loadKnobs() {
  const knobs: Record<string, Knob[]> = {}
  for (const item of entryItems) {
    const file = path.join(root, "registry/unending", item.name, "knobs.ts")
    if (!existsSync(file)) {
      knobs[item.name] = []
      continue
    }
    knobs[item.name] = (await import(file)).knobs as Knob[]
  }
  return knobs
}

type Call = { start: number; end: number; entry: string; defaults: Record<string, { text: string; value: unknown }>; order: string[] }

function findCalls(source: string, file: string): Call[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const calls: Call[] = []
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "useEntryTuning") {
      const [name, literal] = node.arguments
      if (!name || !ts.isStringLiteral(name) || !literal || !ts.isObjectLiteralExpression(literal)) {
        problems.push(`${file}: useEntryTuning needs a string name and an object literal of defaults`)
        return
      }
      const defaults: Call["defaults"] = {}
      const order: string[] = []
      for (const prop of literal.properties) {
        if (!ts.isPropertyAssignment(prop) || !(ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name))) {
          problems.push(`${file}: useEntryTuning defaults must be plain key: value pairs`)
          continue
        }
        const key = prop.name.text
        const init = prop.initializer
        let value: unknown = undefined
        if (ts.isNumericLiteral(init)) value = Number(init.text)
        else if (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) value = init.text
        else if (init.kind === ts.SyntaxKind.TrueKeyword) value = true
        else if (init.kind === ts.SyntaxKind.FalseKeyword) value = false
        else if (ts.isPrefixUnaryExpression(init) && init.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(init.operand))
          value = -Number(init.operand.text)
        else problems.push(`${file}: default "${key}" must be a literal number, string or boolean`)
        defaults[key] = { text: init.getText(sf), value }
        order.push(key)
      }
      calls.push({ start: node.getStart(sf), end: node.getEnd(), entry: name.text, defaults, order })
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return calls
}

function bake(source: string, file: string, values: Record<string, unknown>) {
  let out = source
  for (const call of findCalls(source, file).reverse()) {
    const lineStart = out.lastIndexOf("\n", call.start) + 1
    const indent = /^\s*/.exec(out.slice(lineStart, call.start))![0]
    const body = call.order
      .map((key) => {
        const tuned = values[key]
        return `${indent}  ${key}: ${tuned === undefined ? call.defaults[key].text : JSON.stringify(tuned)},`
      })
      .join("\n")
    out = out.slice(0, call.start) + `{\n${body}\n${indent}}` + out.slice(call.end)
  }
  out = out.replace(/^import \{ useEntryTuning \} from "@\/lib\/tuning"\n/m, "")
  if (/useEntryTuning|@\/lib\/tuning/.test(out)) problems.push(`${file}: couldn't remove every useEntryTuning use`)
  return out
}

function checkKnobDefaults(knobs: Record<string, Knob[]>) {
  for (const item of entryItems) {
    const declared = knobs[item.name] ?? []
    const seen = new Set<string>()
    for (const file of item.files as { path: string }[]) {
      const source = readFileSync(path.join(root, file.path), "utf8")
      for (const call of findCalls(source, file.path)) {
        if (call.entry !== item.name) problems.push(`${file.path}: useEntryTuning("${call.entry}") should be "${item.name}"`)
        for (const [key, { value }] of Object.entries(call.defaults)) {
          seen.add(key)
          const knob = declared.find((k) => k.key === key)
          if (!knob) problems.push(`${item.name}: "${key}" is in useEntryTuning but not in knobs.ts`)
          else if (knob.default !== value)
            problems.push(`${item.name}: knobs.ts says ${key} defaults to ${JSON.stringify(knob.default)}, the code says ${JSON.stringify(value)}`)
        }
      }
    }
    for (const knob of declared) {
      if (!seen.has(knob.key)) problems.push(`${item.name}: knob "${knob.key}" is declared but useEntryTuning never uses it`)
      for (const problem of knobDeclarationProblems(knob)) problems.push(`${item.name}: knob "${knob.key}" ${problem}`)
    }
  }
}

function fontItems(system: SystemFile) {
  return fontRoles.flatMap((role) => {
    const id = (system.tokens.theme[`--font-${role}`] as string | undefined) ?? stockFonts[role]
    return fontItem(role, id, "The design system's") ?? []
  })
}

function shippedPalette(working: Working) {
  return paletteVars(working.system.palette)
}

function themeFor(working: Working) {
  const system = working.system
  const mapped = (values: Record<string, string>) =>
    Object.fromEntries(Object.entries(values).map(([token, value]) => [token, toVar(value)]))
  const theme: Record<string, string> = { ...themeVars.theme }
  const light = { ...stock.light, ...mapped(system.tokens.light) }
  const dark = { ...stock.dark, ...mapped(system.tokens.dark) }
  const t = system.tokens.theme
  if (t["--radius"]) light.radius = t["--radius"]
  if (t["--spacing-flow"]) theme["spacing-flow"] = t["--spacing-flow"]
  if (t["--default-transition-duration"]) theme["default-transition-duration"] = t["--default-transition-duration"]
  if (t["--default-transition-timing-function"])
    theme["default-transition-timing-function"] = t["--default-transition-timing-function"]

  const rootVars: Record<string, string> = shippedPalette(working)
  const notes: string[] = []
  for (const role of fontRoles) {
    const id = (t[`--font-${role}`] as string | undefined) ?? stockFonts[role]
    const font = fontById(id)
    if (font && !font.item) {
      rootVars[`--font-${role}`] = font.family
      if (font.licensed)
        notes.push(
          `${font.label} is a licensed font and isn't included. Add its files to the app and load them with @font-face (or next/font/local) as "${font.label}"; --font-${role} already points at it.`
        )
    }
  }

  const item: Item = {
    name: "theme",
    type: "registry:theme",
    title: `${system.name} theme`,
    description: `The ${system.name} design system's tokens, palette and fonts. Every entry depends on it.`,
    registryDependencies: [] as string[],
    cssVars: { theme, light, dark },
  }
  if (Object.keys(rootVars).length) item.css = { "@layer base": { ":root": rootVars } }
  if (notes.length) item.docs = notes.join(" ")
  return item
}

function designRules(working: Working) {
  const name = working.system.name
  const palette = Object.keys(shippedPalette(working))
  const scales = [...new Set(palette.map((v) => v.replace(/^--/, "").replace(/-\d+$/, "")))]
  const lines = [
    `# Design system: ${name}`,
    "",
    "This app's UI follows one design system, handed off from the Unending catalog. The app owns these files now: change them here as the product needs.",
    "",
    "## Colour",
    "",
    "- Use semantic tokens for UI: `background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `destructive`, `success`, `warning`, `info`, `border`, `input`, `ring`, `chart-1`…`chart-5` and `sidebar-*`, each with `-foreground` where one exists. Opacity modifiers (`bg-primary/10`) are fine.",
    "- Status colour is semantic: errors and deleting use `destructive`, done or saved uses `success`, needs attention uses `warning`, neutral notices use `info`. Use them for text, icons and tints (`bg-success/10`), not solid fills.",
    "- Keep to one accent per view. A screen that needs more colour is usually missing hierarchy.",
    "- Never write raw colours (hex, `rgb()`, `oklch()`) or Tailwind palette classes (`bg-blue-500`) in components.",
    ...(scales.length
      ? [
          `- The palette ships as CSS variables, not classes: ${scales.map((s) => `\`--${s}-1\`…\`--${s}-12\``).join(", ")}. Reach for a raw step only for data and illustration (a chart series, an empty-state drawing), never for UI chrome.`,
        ]
      : []),
    "",
    "## Values come from the scale",
    "",
    "- Every size, space, radius, duration and easing is a Tailwind scale step or a named theme value: `gap-4`, `h-9`, `rounded-lg`, `ring-3`, `w-3/4`, `aspect-4/3`, `scale-97`, `duration-200`.",
    "- A bracket value (`h-[18px]`, `gap-[21px]`, `ring-[3px]`) is a rare exception with a reason a reviewer can check: an optical correction, a value from data, a browser feature with no utility. Build relationships from theme values (`py-[calc(--spacing(4)-1px)]`), never an unexplained multiplier.",
    "- Spacing is Tailwind's 4px unit. Layout spacing (between sections, around cards, between groups) uses even steps, the 8-point grid; odd and half steps are for the inside of small controls. Lay out siblings with `gap`, not margins.",
    "- Radius comes from the `rounded-*` scale, which derives from `--radius`.",
    "- Text sizes come from the `text-*` scale; UI text is `text-sm`. Never a fixed size in brackets: no px, rem or `clamp()` text sizes. Separate paragraphs of running text with `space-y-flow` (or `mt-flow`), not a fixed margin.",
    "- Fonts: `font-sans` for UI, `font-heading` for headings, `font-mono` for code, times and IDs.",
    "- Motion is short (120–300ms), eased out, and has a reason. Respect `prefers-reduced-motion`.",
    "",
    "## Principles",
    "",
    "`docs/design-principles.md` holds the principles UI here is held to: visual hierarchy, whitespace, the grid, the type scale, contrast, optical alignment, affordance, micro-interactions, empty states, skeletons and restraint. Read it before building a screen, and audit against it.",
    "",
    "## Components",
    "",
    "- Build from `components/ui/*` first. Installed Unending entries are already tuned for this system; adjust them here, they're yours.",
    "- `eslint/unending-colors.mjs`, if installed, flags raw colours and palette classes.",
    "",
  ]
  return lines.join("\n")
}

const pinned = (repo: string, n: string, item: string) => `${repo}/${item}#v${n}`

function buildRepo(working: Working, dir: string, repo: string, n: string) {
  for (const built of BUILT) rmSync(path.join(dir, built), { recursive: true, force: true })
  const out: Item[] = []
  const pin = (item: string) => pinned(repo, n, item)

  const theme = themeFor(working)
  theme.registryDependencies = fontItems(working.system).map((font) => pin(font.name))
  out.push(theme)
  out.push(...fontItems(working.system))

  writeFile(dir, "docs/design-system.md", designRules(working))
  writeFile(dir, "docs/design-principles.md", readFileSync(path.join(root, "plugin/skills/unending-flavor/references/principles.md"), "utf8"))
  out.push({
    name: "design-rules",
    type: "registry:file",
    title: "Design rules",
    description: "How UI in this app uses the design system: semantic colour, status colour, values from the scale, type and motion, plus the design principles to audit against. Point your agents at it.",
    files: [
      { path: "docs/design-system.md", type: "registry:file", target: "~/docs/design-system.md" },
      { path: "docs/design-principles.md", type: "registry:file", target: "~/docs/design-principles.md" },
    ],
  })
  writeFile(dir, "eslint/unending-colors.mjs", readFileSync(path.join(root, "scripts/templates/unending-colors.mjs"), "utf8"))
  out.push({
    name: "lint-colors",
    type: "registry:file",
    title: "Colour lint rule",
    description: "An ESLint rule that flags raw colours and palette classes so UI keeps to the semantic tokens.",
    files: [{ path: "eslint/unending-colors.mjs", type: "registry:file", target: "~/eslint/unending-colors.mjs" }],
    docs: 'Add it to eslint.config.mjs: import unendingColors from "./eslint/unending-colors.mjs", then include unendingColors in the exported array.',
  })

  const pinDeps = (deps: string[]) =>
    deps
      .filter((dep) => dep !== `${ADDRESS}/tuning`)
      .map((dep) => (dep.startsWith(`${ADDRESS}/`) ? pin(dep.slice(ADDRESS.length + 1)) : dep))

  for (const item of stockItems) {
    for (const file of item.files ?? []) writeFile(dir, file.path, readFileSync(path.join(root, file.path), "utf8"))
    out.push({ ...item, registryDependencies: pinDeps(item.registryDependencies as string[]) })
  }

  for (const item of entryItems) {
    const tuning = working.entries[item.name]
    const files = (item.files ?? []).map((file) => {
      const source = readFileSync(path.join(root, file.path), "utf8")
      writeFile(dir, file.path, bake(source, file.path, tuning?.knobs ?? {}))
      return file
    })
    const built: Item = {
      ...item,
      files,
      registryDependencies: pinDeps(item.registryDependencies as string[]),
    }
    if (tuning) {
      const vars = scopedVars(tuning, working.system.palette, "var")
      const selectors = scopedSelectors(item.name)
      const rules: Record<string, Record<string, string>> = {}
      if (Object.keys(vars.theme).length) rules[selectors.theme] = vars.theme
      if (Object.keys(vars.light).length) rules[selectors.light] = vars.light
      if (Object.keys(vars.dark).length) rules[selectors.dark] = vars.dark
      if (Object.keys(rules).length) built.css = { "@layer base": rules }
    }
    out.push(built)
  }

  for (const item of out)
    for (const [where, value] of cssLeaves({ cssVars: item.cssVars, css: item.css }))
      if (/[;{}]/.test(value)) problems.push(`${item.name}: CSS value at ${where} contains ; { or }, which would break out of its rule.`)

  const reg = {
    $schema: "https://ui.shadcn.com/schema/registry.json",
    name: working.system.id,
    homepage: `https://github.com/${repo}`,
    items: out,
  }
  writeFileSync(path.join(dir, "registry.json"), JSON.stringify(reg, null, 2) + "\n")
  writeFileSync(path.join(dir, "README.md"), readme(working, repo, n, out))
  const ignore = path.join(dir, ".gitignore")
  if (!existsSync(ignore)) writeFileSync(ignore, "# Tuning proposals stay in the catalog until accepted.\nentries/*.proposed.json\n.DS_Store\n")
}

function readme(working: Working, repo: string, n: string, items: Item[]) {
  const entries = items.filter((item) => item.meta?.entry)
  return [
    `# ${working.system.name}`,
    "",
    `A design system from the [Unending catalog](https://github.com/${ADDRESS}), built as a [shadcn registry](https://ui.shadcn.com/docs/registry/github). Version ${n}.`,
    "",
    "<picture>",
    `  <source media="(prefers-color-scheme: dark)" srcset="${previewFiles.dark}">`,
    `  <img alt="${working.system.name} v${n}, shown in a sample screen" src="${previewFiles.light}">`,
    "</picture>",
    "",
    "## Install",
    "",
    "With the Unending plugin for Claude Code, run `/unending:setup` in your app and pick this repo. Or install directly, pinned to a version:",
    "",
    "```bash",
    `npx shadcn@4.23.0 add ${pinned(repo, n, "theme")} ${pinned(repo, n, "design-rules")}`,
    `npx shadcn@4.23.0 add ${pinned(repo, n, entries[0]?.name ?? "theme")}`,
    "```",
    "",
    "Private repos install with your own `gh auth login`.",
    "",
    "## Entries",
    "",
    "| Entry | Intent |",
    "| --- | --- |",
    ...entries.map((item) => `| \`${item.name}\` | ${item.meta?.intent} |`),
    "",
    "Generated by Ship. Edit the system in the catalog, not here: `system.json` and `entries/` are its source, and everything else is rebuilt on every ship.",
    "",
  ].join("\n")
}

function cssLeaves(value: unknown, where = ""): [string, string][] {
  if (typeof value === "string") return [[where, value]]
  if (!value || typeof value !== "object") return []
  return Object.entries(value).flatMap(([key, child]) => cssLeaves(child, where ? `${where} › ${key}` : key))
}

function writeFile(base: string, relative: string, content: string) {
  const file = path.join(base, relative)
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, content)
}

const knobs = await loadKnobs()
checkKnobDefaults(knobs)
const systems = (await readCommitted()).filter((c) => !onlySystem || c.system.id === onlySystem)
if (onlySystem && !systems.length) problems.push(`design-systems/${onlySystem}: no such saved system`)
for (const committed of systems)
  for (const issue of validate(committed, stock, knobs)) problems.push(`design-systems/${issue.where}: ${issue.message}`)

if (onlySystem && !problems.length) {
  if (!address || !/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(address) || !version || !/^[1-9]\d*$/.test(version)) {
    console.error("--system needs --address <owner/repo> and --version <n>.")
    process.exit(1)
  }
  const committed = systems[0]
  if (hashOf(committed) !== committed.hash) await writeWorking(committed)
  buildRepo({ system: committed.system, entries: committed.entries }, path.join(systemsDir, committed.system.id), address, version)
}

if (problems.length) {
  console.error(`Design systems have ${problems.length} problem${problems.length === 1 ? "" : "s"}:`)
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}
console.log(
  onlySystem
    ? `Built ${systems[0].system.name} v${version} for ${address}.`
    : `Entries' knobs match their code; ${systems.length} local design system${systems.length === 1 ? "" : "s"} valid.`
)
