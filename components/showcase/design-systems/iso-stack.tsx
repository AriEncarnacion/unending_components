"use client"

import * as React from "react"
import { cn } from "cn"

const TUNE = {
  skew: -17,
  rotation: -4,
  tilt: -11,
  gap: 0.23,
  passedGap: 1.65,
  offsetX: -0.1,
  offsetY: -0.12,
  cardShare: 0.2825,
  minCard: 240,
  slide: 0.4,
  duration: 500,
  openAfter: 0.7,
  pxPerCard: 100,
  commit: 0.2,
  settleMs: 140,
  release: 0.03,
  reach: 0.2,
  dwellMs: 40,
  captionSlow: 1.5,
  captionSettle: 0.1,
  squash: 0.9,
  minAspect: 0.6,
  maxAspect: 1.6,
  minTiltCos: 0.25,
  perspective: 3,
  overscan: 1.2,
  speedSmoothing: 0.6,
  hoverSeconds: 0.08,
}

const SHAPE: [number, number][] = [
  [-1.01, -0.044],
  [-0.19, -0.039],
  [-0.13, -0.037],
  [0.021, -0.034],
  [0.415, -0.035],
  [1.014, -0.036],
  [1.013, 1.016],
  [0.623, 1.331],
  [0.625, 0.343],
  [0.34, 0.319],
  [-0.04, 0.327],
  [-1.274, 0.312],
]

const BASE_WIDTH = 320

const easeOut = (t: number) => 1 - (1 - t) ** 3
const clamp = (i: number, n: number) => Math.max(0, Math.min(n - 1, i))

type M3 = number[][]
function inv3(m: M3): M3 {
  const [[a, b, c], [d, e, f], [g, h, i]] = m
  const A = e * i - f * h,
    B = -(d * i - f * g),
    C = d * h - e * g,
    det = a * A + b * B + c * C
  return [
    [A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
    [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
    [C / det, -(a * h - b * g) / det, (a * e - b * d) / det],
  ]
}
function apply3(m: M3, x: number, y: number) {
  const w = m[2][0] * x + m[2][1] * y + m[2][2]
  return [
    (m[0][0] * x + m[0][1] * y + m[0][2]) / w,
    (m[1][0] * x + m[1][1] * y + m[1][2]) / w,
  ]
}
function cardInverse(el: HTMLElement) {
  const w = el.offsetWidth,
    h = el.offsetHeight
  const F = new DOMMatrix()
    .translate(el.offsetLeft + w / 2, el.offsetTop + h / 2)
    .multiply(new DOMMatrix(getComputedStyle(el).transform))
    .translate(-w / 2, -h / 2)
  return {
    w,
    h,
    inv: inv3([
      [F.m11, F.m21, F.m41],
      [F.m12, F.m22, F.m42],
      [F.m14, F.m24, F.m44],
    ]),
  }
}
function insideShape(u: number, v: number) {
  let inside = false
  for (let i = 0, j = SHAPE.length - 1; i < SHAPE.length; j = i++) {
    const [ui, vi] = SHAPE[i],
      [uj, vj] = SHAPE[j]
    if (vi > v !== vj > v && u < ((uj - ui) * (v - vi)) / (vj - vi) + ui)
      inside = !inside
  }
  return inside
}
function distToSegment(
  x: number,
  y: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
) {
  const dx = bx - ax,
    dy = by - ay
  const t = Math.max(
    0,
    Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))
  )
  return Math.hypot(x - ax - t * dx, y - ay - t * dy)
}
function distToShape(x: number, y: number, w: number, h: number) {
  if (insideShape(x / w, y / h)) return 0
  let best = Infinity
  SHAPE.forEach(([u, v], i) => {
    const [u2, v2] = SHAPE[(i + 1) % SHAPE.length]
    best = Math.min(best, distToSegment(x, y, u * w, v * h, u2 * w, v2 * h))
  })
  return best
}
const distToRect = (x: number, y: number, w: number, h: number) =>
  Math.hypot(Math.max(0, -x, x - w), Math.max(0, -y, y - h))

