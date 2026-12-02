import { type Anchors, createAnchors } from './anchors'
import { type Block, type HelpTab, type HelpTopic, renderBlocks } from './content'
import { mountTourOverlay } from './overlay'
import { placeBox } from './position'
import { showSection } from './target'
import { createTour, type Tour, type TourStepConfig } from './tour'

/** A tour step with no tip of its own. */
export interface TourCard<Id extends string> {
  title: string
  summary: string
  /** The topic whose Help section its "More in Help" opens. */
  more?: Id
}

/** The app's router. Help links go through it, so they move without a page load. */
export type HelpNavigate = (href: string, options: { replace: boolean }) => void

/** Button and screen-reader text, so an app can translate it. */
export interface HelpLabels {
  more: string
  back: string
  next: string
  done: string
  close: string
  tabs: string
}

export interface HelpOptions<Id extends string> {
  topics: Record<Id, HelpTopic<Id>>
  /** The Help page's tabs, in order. A topic's section lives on the tab that lists it. */
  tabs?: HelpTab<Id>[]
  /** The tour's steps, in order. A step whose tip or area isn't on screen is skipped. */
  tour?: TourStepConfig<Id, TourCard<Id>>[]
  /** The URL of a Help tab and a section on it. Without it, "More in Help" opens the Help panel. */
  getHref?: (tab: string, section?: string) => string
  labels?: Partial<HelpLabels>
}

export interface AttachOptions {
  navigate?: HelpNavigate
}

export interface Help<Id extends string> {
  topics: Record<Id, HelpTopic<Id>>
  anchors: Anchors<Id>
  tour: Tour<Id, TourCard<Id>>
  /**
   * Fills the `data-help-tip` and `data-help-page` markers under `root`, now and as they appear,
   * and starts the tour from any `data-help-tour` element. Returns a function that stops it.
   */
  attach: (root?: HTMLElement, options?: AttachOptions) => () => void
  /** The URL of a topic's Help section. Undefined without `getHref`, or for a topic on no tab. */
  href: (topic: Id) => string | undefined
  /** Opens the Help panel at a topic's section, or at the first tab. */
  open: (topic?: Id) => void
  /** Renders the Help page into an element, at its `data-help-page` tab and `data-help-target` section. */
  renderPage: (page: HTMLElement) => void
}

const LABELS: HelpLabels = {
  more: 'More in Help →',
  back: 'Back',
  next: 'Next',
  done: 'Done',
  close: 'Close',
  tabs: 'Help tabs',
}

// Material's "info outlined" icon.
const ICON =
  '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8"/></svg>'

let instances = 0

const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

const stopEvent = (event: Event) => event.stopPropagation()

const button = (className: string, text: string, onClick: (event: MouseEvent) => void) => {
  const element = document.createElement('button')
  element.type = 'button'
  element.className = className
  element.textContent = text
  element.addEventListener('click', onClick)
  return element
}

