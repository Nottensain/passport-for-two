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

`tools/press.py <name>` redraws a pair of trousers as pressed and front-on. Its settings per pair (colour, weave, width, pocket, tab, button, pleats) are read off the real photo by eye; plain cloth takes its weave from `store/<name>-up.png`, the upright photo, which is never committed. The item's `img` then points at the new picture, `cut` keeps the earlier cut-out and `orig` the photo.
