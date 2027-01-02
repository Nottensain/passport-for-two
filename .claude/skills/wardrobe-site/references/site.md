# The site

## Files

`index.html`, `style.css` (the one look, variables at the top), `app.js` (all pages; lists of categories, moods, styles, colours and cities at the top), `studio.js` (photo work), `samples.js` (illustrated sample pieces so the site is never empty), `vendor/` (cut-out model), `tools/` (recreation). Plain modules, no build.

## Look

Chosen from two references the owner liked, a soft warm shoe shop and a stark brand-first fashion retailer, and merged into one: warm off-white ground, white cards, tall sharp titles in Imbue (about 1.4 times the size a normal face would need, since it is narrow) over small Instrument Sans, lots of space, round buttons, pill filters, colour dots. Two or three switchable looks were tried and dropped; one confident look is better.

- Homepage asks for the look of the day and answers with one outfit. It is not a dashboard.
- Four menu items: Today, Wardrobe, Stylist, Shop. On a phone they are a bottom bar with Add in the middle.
- Everything works at 390 px wide, and touch targets are at least 44 px.

## Where it lives

A private claude.ai artifact, because it gives photo storage, a synced database, Claude and connectors without a server or keys. Elsewhere (GitHub Pages) the same files show samples and save nothing.

Capabilities it declares: `assets`, `db` (read: view, write: admin), `sample` with images, `mcp` for AccuWeather's current, hourly and daily tools, and `ui`. Read the current declaration before changing it.

To update the page: `get_artifact` for the live version, then `publish_files` with the changed files and that `base_version`. Files not named are kept. Item changes need no page update.

## Data

Collections `items`, `outfits`, `wishes`, and the document `settings/main`.

Item fields: `name`, `brand`, `size`, `material`, `notes`, `price`, `qty` (how many identical ones they own, missing means 1; one tile, never duplicates), `bought`, `category`, `type`, `colors` (names from the site's list), `hex`, `pattern`, `seasons`, `styles`, `warmth` 1 to 3, `place` (city; empty means home), `suit` (same text joins suit halves), `status`, `wears` (dates), `fav`, `rot`, `bright`, `tidy`, `created`.

Picture fields hold asset ids:
- `img`: the picture shown
- `saved`: a version the owner asked to keep
- `real`: their photo, straightened and relit
- `cut`: the first automatic cut-out
- `orig`: the photo as taken

To show another version, set `img` to that id. Read the document's version first and pass it as `ifVersion`.

Writes go through `save()` in `app.js`, one at a time per document. It replaces the whole item, and keeps unknown fields only because it starts from the loaded item, so never build an item from scratch when editing.

## Traps

- Escape all text from Claude, the database and the owner (`esc`), and drop piece ids Claude invents. Tests cover both.
- Don't redraw while someone is typing; `soft()` waits for blur.
- Storage rules refuse silently for viewers; `explain()` gives the message.
- New capability or connector names must be in the declaration, or calls fail with `not_in_manifest`.

Safari on iPhone ignores `height:100%` on an image inside a box sized by `aspect-ratio`, so tall garments spill over their names. Chrome hides this. Pin such images with `position:absolute;inset:0;padding:inherit`.

Hanken Grotesk everywhere came first; the owner asked for type that is "cooler but sophisticated". Keep Imbue to titles, tabs, the logo and big figures: below about 24px its thin strokes vanish.
