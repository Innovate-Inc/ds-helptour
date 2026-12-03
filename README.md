# @innovate/help-tour

Tooltips, a Help page and a guided tour, all from one config. No framework needed, and under 6 KB gzip.

- **Tooltips.** An (i) button next to any element. It opens a short tip.
- **Help.** The same topics with more room, in tabs. It shows on your own Help page, or in a built-in panel.
- **Tour.** Walks through the page, one tooltip per step, with a spotlight.

In code, each tooltip is an **info topic**: one entry in `infoTopics`, placed on the page with `data-info-topic`. Its Help section and tour step use the same key.

Every config key is described in [`config-reference.js`](src/config-reference.js).

## Install

```sh
npm install github:Innovate-Inc/ds-helptour#<tag>
```

Use the latest tag from the repo.

## Quick start

```js
import { createHelp } from '@innovate/help-tour'
import '@innovate/help-tour/theme.css'

const help = createHelp({
  infoTopics: {
    firstName: { title: 'First name', tip: 'The name we greet you by.' },
  },
})

help.attach()
```

```html
<label>First name <span data-info-topic="firstName"></span></label>
```

`attach()` wires up every marker on the page, including ones added later. Call the function it returns to undo it.

## Markup

| Marker | What it does |
|---|---|
| `<span data-info-topic="key"></span>` | Gets the (i) button for that `infoTopics` key. Leave it empty. |
| `<div data-help-page="tab" data-help-section="id"></div>` | Your Help page. Leave it empty. |
| `<button data-help-tour>` | Starts the tour. |
| `<a data-help-link="key or tab">` | A link inside Help content, to an info topic or a tab. |

## Help page or Help panel

**No Help page.** Leave out `helpUrl`. "More in Help" opens the built-in panel. `help.openPanel()` opens it from your own button.

**A Help page on its own route.** Give `helpUrl`, and pass your router's navigate to `attach()` so "More in Help" doesn't reload the page:

```js
const help = createHelp({
  ...config,
  helpUrl: (tab, section) => `/help/${tab}${section ? `#${section}` : ''}`,
})

help.attach(document.body, {
  navigate: (href, { replace }) => router.navigate(href, { replace }),
})
```

On that route, render one empty element with the tab and section from the URL. The library fills it:

```jsx
import { readHashSection } from '@innovate/help-tour'

<div data-help-page={tab} data-help-section={readHashSection(location.hash) ?? ''} />
```

## Styling

`theme.css` sits in `@layer help-tour`, so any plain app CSS wins over it. Change the variables, or style the `.help-*` classes directly.

| Variable | Sets |
|---|---|
| `--help-tour-accent` | Links, titles, the active tab, the pulse |
| `--help-tour-ink`, `--help-tour-muted` | Text colors |
| `--help-tour-surface`, `--help-tour-ground`, `--help-tour-line` | Backgrounds and borders |
| `--help-tour-dim` | The tour and Help panel backdrops |
| `--help-tour-radius` | Spotlight corners |
| `--help-tour-z` | The tour's z-index |
| `--help-tip-width`, `--help-tip-font-size` | The tooltip |
| `--help-tip-offset` | Space before the (i) |

To change the pulse, override `.help-tour-pulse`. To style one Help section, use its id.

## How it works

- The app owns the markers and their attributes. The library only fills them, so it works the same in any framework.
- All config text is inserted as HTML. Use trusted content only.
- The tour matches its steps to the page when it starts. A step whose element is missing or hidden is skipped.

## Scripts

| Script | Does |
|---|---|
| `npm run build` | Builds `dist/`, copies the theme and reference, and fails over 6 KB gzip |
| `npm run typecheck` | Type-checks the source |
| `npm test` | Runs the tests |
