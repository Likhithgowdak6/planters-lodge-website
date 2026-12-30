# The Planters Lodge, Wayanad: website brief

Read this first. If anything here disagrees with a skill or a habit, this file wins.

## What it is
The official site of a small stay on a 100-acre cocoa and coffee estate in Wayanad, Kerala. Visitors: Indian couples, families and friend groups choosing a hill break, mostly on phones. **The site's one job: get a visitor to send a stay enquiry on WhatsApp.**

The client asked for: premium and luxurious, high standard, **little scrolling**, content split over **three pages**, only a **little 3D, placed between sections and never a full screen of it**, and photos **only** from their Drive folder.

## Pages
1. `/` **The Lodge**: arrival, the two collections, day and night at the house, a way into the other pages.
2. `/stay` **Stay**: bungalows and suites, what is included, good to know.
3. `/estate` **Estate & Table**: a day on the estate, food and the full menu, getting here.
The enquiry is a panel that opens from any page, not a page.
Length limit: each page about 5 screens at 1440x900 and about 9 at 390x844.

## The idea
**You come down through the canopy and find a house.** The lodge is hidden: from the drone there is only forest and one tiled roof. The site opens above the trees and lands at the front door. Everything after that is quiet: big photographs, few words, a lot of air. The one bold thing is that descent. Do not add a second bold thing.

## Look
Tokens are in `src/styles/tokens.css`, shared classes in `src/styles/base.css`. Use them; do not invent colours or sizes.
- **Canopy** deep green: header, footer, dark grounds. **Pod** oxblood: what is chosen, the main button, Cocoa Collection. **Roast** brown: Coffee Collection. **Brass**: lines and marks on dark only (`--brass-ink` on white). **Mist** and **white**: grounds.
- Display type Sorts Mill Goudy, large and tight. Body Alegreya Sans. No third face, except the word വയനാട് in the footer.
- `.eave` is the one ornament: the scalloped board under Kerala tile roofs, taken from the lodge's own eaves. Header/footer own it. Do not repeat it inside pages.
- Not wanted: cream backgrounds, terracotta, gradients as decoration, arch-shaped photo masks, small letter-spaced uppercase labels above headings, numbered 01/02/03 labels, icon grids, cards with shadows, pill buttons, parallax everywhere, carousels that move by themselves.
- Layouts should be asymmetric and photo-led. Photos square-cornered. Vary the crop: one very wide, one tall, one small detail.

## Words
Plain, short, spoken. Concrete nouns from the place: pod, bean, veranda, tile, bamboo, swing, lamp-lit drive. Sentence case. No exclamation marks, no em dashes, no "nestled", "escape", "unwind", "oasis", "curated", "indulge", "experience" as a verb, "luxury" as an adjective in body copy.
**Never invent** a room, price, distance, award, review, person or facility. Facts come only from `_source/FACTS.md` and `src/data/`. If it is not there, leave it out and report it.
Never put on the page: notes to the client, "example", "placeholder".

## Movement
Movement explains where something came from or what changed. Position, scale and opacity only. App-like feedback 120 to 420 ms. Nothing loops for decoration. Reduced motion: everything still, page complete. Entrance: add `data-rise` to at most two or three things per section; `Base.astro` handles it. Content must be visible without JavaScript.

## Technical
- Astro static site, TypeScript, plain CSS (scoped `<style>` in each component), three.js only inside `src/three/` and only loaded near the screen.
- Photos: `<Photo name="..." alt="..." sizes="..." />` from `src/components/Photo.astro`. Names and what they show are in `src/data/photos.md`. Above-the-fold photo gets `eager`.
- Any element with `data-enquire` opens the enquiry panel; `data-enquire="Stay name"` preselects that stay.
- Text contrast 4.5:1 minimum (over photos too), lines 3:1. Visible focus. Real buttons and links. Targets at least 44 px on phones.
- No sideways scrolling at 390 or 320 wide.
- Each agent edits only its own files. Do not delete other people's work. No git commands, no publishing.
- Dev server runs at http://127.0.0.1:4321 (already started; do not start another or stop it). Take screenshots with `python scripts/shot.py` (see its header), look at them, fix, repeat.
