import { type Block, type HelpTab, type InfoTopic, renderBlocks, showSection } from './content'
import { mountTourOverlay } from './overlay'
import { lockScroll } from './scroll-lock'
import { createTour, type Tour, type TourStep, type TourStepConfig } from './tour'

// --- Types ---

export type HelpNavigate = (href: string, options: { replace: boolean }) => void

export interface HelpLabels {
  more: string
  back: string
  next: string
  done: string
  close: string
  tabs: string
}

export interface HelpOptions {
  infoTopics: Record<string, InfoTopic>
  tabs?: HelpTab[]
  tour?: TourStepConfig[]
  helpUrl?: (tab: string, section?: string) => string
  labels?: Partial<HelpLabels>
}

export interface AttachOptions {
  navigate?: HelpNavigate
}

export interface Help {
  infoTopics: Record<string, InfoTopic>
  infoTips: Map<string, HTMLElement>
  tour: Tour
  attach: (root?: HTMLElement, options?: AttachOptions) => () => void
  urlFor: (infoTopic: string) => string | undefined
  openPanel: (infoTopic?: string) => void
  renderPage: (page: HTMLElement) => void
}

// --- Elements ---

const LABELS: HelpLabels = {
  more: 'More in Help →',
  back: 'Back',
  next: 'Next',
  done: 'Done',
  close: 'Close',
  tabs: 'Help tabs',
}

const ICON =
  '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2m0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8"/></svg>'

// Gives each instance its own popover title id.
let instances = 0

/** A left click with no modifier keys. Other clicks are left to the browser, such as Ctrl-click for a new tab. */
const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

const stopEvent = (event: Event) => event.stopPropagation()

const button = (className: string, html: string, onClick: (event: MouseEvent) => void) => {
  const element = document.createElement('button')
  element.type = 'button'
  element.className = className
  element.innerHTML = html
  element.addEventListener('click', onClick)
  return element
}

const plainText = (html: string) => {
  const template = document.createElement('template')
  template.innerHTML = html
  return template.content.textContent ?? ''
}

// Smallest space in px between a popover and the window edge.
const MARGIN = 8

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))

/** Places a box below a rect (above it if there is no room), or centered on it, inside the viewport. */
const placeBox = (
  box: HTMLElement,
  rect: DOMRect,
  place: 'below' | 'center',
  gap = 4,
  [dx, dy]: [number, number] = [0, 0],
) => {
  const { width, height } = box.getBoundingClientRect()
  let top = rect.bottom + gap
  let left = rect.left
  if (place === 'center') {
    top = rect.top + (rect.height - height) / 2
    left = rect.left + (rect.width - width) / 2
  } else if (top + height > innerHeight - MARGIN && rect.top - gap - height >= MARGIN) {
    top = rect.top - gap - height
  }
  top += dy
  left += dx
  box.style.top = `${clamp(top, MARGIN, innerHeight - height - MARGIN)}px`
  box.style.left = `${clamp(left, MARGIN, innerWidth - width - MARGIN)}px`
}

// --- createHelp ---

