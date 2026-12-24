# Design

The references Ephe's interface is built from, and what was taken from each. When a decision is not here, flag it instead of falling back to a framework default.

## References

- **Cosmos** — <https://www.cosmos.so>. Specs below were read from its served CSS (December 2026), not from screenshots. Quiet, warm-grey chrome around the content; floating surfaces are made with a hairline and inset light rather than blur.
- **Are.na** — <https://www.are.na>. Looked at for an archival, square-cornered direction (index tabs under the page). Not adopted.

## Taken from Cosmos

### Palette

| Role | Light | Dark | Cosmos token | Ephe token |
| --- | --- | --- | --- | --- |
| Ink | `#0d0d0d` | `neutral-50` | `gray-1000` | `ink` |
| Muted text | `#6e6a69` | `#aeabab` | `warm-gray-light-600` / `warm-gray-dark-400` | `ink-muted` / `night-muted` |
| Subtle text, numerals | `#9a9796` | `#918f8f` | `warm-gray-light-400` / `warm-gray-dark-600` | `ink-subtle` / `night-subtle` |
| Faint (inactive dots) | `#d0cdcd` | `#434242` | `gray-300` / dark `text-quaternary` | `ink-faint` / `night-faint` |
| Raised surface | `#f2f1f0` | white at 8% | `background-elevation` | `raised` |
| Raised surface, hover | `#e8e6e4` | white at 12% | `hover-secondary` | `raised-hover` |
| Light raised surface | `#fcfbfa` | `neutral-900` at 90% | `background-light-elevation` | `raised-light` |

The greys lean warm by about one unit of a/b in Lab: enough to feel like paper next to Tailwind's neutral, too little to read as beige.

### Depth

- Hairline: `0 0 0 0.5px rgba(13,13,13,0.12)`; dark `rgba(247,245,243,0.12)`. Cosmos's `border-primary` is ink at 12%.
- Resting card: `0 2px 12px rgba(0,0,0,0.02), 0 4px 16px rgba(0,0,0,0.08)` (`shadow-medium`, second layer softened from 0.1).
- Raised card: `0 4px 8px rgba(0,0,0,0.03), 0 6px 44px rgba(0,0,0,0.15)` (`shadow-large`, `shadow-dynamic-island`). A wide, faint blur lifts without darkening the edge.

### Shape, type and motion

- Radius: 3px for sheets and media (`radius-element`), fully round for controls. A small radius keeps a card reading as paper.
- Type: Cosmos's `cosmosOracle` is custom and unlicensed here, so UI text stays in Inter, which Ephe already loads, tracked at -0.02em as Cosmos tracks every UI size. Its numerals use `basisMono`, a commercial face; Ephe uses the system monospace (`font-mono`).
- Sizes: 12px for captions and labels, 10px for numerals.
- Enter: opacity from 0 and `blur(2px)` to clear in 200ms, ease-out (`animate-enter`). Movement eases with `cubic-bezier(0.22, 1, 0.36, 1)` (`ease-out-quint`).
- Previous and next: Cosmos makes each side of the media an invisible 80px strip; there is no arrow until you act. Words sit beside media as captions, never on it.

## Surfaces across the app

- **Two elevations, as tokens.** `shadow-raised` is the resting card's depth and `shadow-floating` the raised card's. Both are defined once in `src/globals.css`, include the hairline and swap their values in dark mode. Something that rests on the page (a dock card) is raised. Something that hovers over it is floating: the System menu, the date popover, the command menu, the history dialog, editor tooltips and a lifted card. Nothing else gets a shadow; flat controls such as the footer buttons and the side circles stay flat.
- **No borders on floating surfaces.** The hairline in the elevation draws the edge, so a 1px border on top of it would double it.
- **Floating surfaces fill with `bg-surface`**: white, or `neutral-900` in dark mode, which is lighter than the `#0d1117` page so the surface reads as raised rather than as a hole. Panels that open from the footer share `footerPanelClassName` (95% opaque with a backdrop blur); dialogs are opaque.
- **One scrim and one divider.** `bg-scrim` (black at 20%, 50% in dark mode, no blur) dims the page behind a dialog. `divider` (`neutral-200` at 60%, white at 10% in dark mode) separates rows and sections inside a panel.
- **Radii.** Floating panels take 12px. Rows inside them are concentric: 12px minus the 8px padding gives 4px. Small tooltips take 6px, sheets 3px, and controls are fully round.
- **One grey family per mode.** Tailwind's neutral, plus the warm greys where this file names them; no zinc or gray.
- **Selection follows the pointer.** In lists that keep a keyboard selection (the command menu), the pointer moves the selection rather than adding a second hover fill.
- **Entrances.** Panels rise 6px from 98% scale in about 200ms on `ease-out-expo`, `cubic-bezier(0.16, 1, 0.3, 1)`, as the System menu does.

## History dialog

- **Closed tasks are grouped by day**, each day under a heading that sticks, with the time at the start of the row and the section at its end. The day is what one looks for, so it is not repeated on each row.
- **Deleting stays quiet.** A row's × appears when the row is pointed at or focused, and always on touch. Delete All sits in the footer, away from the rows, muted until pointed at.
- **Undo for one, a question for all.** One task goes at once and the footer offers Undo. It is not in a toast, because a click outside the dialog closes the dialog. Clearing everything still asks first.
- **Close is an × beside the tabs**, not a button at the bottom.
- **On a narrow screen** the section goes under its task, and the list of snapshots goes above the preview.

## Multi-document dock and side navigation

- **Cards are sheets.** 96×120, 3px radius, and `shadow-raised`; the card under the pointer takes `shadow-floating`. A small radius and a hairline read as paper, not as app tiles.
- **Titles are captions.** Number and title sit under the card, not on a strip across it, so the miniature stays a picture of the page.
- **The open page is marked by its caption**, in ink at medium weight, never by a border. A dark border was too loud (PR #136 review), and the dots already mark the page.
- **The hand fades in.** Cards come from just above the dots, a little smaller and out of focus, using the Cosmos enter. It settles rather than flies.
- **The dots' pill stays flat.** While the hand is open it takes the same fill as a hovered footer button, with no hairline, inset light or shadow. The cards are what floats, and a framed pill read as one button when each dot is its own target.
- **The fan is flat and low.** 80px apart, 2.5° per step, a 3px arc per step², and the hovered card lifts 12px at 1.03.
- **Side navigation is a flat raised circle.** 40px, raised fill, ink chevron, no border or shadow. The destination's number and title sit under it as a muted caption, in place of a tooltip box. Only the circle is clickable: the margin beside the page is still the editor's.
- **Scope of the warm greys.** They are used by the dock and the side navigation only; the rest of the app still uses Tailwind's neutral. Agree on it before extending them.

Explored and set aside: a dark capsule that grows into a strip of thumbnails, and index tabs hanging under the page edge.
