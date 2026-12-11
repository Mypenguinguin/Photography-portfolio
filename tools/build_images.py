"""Build the responsive AVIF copies the site serves.

Usage (from the website folder):
    python tools/build_images.py            # only photos that are missing a size
    python tools/build_images.py --force    # rebuild everything

For every photo in photos.js this reads images/full/<id>.jpg (2400 px on the
long edge) and writes AVIF copies 480, 960 and 1600 px wide to images/480,
images/960 and images/1600. Portrait photos are capped at the width of the
full-size copy. It also refreshes each photo's tiny blur-up placeholder (WebP).
The JPEGs in images/full and images/thumb stay as the fallback for browsers
without AVIF support, and for shared links.
"""
import argparse, base64, io, json, os, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from add_photos import load, save  # noqa: E402

WIDTHS = (480, 960, 1600)
QUALITY = 50  # AVIF quality 50 looks like JPEG 85 at about half the size


def build(pid, force=False):
    src = os.path.join(ROOT, 'images', 'full', pid + '.jpg')
    with Image.open(src) as im:
        im = im.convert('RGB')
        for width in WIDTHS:
            out = os.path.join(ROOT, 'images', str(width), pid + '.avif')
            if os.path.exists(out) and not force:
                continue
            os.makedirs(os.path.dirname(out), exist_ok=True)
            copy = im
            if im.width > width:
                copy = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
            copy.save(out, 'AVIF', quality=QUALITY, speed=6)
        tiny = im.copy()
        tiny.thumbnail((20, 20))
        buf = io.BytesIO()
        tiny.save(buf, 'WEBP', quality=50)
    return pid, 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--force', action='store_true')
    a = ap.parse_args()
    photos = load()
    with ProcessPoolExecutor() as pool:
        blurs = dict(pool.map(build, [p['id'] for p in photos], [a.force] * len(photos)))
    for p in photos:
        p['blur'] = blurs[p['id']]
    save(photos)
    print(f'{len(photos)} photos ready in images/{", images/".join(map(str, WIDTHS))}')


if __name__ == '__main__':
    sys.exit(main())
