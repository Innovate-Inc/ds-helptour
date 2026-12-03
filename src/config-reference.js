// @ts-check
/** @import { HelpOptions } from './index.js' */

/*
 * ==============================================================================
 * @innovate/help-tour                                         Config Reference
 * ==============================================================================
 *
 * Part I    Schema      Every key that createHelp() accepts.
 * Part II   Example     A complete config, ready to pass to createHelp().
 *
 *
 * TERMS
 *
 * info topic        One entry in infoTopics. On the page it is an (i) button.
 * tooltip           What the (i) opens: the topic's title and tip.
 * Help              The full help, in tabs. It shows on your Help page, or in a
 *                   built-in panel when helpUrl is not set.
 * tour              A walk through the page, one popover per step.
 * spotlight         The area a tour step lights up. The rest of the page dims.
 * card              A tour step with its own text instead of an info topic.
 *
 *
 * NOTATION
 *
 * ?                 Optional.
 * key               A key of infoTopics.
 * html              A string inserted as HTML. Use trusted content only.
 * selector          A CSS selector.
 */



/*
 * ==============================================================================
 * PART I  -  SCHEMA
 * ==============================================================================
 *
 * createHelp({
 *   infoTopics:   { [key]: InfoTopic }   required
 *   tabs?:        HelpTab[]
 *   tour?:        TourStep[]
 *   helpUrl?:     (tab, section?) => string
 *   labels?:      Labels
 * }).attach()
 *
 * Each key has a section below. Markup comes last.
 *
 *
 * - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -
 * 1. infoTopics - required
 *
 *     {
 *       [key]: {
 *         title:            html          Tooltip heading. Also the Help section heading.
 *         tip:              html          Tooltip body. Never shown in Help.
 *         helpSectionId?:   string        Id of the Help section, used in its URL.
 *                                         Default: key.
 *         helpContent?:     Block[]       Body of the Help section. Without it, the
 *                                         section is only its title.
 *       }
 *     }
 *
 *     A topic has a Help section only where a tab lists { infoTopic: key }.
 *     Only then does its tooltip show "More in Help".
 *
 *
 * - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -
 * 2. tabs
 *
 *     [
 *       {
 *         id:               string        Matches data-help-page and helpUrl's tab.
 *         title:            html          Tab button, and the heading of the tab.
 *         content:          Block[]       Body of the tab.
 *       }
 *     ]
 *
 *     An unknown or empty tab id shows the first tab.
 *
 *
 *     Blocks
 *
 *     html                                       A paragraph.
 *
 *     { infoTopic: key }                         The topic's Help section: its title,
 *                                                then its helpContent.
 *
 *     { content: Block[],                        A section that groups blocks.
 *       title?: html, id? }                      id makes it a link target.
 *
 *     { heading: html }                          A heading.
 *
 *     { subheading: html }                       A smaller heading.
 *
 *     { list: html[] }                           A bulleted list.
 *
 *     { instructions: [                          Numbered steps. tip is a note under
 *         { title: html, body: html, tip?: html }       its step.
 *       ] }
 *
 *     { glossary: [[term, definition]] }         Terms and their meanings, both html.
 *
 *     { callout: html }                          A note set apart from the text.
 *
 *     { question: html, answer: Block[], id? }   A question that opens to its answer.
 *                                                It also opens when linked to.
 *
 *     { html: string }                           Raw HTML, not wrapped in a paragraph.
 *
 *     Put { infoTopic } at the top of a tab or in a section. Anywhere else it
 *     still shows, but "More in Help" can't find it.
 *
 *
 * - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -
 * 3. tour
 *
 *     One entry is one step, in order. A step whose element is missing or hidden
 *     is skipped.
 *
 *
 *     Info topic step
 *
 *     {
 *       infoTopic:          key                  Shows the topic's tooltip.
 *       spotlightSelector?: selector             Lights the closest match around the
 *                                                (i). Default: the (i)'s parent.
 *       popoverLocation?:   'at-tip'             Popover under the (i). Default.
 *                           'below-spotlight'    Popover under the spotlight.
 *       pulseSelector?:     selector             Every match pulses during the step.
 *       offset?:            [x, y]               Moves the popover, in px.
 *     }
 *
 *
 *     Card step
 *
 *     {
 *       card: {
 *         title:            html                 Popover heading.
 *         summary:          html                 Popover body.
 *         moreInHelp?:      key | tab id         Adds a "More in Help" link.
 *       }
 *       spotlightSelector:  selector             Lights the first match on the page.
 *                                                The popover sits at its center.
 *       pulseSelector?:     selector             As above.
 *       offset?:            [x, y]               As above.
 *     }
 *
 *
 * - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -
 * 4. helpUrl
 *
 *     (tab: string, section?: string) => string
 *
 *     Builds a URL to your Help page. section is a topic's helpSectionId; it is
 *     left out for a whole tab.
 *
 *     Set          "More in Help" links to your Help page.
 *     Not set      "More in Help" opens the built-in Help panel.
 *
 *
 * - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -
 * 5. labels                                                   Default
 *
 *     {
 *       more?:     html      "More in Help" link.             'More in Help →'
 *       back?:     html      Tour Back button.                'Back'
 *       next?:     html      Tour Next button.                'Next'
 *       done?:     html      Next, on the last step.          'Done'
 *       close?:    string    Help panel close button.         'Close'
 *       tabs?:     string    Help tab list.                   'Help tabs'
 *     }
 *
 *     close and tabs are read by screen readers only.
 *
 *
 * - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -
 * 6. Markup
 *
 *     <span data-info-topic="key"></span>
 *         Gets the (i) button, if infoTopics has the key. Leave it empty.
 *
 *     <div data-help-page="tab id" data-help-section="id"></div>
 *         Your Help page. Leave it empty. Both values are optional; change them
 *         to switch tab, or to scroll to and highlight a section.
 *
 *     <button data-help-tour>
 *         Starts the tour when clicked.
 *
 *     <a data-help-link="key | tab id">
 *         A link inside Help content. Works only in Help.
 *
 *     attach() also finds markup added later.
 */



