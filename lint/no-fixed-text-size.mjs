const absoluteUnit = "(?:px|rem|pt|pc|cm|mm|in|q|vw|vh|svh|dvh|lvh|vmin|vmax|cqi|cqw)"
const fixedClass = new RegExp(
  `(?:^|[\\s:"'\`])text-\\[(?:length:)?(?:-?\\d*\\.?\\d+${absoluteUnit}\\]|(?:clamp|calc|min|max)\\()`,
  "i"
)
const fixedValue = new RegExp(`^\\s*-?\\d*\\.?\\d+\\s*${absoluteUnit}?\\s*$`, "i")
const absoluteInside = new RegExp(`\\d${absoluteUnit}(?![a-z])`, "i")

const rule = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Disallow fixed text sizes. Use the type scale (text-xs … text-9xl), which design systems tune, or an em size relative to it.",
      url: "https://github.com/AriEncarnacion/unending_components/blob/main/docs/adr/0030-text-sizes-come-from-the-type-scale.md",
    },
    schema: [],
    messages: {
      fixed:
        "Fixed text size. Use a type scale step (text-xs, text-sm …) so the design system's size setting reaches it. See ADR 0030.",
    },
  },
  create(context) {
    const check = (node, text) => {
      if (typeof text === "string" && fixedClass.test(text)) context.report({ node, messageId: "fixed" })
    }
    const isFontSizeKey = (key) =>
      key && ((key.type === "Identifier" && key.name === "fontSize") || (key.type === "Literal" && key.value === "fontSize"))
    const fixed = (value) =>
      value &&
      ((value.type === "Literal" &&
        (typeof value.value === "number" || fixedValue.test(String(value.value)) || absoluteInside.test(String(value.value)))) ||
        (value.type === "TemplateLiteral" && value.quasis.some((quasi) => absoluteInside.test(`0${quasi.value.cooked}`))) ||
        (value.type === "JSXExpressionContainer" && fixed(value.expression)))
    return {
      Literal(node) {
        check(node, node.value)
      },
      TemplateElement(node) {
        check(node, node.value.cooked)
      },
      JSXText(node) {
        check(node, node.value)
      },
      Property(node) {
        if (isFontSizeKey(node.key) && fixed(node.value)) context.report({ node, messageId: "fixed" })
      },
      JSXAttribute(node) {
        if (node.name.name === "fontSize" && fixed(node.value)) context.report({ node, messageId: "fixed" })
      },
    }
  },
}

const plugin = { rules: { "no-fixed-text-size": rule } }

export default plugin
