# Design

The references Ephe's interface is built from, and what was taken from each. When a decision is not here, flag it instead of falling back to a framework default.

## References

- **Cosmos** — <https://www.cosmos.so>. Specs below were read from its served CSS (December 2026), not from screenshots. Quiet, warm-grey chrome around the content; floating surfaces are made with a hairline and inset light rather than blur.
- **Are.na** — <https://www.are.na>. Looked at for an archival, square-cornered direction (index tabs under the page). Not adopted.
- **Art4** — <https://art4.app>. The paintings come from its catalogue, public domain works only.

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

## Time left

The date in the footer opens a panel with a painting of the hour, the day as a ruler hanging from it, and the time left.

- **Four paintings a day.** The painting changes with the hour, and says roughly how late it is before the number does.

  | From | Painting | What moves | Crop (left, top, width) |
  | --- | --- | --- | --- |
  | 5:00 | Monet, *Impression, Sunrise* | the sun's path on the water, the water, the two boats, and the mist; the sun holds still | 0.17, 0.255, 0.8 |
  | 10:00 | Monet, *The Poppy Field near Argenteuil* | the clouds, and gusts over the field | 0, 0.1, 1 |
  | 16:00 | Monet, *San Giorgio Maggiore at Dusk* | the water | 0, 0.03, 1 |
  | 19:00 to 5:00 | Van Gogh, *The Starry Night* | the sky along its strokes, the eleven stars and the moon each on its own beat, the cypresses; the hills hold still | 0, 0.03, 1 |

  Crops are fractions of the original, cut to 249:137, squeezed to 213×72 (three samples to a cell each way) and graded for local contrast and saturation: at 71×24 cells a painting's soft edges are lost otherwise. The poppy field is also graded cooler, as it read as early morning.
