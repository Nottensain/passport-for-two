---
name: wardrobe-site
description: Build, extend and run a personal wardrobe website (Garde-robe), a digital closet that looks like a high-end online clothing shop. Covers the whole process, from interviewing the owner and designing the site to turning phone photos of clothes into clean shop-style pictures, rebuilding creased garments as photoreal 3D studio pictures, outfits by mood and live weather, one wardrobe per city, packing, and spotting missing pieces. Use this skill whenever someone adds or photographs clothes, wants a garment picture cleaned up, de-creased or made to look like the store's, asks for outfit, packing or styling features, or mentions Garde-robe, "my wardrobe site", a digital closet, closet organiser or outfit planner, even if they only send a photo of some trousers with no words.
---

# Personal wardrobe site

A private site where someone photographs their clothes and sees them as a shop would show them, then gets dressed, packs and plans from them. It was built by a long back-and-forth with one owner. The value here is as much in what the owner rejected as in the code, so read this page before changing anything.

## Start here

1. **Find the code.** `wardrobe/` in the repository if it is there, otherwise `assets/site/` in this skill (copy it out, then run `scripts/fetch-vendor.sh <copy>` for the 19 MB cut-out model).
2. **Find the live site.** It is a private claude.ai artifact titled "Garde-robe": look with `list_artifacts`. Its saved items are the truth about what the owner has; code and samples are not.
3. **Read what you know of the owner.** `references/owner.md` if this copy has it, and memory notes. Don't ask again for what is there.
4. **Pick the job** and read only that reference:

| Job | Read |
| --- | --- |
| New photos of clothes arrived, or how to take them | `references/photos.md` |
| A picture is creased, or should look like the store's | `references/recreate.md` |
| Change pages, data, look or publishing | `references/site.md` |
| Outfits, moods, suits, weather, packing, what is missing; or starting for a new owner | `references/styling.md` |

## What the owner taught us

- **Their real piece, looking new.** Creased photos were rejected, and so was a tidy but generic drawing ("these are not the real look of the pants"). A picture passes only if it is crease-free *and* recognisably their own piece. Put it beside the real photo before showing it.
- **AI names types, the owner picks items.** Say "brown belt" or "loafers", never a brand, product or price. They want their taste unbiased.
- **Inspiration is not inventory.** Saved looks show where they want to go. Never list those pieces as owned.
- **Fashion words, not labels.** "Off-duty", "Modern tailoring", "Downtown", rather than "home day" or "office day". Offer a free text box beside the presets, because real days don't fit presets.
- **Ask in rounds of specific questions.** "Give me your expert opinion" means decide; "ask me specific questions" means three or four concrete choices at a time, then build.
- **Details at upload.** Ask brand, size, price, date and notes as each piece goes in, because nobody returns to fill them in.
- **Keep every version.** Each improvement may be a step back in their eyes. Nothing is overwritten (see the picture fields in `references/site.md`).

## Working loop

1. Make the change in `wardrobe/`, small and in plain HTML, CSS and JavaScript. There is no build step.
2. Run `scripts/tests/run.sh /abs/path/wardrobe`: 97 checks in about 40 seconds, using stand-in photos. One 404 line per part is the missing favicon. Look at the screenshots it names, on desktop and phone.
3. For a picture job, look at the result at full size and side by side with the original.
4. Update the live site, then tell the owner what changed, what you invented or estimated, and what you did not check.
5. Commit code. Never commit photos of clothes, inspiration images, sizes, the artifact's id or anything personal: the repository may be public.
6. Add what you learned to this skill.

## Be straight about pictures

A rebuilt picture is a recreation, so say so. Say which parts come from their photos (shape, colour, weave, details) and which are invented (folds, exact length). Many shops block automated visitors; don't work around that. The owner can open the page themselves and send a screenshot, which beats any recreation.

## Where things stand and what is next

Working: the site, uploads with cut-out and smoothing, seven moods plus free text, suits whole or split, three cities, weather, packing, missing types, and 3D recreation of trousers, T-shirts and fine knitwear, a count for pieces owned more than once, and studio retouching of shoes.

Not built yet:
- Recreation for other garments. Trousers, T-shirts, fine knitwear and shoes have tools. Button shirts and jackets do not; start from `knit.py` for long sleeves or `tee.py` for short ones.
- One settings file per garment. Measurements still sit inside the Python tools.
- Access from a locked-down work laptop. The company network probably blocks the host; a small test page was offered.
- A final name for the site.
