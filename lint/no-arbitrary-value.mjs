const scaled =
  /^(w|h|size|min-w|min-h|max-w|max-h|basis|p[xytrblse]?|m[xytrblse]?|gap(-[xy])?|space-[xy]|inset(-[xy])?|top|right|bottom|left|start|end|translate(-[xyz])?|rounded(-[a-z]{1,2})?|ring(-offset)?|outline(-offset)?|stroke|border(-[xytrblse])?|scale(-[xy])?|rotate(-[xyz])?|aspect|duration|delay|ease|leading|tracking|blur|backdrop-blur|indent|underline-offset|columns)$/

const allowedParts = [
  /--spacing\(\s*-?\d+(?:\.\d+)?\s*\)/g,
  /var\(--[\w-]+\)/g,
  /--[\w-]+/g,
  /env\([^()]*\)/g,
  /-?\d*\.?\d+(?:em|lh|rlh|cap|ch|ex)(?![a-z])/g,
  /\b100(?:%|dvh|svh|lvh|vh|dvw|svw|vw)/g,
  /-?(?:[01](?:\.\d+)?|2)px/g,
  /[*/]_*-?\d+(?![\d.a-z%])/g,
  /(?<![\d.])0(?![\d.])/g,
]

function splitTopLevel(token, separator) {
  const parts = []
  let depth = 0
  let start = 0
  for (let i = 0; i < token.length; i++) {
    const char = token[i]
    if (char === "[" || char === "(") depth++
    else if (char === "]" || char === ")") depth--
    else if (char === separator && depth === 0) {
      parts.push(token.slice(start, i))
      start = i + 1
    }
  }
  parts.push(token.slice(start))
  return parts
}

export function arbitraryValueProblem(token) {
  const utility = splitTopLevel(token, ":").pop().replace(/^!|!$/g, "").replace(/^-/, "")
  const match = /^(.+?)-\[(.+)\]$/.exec(utility)
  if (!match || !scaled.test(match[1])) return null
  const value = allowedParts.reduce((rest, part) => rest.replace(part, ""), match[2])
  return /\d/.test(value) ? `${match[1]}-[${match[2]}]` : null
}

const rule = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Disallow bracket values a Tailwind scale step or named theme value could express. Values come from the scale (ADR 0032).",
      url: "https://github.com/AriEncarnacion/unending_components/blob/main/docs/adr/0032-values-follow-the-tailwind-scale.md",
    },
    schema: [],
    messages: {
      arbitrary:
        "{{value}} isn't on the scale. Use a scale step (p-4, w-3/4, rounded-xs, duration-200, leading-snug …), a named theme value, or build it from theme functions (--spacing(n), var(--…)). If it must stay, add `eslint-disable-next-line unending/no-arbitrary-value -- <reason>`. See ADR 0032.",
    },
  },
  create(context) {
    const check = (node, text) => {
      if (typeof text !== "string" || !text.includes("-[")) return
      for (const token of text.split(/\s+/)) {
        const value = arbitraryValueProblem(token)
        if (value) context.report({ node, messageId: "arbitrary", data: { value } })
      }
    }
    return {
      Literal(node) {
        check(node, node.value)
      },
      TemplateElement(node) {
        check(node, node.value.cooked)
      },
    }
  },
}

const plugin = { rules: { "no-arbitrary-value": rule } }

export default plugin
