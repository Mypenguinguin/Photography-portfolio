# Travel photography portfolio

A static site with no build step. Open `index.html` through a local server (below), or upload the
whole `website` folder to any static host (GitHub Pages, Netlify, Cloudflare Pages).
It is live at https://mypenguinguin.github.io/Photography-portfolio/.

## Files

- `site.js`: your name, email, the home page hero, featured photos, themes, services, contact
  settings, trips, destinations and journal posts. Most text on the site comes from here.
- `photos.js`: every photo with its title, caption, destination (`collection`), theme
  (`category`), date, camera settings, colour and a tiny blurred preview. Edit titles and
  captions here; the caption is also the image's alt text.
- `index.html`, `styles.css`, `app.js`: the page, its design and its behaviour.
- `chat.js`: the "Ask" assistant.
- `images/full` (2400 px JPEG) and `images/thumb` (900 px JPEG): the originals for the web,
  camera metadata stripped. Browsers that can't show AVIF use these.
- `images/480`, `images/960`, `images/1600`: AVIF copies at those widths, made by
  `tools/build_images.py`. Browsers pick the smallest one that looks sharp.
- `images/og.jpg`: the 1200 × 630 preview shown when the site is shared on social media.
- `favicon.svg`, `apple-touch-icon.png`, `sitemap.xml`.

## Pages

| Address | Page |
| --- | --- |
| `#/` | Home: hero, selected work, journeys, themes, about, contact |
| `#/portfolio`, `#/portfolio/<theme>` | Every photo, with theme, journey, place, search and sort |
| `#/portfolio/shortlist` | Photos saved with the heart button (kept in this browser only) |
| `#/collections` | Journeys, themes and the map |
| `#/trip/<id>`, `#/collection/<id>` | One journey, one destination |
| `#/journal`, `#/journal/<id>` | Stories |
| `#/about`, `#/contact`, `#/contact/<topic>` | About, contact (`session`, `prints`, `shortlist`, `general`) |
| `#/photo/<id>` | Opens a photo in the viewer (shareable link) |

Older addresses still work: `#/trips`, `#/destinations`, `#/themes`, `#/map`, `#/journey` open
Collections, and `#/archive` opens the Portfolio. Unknown addresses show a "page not found" view.

In the photo viewer: arrow keys or swipe to move, `Space` slideshow, `i` details, `g` thumbnails,
`f` full screen, `Esc` close.

## Adding photos

Run from this folder (needs a recent Pillow with AVIF support, `pip install -U pillow`; 12.3 is known to work):

```
python tools/add_photos.py ../Edited/DSCF6000.JPG --collection hangzhou --category architecture --title "The Moon Gate"
python tools/add_photos.py "D:/Trips/Tokyo" --collection tokyo --category street
python tools/build_images.py
python tools/build_sitemap.py
```

Themes (`--category`) are `landscapes`, `architecture`, `street`, `nature` and `events`
(see `categories` in `site.js`). For a new destination, first add it to `collections` in `site.js`
(`id`, `title`, `native`, `trip`, `dates`, `cover`, `blurb`) and its map position to `places`.
Camera settings come from the original files.

## Things to fill in

- **Sessions.** `services` in `site.js` has a placeholder "Sessions" entry, marked
  `PLACEHOLDER`. Describe what you actually offer, or delete it.
- **Portrait.** Set `portrait` in `site.js` to a photo id to use a picture of yourself on the
  About page. Until then a travel photo is used.
- **Hero photo.** Set `hero.photo` in `site.js` and change the same id in `index.html`
  (`<picture class="hero-media">`), then rebuild `images/og.jpg` if you want the share image
  to match.

## Contact form

There is no server, so by default the form does **not** send anything itself: it checks the
fields, then opens a pre-filled email to your address in the visitor's email app. The page
says so next to the button.

To have the form send messages directly, use a form service such as Formspree:

1. Create a form at https://formspree.io and copy its endpoint, like `https://formspree.io/f/abcdwxyz`.
2. Put it in `site.js` → `contact.endpoint`.

That address is public by design (it only accepts form posts), so it is safe in the page.
Never put API keys or passwords in `site.js` or any other file here: everything in this folder
is public. The form sends `name`, `email`, `topic`, `photos`, `message`, `_subject` and a hidden
`_gotcha` spam trap, and shows a success or error message.

## Chat assistant

`chat.js` adds the "Ask" button. It answers from the site's content (trips, destinations,
photos, gear, contact) with no setup. To get AI answers from Claude, follow
`chat-worker/README.md`, then put the Worker address in `site.js` → `chat.endpoint`.
The API key stays in the Worker, never in the site.

## Search engines

Titles, descriptions, Open Graph and Twitter tags, a canonical link and JSON-LD are in
`index.html`; `app.js` updates the title and description for each page. `sitemap.xml` lists the
home page and every full-size photo; rebuild it with `tools/build_sitemap.py` after adding photos,
and submit `https://mypenguinguin.github.io/Photography-portfolio/sitemap.xml` in Google Search
Console. A `robots.txt` only works at the root of a domain, so on a GitHub Pages project address
it would be ignored; the page uses a robots meta tag instead.

## Preview locally

```
python -m http.server 8765
```

Then open http://localhost:8765.