/** Builds the tooltips, Help page, Help panel and tour from one config. attach() connects them to the page. */
export const createHelp = (options: HelpOptions): Help => {
  const { infoTopics, tabs = [], helpUrl } = options
  const labels = { ...LABELS, ...options.labels }
  const titleId = `help-tip-title-${++instances}`
  const infoTips = new Map<string, HTMLElement>()
  const tour = createTour(options.tour ?? [], infoTips)
  let navigate: HelpNavigate | undefined

  const sectionId = (id: string) => infoTopics[id].helpSectionId ?? id
  const isInfoTopic = (id: string) => Object.hasOwn(infoTopics, id)

  const tabOf = new Map<string, string>()
  const index = (tab: string, blocks: Block[]) => {
    for (const block of blocks) {
      if (typeof block !== 'object') continue
      if ('infoTopic' in block) tabOf.set(block.infoTopic, tab)
      else if ('content' in block) index(tab, block.content)
    }
  }
  tabs.forEach(({ id, content }) => index(id, content))

  // A topic resolves to the tab that lists it, or null if none does. Any other string is a tab id.
  const resolve = (target: string): { tab: string; section?: string } | null => {
    if (!isInfoTopic(target)) return { tab: target }
    const tab = tabOf.get(target)
    return tab ? { tab, section: sectionId(target) } : null
  }

  const urlFor = (infoTopic: string) => {
    const to = resolve(infoTopic)
    return to && helpUrl ? helpUrl(to.tab, to.section) : undefined
  }

  const rendered = new WeakMap<HTMLElement, { tab: string; target: string; panel: HTMLElement }>()
  let dialog: HTMLDialogElement | undefined
  let unlockScroll = () => {}

  // With a router, the Help page moves by URL. The panel always switches in place.
  const go = (page: HTMLElement, tab: string, section?: string) => {
    if (navigate && helpUrl && !dialog?.contains(page)) {
      navigate(helpUrl(tab, section), { replace: true })
      return
    }
    page.dataset.helpPage = tab
    page.dataset.helpSection = section ?? ''
    renderPage(page)
  }

  const buildPage = (page: HTMLElement, tab: HelpTab) => {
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
    heading.innerHTML = tab.title
    panel.append(heading, ...renderBlocks(tab.content, infoTopics, sectionId))

    for (const link of panel.querySelectorAll<HTMLAnchorElement>('a[data-help-link]')) {
      const to = resolve(link.dataset.helpLink!)
      if (to && helpUrl) link.href = helpUrl(to.tab, to.section)
    }
    panel.addEventListener('click', (event) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-help-link]')
      const to = link && resolve(link.dataset.helpLink!)
      if (!to || !isPlainClick(event)) return
      event.preventDefault()
      go(page, to.tab, to.section)
    })

    page.replaceChildren(nav, panel)
    return panel
  }

  /** Shows the tab and section named in the page's data attributes. Rebuilds only when the tab changes. */
  const renderPage = (page: HTMLElement) => {
    const tab = tabs.find(({ id }) => id === page.dataset.helpPage) ?? tabs[0]
    if (!tab) return
    const target = page.dataset.helpSection ?? ''
    const last = rendered.get(page)
    if (last?.tab === tab.id && last.target === target) return

    const panel = last?.tab === tab.id ? last.panel : buildPage(page, tab)
    rendered.set(page, { tab: tab.id, target, panel })
    const section = target ? showSection(panel, target) : null
    if (section instanceof HTMLDetailsElement) section.open = true
  }

  const openPanel = (infoTopic?: string) => {
    const to = infoTopic ? resolve(infoTopic) : null
    if (!dialog) {
      dialog = document.createElement('dialog')
      dialog.className = 'help-panel'
      const close = button('help-panel-close', '×', () => dialog!.close())
      close.setAttribute('aria-label', labels.close)
      dialog.append(close, document.createElement('div'))
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close()
      })
      dialog.addEventListener('close', () => unlockScroll())
      document.body.append(dialog)
    }
    const page = dialog.lastElementChild as HTMLElement
    page.dataset.helpPage = to?.tab ?? ''
    page.dataset.helpSection = to?.section ?? ''
    if (!dialog.open) {
      unlockScroll = lockScroll()
      dialog.showModal()
    }
    renderPage(page)
  }

  let popover: HTMLElement | undefined
  let isOpen = false
  let owner: HTMLElement | undefined
  let reposition = () => {}

  const setOwner = (next?: HTMLElement) => {
    owner?.setAttribute('aria-expanded', 'false')
    owner = next
    owner?.setAttribute('aria-expanded', 'true')
  }

  // During the tour, the overlay handles outside clicks and Escape.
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

  const show = (
    heading: string,
    text: string,
    more: string | undefined,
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
      // Replaces the browser's centered popover styles, so placeBox can position it.
      popover.style.cssText = 'position:fixed;inset:auto;margin:0'
      document.body.append(popover)
    }

    const title = document.createElement('h3')
    title.className = 'title'
    title.id = titleId
    title.innerHTML = heading
    const body = document.createElement('div')
    body.className = 'summary'
    body.innerHTML = text
    const parts: Node[] = [title, body]

    if (more && resolve(more)) {
      const url = urlFor(more)
      const link = document.createElement(url ? 'a' : 'button')
      if (url) link.setAttribute('href', url)
      link.className = 'more'
      link.innerHTML = labels.more
      link.onclick = (event) => {
        tour.stop()
        hide()
        if (!url) {
          openPanel(more)
          return
        }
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

  const toggleTip = (id: string, tipButton: HTMLElement) => {
    if (isOpen && owner === tipButton) {
      hide()
      return
    }
    show(infoTopics[id].title, infoTopics[id].tip, id, tipButton, () => placeBox(popover!, tipButton.getBoundingClientRect(), 'below'))
  }

  let focusBefore: HTMLElement | null = null
  let shownStep: TourStep | null = null

  tour.subscribe(() => {
    const state = tour.getState()
    if (!state) {
      if (focusBefore && isOpen) focusBefore.focus()
      focusBefore = null
      shownStep = null
      hide()
      return
    }
    const step = state.steps[state.index]
    // Same step: only the spotlight moved.
    if (step === shownStep) {
      reposition()
      return
    }
    shownStep = step
    const topic = step.infoTopic ? infoTopics[step.infoTopic] : undefined
    const [heading, text] = topic ? [topic.title, topic.tip] : [step.card!.title, step.card!.summary]
    const tipButton = step.tipElement?.querySelector<HTMLElement>('.help-tip') ?? undefined
    const anchor = step.popoverLocation === 'at-tip' ? step.tipElement! : step.spotlight
    // The gap is wider below the spotlight, which is drawn 6px larger than its target.
    const place = () =>
      placeBox(
        popover!,
        anchor.getBoundingClientRect(),
        step.popoverLocation === 'center' ? 'center' : 'below',
        step.popoverLocation === 'below-spotlight' ? 12 : 4,
        step.offset,
      )
    show(heading, text, step.infoTopic ?? step.card?.moreInHelp, tipButton, place, { index: state.index, count: state.steps.length })
  })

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

  const fillTip = (marker: HTMLElement) => {
    const id = marker.dataset.infoTopic!
    if (!isInfoTopic(id) || marker.childElementCount) return
    const tip = button('help-tip', ICON, (event) => {
      stopEvent(event)
      toggleTip(id, tip)
    })
    tip.setAttribute('aria-label', `About ${plainText(infoTopics[id].title)}`)
    tip.setAttribute('aria-haspopup', 'dialog')
    tip.setAttribute('aria-expanded', 'false')
    // The (i) can sit inside a control, such as a sortable header. Its events must not reach it.
    tip.addEventListener('mousedown', stopEvent)
    tip.addEventListener('keydown', stopEvent)
    marker.append(tip)
    infoTips.set(id, marker)
  }

  // A Help page is filled only when it is empty or already ours, so app content in it is never replaced.
  const handle = (element: HTMLElement) => {
    if (element.dataset.infoTopic !== undefined) fillTip(element)
    else if (rendered.has(element) || !element.childElementCount) renderPage(element)
  }

  const scan = (node: HTMLElement) => {
    if (node.matches('[data-info-topic],[data-help-page]')) handle(node)
    node.querySelectorAll<HTMLElement>('[data-info-topic],[data-help-page]').forEach(handle)
  }

  /** Wires up markers and Help pages under root, now and as they are added. Returns a detach function. */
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
      // Closes a tooltip whose (i) left the page.
      if (owner && !owner.isConnected && !tour.getState()) hide()
    })
    scan(root)
    root.addEventListener('click', onClick)
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-help-page', 'data-help-section'],
    })
    return () => {
      observer.disconnect()
      root.removeEventListener('click', onClick)
      navigate = undefined
    }
  }

  return { infoTopics, infoTips, tour: { ...tour, start: startTour }, attach, urlFor, openPanel, renderPage }
}
