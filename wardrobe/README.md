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

The pictures must stay the real garment. `tools/straighten.py <name>` brings the legs of a flat-laid pair together, keeping its own widths and lengths; `tools/relight.py <name> [0-1]` then evens the light and turns the creases down (lower = smoother). Outline, corner and seam points are marked per photo by hand. They read `store/<name>-up.png`, the upright photo, which is never committed. An item's `img` is the finished picture, `cut` the earlier cut-out, `orig` the photo.

`tools/press.py` redraws trousers from scratch. It was tried and rejected: the result did not look like the real pair.