- **Vivid, and on the light side.** The four paintings are stronger in colour than the originals: at this size, and half covered by glyphs, colours as painted look grey. The ground behind the glyphs carries the brightness. After sunset it is at 60% of the painting's own light, up from 45%, while the glyphs stay as they were; lifting the glyphs as well bleached the stars and the orange of the moon, and at 70% the glyphs of the dusk sank into its yellow. The morning and the day are a touch lighter than they were first graded. Also tried: all four in the softer colours of the originals, with contrast in lightness alone (OKLab) and glyphs closer to their ground. They matched each other, but the panel turned dull.
- **A painting, not a terminal.** The painting's own colour stays behind the glyphs.
- **Shadows are shapes, not smears.** Behind the glyphs the painting shows at three samples to a cell, so a boat, its rower and its reflection keep their outlines; at one colour to a cell they were a blot. A glyph that straddles an outline takes the boat's colour on one side and the water's on the other. Dark ground is lifted less than pale ground, and shadows keep the painting's own green or blue, never black. Light on the water and in the mist is blended from cell to cell, and the sun's path is lit on its strokes only: lit cell by cell it left grey boxes and stripes. *Impression, Sunrise* has a grade of its own for this: thin dark strokes count for more as it is shrunk, and its contrast comes from a tone curve, as local contrast put a pale halo around the boats.
- **Light by day, dark after sunset.** By day the glyphs are ink on a pale ground, denser where the painting is darker. From dusk they glow on a dark ground, denser where it is brighter. On one dark ground for all four, the morning and the day both read as night. The ground follows the hour, not the app's theme.
- **Glyphs stay in their cells.** The picture moves under the grid, by what it is made of; nothing scrolls or bounces. What stands on something moving gets its own movement, in place of a share of its ground's: in *Impression, Sunrise* the strokes of the sun's path slide, break and join one by one, the boats ride the water whole while the front one's reflection breaks up in it, and only the mist changes the harbour. When one ripple ran through the lower half, the boats bent with the waves. About 20 frames a second, and only while the panel is open.
- **The night sky runs along its own strokes.** In *The Starry Night* the brushwork already shows which way everything goes, so the motion is taken from it: the current from the left rises into the great swirl, both swirls turn clockwise, and the bright band runs off over the hills. Paint slides along a stroke and never across it, which leaves the shapes alone, and light travels down it. The directions were measured on the full painting (where its brightness changes least) and are kept as a map of one pixel to a cell, `starry-night-strokes.webp`; on the small picture the strokes can no longer be read. Each star is one light with a place and a size, whose core brightens a moment before its rim, and the moon is steadier. The cypresses stand in front of the sky, so they lean from their foot in one piece. Before this, any bright cell in the upper 45% twinkled, strokes and moon included, the swirl was a disc turned about its centre, and the motion stopped at a straight line across the picture.
- **One margin.** Everything under the painting starts and ends 16px in: the first and last tick, the 00 and the 24, the time left and the time. The title on the painting starts there too. The ruler sets the width, 217px, and the panel is that and its two margins, 249px. Down the panel everything keeps to a 4px step: painting 136, ruler 28, a gap of 8, the time 24, and 12 below it, which looks like 16 under the figures. What is left of the day is at the left, and the time, which comes second, at the right. Before, the ticks were 28px in and the text 22px.
- **The ruler grows out of the painting.** Its ticks start at the painting's edge and carry on the colours along its foot, darkened on a light panel and lightened on a dark one so they hold against it. There is one every 20 minutes, in three lengths: 12px for the quarters of the day, which carry the labels, 8px for the hours and 4px between them, so the hours left can be counted. The hours gone are at 35%, the hours left in full. The edge is then the day itself and not only where a picture stops, and the panel needs no second ruler: 208px high, from 255px. The dots that marked when tasks were closed are gone: nothing said what they were, and Closed today lists them with their times. Also tried: an edge that crumbles cell by cell, drips, a reflection, waves, and one that crumbles only over the hours gone.
- **The time is there, but second.** It sits at the right of the time left, at 12px and muted against 16px in ink, on a 24-hour clock as the ruler counts. At the same size the two numbers read as a pair. Without it, why the painting changed had to be worked out from the hours left. Also tried: under the caret, where it crowds the hour labels, and before the time left, where the two numbers compete.
- **One arrival.** The colours are there as the panel opens, and over 900ms the ticks grow down from the edge and the glyphs come up in place, the strongest first: the stars before the sky, the sun before the mist. Meanwhile the caret crosses the ruler from 00 to now on `ease-out-quint`; the later it is, the further it goes. With reduced motion all of it is simply there, and still. A wipe from the left was tried first and dropped in review.
- **The title comes when it is asked for, and stands in the sky.** While the painting is pointed at or tapped, its title and painter show on one line at the top left, 11px, 16px in and 12px down. That is mostly sky in all four, so the moon, the boats and the walkers stay clear; only the tip of the bell tower and of the cypress and a star or two are under the words. The line would run over the sun of *Impression, Sunrise*, so there the painter steps past it and the sun stands between the two. This is the one place where words sit on media, and the terms are that the glyphs are blurred back into colour behind the words alone, with no edge to be seen, and that all of it leaves with the pointer. At first it was at the right of the painting's foot on a blurred band, which hid the boat and the walkers just as one looked at them. Also tried: in place of the hours under the ruler, where it was no longer part of the painting; the painter under the title, which took two lines for a few words; the title at the left and the painter at the right of the sky, over the moon; a band across the whole sky, which took the sun with it; a white label, which looked stuck on; and the title set in the painting's own grid, two cells to a letter (too loud).

Set aside: *Wheatfield under Thunderclouds* for the day (read as a night sky) and *Starry Night over the Rhône* for the night (too bright once drawn as glyphs).

Also tried in place of the paintings, each in the same card, and set aside for now: a dot for every minute, a line for every hour that lies flat once it is over, a sky with the sun or the moon standing over now, the light of a window crossing a wall, the caret as a sundial, and an hourglass with sand in the colours of its hours.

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
