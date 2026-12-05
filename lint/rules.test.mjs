import { describe, it } from "node:test"
import { RuleTester } from "eslint"

import noArbitraryValue from "./no-arbitrary-value.mjs"
import noFixedTextSize from "./no-fixed-text-size.mjs"

RuleTester.describe = describe
RuleTester.it = it

const tester = new RuleTester({
  languageOptions: { ecmaVersion: "latest", sourceType: "module", parserOptions: { ecmaFeatures: { jsx: true } } },
})

const cls = (className) => `const a = <div className="${className}" />`

tester.run("no-arbitrary-value", noArbitraryValue.rules["no-arbitrary-value"], {
  valid: [
    cls("p-4 w-3/4 rounded-xs duration-200 leading-snug"),
    cls("max-w-[calc(100%-(--spacing(8)))]"),
    cls("rounded-[calc(var(--radius-sm)-2px)]"),
    cls("my-[calc((1cap_-_1lh)/2)] size-[1lh] w-[0.5em]"),
    cls("max-h-[min(--spacing(160),calc(100dvh-(--spacing(8))))]"),
    cls("bottom-[calc(--spacing(4)+env(safe-area-inset-bottom,0px))]"),
    cls("grid-cols-[3rem_minmax(0,1fr)] transition-[height,opacity] content-['']"),
    cls("data-[state=open]:p-4 [&>svg]:size-4 has-[>svg]:p-0"),
    cls("[--sidebar-width:16rem] ring-[color:var(--ring)]"),
    "const a = values[0]",
  ],
  invalid: [
    { code: cls("w-[75%]"), errors: [{ messageId: "arbitrary" }] },
    { code: cls("p-[19px]"), errors: [{ messageId: "arbitrary" }] },
    { code: cls("hover:scale-[0.97]"), errors: [{ messageId: "arbitrary" }] },
    { code: cls("h-[calc(var(--spacing)*4.6)]"), errors: [{ messageId: "arbitrary" }] },
    { code: cls("ease-[cubic-bezier(0.2,0,0,1)]"), errors: [{ messageId: "arbitrary" }] },
    { code: cls("duration-[calc(var(--x)*400ms)]"), errors: [{ messageId: "arbitrary" }] },
    { code: cls("-left-[3px] rounded-[3px]"), errors: [{ messageId: "arbitrary" }, { messageId: "arbitrary" }] },
    { code: "const a = `gap-[21px] ${b}`", errors: [{ messageId: "arbitrary" }] },
  ],
})

tester.run("no-fixed-text-size", noFixedTextSize.rules["no-fixed-text-size"], {
  valid: [
    cls("text-sm text-[0.85em] text-code"),
    "const a = { fontSize: '0.85em' }",
    "const a = { fontSize: `${n}em` }",
  ],
  invalid: [
    { code: cls("text-[13px]"), errors: [{ messageId: "fixed" }] },
    { code: cls("text-[clamp(2rem,4vw,3rem)]"), errors: [{ messageId: "fixed" }] },
    { code: cls("md:text-[calc(1rem+1vw)]"), errors: [{ messageId: "fixed" }] },
    { code: "const a = { fontSize: 'clamp(1rem, 2vw, 2rem)' }", errors: [{ messageId: "fixed" }] },
    { code: "const a = { fontSize: `${n}px` }", errors: [{ messageId: "fixed" }] },
  ],
})
