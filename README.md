# @innovate/help-tour

Info tips, a tabbed Help page and a guided tour, all driven by one config.
No framework needed. It works the same in vanilla JS, React and Angular.

## What you get

| Part | How it shows up |
|---|---|
| **Info tips** | An (i) button. A click opens a small popover with a title, a summary and "More in Help". |
| **Help page** | A tabbed page your app renders at its own route, like `/help/:tab`. |
| **Help panel** | The same Help content in a modal dialog. For apps with no Help page. |
| **Guided tour** | Dims the page, puts a spotlight on one area at a time and steps through tips and cards. |

## Quick start

```ts
import { createHelp } from '@innovate/help-tour'
import '@innovate/help-tour/theme.css' // optional

const help = createHelp({
  infoTopics: {
    export: { title: 'Export', summary: 'Downloads the table as CSV.' },
    region: { title: 'Region', summary: 'Click to sort by region.' },
  },
  tabs: [{ id: 'basics', title: 'Basics', content: [{ infoTopic: 'export' }, { infoTopic: 'region' }] }],
  tour: [{ infoTip: ['region', 'export'] }],
})

const detach = help.attach(document.body)
```

```html
<h2>Regions <span data-help-tip="region"></span></h2>
<button data-help-tour>Start tour</button>
<div data-help-page="basics"></div>
```

Call `createHelp` once, at import time if you like. It doesn't touch the DOM until `attach` or `openPanel`.

## Markers

Put these attributes in your markup. `attach` fills them now, and again whenever they appear later.

| Attribute | What it does |
|---|---|
| `data-help-tip="key"` | Adds the (i) button for the info topic with that key. Leave the element empty. |
| `data-help-page="tabId"` | Renders the Help page here, at that tab. Unknown or empty means the first tab. |
| `data-help-section="sectionId"` | Scrolls to that section on the page and highlights it. |
| `data-help-tour` | Any click on it starts the tour. |
| `<a data-help-link="key or tabId">` | A link inside Help page or panel copy, to an info topic's section or a tab. Not in the tip popover. |

Change `data-help-page` or `data-help-section` and the page updates itself.

## Routing

The library doesn't know your routes. You tell it two things:

```ts
const help = createHelp({
  ...config,
  helpUrl: (tab, section) => `/help/${tab}${section ? `#${section}` : ''}`,
})

help.attach(document.body, {
  navigate: (href, { replace }) => router.navigate(href, { replace }),
})
```

Then your Help route copies the URL onto the page element:

```ts
import { readHashSection } from '@innovate/help-tour'

page.dataset.helpPage = params.tab
page.dataset.helpSection = readHashSection(location.hash) ?? ''
```

**The loop:** the library calls `navigate` → your router changes the URL → your route sets the attributes → the page re-renders.

| Setup | "More in Help" | Tab clicks and Help links |
|---|---|---|
| `helpUrl` and `navigate` | Goes to the Help page (new history entry) | Change the URL (replace) |
| `helpUrl` only | A real link; the browser loads the page | Change the page in place, no URL change |
| No `helpUrl` | Opens the Help panel | Change the page in place |

The Help panel never routes, in any setup.

## API

Every config field fits in one comment-only file: `dist/config-reference.js` in the installed package.

### `createHelp(options)`

| Option | Type | Notes |
|---|---|---|
| `infoTopics` | `Record<string, InfoTopic>` | Required. Each key is also its tip's name: `data-help-tip="key"`. |
| `tabs` | `HelpTab[]` | The Help page's tabs, in order. |
| `tour` | `TourStepConfig[]` | The tour's steps, in order. |
| `helpUrl` | `(tab, section?) => string` | The URL of a Help tab and section. |
| `labels` | `Partial<HelpLabels>` | Button and screen-reader text: `more`, `back`, `next`, `done`, `close`, `tabs`. |

### What it returns

| Member | What it does |
|---|---|
| `attach(root?, { navigate? })` | Starts watching `root` (default `document.body`). Returns a function that stops it. |
| `openPanel(infoTopic?)` | Opens the Help panel at an info topic's section, or at the first tab. |
| `urlFor(infoTopic)` | The URL of an info topic's section. `undefined` without `helpUrl`, or for one on no tab. |
| `renderPage(element)` | Renders the Help page into an element right now. Usually `attach` does this. |
| `tour` | `start`, `next`, `back`, `stop`, `refresh`, `getState`, `subscribe`. |
| `infoTopics`, `infoTips` | The config's info topics, and a `Map` of key → the element its tip sits on. |

### An info topic

```ts
{
  title: 'Filters',
  summary: 'Narrow the table.',   // the popover text, and the lead of its Help section
  sectionId: 'filter-settings',   // optional element id; defaults to the key
  content: ['More detail…'],      // optional, shown on the Help page only
}
```

An info topic's section shows up on whichever tab lists `{ infoTopic: 'key' }`.
"More in Help" only appears for info topics that are on a tab.

### Content blocks

A tab's `content`, an info topic's `content`, a wrapper's `content` and an answer are lists of blocks:

