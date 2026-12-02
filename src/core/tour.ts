import type { Anchors } from './anchors'

/** Where a step's popover opens: under its tip, under the lit area, or centered on the lit area. */
export type TourPlace = 'tip' | 'below' | 'center'

/** One entry in a tour's config. */
export type TourStepConfig<Id extends string, Topic> =
  | {
      /** The tip to open. With a list, one step for each tip on screen, in screen order. */
      topic: Id | Id[]
      /** A CSS selector matched from the tip outward (`closest`) for the area to light up. Defaults to the tip's parent. */
      highlight?: string
      /** `below` opens the popover under the lit area, so it doesn't cover it. Defaults to under the tip. */
      place?: 'tip' | 'below'
    }
  | {
      /** A card with no tip, centered on the first element that matches `highlight`. */
      card: Topic
      highlight: string
      /** A CSS selector for the controls the card talks about; they pulse while it shows. */
      pulse?: string
    }

export interface TourStep<Id extends string, Topic> {
  /** Set for a tip step. */
  topic?: Id
  /** Set for a card step, which has no tip. */
  card?: Topic
  pulse?: string
  /** The tip's element. Null for a card. */
  anchor: HTMLElement | null
  /** The area the overlay leaves lit. */
  highlight: HTMLElement
  place: TourPlace
}

export interface TourState<Id extends string, Topic> {
  steps: TourStep<Id, Topic>[]
  index: number
  /** Where `highlight` sits on screen for the current step. */
  rect: DOMRect
}

export interface Tour<Id extends string, Topic> {
  /** Starts over the steps that are on screen now, skipping the rest. Does nothing if none are. */
  start: () => void
  /** Moves one step on. Moving past the last step ends the tour. */
  next: () => void
  back: () => void
  stop: () => void
  /** Measures the lit area again, e.g. after a resize. */
  refresh: () => void
  /** The current step, or null when the tour isn't running. */
  getState: () => TourState<Id, Topic> | null
  /** Calls the listener on every state change. Returns a function that unsubscribes it. */
  subscribe: (listener: () => void) => () => void
}

// Elements in a collapsed panel or a hidden view are still mounted, so check they can be seen.
const isShown = (element: Element | null | undefined): element is HTMLElement =>
  element instanceof HTMLElement && element.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true })

const inScreenOrder = (a: HTMLElement, b: HTMLElement) =>
  a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1

/** Builds a tour over the config's steps. It tracks state and tells subscribers, but draws nothing. */
export const createTour =<Id extends string, Topic>(
  config: TourStepConfig<Id, Topic>[],
  anchors: Anchors<Id>,
): Tour<Id, Topic> => {
  let state: TourState<Id, Topic> | null = null
  const listeners = new Set<() => void>()

  const emit = (next: TourState<Id, Topic> | null) => {
    state = next
    listeners.forEach((listener) => listener())
  }

  // Scrolls before measuring, so the popover and the lit area open where the area ends up.
  const show = (steps: TourStep<Id, Topic>[], index: number) => {
    const { highlight } = steps[index]
    highlight.scrollIntoView({ block: 'nearest' })
    emit({ steps, index, rect: highlight.getBoundingClientRect() })
  }

  const refresh = () => {
    if (state) show(state.steps, state.index)
  }

  const resolve = (step: TourStepConfig<Id, Topic>): TourStep<Id, Topic>[] => {
    if ('card' in step) {
      const area = document.querySelector(step.highlight)
      return isShown(area) ? [{ card: step.card, pulse: step.pulse, anchor: null, highlight: area, place: 'center' }] : []
    }
    const topics = Array.isArray(step.topic) ? step.topic : [step.topic]
    const shown: { topic: Id; anchor: HTMLElement }[] = []
    for (const topic of topics) {
      const anchor = anchors.get(topic)
      if (isShown(anchor)) shown.push({ topic, anchor })
    }
    shown.sort((a, b) => inScreenOrder(a.anchor, b.anchor))

    return shown.map(({ topic, anchor }) => {
      const match = step.highlight ? anchor.closest<HTMLElement>(step.highlight) : null
      const highlight = match ?? anchor.parentElement ?? anchor
      return { topic, anchor, highlight, place: step.place ?? 'tip' }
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
