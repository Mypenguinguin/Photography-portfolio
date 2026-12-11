"""Write sitemap.xml: the home page plus every full-size photograph (Google image sitemap).

The site uses #/ routes, which search engines treat as one page, so only the root URL is listed;
the image entries let each photograph be found in image search.

    python tools/build_sitemap.py

Run it again after adding photos (tools/add_photos.py).
"""
import os, re
from datetime import date
from xml.sax.saxutils import escape

from add_photos import ROOT, load


def site_url():
    with open(os.path.join(ROOT, 'site.js'), encoding='utf-8') as f:
        m = re.search(r"^\s*url:\s*'([^']+)'", f.read(), re.M)
    if not m:
        raise SystemExit("No url: '...' found in site.js")
    return m.group(1).rstrip('/') + '/'


def main():
    base = site_url()
    photos = load()
    images = '\n'.join(
        f'    <image:image><image:loc>{escape(base)}images/full/{escape(p["id"])}.jpg</image:loc></image:image>'
        for p in photos if os.path.exists(os.path.join(ROOT, 'images', 'full', p['id'] + '.jpg')))
    xml = f'''<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>{escape(base)}</loc>
    <lastmod>{date.today().isoformat()}</lastmod>
{images}
  </url>
</urlset>
'''
    with open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(xml)
    print(f'sitemap.xml: 1 page, {images.count("<image:image>")} images')


if __name__ == '__main__':
    main()