| Block | Renders as |
|---|---|
| `'rich text'` | A paragraph |
| `{ infoTopic }` | That info topic's section. An unknown key renders nothing. |
| `{ title?, id?, className?, content }` | A section with no info topic behind it |
| `{ heading }` / `{ subheading }` | A heading that starts a group / a smaller heading |
| `{ list }` | A bullet list |
| `{ instructions: [{ title, body, tip? }] }` | Numbered how-to steps |
| `{ glossary: [[term, definition]] }` | A definition list |
| `{ callout }` | A callout box |
| `{ question, id?, answer }` | A question that opens to show its answer |
| `{ html }` | Raw HTML |

**All text is HTML, inserted as-is,** titles and labels included. It comes from your own config. Never put user input in it.
Keep links out of titles and questions, since they sit inside a button or `<summary>`.

### Types

Every config piece has an exported type (`InfoTopic`, `HelpTab`, `TourStepConfig`, …). In plain JS, use JSDoc: `/** @type {import('@innovate/help-tour').InfoTopic} */`.

### Tour steps

```ts
tour: [
  { infoTip: ['region', 'export'] },                                  // one step per tip on screen, in screen order
  { infoTip: 'filters', spotlight: '.toggle-panel', popover: 'below-spotlight' }, // wider spotlight, popover under it
  { card: { title: 'Nav', summary: 'Move between pages.', moreInHelp: 'overview' },
    spotlight: '.app-nav', pulse: '.app-nav > *' },                   // a step with no tip
  { infoTip: 'archive', offset: [0, -24] },                           // nudge the popover 24px up
]
```

| Field | Step | What it does |
|---|---|---|
| `infoTip` | Tip | The tip to open, or a list of tips |
| `card` | Card | `{ title, summary, moreInHelp? }`. `moreInHelp` is the info topic its "More in Help" link opens. |
| `spotlight` | Both | CSS selector for the lit area. On a tip: the nearest match from the tip outward, default its parent. On a card: required, the first match on the page. |
| `popover` | Tip | `'at-tip'` (default) or `'below-spotlight'`. A card's popover is always centered. |
| `pulse` | Card | CSS selector. Every match pulses while the card shows. |
| `offset` | Both | `[x, y]` nudge in px, after placement. Fixed pixels, so check narrow and wide screens. |

A step whose tip or area isn't visible is skipped. Esc, a click on the dimmed page, or "More in Help" ends the tour.

## Styling

`theme.css` is optional. It sits in `@layer help-tour`, so **any plain rule in your app wins**: no `!important`, no load order.

```css
/* Anywhere in your app's CSS */
:root {
  --help-tour-accent: #c8102e;      /* quick wins: colors, radius, dimming */
  --help-tour-radius: 0;
}

.help-tip-popover {                 /* any part, by class */
  font-family: 'Brand Sans', sans-serif;
  box-shadow: none;
}

#filter-settings {                  /* one info topic's Help section, by its section id */
  border-color: var(--help-tour-accent);
}
```

Find classes in devtools or the table below. The only inline styles are layout (popover position, overlay and spotlight size); their look goes through the variables.

### Variables

| Variable | Default |
|---|---|
| `--help-tour-accent` | `#1f5f8b` |
| `--help-tour-ink` / `--help-tour-muted` | `#1d2733` / `#5b6876` |
| `--help-tour-line` | `#d5dbe1` |
| `--help-tour-surface` / `--help-tour-ground` | `#fff` / `#f4f6f8` |
| `--help-tour-radius` | `8px` |
| `--help-tour-dim` | `rgb(0 0 0 / 55%)` |
| `--help-tip-width` / `--help-tip-font-size` | `320px` / `0.875rem` |
| `--help-tip-offset` | `2px`, the space before an (i) button |
| `--help-tour-z` | `1299`, the tour overlay's stacking order |

### Classes

| Part | Classes |
|---|---|
| Tips | `.help-tip`, `.help-tip-popover` |
| Inside the popover | `.title`, `.summary`, `.more` ("More in Help"), `.tour-nav`, `.count` |
| Help page and panel | `.help-page-tabs`, `.help-page-panel`, `.help-panel`, `.help-panel-close` |
| Content blocks | `.help-section`, `.help-heading`, `.help-instructions`, `.help-instruction`, `.help-glossary`, `.help-callout`, `.help-question` |
| Tour | `.help-tour-overlay`, `.help-tour-spotlight`, `.help-tour-pulse` |

## How it works

| File | Job |
|---|---|
| `core/help.ts` | `createHelp`. Wires everything: markers, popover and its placement, Help page, panel, routing. |
| `core/tour.ts` | The tour's state. Publish/subscribe, draws nothing. |
| `core/overlay.ts` | The dimmed overlay and the spotlight cutout. Mounts on the first tour start. |
| `core/content.ts` | Turns content blocks into DOM, and scrolls to a Help section. |

- **One MutationObserver** per `attach` fills new markers and follows `data-help-page` / `data-help-section` changes.
- **One shared popover** (Popover API) serves every tip and tour step, so two never overlap.
- **The tour checks visibility once, at start.**
- **Tips stop their own clicks and keys,** so a tip inside a sortable header doesn't sort it.

## Scripts

| Script | What it does |
|---|---|
| `npm run build` | Vite build, type files, copies `theme.css` and `config-reference.js`, then checks size. |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest, in jsdom |

The build fails if `dist/index.js` goes over 6 KB gzip (`scripts/check-size.mjs`).