/** Ties the app's topics, Help page and tour together, from one config. */
export const createHelp = <Id extends string>(options: HelpOptions<Id>): Help<Id> => {
  const { topics, tabs = [], getHref } = options
  const labels = { ...LABELS, ...options.labels }
  const titleId = `help-tip-title-${++instances}`
  const anchors = createAnchors<Id>()
  const tour = createTour(options.tour ?? [], anchors)
  let navigate: HelpNavigate | undefined

  const sectionId = (id: Id) => topics[id].section ?? id
  const isTopic = (id: string): id is Id => Object.hasOwn(topics, id)

  // The tab each topic's section sits on.
  const tabOf = new Map<string, string>()
  const index = (tab: string, blocks: Block<Id>[]) => {
    for (const block of blocks) {
      if (typeof block !== 'object') continue
      if ('topic' in block) tabOf.set(block.topic, tab)
      else if ('body' in block) index(tab, block.body)
    }
  }
  tabs.forEach(({ id, body }) => index(id, body))

  /** Where a link goes: a topic's tab and section, or a tab. Null for a topic on no tab. */
  const resolve = (target: string): [tab: string, section?: string] | null => {
    if (!isTopic(target)) return [target]
    const tab = tabOf.get(target)
    return tab ? [tab, sectionId(target)] : null
  }

  const href = (topic: Id) => {
    const to = resolve(topic)
    return to && getHref ? getHref(...to) : undefined
  }

  // --- Help page ---

  // What each page last showed. A new section on the same tab reuses the panel instead of rebuilding it.
  const rendered = new WeakMap<HTMLElement, { tab: string; target: string; panel: HTMLElement }>()
  let dialog: HTMLDialogElement | undefined

  /** Moves a page to a tab and section: through the app's router when it has one, else in place. */
  const go = (page: HTMLElement, tab: string, section?: string) => {
    // The Help panel never uses the router. It changes in place.
    if (navigate && getHref && !dialog?.contains(page)) {
      navigate(getHref(tab, section), { replace: true })
      return
    }
    page.dataset.helpPage = tab
    page.dataset.helpTarget = section ?? ''
    renderPage(page)
  }

  /** Builds a page's tab bar and the panel for one tab. Returns the panel. */
  const buildPage = (page: HTMLElement, tab: HelpTab<Id>) => {
    const nav = document.createElement('nav')
    nav.className = 'help-page-tabs'
    nav.setAttribute('aria-label', labels.tabs)
    for (const { id, title } of tabs) {
      const item = button('', title, () => go(page, id))
      if (id === tab.id) item.setAttribute('aria-current', 'page')
      nav.append(item)
    }

    const panel = document.createElement('div')
    panel.className = 'help-page-panel'
    const heading = document.createElement('h2')
    heading.textContent = tab.title
    panel.append(heading, ...renderBlocks(tab.body, topics, sectionId))

    // Links inside the copy name a topic or a tab: <a data-help-link="topicOrTab">.
    for (const link of panel.querySelectorAll<HTMLAnchorElement>('a[data-help-link]')) {
      const to = resolve(link.dataset.helpLink!)
      if (to && getHref) link.href = getHref(...to)
    }
    panel.addEventListener('click', (event) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-help-link]')
      const to = link && resolve(link.dataset.helpLink!)
      if (!to || !isPlainClick(event)) return
      event.preventDefault()
      go(page, ...to)
    })

    page.replaceChildren(nav, panel)
    return panel
  }

  const renderPage = (page: HTMLElement) => {
    const tab = tabs.find(({ id }) => id === page.dataset.helpPage) ?? tabs[0]
    if (!tab) return
    const target = page.dataset.helpTarget ?? ''
    const last = rendered.get(page)
    if (last?.tab === tab.id && last.target === target) return

    const panel = last?.tab === tab.id ? last.panel : buildPage(page, tab)
    rendered.set(page, { tab: tab.id, target, panel })
    const section = target ? showSection(panel, target) : null
    if (section instanceof HTMLDetailsElement) section.open = true
  }

  const open = (topic?: Id) => {
    const to = topic && resolve(topic)
    if (!dialog) {
      dialog = document.createElement('dialog')
      dialog.className = 'help-panel'
      const close = button('help-panel-close', '×', () => dialog!.close())
      close.setAttribute('aria-label', labels.close)
      dialog.append(close, document.createElement('div'))
      // A click on the backdrop lands on the dialog itself.
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close()
      })
      document.body.append(dialog)
    }
    const page = dialog.lastElementChild as HTMLElement
    page.dataset.helpPage = to?.[0] ?? ''
    page.dataset.helpTarget = to?.[1] ?? ''
    if (!dialog.open) dialog.showModal()
    renderPage(page)
  }

  // --- Tip popover, shared by every tip and tour step, so two never overlap ---

  let popover: HTMLElement | undefined
  let isOpen = false
  // The tip button the popover belongs to.
  let owner: HTMLElement | undefined
  let reposition = () => {}

  const setOwner = (next?: HTMLElement) => {
    owner?.setAttribute('aria-expanded', 'false')
    owner = next
    owner?.setAttribute('aria-expanded', 'true')
  }

  // Outside clicks and Esc close a tip. The tour's overlay handles both while it runs.
  const onPointerDown = (event: PointerEvent) => {
    const target = event.target as Node
    if (!tour.getState() && !popover!.contains(target) && !owner?.contains(target)) hide()
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || tour.getState()) return
    const back = owner
    hide()
    back?.focus()
  }
  const onMove = () => reposition()

  const hide = () => {
    if (!isOpen) return
    isOpen = false
    popover!.hidePopover()
    setOwner(undefined)
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('scroll', onMove, true)
    window.removeEventListener('resize', onMove)
  }

  /** Fills the popover, shows it beside a rect, and moves focus into it. */
  const show = (
    content: { title: string; summary: string },
    more: Id | undefined,
    tipButton: HTMLElement | undefined,
    place: () => void,
    step?: { index: number; count: number },
  ) => {
    if (!popover) {
      popover = document.createElement('div')
      popover.className = 'help-tip-popover'
      popover.popover = 'manual'
      popover.tabIndex = -1
      popover.setAttribute('role', 'dialog')
      popover.setAttribute('aria-labelledby', titleId)
      popover.style.cssText = 'position:fixed;inset:auto;margin:0'
      document.body.append(popover)
    }

    const title = document.createElement('h3')
    title.className = 'title'
    title.id = titleId
    title.textContent = content.title
    const summary = document.createElement('div')
    summary.className = 'summary'
    summary.innerHTML = content.summary
    const parts: Node[] = [title, summary]

    if (more && resolve(more)) {
      const url = href(more)
      const link = document.createElement(url ? 'a' : 'button')
      if (url) link.setAttribute('href', url)
      link.className = 'more'
      link.textContent = labels.more
      link.onclick = (event) => {
        tour.stop()
        hide()
        if (!url) {
          open(more)
          return
        }
        // A plain click goes through the app's router. Any other click lets the browser follow the link.
        if (navigate && isPlainClick(event)) {
          event.preventDefault()
          navigate(url, { replace: false })
        }
      }
      parts.push(link)
    }

    if (step) {
      const nav = document.createElement('div')
      nav.className = 'tour-nav'
      const count = document.createElement('span')
      count.className = 'count'
      count.textContent = `${step.index + 1} of ${step.count}`
      const back = button('back', labels.back, tour.back)
      back.disabled = step.index === 0
      const last = step.index === step.count - 1
      nav.append(count, back, button('next', last ? labels.done : labels.next, tour.next))
      parts.push(nav)
    }

    popover.replaceChildren(...parts)
    setOwner(tipButton)
    if (!isOpen) {
      isOpen = true
      popover.showPopover()
      document.addEventListener('pointerdown', onPointerDown, true)
      document.addEventListener('keydown', onKeyDown)
      window.addEventListener('scroll', onMove, true)
      window.addEventListener('resize', onMove)
    }
    reposition = place
    place()
    popover.focus({ preventScroll: true })
  }

  const toggleTip = (id: Id, tipButton: HTMLElement) => {
    if (isOpen && owner === tipButton) {
      hide()
      return
    }
    show(topics[id], id, tipButton, () => placeBox(popover!, tipButton.getBoundingClientRect(), 'below'))
  }

  // Where focus goes back to when the tour ends, e.g. the button that started it.
  let focusBefore: HTMLElement | null = null

  tour.subscribe(() => {
    const state = tour.getState()
    if (!state) {
      if (focusBefore && isOpen) focusBefore.focus()
      focusBefore = null
      hide()
      return
    }
    const step = state.steps[state.index]
    const content = step.topic ? topics[step.topic] : step.card!
    const tipButton = step.anchor?.querySelector<HTMLElement>('.help-tip') ?? undefined
    const rect = step.place === 'tip' ? step.anchor!.getBoundingClientRect() : state.rect
    // `below` clears the lit area's padding.
    const place = () =>
      placeBox(popover!, rect, step.place === 'center' ? 'center' : 'below', step.place === 'below' ? 12 : 4)
    show(content, step.topic ?? step.card?.more, tipButton, place, { index: state.index, count: state.steps.length })
  })

  // The overlay mounts on the first start, so creating help at import time never touches the DOM.
  let overlayMounted = false
  const startTour = () => {
    if (!overlayMounted) {
      mountTourOverlay(tour)
      overlayMounted = true
    }
    const active = document.activeElement as HTMLElement | null
    tour.start()
    if (tour.getState()) focusBefore ??= active
  }

  // --- Markers ---

  /** Adds the (i) button to an empty tip marker and records the marker as the topic's anchor. */
  const fillTip = (marker: HTMLElement) => {
    const id = marker.dataset.helpTip!
    if (!isTopic(id) || marker.childElementCount) return
    const tip = button('help-tip', '', (event) => {
      stopEvent(event)
      toggleTip(id, tip)
    })
    tip.innerHTML = ICON
    tip.setAttribute('aria-label', `About ${topics[id].title}`)
    tip.setAttribute('aria-haspopup', 'dialog')
    tip.setAttribute('aria-expanded', 'false')
    // Keeps the tip's events from reaching a control it sits in, such as a sortable table header.
    tip.addEventListener('mousedown', stopEvent)
    tip.addEventListener('keydown', stopEvent)
    marker.append(tip)
    anchors.register(id, marker)
  }

  const handle = (element: HTMLElement) => {
    if (element.dataset.helpTip !== undefined) fillTip(element)
    // A page marker that already has content this code didn't render is left alone.
    else if (rendered.has(element) || !element.childElementCount) renderPage(element)
  }

  const scan = (node: HTMLElement) => {
    if (node.matches('[data-help-tip],[data-help-page]')) handle(node)
    node.querySelectorAll<HTMLElement>('[data-help-tip],[data-help-page]').forEach(handle)
  }

  const attach = (root: HTMLElement = document.body, attachOptions: AttachOptions = {}) => {
    navigate = attachOptions.navigate
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element).closest('[data-help-tour]')) startTour()
    }
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'attributes') handle(record.target as HTMLElement)
        else record.addedNodes.forEach((node) => node instanceof HTMLElement && scan(node))
      }
      // The tip it belongs to went away, e.g. its view was swapped out.
      if (owner && !owner.isConnected && !tour.getState()) hide()
    })
    scan(root)
    root.addEventListener('click', onClick)
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-help-page', 'data-help-target'],
    })
    return () => {
      observer.disconnect()
      root.removeEventListener('click', onClick)
      navigate = undefined
    }
  }

  return { topics, anchors, tour: { ...tour, start: startTour }, attach, href, open, renderPage }
}
