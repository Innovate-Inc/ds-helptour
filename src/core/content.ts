/*
 * Text fields are HTML strings from the app's own config. They are trusted and inserted as-is,
 * so never put user input in them.
 */

export interface HelpTopic<Id extends string = string> {
  title: string
  /** Short enough for the tip popover. Also the lead of the topic's Help section. */
  summary: string
  /** The element id of its Help section. Defaults to the topic id. */
  section?: string
  body?: Block<Id>[]
}

/** One piece of Help page content. A plain string is a paragraph. */
export type Block<Id extends string = string> =
  | string
  // A topic's section: its title, summary and body.
  | { topic: Id }
  // A wrapper section. `section` is its heading text, not an id.
  | { section?: string; id?: string; className?: string; body: Block<Id>[] }
  // A heading that starts a group of sections.
  | { group: string }
  | { heading: string }
  | { list: string[] }
  | { steps: { title: string; body: string; tip?: string }[] }
  | { terms: [term: string, definition: string][] }
  | { callout: string }
  // A question that opens to show its answer.
  | { question: string; id?: string; answer: Block<Id>[] }
  | { html: string }

/** One tab of the Help page. Its `id` is the value `data-help-page` and `getHref` use. */
export interface HelpTab<Id extends string = string> {
  id: string
  title: string
  body: Block<Id>[]
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, html?: string) => {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (html !== undefined) element.innerHTML = html
  return element
}

/** Builds a titled section, the topic summary as its lead when given. */
const section = (title: string | undefined, id: string | undefined, children: Node[], summary?: string) => {
  const element = el('section', 'help-section')
  if (id) element.id = id
  if (title) element.append(el('h3', undefined, title))
  if (summary) element.append(el('p', 'summary', summary))
  element.append(...children)
  return element
}

/** Turns Help content blocks into DOM nodes. `sectionId` gives each topic's section its element id. */
export const renderBlocks =<Id extends string>(
  blocks: Block<Id>[],
  topics: Record<Id, HelpTopic<Id>>,
  sectionId: (id: Id) => string,
): Node[] =>
  blocks.map((block): Node => {
    if (typeof block === 'string') return el('p', undefined, block)
    if ('topic' in block) {
      const topic = topics[block.topic]
      return section(topic.title, sectionId(block.topic), renderBlocks(topic.body ?? [], topics, sectionId), topic.summary)
    }
    if ('body' in block) {
      const element = section(block.section, block.id, renderBlocks(block.body, topics, sectionId))
      if (block.className) element.classList.add(...block.className.split(' '))
      return element
    }
    if ('group' in block) return el('h3', 'help-group', block.group)
    if ('heading' in block) return el('h4', undefined, block.heading)
    if ('list' in block) {
      const list = el('ul')
      list.append(...block.list.map((item) => el('li', undefined, item)))
      return list
    }
    if ('steps' in block) {
      const list = el('ol', 'help-steps')
      for (const step of block.steps) {
        const item = el('li', 'help-step')
        item.append(el('h3', 'title', step.title), el('div', 'body', step.body))
        if (step.tip) item.append(el('p', 'tip', step.tip))
        list.append(item)
      }
      return list
    }
    if ('terms' in block) {
      const list = el('dl', 'help-terms')
      for (const [term, definition] of block.terms) list.append(el('dt', undefined, term), el('dd', undefined, definition))
      return list
    }
    if ('callout' in block) return el('aside', 'help-callout', block.callout)
    if ('question' in block) {
      const details = el('details', 'help-question')
      if (block.id) details.id = block.id
      const answer = el('div', 'answer')
      answer.append(...renderBlocks(block.answer, topics, sectionId))
      details.append(el('summary', undefined, block.question), answer)
      return details
    }
    const template = el('template')
    template.innerHTML = block.html
    return template.content
  })
