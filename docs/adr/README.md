# Architecture decision records

Why the code is the way it is. Code carries no comments (ADR 0001), so a choice that isn't obvious from the code is recorded here instead. Add to the ADR for that subsystem when there is one, and start a new numbered file when there isn't.

| ADR | Covers |
| --- | --- |
| [0001](0001-no-code-comments.md) | No code comments |
| [0002](0002-routes-frames-and-rendering.md) | Per-system routes, size and preview frames, static rendering |
| [0003](0003-dev-only-routes.md) | Dev-only API routes and their CSRF and DNS-rebinding guards |
| [0004](0004-fonts.md) | Theme fonts, font options, licensed local faces |
| [0005](0005-demo-loading-and-frame-readiness.md) | Demo code-splitting and the frame-ready signal |
| [0006](0006-design-system-files-and-drafts.md) | Design-system files, palette refs, drafts, Stock |
| [0007](0007-strict-value-grammar.md) | Value grammar and reserved names |
| [0008](0008-ship-roll-back-and-pull.md) | Ship, roll back, pull and baking |
| [0009](0009-token-tuning-and-type-scale.md) | Override scoping, the resolver, Size, Leading and Flow |
| [0010](0010-palette-maths-and-theme-presets.md) | Colour maths, scale generation, theme presets |
| [0011](0011-showcase-panes-and-browser-state.md) | Panes, floating tuners, browser-only state, leave guard |
| [0012](0012-size-audit.md) | How the size audit loads, waits and judges layout |
| [0013](0013-agent-chat-and-agent-trace.md) | Agent chat and agent trace |
| [0014](0014-file-toolbar-overflow.md) | File toolbar overflow |
| [0015](0015-inspector-panel-layout.md) | Inspector panel layout |
| [0016](0016-page-navigation.md) | Page navigation |
| [0017](0017-review-deck-gestures-and-layout.md) | Review deck gestures and layout |
| [0018](0018-timeline-scrubber.md) | Timeline scrubber |
| [0019](0019-design-systems-home-stack.md) | The design systems home stack, its hover and its card |
| [0020](0020-stock-shadcn-is-the-only-flavor.md) | Stock shadcn is the only flavor, for now |
| [0021](0021-a-design-system-is-a-package-of-differences.md) | A design system is a package of differences, not a fork |
| [0022](0022-an-app-links-to-one-system-and-owns-what-it-installs.md) | An app links to one system and owns what it installs |
| [0023](0023-each-design-system-is-its-own-github-repo.md) | Each design system is its own GitHub repo |
| [0024](0024-a-version-is-a-tag-that-never-moves.md) | A version is a tag that never moves |
| [0025](0025-entries-size-by-their-container.md) | Entries size by their container, not the window |
| [0026](0026-undo-history.md) | Undo history, the History board and the iframe bridge |
| [0027](0027-palette-token-links.md) | Tokens link to palette steps, both ways |
| [0028](0028-show-dont-describe.md) | Show visual choices side by side, don't describe them |
| [0029](0029-delete-not-hide.md) | Palette scales and key colours are deleted, not hidden |
| [0030](0030-text-sizes-come-from-the-type-scale.md) | Text sizes come from the type scale |
| [0031](0031-key-colours-are-scale-keys.md) | Key colours are their scales' key steps |
| [0032](0032-values-follow-the-tailwind-scale.md) | Values follow the Tailwind scale; the design principles |
