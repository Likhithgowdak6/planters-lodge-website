# The Planters Lodge website

Three pages: `/` (The Lodge), `/stay`, `/estate` (Estate & Table). The enquiry panel writes a WhatsApp message to +91 62820 49364.

| To do this | Run |
|---|---|
| See the site while editing | `npm run dev`, then open http://localhost:4321 |
| Make the finished files (in `dist/`) | `npm run build` |
| Check the code | `npm run check` |
| Run the tests (needs `npm run build` first) | `npx playwright test` |

**Before going live:** set the address, for example `SITE_URL=https://theplanterslodge.com npm run build`. Search engines and link previews need it. Then upload everything in `dist/`.

| To change | Edit |
|---|---|
| Phone, WhatsApp number, menu links | `src/data/site.ts` |
| Rooms, beds, guest numbers, room photos | `src/data/stays.ts` |
| Food menu and prices | `src/data/menu.ts` |
| Colours, sizes | `src/styles/tokens.css` |
| Add a photo | Put the JPG in `_source/photos`, run `node scripts/photos.mjs`, then use its lower-case name |

`_source/` holds the working files (original photos, menu, research with sources in `FACTS.md`). It is not part of the website. All photographs come from the lodge's own Drive folder. The cocoa pod and coffee sprig are computer-made.