/*
 * ==============================================================================
 * PART II  -  EXAMPLE
 * ==============================================================================
 *
 * A profile form, with a Help page at /help/<tab>. It pairs with this markup:
 *
 * <form class="profile">
 *   <div class="field">First name <span data-info-topic="firstName"></span> <input></div>
 *   <div class="field">Email <span data-info-topic="email"></span> <input id="email"></div>
 *   <div class="actions"><button>Save</button><span data-info-topic="save"></span></div>
 * </form>
 * <button data-help-tour>Take the tour</button>
 *
 * The Help page:
 *
 * <main data-help-page="profile"></main>
 */

/** @type {HelpOptions['infoTopics']} */
const infoTopics = {
  firstName: {
    title: 'First name',
    tip: 'The name we greet you by.',
    helpSectionId: 'first-name',
    helpContent: [
      'It shows at the top of every page.',
      { list: ['Example: <b>Alice</b>', 'Up to 50 characters.'] },
    ],
  },

  email: {
    title: 'Email',
    tip: 'Where we send messages.',
    helpContent: [
      {
        glossary: [
          ['Verified', 'You clicked the link we sent.'],
          ['Unverified', 'You have not clicked it yet.'],
        ],
      },
    ],
  },

  save: {
    title: 'Save',
    tip: 'Saves your changes.',
  },
}

/** @type {HelpOptions['tabs']} */
const tabs = [
  {
    id: 'profile',
    title: 'Profile',
    content: [
      'Your name and email.',
      { infoTopic: 'firstName' },
      { infoTopic: 'email' },
      {
        title: 'Changing your email',
        id: 'change-email',
        content: [
          {
            instructions: [
              { title: 'Edit', body: 'Type the new address.' },
              {
                title: 'Save',
                body: 'Choose <b>Save</b>.',
                tip: 'We send a link to the new address.',
              },
            ],
          },
          { callout: 'Your old address works until you click the link.' },
        ],
      },
    ],
  },

  {
    id: 'faq',
    title: 'FAQ',
    content: [
      { heading: 'Common questions' },
      {
        question: 'Can I use a nickname?',
        id: 'nickname',
        answer: ['Yes. Put it in <a data-help-link="firstName">First name</a>.'],
      },
      { subheading: 'Still stuck?' },
      { html: '<p>Email <a href="mailto:help@example.com">help@example.com</a>.</p>' },
    ],
  },
]

/** @type {HelpOptions['tour']} */
const tour = [
  // Step 1: firstName, no options. Lights the (i)'s parent field; popover at the (i).
  { infoTopic: 'firstName' },

  // Step 2: email. Lights the whole form, popover below it, and pulses the email input.
  {
    infoTopic: 'email',
    spotlightSelector: '.profile',
    popoverLocation: 'below-spotlight',
    pulseSelector: '#email',
  },

  // Step 3: save. Popover 8px lower than usual.
  { infoTopic: 'save', offset: [0, 8] },

  // Step 4: a card at the center of the form, linking to the Profile tab.
  {
    card: { title: 'All done', summary: 'That is the whole form.', moreInHelp: 'profile' },
    spotlightSelector: '.profile',
  },
]

/** @type {HelpOptions['helpUrl']} */
const helpUrl = (tab, section) => `/help/${tab}${section ? `#${section}` : ''}`

/** @type {HelpOptions['labels']} */
const labels = { more: 'Read more in Help', done: 'Finish' }

/** @type {HelpOptions} */
export const helpConfig = { infoTopics, tabs, tour, helpUrl, labels }
