import { readdirSync, readFileSync, writeFileSync } from "node:fs"

const check = process.argv.includes("--check")
const root = new URL("../", import.meta.url)
const registryUrl = new URL("registry.json", root)
const registry = JSON.parse(readFileSync(registryUrl, "utf8"))
const address = new URL(registry.homepage).pathname.slice(1)

const builtIn = new Set(["react", "react-dom", "next"])

const sources = [
  ...readdirSync(new URL("components/ui/", root))
    .filter((file) => file.endsWith(".tsx"))
    .sort()
    .map((file) => ({ path: `components/ui/${file}`, type: "registry:ui" })),
  { path: "hooks/use-mobile.ts", type: "registry:hook" },
  { path: "hooks/use-highlighted-code.ts", type: "registry:hook" },
  { path: "lib/highlighter.tsx", type: "registry:lib" },
]

const nameOf = (path) => path.split("/").pop().replace(/\.tsx?$/, "")
const localItems = new Map(sources.map((source) => [source.path.replace(/\.tsx?$/, ""), nameOf(source.path)]))
const packageOf = (specifier) => {
  const parts = specifier.split("/")
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]
}

const problems = []

function itemFor(source) {
  const code = readFileSync(new URL(source.path, root), "utf8")
  const dependencies = new Set()
  const registryDependencies = new Set([`${address}/theme`])
  for (const match of code.matchAll(/from\s+"([^"]+)"/g)) {
    const specifier = match[1]
    if (specifier.startsWith("@/")) {
      const local = localItems.get(specifier.slice(2))
      if (local) registryDependencies.add(`${address}/${local}`)
      else problems.push(`${source.path} imports ${specifier}, which isn't a stock item`)
    } else if (!specifier.startsWith(".") && !builtIn.has(packageOf(specifier))) dependencies.add(packageOf(specifier))
  }
  const name = nameOf(source.path)
  return {
    name,
    type: source.type,
    title: name
      .split("-")
      .map((word) => word[0].toUpperCase() + word.slice(1))
      .join(" "),
    description: `Stock shadcn ${name} (base-nova), held to the catalog's value rules. docs/stock-divergences.md lists what differs from upstream.`,
    dependencies: [...dependencies].sort(),
    registryDependencies: [...registryDependencies].sort(),
    files: [{ path: source.path, type: source.type }],
    meta: { stock: true },
  }
}

const stockItems = sources.map(itemFor)
const stockNames = new Set(stockItems.map((item) => item.name))

const items = registry.items
  .filter((item) => !item.meta?.stock)
  .map((item) =>
    item.registryDependencies
      ? {
          ...item,
          registryDependencies: item.registryDependencies.map((dep) => (stockNames.has(dep) ? `${address}/${dep}` : dep)),
        }
      : item
  )
const next = { ...registry, items: [...items, ...stockItems] }
const stale = JSON.stringify(next) !== JSON.stringify(registry)

if (problems.length) {
  for (const problem of problems) console.error(problem)
  process.exit(1)
}
if (check) {
  if (stale) {
    console.error("registry.json's stock items are out of date with components/ui. Run npm run registry:build.")
    process.exit(1)
  }
  console.log(`${stockItems.length} stock items in sync.`)
} else {
  writeFileSync(registryUrl, JSON.stringify(next, null, 2) + "\n")
  console.log(`Wrote ${stockItems.length} stock items.`)
}
