export interface TourCard {
  title: string
  summary: string
  moreInHelp?: string
}

export type TourPopover = 'at-tip' | 'below-spotlight' | 'center'

export type TourStepConfig = (
  | {
      infoTopic: string
      spotlightSelector?: string
      popoverLocation?: 'at-tip' | 'below-spotlight'
    }
  | {
      card: TourCard
      spotlightSelector: string
    }
) & {
  pulseSelector?: string
  offset?: [number, number]
}

/** A configured step, matched to elements on the page. */
export interface TourStep {
  infoTopic?: string
  card?: TourCard
  pulseSelector?: string
  offset?: [number, number]
  tipElement: HTMLElement | null
  spotlight: HTMLElement
  popoverLocation: TourPopover
}

export interface TourState {
  steps: TourStep[]
  index: number
  rect: DOMRect
  scrolling: boolean
}

export interface Tour {
  start: () => void
  next: () => void
  back: () => void
  stop: () => void
  refresh: () => void
  getState: () => TourState | null
  subscribe: (listener: () => void) => () => void
}

const isShown = (element: Element | null | undefined): element is HTMLElement =>
  element instanceof HTMLElement && element.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true })

// Space in px the tour leaves between a step and the window edge, or a sticky bar, when it scrolls.
const SCROLL_MARGIN = 48
// How long the tour's scroll animation takes, in ms.
const SCROLL_MS = 700

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

const OWN_LAYERS = '.help-tour-overlay, .help-tip-popover'

/** The rect of a fixed or sticky element, such as a sticky header, that covers this point. */
const coverAt = (element: HTMLElement, x: number, y: number): DOMRect | null => {
  const hit = document.elementsFromPoint(x, y).find((node) => !node.closest(OWN_LAYERS))
  if (!hit || element.contains(hit) || hit.contains(element)) return null
  for (let node: Element | null = hit; node; node = node.parentElement) {
    const { position } = getComputedStyle(node)
    if (position === 'fixed' || position === 'sticky') return node.getBoundingClientRect()
  }
  return null
}

/** Scrolls a little more, so fixed or sticky bars don't cover the element. */
const clearCovers = (element: HTMLElement, scrollers: Element[]) => {
  const rect = element.getBoundingClientRect()
  const xs = [rect.left + 1, (rect.left + rect.right) / 2, rect.right - 1]
  let delta = 0
  for (const x of xs) {
    const cover = coverAt(element, x, rect.top + 1)
    if (cover) delta = Math.min(delta, rect.top - cover.bottom - SCROLL_MARGIN)
  }
  if (!delta) {
    for (const x of xs) {
      const cover = coverAt(element, x, rect.bottom - 1)
      if (cover) delta = Math.max(delta, rect.bottom - cover.top + SCROLL_MARGIN)
    }
  }
  for (const node of scrollers) {
    if (!delta) break
    const before = node.scrollTop
    node.scrollTop += delta
    delta -= node.scrollTop - before
  }
}

/** Scrolls the element into view with easing. Returns a cancel function, or null when nothing animates. */
const scrollToward = (element: HTMLElement, frame: (scrolling: boolean) => void): (() => void) | null => {
  const scrollers: Element[] = []
  for (let node = element.parentElement; node; node = node.parentElement) scrollers.push(node)
  const from = scrollers.map((node) => [node.scrollLeft, node.scrollTop])

  // Jumps to the end to measure each scroller's distance, then animates there from the start.
  const margin = element.style.scrollMargin
  element.style.scrollMargin = `${SCROLL_MARGIN}px`
  element.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
  element.style.scrollMargin = margin
  clearCovers(element, scrollers)
  const moves = scrollers
    .map((node, i) => ({ node, x: from[i][0], y: from[i][1], dx: node.scrollLeft - from[i][0], dy: node.scrollTop - from[i][1] }))
    .filter((move) => move.dx || move.dy)
  if (moves.length === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return null

  const go = (progress: number) =>
    moves.forEach(({ node, x, y, dx, dy }) =>
      node.scrollTo({ left: x + dx * progress, top: y + dy * progress, behavior: 'instant' }),
    )
  go(0)
  const start = performance.now()
  let id = 0
  const tick = (now: number) => {
    const t = Math.min((now - start) / SCROLL_MS, 1)
    go(easeInOut(t))
    frame(t < 1)
    if (t < 1) id = requestAnimationFrame(tick)
  }
  id = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(id)
}

/** Runs the tour. Steps are matched to the page at start, so hidden or missing ones are skipped. */
export const createTour = (config: TourStepConfig[], infoTips: Map<string, HTMLElement>): Tour => {
  let state: TourState | null = null
  const listeners = new Set<() => void>()
  let cancelScroll = () => {}

  const emit = (next: TourState | null) => {
    state = next
    listeners.forEach((listener) => listener())
  }

  const show = (steps: TourStep[], index: number) => {
    const { spotlight } = steps[index]
    const measure = (scrolling: boolean) => emit({ steps, index, rect: spotlight.getBoundingClientRect(), scrolling })
    cancelScroll()
    const cancel = scrollToward(spotlight, measure)
    cancelScroll = cancel ?? (() => {})
    measure(cancel !== null)
  }

  const refresh = () => {
    if (state) show(state.steps, state.index)
  }

  const resolve = (step: TourStepConfig): TourStep[] => {
    if ('card' in step) {
      const area = document.querySelector(step.spotlightSelector)
      return isShown(area)
        ? [{ card: step.card, pulseSelector: step.pulseSelector, offset: step.offset, tipElement: null, spotlight: area, popoverLocation: 'center' }]
        : []
    }
    const tipElement = infoTips.get(step.infoTopic)
    if (!isShown(tipElement)) return []
    const match = step.spotlightSelector ? tipElement.closest<HTMLElement>(step.spotlightSelector) : null
    const spotlight = match ?? tipElement.parentElement ?? tipElement
    return [
      {
        infoTopic: step.infoTopic,
        tipElement,
        spotlight,
        popoverLocation: step.popoverLocation ?? 'at-tip',
        pulseSelector: step.pulseSelector,
        offset: step.offset,
      },
    ]
  }

  const stop = () => {
    cancelScroll()
    window.removeEventListener('resize', refresh)
    emit(null)
  }

  const move = (by: 1 | -1) => {
    if (!state) return
    const index = state.index + by
    if (index >= state.steps.length) stop()
    else if (index >= 0) show(state.steps, index)
  }

  return {
    start() {
      const steps = config.flatMap(resolve)
      if (steps.length === 0) return
      window.addEventListener('resize', refresh)
      show(steps, 0)
    },
    next: () => move(1),
    back: () => move(-1),
    stop,
    refresh,
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
