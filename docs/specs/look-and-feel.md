# Spec: look and feel

Part of the spec. `docs/spec.md` is the summary and the index: read it first.

## Light and dark mode

- **THEME-1** The menu under the person's initials (MENU-1), so on every screen, holds the theme: Light, Dark or System. The whole app changes at once, without a reload, and nothing else on the screen changes: the address, any open form and any search stay as they were. The choice works with the keyboard like any other.
- **THEME-2** A browser with no saved choice starts on System. After that the app opens with the choice last made, after a refresh and after a restart, and it is in the right mode from the first thing it shows, the sign-in screen included, without showing the other mode first. The choice is kept in the browser's local storage, not in the database: `npm run seed` doesn't reset it, and another browser starts on System. A choice of light or dark made with the earlier sidebar button is kept. When the browser blocks local storage, a choice still holds until the page is closed or refreshed: the tick stays on it, and a change of the device's setting leaves it alone.
- **THEME-3** Everything follows the mode: every screen, the sign-in screen, the sidebar, the top bar, the menu, the search results, tables, forms, dialogs, messages, tags, a card while it is dragged, and the charts with their axes, legends and tooltips.
- **THEME-4** In dark mode, text is at least 4.5:1 against its background. Bold text at 14 px or more may be 3:1.
- **THEME-5** System follows the device's own light or dark setting. When that setting changes while the app is open, the app changes with it, without a reload.

## Look and feel

All of this follows the brand skill, which wins over anything here.

### Type

| Use | Font |
|---|---|
| Headings, labels, body | Instrument Sans |
| The tagline under the Accountable name; empty-state lines | Instrument Serif |
| Money, percentages, dates, counts | JetBrains Mono, with tabular figures so columns line up |

The fonts are installed as npm packages and served by the app (GEN-3), not loaded from Google.

### Color

There is a light mode and a dark mode. Dark mode is green: a dark green page, with the sidebar, panels and dialogs in different shades of green. The brand colors mean the same in both modes.

| Token | Light | Dark | Use |
|---|---|---|---|
| Page | `#F0F4F5` | `#061F17` | Page background |
| Panel | `#FFFFFF` | `#0C2E22` | Panels and cards |
| Raised | `#FFFFFF` | `#143D2E` | Dialogs, inputs, secondary buttons |
| Message | `#073B4C` | `#1D5441` | Messages and chart tooltips, with white text |
| Sidebar | `#073B4C` | `#03140E` | Sidebar background |
| Ink | `#073B4C` | `#CDD8DB` | Text |
| Ink soft | `#52727D` | `#8FB5A5` | Secondary text, axis labels |
| Line | `#DDE5E7` | `#24503F` | Row dividers inside a panel |
| Border | `#CDD8DB` | `#3F7460` | Outlines of inputs and secondary buttons |
| Sea Green | `#06D6A0` | `#06D6A0` | Primary buttons (Midnight text), Won, success |
| Marigold | `#FFC145` | `#FFC145` | Second series, Qualified |
| Coral | `#F78C6B` | `#F78C6B` | Third series, Proposal |
| Cerulean | `#118AB2` | `#118AB2` | New, information; links use its text version, underlined |
| Raspberry | `#EF476F` | `#EF476F` | Late, overdue, Lost, Delete |

Each brand color has a text version for small text, tags and links, because the color itself is too bright or too dim to read at that size:

| Color | Text version in light mode | Text version in dark mode |
|---|---|---|
| Sea Green | `#047A5C` | `#06D6A0` |
| Marigold | `#8A5A00` | `#FFC145` |
| Coral | `#B5482A` | `#F78C6B` |
| Cerulean | `#0E7396` | `#5CC4E6` |
| Raspberry | `#C72C52` | `#FF8FA8` |

The light versions are each about 5:1 against white. The dark versions are each at least 5:1 against Page, Panel and Raised. A tag's background is a pale tint of its color in light mode and a deep tint of it in dark mode. In dark mode the text version is at least 4.5:1 against that tint (THEME-4).

Stage colors, used on column headings, probability bars, stage tags and the funnel:

| Stage | Color |
|---|---|
| New | Cerulean |
| Qualified | Marigold |
| Proposal | Coral |
| Negotiation | Slate, a tint of Midnight: `#4F7482` in light mode, `#8FB0BC` in dark mode |
| Won | Sea Green |
| Lost | Raspberry |

A stage is never shown by color alone: its name is always there too.

Chart series follow the brand's order: Sea Green first, Marigold second, Coral third. On the won-and-lost bar chart, won is Sea Green and lost is Raspberry.

### Shape and layout

- Panels and cards are the Panel color (white in light mode), with 12 px rounded corners and no outline. In light mode they have a faint shadow. In dark mode they have none: a panel stands out by being a lighter green than the page, and a dialog by being lighter again. No panel has a border on one edge, and there is no line across the top of the page.
- Flat fills. The one allowed gradient is a soft fade under the revenue line.
- The sidebar is Midnight in light mode and the darkest green in dark mode, with Sea Mist text in both; the current section is marked with a Sea Green pill behind its label, in Midnight text.
- Spacing is in steps of 4 px; panels have 24 px of padding and 24 px between them.
- Buttons: primary is Sea Green with Midnight text; secondary is the Raised color with Ink text (white with Midnight in light mode); Delete is Raspberry with white text, in bold at 14 px or more.
- Every control shows a visible focus ring when reached by keyboard: 2 px, Cerulean in light mode and its lighter text version in dark mode.
- Movement is short (150 ms) and is switched off when the computer asks for reduced motion.

### Words

Plain business English. Buttons say what they do: "Add deal", "Log activity", "Delete". No exclamation marks, no jargon. Empty states are one line, such as "No deals yet."
