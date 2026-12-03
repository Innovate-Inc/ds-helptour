/*
 * Text fields are HTML strings from the app's own config. They are trusted and inserted as-is,
 * so never put user input in them.
 */

export interface InfoTopic {
  title: string
  /** Short enough for the tip popover. Also the lead of its Help section. */
  summary: string
  /** The element id of its Help section. Defaults to its key. */
  sectionId?: string
  /** More content for its Help section, after the summary. */
  content?: Block[]
}

/** One piece of Help page content. A plain string is a paragraph. */
export type Block =
  | string
  // An info topic's section: its title, summary and content.
  | { infoTopic: string }
  // A section with no info topic behind it.
  | { title?: string; id?: string; className?: string; content: Block[] }
  // A heading that starts a group of sections.
  | { heading: string }
  | { subheading: string }
  | { list: string[] }
  // Numbered how-to steps.
  | { instructions: { title: string; body: string; tip?: string }[] }
  | { glossary: [term: string, definition: string][] }
  | { callout: string }
  // A question that opens to show its answer.
  | { question: string; id?: string; answer: Block[] }
  | { html: string }

/** One tab of the Help page. Its `id` is the value `data-help-page` and `helpUrl` use. */
export interface HelpTab {
  id: string
  title: string
  content: Block[]
}

const el = (tag: string, className?: string, html?: string) => {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (html !== undefined) element.innerHTML = html
  return element
}

/** Builds a titled section, with an info topic's summary as its lead when given. */
const section = (title: string | undefined, id: string | undefined, children: Node[], summary?: string) => {
  const element = el('section', 'help-section')
  if (id) element.id = id
  if (title) element.append(el('h3', undefined, title))
  if (summary) element.append(el('p', 'summary', summary))
  element.append(...children)
  return element
}

/** Turns Help content blocks into DOM nodes. `sectionId` gives each info topic's section its element id. */
export const renderBlocks = (
  blocks: Block[],
  infoTopics: Record<string, InfoTopic>,
  sectionId: (id: string) => string,
): Node[] =>
  blocks.map((block): Node => {
    if (typeof block === 'string') return el('p', undefined, block)
    if ('infoTopic' in block) {
      const topic = infoTopics[block.infoTopic]
      // An unknown key renders nothing.
      if (!topic) return document.createDocumentFragment()
      return section(topic.title, sectionId(block.infoTopic), renderBlocks(topic.content ?? [], infoTopics, sectionId), topic.summary)
    }
    if ('content' in block) {
      const element = section(block.title, block.id, renderBlocks(block.content, infoTopics, sectionId))
      if (block.className) element.classList.add(...block.className.split(' '))
      return element
    }
    if ('heading' in block) return el('h3', 'help-heading', block.heading)
    if ('subheading' in block) return el('h4', undefined, block.subheading)
    if ('list' in block) {
      const list = el('ul')
      list.append(...block.list.map((item) => el('li', undefined, item)))
      return list
    }
    if ('instructions' in block) {
      const list = el('ol', 'help-instructions')
      for (const step of block.instructions) {
        const item = el('li', 'help-instruction')
        item.append(el('h3', 'title', step.title), el('div', 'body', step.body))
        if (step.tip) item.append(el('p', 'tip', step.tip))
        list.append(item)
      }
      return list
    }
    if ('glossary' in block) {
      const list = el('dl', 'help-glossary')
      for (const [term, definition] of block.glossary) list.append(el('dt', undefined, term), el('dd', undefined, definition))
      return list
    }
    if ('callout' in block) return el('aside', 'help-callout', block.callout)
    if ('question' in block) {
      const details = el('details', 'help-question')
      if (block.id) details.id = block.id
      const answer = el('div', 'answer')
      answer.append(...renderBlocks(block.answer, infoTopics, sectionId))
      details.append(el('summary', undefined, block.question), answer)
      return details
    }
    const template = document.createElement('template')
    template.innerHTML = block.html
    return template.content
  })

/** The section id a URL hash points at, or null. */
export const readHashSection = (hash: string): string | null => (hash.length > 1 ? decodeURIComponent(hash.slice(1)) : null)

/**
 * Scrolls a help section into view and marks it with `data-highlight`, moving the mark off any other
 * section in `root`. Returns the section, or null if `root` has none with that id.
 */
export const showSection = (root: ParentNode, id: string): HTMLElement | null => {
  root.querySelectorAll('[data-highlight]').forEach((element) => element.removeAttribute('data-highlight'))
  const section = root.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`)
  section?.setAttribute('data-highlight', '')
  section?.scrollIntoView({ block: 'start' })
  return section
}