type Size = { W: number; H: number; SW: number; SH: number }
function measure(stage: HTMLElement): Size {
  const W = Math.round(
    Math.max(TUNE.minCard, window.innerWidth * TUNE.cardShare)
  )
  const rad = Math.PI / 180
  const h =
    (W * TUNE.squash * Math.abs(Math.cos(TUNE.rotation * rad))) /
    Math.max(TUNE.minTiltCos, Math.abs(Math.cos(TUNE.tilt * rad)))
  return {
    W,
    H: Math.round(Math.min(W * TUNE.maxAspect, Math.max(W * TUNE.minAspect, h))),
    SW: stage.clientWidth,
    SH: stage.clientHeight,
  }
}
function slotRange(pos: number, n: number, s: Size): [number, number] {
  if (n <= 1) return [0, n - 1]
  const L = Math.hypot(s.SW, s.SH),
    gap = TUNE.gap * s.W,
    base = Math.round(pos)
  const reach =
    L / 2 + Math.hypot(TUNE.offsetX * s.SW, TUNE.offsetY * s.SH) + s.W * TUNE.overscan
  return [
    Math.max(0, base - Math.ceil(reach / (gap * TUNE.passedGap)) - 1),
    Math.min(n - 1, base + Math.ceil(reach / gap) + 1),
  ]
}

export type IsoStackHandle = {
  step: (delta: number) => void
}

type Engine = {
  pos: number
  target: number
  tween: { from: number; to: number; start: number }
  last: number
  speed: number
  anchor: number | null
  settle: number
  hv: Map<number, number>
  hoverK: number | null
  candK: number | null
  candFor: number
  pointer: { x: number; y: number } | null
  focus: number
  shown: number
  wanted: number
  wantedFor: number
  slowFor: number
}
const freshEngine = (): Engine => ({
  pos: 0,
  target: 0,
  tween: { from: 0, to: 0, start: 0 },
  last: 0,
  speed: 0,
  anchor: null,
  settle: 0,
  hv: new Map(),
  hoverK: null,
  candK: null,
  candFor: 0,
  pointer: null,
  focus: -1,
  shown: -1,
  wanted: -1,
  wantedFor: 0,
  slowFor: 0,
})

