/** A tour step with no tip of its own. */
export interface TourCard {
  title: string
  summary: string
  /** The info topic key whose Help section its "More in Help" opens. */
  moreInHelp?: string
}

/** Where a step's popover opens: at its tip, below the spotlight, or centered on the spotlight. */
export type TourPopover = 'at-tip' | 'below-spotlight' | 'center'

/** One entry in a tour's config. */
export type TourStepConfig = (
  | {
      /** The tip to open. With a list, one step for each tip on screen, in screen order. */
      infoTip: string | string[]
      /** A CSS selector matched from the tip outward (`closest`) for the area to light up. Defaults to the tip's parent. */
      spotlight?: string
      /** `below-spotlight` opens the popover under the spotlight, so it doesn't cover it. Defaults to `at-tip`. */
      popover?: 'at-tip' | 'below-spotlight'
    }
  | {
      /** A card with no tip, centered on the first element that matches `spotlight`. */
      card: TourCard
      spotlight: string
      /** A CSS selector for the controls the card talks about; they pulse while it shows. */
      pulse?: string
    }
) & {
  /**
   * `[x, y]` in px, added after the popover is placed. It still stays on screen.
   * A fixed nudge can be wrong at other screen sizes, so check narrow and wide screens.
   */
  offset?: [number, number]
}

export interface TourStep {
  /** Set for a tip step. */
  infoTip?: string
  /** Set for a card step, which has no tip. */
  card?: TourCard
  pulse?: string
  offset?: [number, number]
  /** The element the tip sits on. Null for a card. */
  tipElement: HTMLElement | null
  /** The area the overlay leaves lit. */
  spotlight: HTMLElement
  popover: TourPopover
}

export interface TourState {
  steps: TourStep[]
  index: number
  /** Where `spotlight` sits on screen for the current step. */
  rect: DOMRect
}

export interface Tour {
  /** Starts over the steps that are on screen now, skipping the rest. Does nothing if none are. */
  start: () => void
  /** Moves one step on. Moving past the last step ends the tour. */
  next: () => void
  back: () => void
  stop: () => void
  /** Measures the spotlight again, e.g. after a resize. */
  refresh: () => void
  /** The current step, or null when the tour isn't running. */
  getState: () => TourState | null
  /** Calls the listener on every state change. Returns a function that unsubscribes it. */
  subscribe: (listener: () => void) => () => void
}

// Elements in a collapsed panel or a hidden view are still mounted, so check they can be seen.
const isShown = (element: Element | null | undefined): element is HTMLElement =>
  element instanceof HTMLElement && element.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true })

const inScreenOrder = (a: HTMLElement, b: HTMLElement) =>
  a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1

/**
 * Builds a tour over the config's steps. `infoTips` maps a key to the element its tip sits on.
 * It tracks state and tells subscribers, but draws nothing.
 */
export const createTour = (config: TourStepConfig[], infoTips: Map<string, HTMLElement>): Tour => {
  let state: TourState | null = null
  const listeners = new Set<() => void>()

  const emit = (next: TourState | null) => {
    state = next
    listeners.forEach((listener) => listener())
  }

  // Scrolls before measuring, so the popover and the spotlight open where the area ends up.
  const show = (steps: TourStep[], index: number) => {
    const { spotlight } = steps[index]
    spotlight.scrollIntoView({ block: 'nearest' })
    emit({ steps, index, rect: spotlight.getBoundingClientRect() })
  }

  const refresh = () => {
    if (state) show(state.steps, state.index)
  }

  const resolve = (step: TourStepConfig): TourStep[] => {
    if ('card' in step) {
      const area = document.querySelector(step.spotlight)
      return isShown(area)
        ? [{ card: step.card, pulse: step.pulse, offset: step.offset, tipElement: null, spotlight: area, popover: 'center' }]
        : []
    }
    const ids = Array.isArray(step.infoTip) ? step.infoTip : [step.infoTip]
    const shown: { infoTip: string; tipElement: HTMLElement }[] = []
    for (const infoTip of ids) {
      const tipElement = infoTips.get(infoTip)
      if (isShown(tipElement)) shown.push({ infoTip, tipElement })
    }
    shown.sort((a, b) => inScreenOrder(a.tipElement, b.tipElement))

    return shown.map(({ infoTip, tipElement }) => {
      const match = step.spotlight ? tipElement.closest<HTMLElement>(step.spotlight) : null
      const spotlight = match ?? tipElement.parentElement ?? tipElement
      return { infoTip, tipElement, spotlight, popover: step.popover ?? 'at-tip', offset: step.offset }
    })
  }

  const stop = () => {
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
