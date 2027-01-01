# Garde-robe

A personal wardrobe laid out like a clothing shop: add photos, filter, build outfits, see what is missing.

It is published as a private claude.ai artifact, which provides photo storage (`assets`), the synced database (`db`) and Claude (`sample`). Opened anywhere else, including GitHub Pages, it shows the sample pieces only and saves nothing.

- `app.js`: pages, filters, stylist, shopping list, and the lists of categories, styles and colours at the top
- `studio.js`: background removal, rotation, hanger removal, trimming and fabric smoothing, all in the browser
- `samples.js`: the illustrated sample pieces
- `style.css`: the four looks (Stone is the default) are the variable blocks at the top; Gallery's layout changes are at the end
- `vendor/`: the cut-out model and its runtime, see `NOTICE.md`

Never commit wardrobe photos here; they live only in the artifact.