export function IsoStack<T>({
  items,
  itemKey,
  itemLabel,
  renderCard,
  onOpen,
  onFocusChange,
  onCaptionChange,
  ref,
  className,
}: {
  items: T[]
  itemKey: (item: T) => string
  itemLabel: (item: T) => string
  renderCard: (item: T) => React.ReactNode
  onOpen: (item: T) => void
  onFocusChange?: (index: number) => void
  onCaptionChange?: (index: number) => void
  ref?: React.Ref<IsoStackHandle>
  className?: string
}) {
  const n = items.length
  const stageRef = React.useRef<HTMLDivElement>(null)
  const els = React.useRef(new Map<number, HTMLButtonElement>())
  const engine = React.useRef<Engine>(freshEngine())
  const [size, setSize] = React.useState<Size | null>(null)
  const [range, setRange] = React.useState<[number, number]>([0, 0])
  const latest = React.useRef({
    items,
    onOpen,
    onFocusChange,
    onCaptionChange,
    size,
  })
  React.useLayoutEffect(() => {
    latest.current = { items, onOpen, onFocusChange, onCaptionChange, size }
  })
  const reduce = React.useRef(false)

  const signature = items.map(itemKey).join("\n")
  React.useLayoutEffect(() => {
    engine.current = freshEngine()
    if (stageRef.current && latest.current.size)
      setRange(slotRange(0, n, latest.current.size))
  }, [signature, n])

  React.useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    reduce.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    const resize = () => {
      const next = measure(stage)
      setSize(next)
      setRange(slotRange(engine.current.pos, latest.current.items.length, next))
    }
    resize()
    window.addEventListener("resize", resize)
    return () => window.removeEventListener("resize", resize)
  }, [])

  const go = React.useCallback(
    (delta: number) => {
      const e = engine.current
      if (n < 2) return
      window.clearTimeout(e.settle)
      e.anchor = null
      e.target = clamp(Math.round(e.target) + delta, n)
    },
    [n]
  )
  React.useImperativeHandle(ref, () => ({ step: go }), [go])

  const place = React.useCallback((k: number, el: HTMLElement) => {
    const s = latest.current.size
    if (!s) return
    const e = engine.current
    const d = k - e.pos,
      L = Math.hypot(s.SW, s.SH)
    const step = TUNE.gap * s.W * (d < 0 ? TUNE.passedGap : 1)
    const x = (d * step * s.SW) / L + TUNE.offsetX * s.SW
    const y = (-d * step * s.SH) / L + TUNE.offsetY * s.SH
    el.style.transform =
      `translate(-50%, -50%) translate(${x}px, ${y}px) perspective(${s.W * TUNE.perspective}px) rotateY(${TUNE.rotation}deg) ` +
      `rotateX(${TUNE.tilt}deg) skewY(${-TUNE.skew}deg) scaleX(${TUNE.squash}) translateX(${(e.hv.get(k) ?? 0) * s.W * TUNE.slide}px)`
    el.style.zIndex = String(1000 - Math.round(d * 10))
    const focused = Math.round(d) === 0
    el.tabIndex = focused ? 0 : -1
    el.setAttribute("aria-hidden", focused ? "false" : "true")
  }, [])

  React.useEffect(() => {
    const stage = stageRef.current
    if (!stage || !size) return
    let frame = 0

    const inFrame = (
      k: number,
      el: HTMLElement,
      px: number,
      py: number,
      at: "rest" | "out"
    ) => {
      const m = cardInverse(el),
        [x, y] = apply3(m.inv, px, py)
      const hv = engine.current.hv.get(k) ?? 0,
        slide = el.offsetWidth * TUNE.slide
      return {
        ...m,
        x: at === "rest" ? x + hv * slide : x - (1 - hv) * slide,
        y,
      }
    }

    const resolveHover = (dt: number) => {
      const e = engine.current
      if (!e.pointer) {
        e.hoverK = null
        e.candK = null
        return
      }
      const r = stage.getBoundingClientRect(),
        px = e.pointer.x - r.left,
        py = e.pointer.y - r.top
      const heldEl = e.hoverK !== null ? els.current.get(e.hoverK) : undefined
      const out =
        heldEl && e.hoverK !== null
          ? inFrame(e.hoverK, heldEl, px, py, "out")
          : null
      let want: number | null
      if (out && insideShape(out.x / out.w, out.y / out.h)) want = e.hoverK
      else {
        let under: number | null = null,
          underD = Infinity,
          near: number | null = null,
          nearD = Infinity
        for (const [k, el] of els.current) {
          const f = inFrame(k, el, px, py, "rest"),
            d = k - e.pos
          if (f.x >= 0 && f.x <= f.w && f.y >= 0 && f.y <= f.h && d < underD) {
            under = k
            underD = d
          }
          const gap = distToRect(f.x, f.y, f.w, f.h)
          if (gap <= TUNE.reach * f.w && gap < nearD) {
            near = k
            nearD = gap
          }
        }
        want =
          under ??
          (out &&
          distToShape(out.x, out.y, out.w, out.h) <= TUNE.release * out.w
            ? e.hoverK
            : near)
      }
      if (want === e.hoverK) {
        e.candK = null
        return
      }
      if (want !== e.candK) {
        e.candK = want
        e.candFor = 0
      } else e.candFor += dt * 1000
      if (e.candFor >= TUNE.dwellMs) {
        e.hoverK = want
        e.candK = null
      }
    }

    const tick = (now: number) => {
      const e = engine.current,
        {
          items: list,
          onFocusChange: focusCb,
          onCaptionChange: captionCb,
        } = latest.current
      const count = list.length
      const dt = e.last ? Math.min(0.05, (now - e.last) / 1000) : 0
      e.last = now
      if (count) {
        if (e.target !== e.tween.to)
          e.tween = { from: e.pos, to: e.target, start: now }
        const p = reduce.current
          ? 1
          : Math.min(1, (now - e.tween.start) / TUNE.duration)
        const before = e.pos
        e.pos = e.tween.from + (e.tween.to - e.tween.from) * easeOut(p)
        e.speed =
          e.speed * TUNE.speedSmoothing +
          (Math.abs(e.pos - before) / Math.max(dt, 0.001)) * (1 - TUNE.speedSmoothing)
        setRange((current) => {
          const next = slotRange(e.pos, count, size)
          return current[0] === next[0] && current[1] === next[1]
            ? current
            : next
        })
        if (e.hoverK !== null && !els.current.has(e.hoverK)) e.hoverK = null
        resolveHover(dt)
        const outK = e.hoverK ?? Math.round(e.pos),
          k = reduce.current ? 1 : 1 - Math.exp(-dt / TUNE.hoverSeconds)
        for (const [slot, el] of els.current) {
          const hv = e.hv.get(slot) ?? 0
          e.hv.set(slot, hv + ((slot === outK ? 1 : 0) - hv) * k)
          place(slot, el)
        }
        const f = clamp(Math.round(e.pos), count)
        if (f !== e.focus) {
          e.focus = f
          focusCb?.(f)
        }
        const want = e.hoverK ?? f
        if (want !== e.wanted) {
          e.wanted = want
          e.wantedFor = 0
        } else e.wantedFor += dt
        e.slowFor = e.speed < TUNE.captionSlow ? e.slowFor + dt : 0
        if (
          want !== e.shown &&
          (e.shown === -1 ||
            (e.slowFor >= TUNE.captionSettle &&
              e.wantedFor >= TUNE.captionSettle))
        ) {
          e.shown = want
          captionCb?.(want)
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    const settle = () => {
      const e = engine.current
      if (e.anchor === null) {
        e.target = Math.round(e.target)
        return
      }
      const moved = e.target - e.anchor,
        cards = Math.abs(moved),
        whole = Math.floor(cards)
      e.target = clamp(
        e.anchor +
          Math.sign(moved) * (whole + (cards - whole >= TUNE.commit ? 1 : 0)),
        latest.current.items.length
      )
      e.anchor = null
    }
    const onWheel = (event: WheelEvent) => {
      const e = engine.current
      if (latest.current.items.length < 2) return
      event.preventDefault()
      const px =
        (Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY) * (event.deltaMode === 1 ? 33 : 1)
      if (e.anchor === null) e.anchor = Math.round(e.target)
      e.target = Math.max(
        0,
        Math.min(
          latest.current.items.length - 1,
          e.target - px / TUNE.pxPerCard
        )
      )
      window.clearTimeout(e.settle)
      e.settle = window.setTimeout(settle, TUNE.settleMs)
    }
    stage.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      cancelAnimationFrame(frame)
      stage.removeEventListener("wheel", onWheel)
      window.clearTimeout(engine.current.settle)
    }
  }, [size, place])

  const onSlotClick = React.useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const e = engine.current,
        { items: list, onOpen: openItem } = latest.current
      const k = Number(event.currentTarget.dataset.k),
        kk = e.hoverK ?? k,
        d = kk - Math.round(e.target),
        item = list[kk]
      if (d === 0) return openItem(item)
      go(d)
      window.setTimeout(
        () => latest.current.onOpen(item),
        reduce.current ? 0 : TUNE.duration * TUNE.openAfter
      )
    },
    [go]
  )
  const slotRef = React.useCallback(
    (el: HTMLButtonElement | null) => {
      if (!el) return
      const k = Number(el.dataset.k),
        map = els.current
      map.set(k, el)
      place(k, el)
      return () => {
        if (map.get(k) === el) map.delete(k)
      }
    },
    [place]
  )

  const slots: number[] = []
  if (n && size)
    for (let k = Math.max(0, range[0]); k <= Math.min(n - 1, range[1]); k++)
      slots.push(k)

  return (
    <div
      ref={stageRef}
      data-slot="iso-stack"
      role="group"
      aria-roledescription="carousel"
      aria-label="Design systems"
      tabIndex={-1}
      className={cn(
        "fixed inset-0 overflow-hidden outline-none select-none",
        className
      )}
      onPointerMove={(event) => {
        if (event.pointerType !== "touch")
          engine.current.pointer = { x: event.clientX, y: event.clientY }
      }}
      onPointerLeave={() => (engine.current.pointer = null)}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
          event.preventDefault()
          go(-1)
        }
        if (event.key === "ArrowRight" || event.key === "ArrowUp") {
          event.preventDefault()
          go(1)
        }
      }}
    >
      {size
        ? slots.map((k) => {
            const item = items[k]
            return (
              <button
                key={k}
                type="button"
                aria-label={`Open ${itemLabel(item)}`}
                data-k={k}
                ref={slotRef}
                onClick={onSlotClick}
                className="absolute top-1/2 left-1/2 cursor-pointer rounded-xl will-change-transform outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                style={{ width: size.W, height: size.H }}
              >
                <span
                  className="block origin-top-left"
                  style={{
                    width: BASE_WIDTH,
                    height: (BASE_WIDTH * size.H) / size.W,
                    transform: `scale(${size.W / BASE_WIDTH})`,
                  }}
                >
                  {renderCard(item)}
                </span>
              </button>
            )
          })
        : null}
    </div>
  )
}
