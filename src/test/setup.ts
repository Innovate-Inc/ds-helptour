import '@testing-library/jest-dom/vitest'

// jsdom lays nothing out, so these stand in: an element is shown unless it or an ancestor is `hidden`.
HTMLElement.prototype.checkVisibility = function () {
  return this.isConnected && !this.closest('[hidden]')
}
Element.prototype.scrollIntoView = () => {}

// jsdom has no CSS global. This escape covers ids inside a quoted attribute selector.
globalThis.CSS ??= { escape: (value: string) => value.replace(/["\\]/g, '\\$&') } as typeof CSS

// jsdom has no popover API or modal dialogs.
// jsdom gives any element with a truthy `popover` its `::backdrop` style, `pointer-events: none`, so keep it null.
Object.defineProperty(HTMLElement.prototype, 'popover', { get: () => null, set() {}, configurable: true })
HTMLElement.prototype.showPopover = function () {
  this.dataset.open = ''
}
HTMLElement.prototype.hidePopover = function () {
  delete this.dataset.open
}
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
}
