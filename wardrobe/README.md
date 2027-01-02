# Garde-robe

A personal wardrobe laid out like a clothing shop: add photos, filter, build outfits, see what is missing.

It is published as a private claude.ai artifact, which provides photo storage (`assets`), the synced database (`db`) and Claude (`sample`). Opened anywhere else, including GitHub Pages, it shows the sample pieces only and saves nothing.

- `app.js`: the mood-led homepage, other pages, filters, stylist, shopping list, and the lists of categories, moods, styles and colours at the top
- Cities: each piece has a `place`; outfits use only the city the owner is in, and the packing page compares two cities. The list is `PLACES` in `app.js`, home first
- Weather: read through the owner's AccuWeather connector (`mcp`); without it, the feel is chosen by hand
- `studio.js`: background removal, rotation, hanger removal, trimming and fabric smoothing, all in the browser
- `samples.js`: the illustrated sample pieces
- `style.css`: the one look; colours and type are the variables at the top
- `vendor/`: the cut-out model and its runtime, see `NOTICE.md`

Never commit wardrobe photos here; they live only in the artifact.

## Shop-style pictures

Trousers are shown as recreations that must match the real pair. Three steps, each `python3 tools/<step>.py <name>`:

1. `straighten.py` brings the legs of a flat-laid photo together and saves the pair's measured widths (`store/<name>-w.npz`).
2. `relight.py` evens the light and turns creases down. This is the real-photo version, kept as the item's `real` picture and used to check step 3.
3. `press.py` draws the pressed pair from those widths, with cloth from a close-up (`re/<name>-label.png`), colour read against the white label, and pocket, tab, button, pleat and loop positions measured in cm.

Compare 2 and 3 side by side before using a picture. Photos are never committed. On an item, `img` is the picture shown, `real` step 2, `cut` the first cut-out, `orig` the photo.
