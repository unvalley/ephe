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
- Glass, for a floating pill: `inset 0 1px 1.5px rgba(255,255,255,0.7), inset 0 -1px 1.5px rgba(0,0,0,0.03)` plus `0 1px 8px rgba(0,0,0,0.05)` (`inset-shadow-glass`, `shadow-small`). Light catches the top edge, so the surface reads as an object without a border.
- Resting card: `0 2px 12px rgba(0,0,0,0.02), 0 4px 16px rgba(0,0,0,0.08)` (`shadow-medium`, second layer softened from 0.1).
- Raised card: `0 4px 8px rgba(0,0,0,0.03), 0 6px 44px rgba(0,0,0,0.15)` (`shadow-large`, `shadow-dynamic-island`). A wide, faint blur lifts without darkening the edge.

### Shape, type and motion

- Radius: 3px for sheets and media (`radius-element`), fully round for controls. A small radius keeps a card reading as paper.
- Type: Cosmos's `cosmosOracle` is custom and unlicensed here, so UI text stays in Inter, which Ephe already loads, tracked at -0.02em as Cosmos tracks every UI size. Its numerals use `basisMono`, a commercial face; Ephe uses the system monospace (`font-mono`).
- Sizes: 12px for captions and labels, 10px for numerals.
- Enter: opacity from 0 and `blur(2px)` to clear in 200ms, ease-out (`animate-enter`). Movement eases with `cubic-bezier(0.22, 1, 0.36, 1)` (`ease-out-quint`).
- Previous and next: Cosmos makes each side of the media an invisible 80px strip; there is no arrow until you act. Words sit beside media as captions, never on it.

## Multi-document dock and side navigation

- **Cards are sheets.** 96×120, 3px radius, hairline and the resting shadow; the card under the pointer takes the raised shadow. A small radius and a hairline read as paper, not as app tiles.
- **Titles are captions.** Number and title sit under the card, not on a strip across it, so the miniature stays a picture of the page.
- **The open page is marked by its caption**, in ink at medium weight, never by a border. A dark border was too loud (PR #136 review), and the dots already mark the page.
- **The hand fades in.** Cards come from just above the dots, a little smaller and out of focus, using the Cosmos enter. It settles rather than flies.
- **The dots' pill becomes glass only while the hand is open**: light raised surface, hairline, inset light. At rest it is the same quiet box as the rest of the footer.
- **The fan is flat and low.** 80px apart, 2.5° per step, a 3px arc per step², and the hovered card lifts 12px at 1.03.
- **Side navigation is a flat raised circle.** 40px, raised fill, ink chevron, no border or shadow. The destination's number and title sit under it as a muted caption, in place of a tooltip box. Only the circle is clickable: the margin beside the page is still the editor's.
- **Scope of the warm greys.** They are used by the dock and the side navigation only; the rest of the app still uses Tailwind's neutral. Agree on it before extending them.

Explored and set aside: a dark capsule that grows into a strip of thumbnails, and index tabs hanging under the page edge.
