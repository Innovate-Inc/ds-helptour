import '@testing-library/jest-dom/vitest'

// jsdom lacks these browser APIs. The stand-ins do just enough for the tests.
HTMLElement.prototype.checkVisibility = function () {
  return this.isConnected && !this.closest('[hidden]')
}
Element.prototype.scrollIntoView = () => {}
document.elementsFromPoint = () => []

globalThis.CSS ??= { escape: (value: string) => value.replace(/["\\]/g, '\\$&') } as typeof CSS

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
