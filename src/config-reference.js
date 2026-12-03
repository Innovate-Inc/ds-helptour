/*
 * =============================================================================
 * @innovate/help-tour: config reference
 * =============================================================================
 *
 * Every field createHelp() takes. No data here; fill in your own config.
 * `?` marks an optional field.
 *
 *   rich text    text that can hold inline HTML, like <strong> or <em>
 *   key          an infoTopics key. The same string goes in data-help-tip="key".
 *
 *
 * infoTopics: { [key]: InfoTopic }                 what each (i) tip opens
 *
 *   InfoTopic
 *     title          rich text                     popover and Help section heading
 *     summary        rich text                     popover text; first line of the Help section
 *     sectionId?     string                        Help section element id (default: the key)
 *     content?       Block[]                       Help section only
 *
 *
 * tabs?: Tab[]                                     the Help page or panel, in order
 *
 *   Tab
 *     id             string                        data-help-page value, and the tab in helpUrl
 *     title          rich text                     tab button and heading
 *     content        Block[]
 *
 *   Block
 *     'rich text'                                  a plain string is a paragraph
 *     { infoTopic: key }                           that info topic's section
 *     { title?, id?, className?, content }         a section with no info topic
 *     { heading } / { subheading }                 headings
 *     { list: rich text[] }                        bullet list
 *     { instructions: [{ title, body, tip? }] }    numbered steps
 *     { glossary: [[term, definition]] }           definition list
 *     { callout }                                  callout box
 *     { question, id?, answer: Block[] }           opens to show its answer; id makes it linkable
 *     { html }                                     any markup, as-is (a table, a div)
 *
 *   Links: <a data-help-link="key or tab id"> works in Help page and panel text,
 *   not in the tip popover. Keep links out of titles and questions.
 *
 *
 * tour?: Step[]                                    in order; a step not visible at start is skipped
 *
 *   Tip step
 *     infoTip        key | key[]                   a list makes one step per tip, in screen order
 *     spotlight?     selector                      lit area: nearest match up from the tip (default: its parent)
 *     popover?       'at-tip' | 'below-spotlight'  default: 'at-tip'
 *     offset?        [x, y]                        px nudge; check narrow and wide screens
 *
 *   Card step
 *     card           { title, summary, moreInHelp? }
 *                                                  moreInHelp: the key whose section "More in Help" opens
 *     spotlight      selector                      lit area: the first match; the card centers on it
 *     pulse?         selector                      every match pulses while the card shows
 *     offset?        [x, y]                        px nudge
 *
 *
 * labels?: { more, back, next, done, close, tabs }
 *     defaults       'More in Help →', 'Back', 'Next', 'Done', 'Close', 'Help tabs'
 *     close and tabs are screen-reader text, so plain text. The rest are rich text.
 *
 *
 * helpUrl?: (tab, section?) => string              a function, not data. See "Routing" in the README.
 *
 * All text is inserted as-is: never put user input in it.
 * Styles: your own CSS beats theme.css. See "Styling" in the README.
 */
