/** The section id a URL hash points at, or null. */
export const readHashTarget = (hash: string): string | null => (hash.length > 1 ? decodeURIComponent(hash.slice(1)) : null)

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
