(() => {
  'use strict';

  /* =====================================================================
     Data
     ===================================================================== */
  const S = window.SITE;
  const P = window.PHOTOS || [];
  P.forEach((p, i) => { p._i = i; });
  const byId = Object.fromEntries(P.map((p) => [p.id, p]));

  // Destinations, trips, themes and stories without photos yet stay hidden
  S.collections = S.collections.filter((c) => P.some((p) => p.collection === c.id));
  const col = Object.fromEntries(S.collections.map((c) => [c.id, c]));
  const trips = (S.trips || []).filter((t) => S.collections.some((c) => c.trip === t.id));
  const trip = Object.fromEntries(trips.map((t) => [t.id, t]));
  S.collections.forEach((c) => { if (!byId[c.cover]) c.cover = P.find((p) => p.collection === c.id).id; });
  trips.forEach((t) => { if (!byId[t.cover]) t.cover = S.collections.find((c) => c.trip === t.id).cover; });
  const categories = (S.categories || []).filter((k) => P.some((p) => p.category === k.id));
  const cat = Object.fromEntries(categories.map((k) => [k.id, k]));
  categories.forEach((k) => { if (!byId[k.cover]) k.cover = P.find((p) => p.category === k.id).id; });
  S.journal = (S.journal || []).filter((j) => col[j.collection]);
  const posts = [...S.journal].sort((a, b) => b.date.localeCompare(a.date));
  const postById = Object.fromEntries(posts.map((j) => [j.id, j]));
  const featured = (S.featured || []).filter((id) => byId[id]).map((id) => byId[id]);

  const tripOrder = Object.fromEntries(trips.map((t, i) => [t.id, i]));
  const colOrder = Object.fromEntries(S.collections.map((c, i) => [c.id, i]));
  const tripCollections = (tid) => S.collections.filter((c) => c.trip === tid);
  const photosIn = (cid) => P.filter((p) => p.collection === cid);
  const photosInTrip = (tid) => P.filter((p) => col[p.collection] && col[p.collection].trip === tid);
  const photosInCat = (kid) => P.filter((p) => p.category === kid);
  const tripOf = (p) => { const c = col[p.collection]; return c && trip[c.trip]; };
  const placeOf = (p) => {
    const c = col[p.collection];
    const t = c && trip[c.trip];
    return c ? (t && t.title !== c.title ? `${c.title}, ${t.title}` : c.title) : '';
  };
  const byJourney = (a, b) => ((tripOrder[(tripOf(a) || {}).id] ?? 99) - (tripOrder[(tripOf(b) || {}).id] ?? 99))
    || ((colOrder[a.collection] ?? 99) - (colOrder[b.collection] ?? 99)) || a._i - b._i;
  const allSorted = [...P].sort(byJourney);
  const places = S.places || {};
  const tripColor = (t) => (t && t.color) || '#d7a45f';
  const postCover = (j) => (byId[j.cover] ? j.cover : ((j.body.find((b) => b.photo && byId[b.photo]) || {}).photo || col[j.collection].cover));
  const countries = [...new Set(trips.map((t) => t.country).filter(Boolean))];
  const andList = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

  /* =====================================================================
     Helpers
     ===================================================================== */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad2 = (n) => String(n).padStart(2, '0');
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const altOf = (p) => p.alt || p.caption || p.title;
  const langOf = (t) => (t && t.country === 'Japan' ? 'ja' : 'zh');
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
  };
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';

  /* ---------- Responsive images ----------
     images/480|960|1600/<id>.avif (built by tools/build_images.py), with the JPEGs in
     images/thumb (900 px) and images/full (2400 px) as the fallback. */
  const FULL = 2400, THUMB = 900, WIDTHS = [480, 960, 1600];
  const scaled = (p, edge) => {
    const k = Math.min(1, edge / Math.max(p.w, p.h));
    return [Math.round(p.w * k), Math.round(p.h * k)];
  };
  const fullSrc = (p) => `images/full/${p.id}.jpg`;
  const thumbSrc = (p) => `images/thumb/${p.id}.jpg`;
  function avifSet(p) {
    const fw = scaled(p, FULL)[0];
    const out = [];
    for (const w of WIDTHS) {
      out.push(`images/${w}/${p.id}.avif ${Math.min(w, fw)}w`);
      if (w >= fw) break;
    }
    return out.join(', ');
  }
  const jpgSet = (p) => `${thumbSrc(p)} ${scaled(p, THUMB)[0]}w, ${fullSrc(p)} ${scaled(p, FULL)[0]}w`;
  // A <picture>. With defer, srcset/sizes wait in data- attributes until the grid knows the tile size.
  function pic(p, { sizes = '100vw', cls = '', imgCls = '', lazy = true, alt = altOf(p), defer = false } = {}) {
    const d = defer ? 'data-' : '';
    const [w, h] = scaled(p, FULL);
    return `<picture${cls ? ` class="${cls}"` : ''}>` +
      `<source type="image/avif" ${d}srcset="${avifSet(p)}" ${d}sizes="${sizes}">` +
      `<img${imgCls ? ` class="${imgCls}"` : ''} ${d}src="${thumbSrc(p)}" ${d}srcset="${jpgSet(p)}" ${d}sizes="${sizes}" ` +
      `width="${w}" height="${h}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async" data-pid="${p.id}"></picture>`;
  }
  // Fade images in once loaded; if an AVIF copy is missing fall back to the JPEG, then to a placeholder
  document.addEventListener('load', (e) => {
    const t = e.target;
    if (t.tagName === 'IMG' && t.dataset.pid) t.classList.add('is-loaded');
  }, true);
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (img.tagName !== 'IMG' || !img.dataset.pid || !img.getAttribute('src')) return;
    const parent = img.parentElement;
    const source = parent.tagName === 'PICTURE' && parent.querySelector('source');
    if (source) source.remove();
    else parent.classList.add('img-broken');
  }, true);

  /* ---------- Page lock for the menu and the viewer: inert background, no scroll ---------- */
  function setModal(keep) {
    [...document.body.children].forEach((el) => {
      if (el.tagName !== 'SCRIPT') el.inert = !!keep && !keep.includes(el);
    });
    document.documentElement.classList.toggle('is-locked', !!keep);
  }

  let toastTimer = 0;
  function toast(msg) {
    const t = $('.toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-on'), 2400);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {
      const ta = Object.assign(document.createElement('textarea'), { value: text });
      document.body.append(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      return ok;
    }
  }

  /* =====================================================================
     Site text
     ===================================================================== */
  const lookup = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), S);
  $$('[data-site]').forEach((el) => { el.textContent = lookup(el.dataset.site) || ''; });
  $$('[data-site-href="mailto"]').forEach((a) => {
    a.href = 'mailto:' + S.email;
    if (!a.textContent.trim()) a.textContent = S.email;
  });
  $('.year').textContent = new Date().getFullYear();
  const years = [...new Set(P.map((p) => p.date && p.date.slice(0, 4)).filter(Boolean))].sort();
  const yearSpan = years.length ? (years[0] === years[years.length - 1] ? years[0] : `${years[0]} – ${years[years.length - 1]}`) : '';
  $$('[data-facts]').forEach((el) => {
    el.innerHTML = [plural(P.length, 'photograph'), plural(S.collections.length, 'place'), plural(trips.length, 'journey'), yearSpan]
      .filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('');
  });

  /* ---------- Reveal on scroll ---------- */
  const revealIO = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); revealIO.unobserve(e.target); }
  }), { rootMargin: '0px 0px -6% 0px' });
  const observeReveals = (root = document) => $$('.reveal:not(.is-in)', root).forEach((el) => revealIO.observe(el));

  /* =====================================================================
     Shortlist (saved in this browser)
     ===================================================================== */
  const shortlist = new Set((() => { try { return JSON.parse(store.get('shortlist') || '[]'); } catch { return []; } })().filter((id) => byId[id]));
  const favLabel = (p, on) => (on ? `Remove “${p.title}” from your shortlist` : `Add “${p.title}” to your shortlist`);
  function toggleFav(id) {
    const on = !shortlist.has(id);
    if (on) shortlist.add(id); else shortlist.delete(id);
    store.set('shortlist', JSON.stringify([...shortlist]));
    $$(`.tile[data-id="${id}"] .fav`).forEach((b) => {
      b.setAttribute('aria-pressed', on);
      b.setAttribute('aria-label', favLabel(byId[id], on));
    });
    lightbox.syncFav();
    portfolio.onShortlist();
    toast(on ? 'Added to your shortlist' : 'Removed from your shortlist');
  }

  /* =====================================================================
     Photo grid: justified rows or columns, with the right image size per tile
     ===================================================================== */
  const metaPlace = (p) => [cat[p.category] && cat[p.category].title, placeOf(p)].filter(Boolean).join(' · ');
  const metaDate = (p) => [cat[p.category] && cat[p.category].title, fmtDate(p.date)].filter(Boolean).join(' · ');
  function tileHTML(p, meta) {
    const on = shortlist.has(p.id);
    return `<figure class="tile" data-id="${p.id}" style="--ar:${(p.w / p.h).toFixed(4)};--c:${p.color}">
      <a class="tile-link" href="#/photo/${p.id}"><img class="tile-blur" src="${p.blur}" alt="" aria-hidden="true">${pic(p, { cls: 'tile-pic', defer: true })}</a>
      <figcaption class="tile-cap"><span class="tile-title">${esc(p.title)}</span><span class="tile-meta">${esc(meta(p))}</span></figcaption>
      <button class="fav" type="button" aria-pressed="${on}" aria-label="${esc(favLabel(p, on))}">${HEART}</button>
    </figure>`;
  }
  const galleryRO = new ResizeObserver((entries) => entries.forEach((e) => {
    const el = e.target;
    const w = Math.round(e.contentRect.width);
    if (w && w !== el._w) { el._w = w; requestAnimationFrame(() => layout(el)); }
  }));
  function layout(el) {
    const W = Math.floor(el.getBoundingClientRect().width);
    if (!W || !el._tiles) return;
    if (el.classList.contains('rows')) {
      const gap = W < 600 ? 6 : 10;
      const target = el._target ? el._target(W) : W < 600 ? 160 : W < 1100 ? 240 : 320;
      el.style.setProperty('--gap', gap + 'px');
      let row = [], sum = 0;
      const flush = (last) => {
        const free = W - (row.length - 1) * gap;
        const h = last ? Math.min(target, free / sum) : free / sum;
        const widths = row.map((t) => Math.floor(t._ar * h));
        if (!last) widths[widths.length - 1] += free - widths.reduce((a, b) => a + b, 0);
        row.forEach((t, k) => { t.style.width = widths[k] + 'px'; t.firstElementChild.style.height = Math.round(h) + 'px'; });
        row = []; sum = 0;
      };
      el._tiles.forEach((t) => {
        row.push(t);
        sum += t._ar;
        if (sum * target + (row.length - 1) * gap >= W) flush(false);
      });
      if (row.length) flush(true);
    } else {
      el._tiles.forEach((t) => { t.style.width = ''; t.firstElementChild.style.height = ''; });
    }
    // Now that each tile has a size, let the browser pick the matching image
    el._tiles.forEach((t) => {
      const size = Math.ceil(t.getBoundingClientRect().width) + 'px';
      $$('source, img[data-pid]', t).forEach((m) => {
        if (m.dataset.srcset) {
          m.setAttribute('sizes', size);
          m.setAttribute('srcset', m.dataset.srcset);
          if (m.dataset.src) m.setAttribute('src', m.dataset.src);
          m.removeAttribute('data-srcset');
          m.removeAttribute('data-sizes');
          m.removeAttribute('data-src');
        } else if (m.getAttribute('sizes') !== size) m.setAttribute('sizes', size);
      });
    });
  }
  function renderGallery(el, items, { meta = metaPlace, target, mode } = {}) {
    if (mode) { el.classList.toggle('rows', mode === 'rows'); el.classList.toggle('masonry', mode === 'masonry'); }
    else if (!el.classList.contains('masonry')) el.classList.add('rows');
    el._items = items;
    el._target = target;
    el.innerHTML = items.map((p) => tileHTML(p, meta)).join('');
    el._tiles = $$('.tile', el);
    el._tiles.forEach((t) => { const p = byId[t.dataset.id]; t._ar = p.w / p.h; });
    el._w = 0;
    layout(el);
    galleryRO.observe(el);
  }

  // Tiles and story photos open the viewer on their own set of photos; hearts toggle the shortlist
  document.addEventListener('click', (e) => {
    const fav = e.target.closest('.fav');
    if (fav) { e.preventDefault(); toggleFav(fav.closest('[data-id]').dataset.id); return; }
    const link = e.target.closest('.tile-link');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const tile = link.closest('[data-id]');
    const host = tile.closest('[data-gallery], .story-body');
    const items = (host && host._items) || allSorted;
    lightbox.open(items, items.findIndex((p) => p.id === tile.dataset.id), link);
  });

  /* =====================================================================
     Cards
     ===================================================================== */
  function tripCardHTML(t) {
    const p = byId[t.cover];
    const n = trips.length - trips.indexOf(t);
    return `<a class="card trip-card reveal" href="#/trip/${t.id}">
      <div class="card-media" style="--c:${p.color}">${pic(p, { sizes: '(min-width: 1480px) 700px, (min-width: 700px) 48vw, 100vw', alt: '' })}</div>
      <div class="card-body">
        <p class="card-kicker">Journey ${pad2(n)} · ${esc(t.dates)}</p>
        <h3 class="card-title">${esc(t.title)} <span class="card-native" lang="${langOf(t)}">${esc(t.native)}</span></h3>
        <p class="card-text">${esc(t.blurb)}</p>
        <p class="card-meta">${plural(tripCollections(t.id).length, 'place')} · ${plural(photosInTrip(t.id).length, 'photograph')}</p>
      </div>
    </a>`;
  }
  function themeCardHTML(k, level) {
    const p = byId[k.cover];
    return `<a class="card theme-card reveal" href="#/portfolio/${k.id}">
      <div class="card-media" style="--c:${p.color}">${pic(p, { sizes: '(min-width: 1100px) 20vw, (min-width: 700px) 33vw, 50vw', alt: '' })}</div>
      <div class="card-body">
        <h${level} class="card-title">${esc(k.title)}</h${level}>
        <p class="card-text">${esc(k.blurb)}</p>
        <p class="card-meta">${plural(photosInCat(k.id).length, 'photograph')}</p>
      </div>
    </a>`;
  }
  function figureHTML(p, sizes) {
    return `<div class="frame" style="background:${p.color}">${pic(p, { sizes })}</div><figcaption>${esc(p.title)} · ${esc(placeOf(p))}</figcaption>`;
  }
  const servicesHTML = (level) => (S.services || []).map((s) => `<li><h${level} class="svc-title">${esc(s.title)}</h${level}><p>${esc(s.text)}</p></li>`).join('');

  /* =====================================================================
     Home
     ===================================================================== */
  function initHome() {
    const heroImg = $('.hero-img');
    const hp = byId[S.hero && S.hero.photo] || byId[heroImg.dataset.photo] || featured[0] || P[0];
    if (hp.id !== heroImg.dataset.photo) {
      $('.hero-media').outerHTML = pic(hp, { cls: 'hero-media', imgCls: 'hero-img', lazy: false });
    }
    const hero = $('.hero');
    hero.style.backgroundColor = hp.color;
    hero.style.backgroundImage = `url("${hp.blur}")`;
    const credit = $('.hero-credit');
    credit.href = `#/photo/${hp.id}`;
    $('.hero-credit-title', credit).textContent = hp.title;
    $('.hero-credit-place', credit).textContent = placeOf(hp);
    credit.setAttribute('aria-label', `About the photo: ${hp.title}, ${placeOf(hp)}`);

    renderGallery($('[data-gallery="featured"]'), featured, { target: (W) => (W < 600 ? 170 : W < 1100 ? 260 : 340) });
    $$('[data-trip-cards]').forEach((el) => { el.innerHTML = trips.map(tripCardHTML).join(''); });
    $$('[data-theme-cards]').forEach((el) => {
      const large = el.classList.contains('theme-cards-large');
      el.innerHTML = categories.map((k) => themeCardHTML(k, large ? 3 : 4)).join('');
    });
    const aboutP = byId[S.portrait] || byId[S.aboutPhoto] || featured[1] || P[0];
    $$('[data-about-media]').forEach((el) => { el.innerHTML = figureHTML(aboutP, '(min-width: 860px) 50vw, 100vw'); });
  }

  /* =====================================================================
     Maps (Leaflet loads only when a map is needed)
     ===================================================================== */
  const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
  let leafletP = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (!leafletP) {
      leafletP = new Promise((resolve, reject) => {
        const css = Object.assign(document.createElement('link'), {
          rel: 'stylesheet', href: LEAFLET + 'leaflet.min.css', crossOrigin: 'anonymous', referrerPolicy: 'no-referrer',
          integrity: 'sha512-h9FcoyWjHcOcmEVkxOfTLnmZFWIH0iZhZT1H2TbOq55xssQGEJHEaIm+PgoUaZbRvQTNTluNOEfb1ZRy6D3BOw==',
        });
        const js = Object.assign(document.createElement('script'), {
          src: LEAFLET + 'leaflet.min.js', async: true, crossOrigin: 'anonymous', referrerPolicy: 'no-referrer',
          integrity: 'sha512-puJW3E/qXDqYp9IfhAI54BJEaWIfloJ7JWs7OeD5i6ruC9JZL1gERT1wjtwXFlh7CjE7ZJ+/vcRZRkIYIb6p4g==',
        });
        js.onload = () => (window.L ? resolve(window.L) : reject(new Error('Leaflet missing')));
        js.onerror = () => { leafletP = null; js.remove(); reject(new Error('Leaflet failed to load')); };
        document.head.insertBefore(css, $('link[href="styles.css"]'));
        document.head.append(js);
      });
    }
    return leafletP;
  }
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/';
  function addTiles(L, map) {
    L.tileLayer(ESRI + 'World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Basemap &copy; Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 16,
    }).addTo(map);
    L.tileLayer(ESRI + 'World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, pane: 'shadowPane' }).addTo(map);
    map.attributionControl.setPrefix('');
  }
  const pinIcon = (L, label, color) => L.divIcon({ className: 'pin', html: `<span style="--tc:${color}">${label}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] });
  const popupHtml = (c) => `
    <a class="pop" href="#/collection/${c.id}">
      ${pic(byId[c.cover], { sizes: '72px', alt: '' })}
      <span><b>${esc(c.title)}</b><small>${esc(c.dates)}</small><em>${plural(photosIn(c.id).length, 'photograph')} &rarr;</em></span>
    </a>`;
  const mapOff = (el) => { el.innerHTML = '<p class="map-off">The map couldn’t load. Check your connection and reload the page.</p>'; };

  // Trips as numbered pins joined by a dashed route; resolves to { map, groups, fit } or null
  async function routeMap(el, tripList, opts = {}) {
    let L;
    try { L = await loadLeaflet(); } catch { mapOff(el); return null; }
    if (!el.isConnected) return null;
    const map = L.map(el, { scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false, zoomSnap: 0.25 });
    addTiles(L, map);
    const groups = {};
    tripList.forEach((t) => {
      const g = L.featureGroup();
      const all = tripCollections(t.id);
      const stops = all.filter((c) => places[c.id]);
      if (stops.length > 1) L.polyline(stops.map((c) => places[c.id]), { color: tripColor(t), weight: 2, opacity: 0.85, dashArray: '3 7' }).addTo(g);
      stops.forEach((c) => {
        const m = L.marker(places[c.id], { icon: pinIcon(L, all.indexOf(c) + 1, tripColor(t)), title: c.title, alt: c.title, riseOnHover: true });
        if (opts.onPin) m.on('click', () => opts.onPin(c));
        else m.bindPopup(popupHtml(c), { className: 'map-pop', closeButton: false, maxWidth: 280 });
        m.addTo(g);
      });
      g.addTo(map);
      groups[t.id] = g;
    });
    const fit = (ids) => {
      const bounds = L.latLngBounds([]);
      ids.forEach((id) => groups[id] && groups[id].getLayers().length && bounds.extend(groups[id].getBounds()));
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [36, 36], maxZoom: 9 });
    };
    fit(tripList.map((t) => t.id));
    return { map, groups, fit };
  }

  /* =====================================================================
     Collections page
     ===================================================================== */
  let collectionsReady = false, atlas = null;
  function initCollections() {
    if (collectionsReady) { if (atlas) atlas.map.invalidateSize(); return; }
    collectionsReady = true;
    $('[data-place-index]').innerHTML = trips.map((t) => `
      <div style="--tc:${tripColor(t)}">
        <h3><i aria-hidden="true"></i><a href="#/trip/${t.id}">${esc(t.label || t.title)}</a></h3>
        <ul>${tripCollections(t.id).map((c) => `<li><a href="#/collection/${c.id}"><span>${esc(c.title)}</span><small>${photosIn(c.id).length}<span class="sr-only"> photographs</span></small></a></li>`).join('')}</ul>
      </div>`).join('');
    const tabs = $('.map-tabs');
    tabs.innerHTML = `<button class="chip" type="button" data-trip="all" aria-pressed="true">All journeys</button>` +
      trips.map((t) => `<button class="chip" type="button" data-trip="${t.id}" aria-pressed="false" style="--tc:${tripColor(t)}"><i aria-hidden="true"></i>${esc(t.label || t.title)}</button>`).join('');
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !atlas) return;
      $$('button', tabs).forEach((x) => x.setAttribute('aria-pressed', x === b));
      const ids = b.dataset.trip === 'all' ? trips.map((t) => t.id) : [b.dataset.trip];
      Object.entries(atlas.groups).forEach(([id, g]) => (ids.includes(id) ? g.addTo(atlas.map) : g.remove()));
      atlas.map.closePopup();
      atlas.fit(ids);
    });
    // Build the map once it is about to scroll into view
    new IntersectionObserver(([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      routeMap($('.atlas-map'), trips).then((m) => { atlas = m; if (!m) tabs.hidden = true; });
    }, { rootMargin: '400px' }).observe($('.atlas-map'));
  }

  /* =====================================================================
     Portfolio: themes, journeys, places, search, sort, shortlist
     ===================================================================== */
  const portfolio = (() => {
    const v = $('.view-portfolio');
    const el = $('[data-gallery="portfolio"]', v);
    const chips = $('[data-chips]', v);
    const search = $('#pf-search');
    const tripSel = $('#pf-trip');
    const placeSel = $('#pf-place');
    const sortSel = $('#pf-sort');
    const count = $('[data-pf-count]', v);
    const empty = $('[data-pf-empty]', v);
    const actions = $('[data-shortlist-actions]', v);
    const DEFAULTS = { cat: 'all', trip: 'all', place: 'all', q: '', sort: 'trip' };
    const state = { ...DEFAULTS, sort: ['trip', 'new', 'old', 'title'].includes(store.get('sort')) ? store.get('sort') : 'trip' };
    let ready = false, fadeTimer = 0, layoutMode = store.get('layout') === 'masonry' ? 'masonry' : 'rows';

    const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
    const hay = Object.fromEntries(P.map((p) => {
      const c = col[p.collection], t = tripOf(p), k = cat[p.category];
      return [p.id, norm([p.title, p.caption, c && c.title, c && c.native, t && (t.label || t.title), t && t.country, k && k.title].join(' '))];
    }));
    const time = (p) => (p.date ? Date.parse(p.date) : null);
    const byDate = (dir) => (a, b) => {
      const x = time(a), y = time(b);
      if (x === y) return a._i - b._i;
      if (x == null) return 1;
      if (y == null) return -1;
      return dir * (x - y);
    };
    const SORTS = { trip: byJourney, new: byDate(-1), old: byDate(1), title: (a, b) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' }) || a._i - b._i };

    function filtered() {
      const terms = norm(state.q).split(/\s+/).filter(Boolean);
      return P.filter((p) =>
        (state.cat === 'all' || (state.cat === 'shortlist' ? shortlist.has(p.id) : p.category === state.cat))
        && (state.trip === 'all' || (col[p.collection] && col[p.collection].trip === state.trip))
        && (state.place === 'all' || p.collection === state.place)
        && terms.every((t) => hay[p.id].includes(t)))
        .sort(SORTS[state.sort]);
    }
    function renderChips() {
      const opts = [{ id: 'all', title: 'All', n: P.length },
        ...categories.map((k) => ({ id: k.id, title: k.title, n: photosInCat(k.id).length })),
        { id: 'shortlist', title: 'Shortlist', n: shortlist.size, icon: HEART }];
      chips.innerHTML = opts.map((o) => `<button class="chip" type="button" data-cat="${o.id}" aria-pressed="${state.cat === o.id}">${o.icon || ''}${esc(o.title)} <small>${o.n}</small></button>`).join('');
    }
    function fillPlaces() {
      const groups = state.trip === 'all' ? trips : [trip[state.trip]];
      placeSel.innerHTML = '<option value="all">All places</option>' + groups.map((t) =>
        `<optgroup label="${esc(t.label || t.title)}">${tripCollections(t.id).map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('')}</optgroup>`).join('');
      if (!$(`option[value="${state.place}"]`, placeSel)) state.place = 'all';
      placeSel.value = state.place;
    }
    function describe() {
      const bits = [];
      if (state.cat === 'shortlist') bits.push('in your shortlist');
      else if (cat[state.cat]) bits.push(`in ${cat[state.cat].title}`);
      if (col[state.place]) bits.push(`from ${col[state.place].title}`);
      else if (trip[state.trip]) bits.push(`from ${trip[state.trip].label || trip[state.trip].title}`);
      if (state.q.trim()) bits.push(`matching “${state.q.trim()}”`);
      return bits.join(' ');
    }
    function draw() {
      const items = filtered();
      renderGallery(el, items, { mode: layoutMode });
      el.hidden = !items.length;
      empty.hidden = !!items.length;
      const what = describe();
      count.textContent = items.length
        ? (what ? `${plural(items.length, 'photograph')} ${what}` : `All ${plural(items.length, 'photograph')}`)
        : '';
      if (!items.length) {
        const emptyShortlist = state.cat === 'shortlist' && !shortlist.size;
        $('.empty-title', empty).textContent = emptyShortlist ? 'Your shortlist is empty.' : 'No photographs match.';
        $('[data-pf-empty-text]', empty).textContent = emptyShortlist
          ? 'Press the heart on any photo to keep it here. Your shortlist stays in this browser, so you can send it with an enquiry later.'
          : `Nothing ${what || 'here'}. Try another search or clear the filters.`;
        $('[data-pf-reset]', empty).textContent = emptyShortlist ? 'Show all photographs' : 'Clear filters';
        count.textContent = '0 photographs';
      }
      actions.hidden = !(state.cat === 'shortlist' && shortlist.size);
    }
    function apply(animate = true) {
      if (!ready) return;
      clearTimeout(fadeTimer);
      if (!animate || reduced) { draw(); return; }
      el.classList.add('is-fading');
      fadeTimer = setTimeout(() => { draw(); el.classList.remove('is-fading'); }, 180);
    }
    function setCat(id, fromRoute) {
      state.cat = cat[id] || id === 'shortlist' ? id : 'all';
      $$('.chip', chips).forEach((b) => b.setAttribute('aria-pressed', b.dataset.cat === state.cat));
      if (!fromRoute) {
        history.replaceState(null, '', '#/portfolio' + (state.cat === 'all' ? '' : '/' + state.cat));
        lastHash = location.hash;
      }
      document.title = (cat[state.cat] ? `${cat[state.cat].title} — ` : state.cat === 'shortlist' ? 'Shortlist — ' : '') + `Portfolio — ${S.name}`;
    }
    function syncControls() {
      search.value = state.q;
      tripSel.value = state.trip;
      fillPlaces();
      sortSel.value = state.sort;
      $$('.layout-toggle button', v).forEach((b) => b.setAttribute('aria-pressed', b.dataset.layout === layoutMode));
    }
    function init() {
      ready = true;
      $('[data-portfolio-lede]', v).textContent = `${plural(P.length, 'photograph')} from ${plural(S.collections.length, 'place')} across ${andList(countries)}. Filter by theme, journey or place, or search.`;
      tripSel.innerHTML = '<option value="all">All journeys</option>' + trips.map((t) => `<option value="${t.id}">${esc(t.label || t.title)}</option>`).join('');
      renderChips();
      syncControls();
      chips.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cat]');
        if (!b || b.dataset.cat === state.cat) return;
        setCat(b.dataset.cat);
        apply();
      });
      let typing = 0;
      search.addEventListener('input', () => {
        clearTimeout(typing);
        typing = setTimeout(() => { state.q = search.value; apply(false); }, 180);
      });
      tripSel.addEventListener('change', () => { state.trip = tripSel.value; fillPlaces(); apply(); });
      placeSel.addEventListener('change', () => { state.place = placeSel.value; apply(); });
      sortSel.addEventListener('change', () => { state.sort = sortSel.value; store.set('sort', state.sort); apply(); });
      $('.layout-toggle', v).addEventListener('click', (e) => {
        const b = e.target.closest('[data-layout]');
        if (!b || b.dataset.layout === layoutMode) return;
        layoutMode = b.dataset.layout;
        store.set('layout', layoutMode);
        syncControls();
        apply(false);
      });
      $('[data-pf-reset]', v).addEventListener('click', () => {
        Object.assign(state, DEFAULTS, { sort: state.sort });
        setCat('all');
        syncControls();
        apply();
        search.focus();
      });
      $('[data-shortlist-clear]', v).addEventListener('click', () => {
        if (!confirm(`Remove all ${plural(shortlist.size, 'photo')} from your shortlist?`)) return;
        [...shortlist].forEach((id) => shortlist.delete(id));
        store.set('shortlist', '[]');
        renderChips();
        apply();
        toast('Shortlist cleared');
      });
    }
    return {
      show(param) {
        const first = !ready;
        if (first) init();
        const next = cat[param] || param === 'shortlist' ? param : 'all';
        if (first || next !== state.cat) { setCat(next, true); draw(); }
        else setCat(next, true);
      },
      onShortlist() {
        if (!ready) return;
        const pressed = state.cat;
        renderChips();
        $$('.chip', chips).forEach((b) => b.setAttribute('aria-pressed', b.dataset.cat === pressed));
        if (state.cat === 'shortlist') apply(false);
      },
    };
  })();

  /* =====================================================================
     Journal and stories
     ===================================================================== */
  let journalReady = false;
  function initJournal() {
    if (journalReady) return;
    journalReady = true;
    $('.view-journal .posts').innerHTML = posts.map((j) => {
      const p = byId[postCover(j)];
      return `<a class="card post reveal" href="#/journal/${j.id}">
        <div class="card-media" style="--c:${p.color}">${pic(p, { sizes: '(min-width: 1100px) 31vw, (min-width: 700px) 48vw, 100vw', alt: '' })}</div>
        <p class="post-meta"><b>${esc(placeOf({ collection: j.collection }))}</b><span>${fmtDate(j.date)}</span></p>
        <h2 class="post-title">${esc(j.title)}</h2>
        <p class="post-excerpt">${esc(j.excerpt)}</p>
        <span class="post-more">Read the story</span>
      </a>`;
    }).join('');
  }

  function setCover(holder, p) {
    holder.style.backgroundColor = p.color;
    holder.style.backgroundImage = `url("${p.blur}")`;
  }

  function renderStory(id) {
    const j = postById[id];
    const v = $('.view-story');
    const cover = byId[postCover(j)];
    const c = col[j.collection];
    const t = trip[c.trip];
    setCover($('.story-head', v), cover);
    $('.story-cover', v).outerHTML = pic(cover, { cls: 'story-cover', lazy: false });
    $('.story-date', v).textContent = `${c.title} · ${fmtDate(j.date)}`;
    $('.story-title', v).textContent = j.title;
    $('.story-excerpt', v).textContent = j.excerpt;
    const body = $('.story-body', v);
    body.innerHTML = j.body.map((b) => {
      if (typeof b === 'string') return `<p class="reveal">${esc(b)}</p>`;
      const p = byId[b.photo];
      if (!p) return '';
      return `<figure class="story-figure tile reveal" data-id="${p.id}" style="--ar:${(p.w / p.h).toFixed(4)};--c:${p.color}">
        <a class="tile-link" href="#/photo/${p.id}"><img class="tile-blur" src="${p.blur}" alt="" aria-hidden="true">${pic(p, { cls: 'tile-pic', sizes: '(min-width: 1330px) 1280px, 96vw' })}</a>
        <figcaption><strong>${esc(p.title)}</strong><span>${esc(p.caption)}</span></figcaption>
      </figure>`;
    }).join('');
    body._items = j.body.filter((b) => b.photo && byId[b.photo]).map((b) => byId[b.photo]);
    const next = posts[(posts.indexOf(j) + 1) % posts.length];
    $('.story-foot', v).innerHTML = `
      <p class="eyebrow">Keep exploring</p>
      <div class="actions actions-center">
        <a class="btn" href="#/collection/${c.id}">All ${esc(c.title)} photos</a>
        ${t ? `<a class="btn btn-outline" href="#/trip/${t.id}">The whole ${esc(t.label || t.title)} journey</a>` : ''}
        ${next !== j ? `<a class="btn btn-outline" href="#/journal/${next.id}">Next story: ${esc(next.title)}</a>` : ''}
      </div>`;
  }

  /* =====================================================================
     Journeys and destinations
     ===================================================================== */
  function renderBanner(v, x, meta, back) {
    const p = byId[x.cover];
    setCover($('.banner', v), p);
    $('.banner-media', v).outerHTML = pic(p, { cls: 'banner-media', lazy: false });
    const native = $('.banner-native', v);
    native.textContent = x.native || '';
    native.lang = langOf(trip[x.trip] || x);
    $('.banner-title', v).textContent = x.title;
    $('.banner-meta', v).textContent = meta;
    $('.banner-blurb', v).textContent = x.blurb || '';
    $('.back', v).href = back.href;
    $('.back', v).innerHTML = `&larr; ${esc(back.label)}`;
  }
  const pager = (list, x, route, noun) => {
    if (list.length < 2) return '';
    const i = list.indexOf(x);
    const prev = list[(i - 1 + list.length) % list.length];
    const next = list[(i + 1) % list.length];
    return (list.length === 2 ? [['Next', next]] : [['Previous', prev], ['Next', next]]).map(([k, y]) => `
      <a href="#/${route}/${y.id}">
        ${pic(byId[y.cover], { sizes: '(min-width: 700px) 50vw, 100vw', alt: '' })}
        <small>${k} ${noun}</small><strong>${esc(y.label || y.title)}</strong>
      </a>`).join('');
  };

  let tripMap = null, chapterIO = null, mapTimer = 0;
  function clearTrip(v) {
    clearTimeout(mapTimer);
    if (tripMap) { tripMap.map.remove(); tripMap = null; }
    if (chapterIO) { chapterIO.disconnect(); chapterIO = null; }
    $('.trip-overview', v).innerHTML = '';
    $('.chapters', v).innerHTML = '';
    $('.route-nav', v).hidden = true;
  }

  function renderCollection(id) {
    const c = col[id];
    const t = trip[c.trip];
    const items = photosIn(id);
    const v = $('.view-collection');
    clearTrip(v);
    renderBanner(v, c, `${plural(items.length, 'photograph')} · ${c.dates}`,
      t ? { href: `#/trip/${t.id}`, label: t.label || t.title } : { href: '#/collections', label: 'Collections' });
    const g = $('[data-gallery="collection"]', v);
    g.hidden = false;
    renderGallery(g, items, { meta: metaDate });
    $('.pager', v).innerHTML = pager(t ? tripCollections(t.id) : S.collections, c, 'collection', 'place');
  }

  function renderTrip(id) {
    const t = trip[id];
    const list = tripCollections(id);
    const items = photosInTrip(id);
    const v = $('.view-collection');
    clearTrip(v);
    renderBanner(v, t, `${plural(list.length, 'place')} · ${plural(items.length, 'photograph')} · ${t.dates}`, { href: '#/collections', label: 'All journeys' });
    const g = $('[data-gallery="collection"]', v);
    g.innerHTML = '';
    g.hidden = true;

    const nav = $('.route-nav', v);
    nav.hidden = false;
    $('ol', nav).innerHTML = list.map((c, k) => `<li><button type="button" data-ch="${c.id}"><span>${pad2(k + 1)}</span>${esc(c.title)}</button></li>`).join('');

    const cams = [...new Set(items.map((p) => p.exif && p.exif.camera).filter(Boolean))];
    const lenses = [...new Set(items.map((p) => p.exif && p.exif.lens).filter(Boolean))];
    const days = new Set(items.map((p) => p.date && p.date.slice(0, 10)).filter(Boolean)).size;
    $('.trip-overview', v).innerHTML = `
      <div class="ov-map" role="region" aria-label="Map of the ${esc(t.label || t.title)} route"></div>
      <div class="ov-facts">
        <p class="eyebrow">The route</p>
        <p class="ov-route">${list.map((c) => esc(c.title)).join(' &rarr; ')}</p>
        <dl class="ov-data">
          <div><dt>Photographs</dt><dd>${items.length}</dd></div>
          <div><dt>Days</dt><dd>${days || '&ndash;'}</dd></div>
          ${cams.length ? `<div class="wide"><dt>Cameras</dt><dd>${cams.map(esc).join(', ')}</dd></div>` : ''}
          ${lenses.length ? `<div class="wide"><dt>Lenses</dt><dd>${lenses.map(esc).join(', ')}</dd></div>` : ''}
        </dl>
      </div>`;
    routeMap($('.ov-map', v), [t], { onPin: (c) => goChapter(c.id) }).then((m) => {
      tripMap = m;
      if (m) mapTimer = setTimeout(() => { m.map.invalidateSize(); m.fit([t.id]); }, 120);
    });

    $('.chapters', v).innerHTML = list.map((c, k) => `
      <section class="chapter" id="ch-${c.id}" aria-labelledby="cht-${c.id}">
        <header class="chapter-head">
          <span class="chapter-no" aria-hidden="true">${pad2(k + 1)}</span>
          <div>
            <p class="chapter-native"><span lang="${langOf(t)}">${esc(c.native)}</span> &middot; ${esc(c.dates)} &middot; ${plural(photosIn(c.id).length, 'photograph')}</p>
            <h2 class="chapter-title" id="cht-${c.id}">${esc(c.title)}</h2>
            <p class="chapter-blurb">${esc(c.blurb)}</p>
          </div>
          <a class="link-arrow chapter-link" href="#/collection/${c.id}">Open ${esc(c.title)}</a>
        </header>
        <div class="gallery rows" data-gallery="ch-${c.id}"></div>
      </section>`).join('');
    list.forEach((c) => {
      const cg = $(`[data-gallery="ch-${c.id}"]`, v);
      renderGallery(cg, photosIn(c.id), { meta: metaDate });
      cg._items = items; // the viewer runs through the whole journey
    });

    const buttons = $$('[data-ch]', nav);
    chapterIO = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const cid = e.target.id.slice(3);
      buttons.forEach((b) => b.classList.toggle('is-active', b.dataset.ch === cid));
      const on = buttons.find((b) => b.dataset.ch === cid);
      if (on) $('ol', nav).scrollTo({ left: on.offsetLeft - 24, behavior: reduced ? 'auto' : 'smooth' });
    }), { rootMargin: '-35% 0px -60% 0px' });
    $$('.chapter', v).forEach((s) => chapterIO.observe(s));
    $('.pager', v).innerHTML = pager(trips, t, 'trip', 'journey');
  }

  function goChapter(id) {
    const el = document.getElementById('ch-' + id);
    if (el) el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ch]');
    if (b) goChapter(b.dataset.ch);
  });

  /* =====================================================================
     About
     ===================================================================== */
  let aboutReady = false;
  function initAbout() {
    if (aboutReady) return;
    aboutReady = true;
    const cams = [...new Set(P.map((p) => p.exif && p.exif.camera).filter(Boolean))].sort();
    const lenses = [...new Set(P.map((p) => p.exif && p.exif.lens).filter(Boolean))].sort();
    $('[data-gear]').innerHTML = [
      ['Cameras', cams.join(', ')],
      ['Lenses', lenses.join(', ')],
      ['Editing', S.editing],
    ].filter(([, x]) => x).map(([k, x]) => `<div><dt>${k}</dt><dd>${esc(x)}</dd></div>`).join('');
    $('[data-specialties]').innerHTML = categories.map((k) => `
      <li><a href="#/portfolio/${k.id}"><b>${esc(k.title)}</b><span>${esc(k.blurb)}</span><small>${plural(photosInCat(k.id).length, 'photograph')} &rarr;</small></a></li>`).join('');
    $('.view-about [data-services]').innerHTML = servicesHTML(3);
  }

  /* =====================================================================
     Contact
     ===================================================================== */
  const contact = (() => {
    const v = $('.view-contact');
    const form = $('.contact-form', v);
    const done = $('.form-done', v);
    const summary = $('.form-error', form);
    const submit = $('[data-submit]', form);
    const f = {
      name: $('#cf-name'), email: $('#cf-email'), topic: $('#cf-topic'),
      photos: $('#cf-photos'), message: $('#cf-message'), trap: $('#cf-website'),
    };
    const endpoint = ((S.contact && S.contact.endpoint) || '').trim();
    const label = endpoint ? 'Send message' : 'Continue in your email app';
    submit.textContent = label;
    const note = $('[data-form-note]', form);
    note.hidden = !!endpoint;
    note.innerHTML = `This form doesn’t send anything by itself. It opens a ready-to-send email to <b>${esc(S.email)}</b> in your email app.`;
    $('.view-contact [data-services]').innerHTML = servicesHTML(2);

    const CHECKS = {
      name: (x) => (x.trim() ? '' : 'Please enter your name.'),
      email: (x) => (!x.trim() ? 'Please enter your email address.'
        : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x.trim()) ? '' : 'Please enter a valid email address, like name@example.com.'),
      message: (x) => (x.trim().length >= 10 ? '' : x.trim() ? 'Please write a little more (at least 10 characters).' : 'Please write a message.'),
    };
    function check(key) {
      const el = f[key];
      const msg = CHECKS[key](el.value);
      const err = document.getElementById(el.id + '-err');
      err.textContent = msg;
      err.hidden = !msg;
      el.setAttribute('aria-invalid', msg ? 'true' : 'false');
      return !msg;
    }
    Object.keys(CHECKS).forEach((k) => {
      f[k].addEventListener('blur', () => { if (f[k].value) check(k); });
      f[k].addEventListener('input', () => { if (f[k].getAttribute('aria-invalid') === 'true') check(k); });
    });

    function finish(kind) {
      $('.done-title', done).textContent = kind === 'mailto' ? 'Your email is ready to send' : 'Message sent';
      $('.done-text', done).innerHTML = kind === 'mailto'
        ? `Your email app should have opened with the message filled in: press send there to deliver it. Nothing opened? Email <a href="mailto:${esc(S.email)}">${esc(S.email)}</a> directly.`
        : 'Thanks for getting in touch. Your message has been delivered.';
      form.hidden = true;
      done.hidden = false;
      done.focus();
    }
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const bad = Object.keys(CHECKS).filter((k) => !check(k));
      if (bad.length) {
        summary.textContent = bad.length === 1 ? 'Please fix the highlighted field.' : `Please fix the ${bad.length} highlighted fields.`;
        summary.hidden = false;
        f[bad[0]].focus();
        return;
      }
      summary.hidden = true;
      if (f.trap.value) { finish('sent'); return; } // only bots fill the hidden field
      const topic = f.topic.options[f.topic.selectedIndex].text;
      if (!endpoint) {
        const body = `${f.message.value.trim()}\n\n${f.photos.value.trim() ? `Photos: ${f.photos.value.trim()}\n\n` : ''}${f.name.value.trim()}\n${f.email.value.trim()}`;
        const mail = document.createElement('a');
        mail.href = `mailto:${S.email}?subject=${encodeURIComponent(`${topic}, from ${f.name.value.trim()}`)}&body=${encodeURIComponent(body)}`;
        mail.hidden = true;
        document.body.append(mail);
        mail.click();
        mail.remove();
        finish('mailto');
        return;
      }
      submit.disabled = true;
      submit.textContent = 'Sending…';
      try {
        const data = new FormData(form);
        data.append('_subject', `${topic}, from ${f.name.value.trim()}`);
        const res = await fetch(endpoint, { method: 'POST', headers: { Accept: 'application/json' }, body: data });
        if (!res.ok) throw new Error(String(res.status));
        form.reset();
        finish('sent');
      } catch {
        summary.innerHTML = `Sorry, the message couldn’t be sent. Please try again, or email <a href="mailto:${esc(S.email)}">${esc(S.email)}</a> directly.`;
        summary.hidden = false;
        summary.setAttribute('tabindex', '-1');
        summary.focus();
      } finally {
        submit.disabled = false;
        submit.textContent = label;
      }
    });
    $('[data-form-again]', done).addEventListener('click', () => { done.hidden = true; form.hidden = false; f.name.focus(); });
    $('[data-copy-email]', v).addEventListener('click', async () => toast(await copyText(S.email) ? 'Email address copied' : 'Could not copy the address'));

    return {
      show(param) {
        if (param === 'shortlist' && shortlist.size) {
          f.topic.value = 'prints';
          f.photos.value = [...shortlist].map((id) => `${byId[id].title} (${placeOf(byId[id])})`).join(', ');
        } else if ($(`option[value="${param}"]`, f.topic)) f.topic.value = param;
      },
    };
  })();

  /* =====================================================================
     Lightbox
     ===================================================================== */
  const lightbox = (() => {
    const lb = $('.lb');
    const fig = $('.lb-figure', lb);
    const source = $('.lb-picture source', lb);
    const img = $('.lb-img', lb);
    const blur = $('.lb-blur', lb);
    const strip = $('.lb-strip', lb);
    const timerBar = $('.lb-timer', lb);
    const panel = $('.lb-panel', lb);
    const infoBtn = $('.lb-info-btn', lb);
    const gridBtn = $('.lb-grid', lb);
    const favBtn = $('.lb-fav', lb);
    const imprint = $('.lb-imprint', lb);
    const errorBox = $('.lb-error', lb);
    const status = $('[data-lb-status]', lb);
    const PLAY = 5000;
    let set = [], i = 0, isOpen = false, playing = false, playTimer = 0, lastFocus = null;
    let showInfo = store.get('info') === '1', showStrip = false, triedJpeg = false;
    let mini = null, miniPin = null;

    /* Details panel: where, when, camera, related */
    const partOfDay = (h) => (h < 5 ? 'Night' : h < 8 ? 'Early morning' : h < 11 ? 'Morning' : h < 14 ? 'Midday' : h < 17 ? 'Afternoon' : h < 19 ? 'Evening' : 'Night');
    function related(p) {
      const same = photosIn(p.collection).filter((q) => q.id !== p.id).sort((a, b) => (b.category === p.category) - (a.category === p.category));
      const theme = photosInCat(p.category).filter((q) => q.collection !== p.collection);
      return [...same.slice(0, 4), ...theme.slice(0, 6)].slice(0, 6);
    }
    function fillPanel(p) {
      const c = col[p.collection];
      const t = c && trip[c.trip];
      $('.lbp-frame', panel).innerHTML = `Frame <b>${pad2(i + 1)}</b> / ${pad2(set.length)}`;
      $('.lbp-title', panel).textContent = p.title;
      $('.lbp-caption', panel).textContent = p.caption || '';
      $('.lbp-place', panel).innerHTML = c
        ? `<b>${esc(c.title)}</b> <span class="lbp-native" lang="${langOf(t)}">${esc(c.native)}</span><small>${esc(t ? t.label || t.title : '')}${cat[p.category] ? ` · ${esc(cat[p.category].title)}` : ''}</small>`
        : '';
      const ll = c && places[c.id];
      const box = $('.lbp-map', panel);
      box.hidden = !ll;
      if (ll) {
        loadLeaflet().then((L) => {
          if (!mini) {
            mini = L.map(box, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, tap: false });
            addTiles(L, mini);
            miniPin = L.marker(ll, { icon: pinIcon(L, '', tripColor(t)), interactive: false, keyboard: false }).addTo(mini);
          }
          miniPin.setIcon(pinIcon(L, '', tripColor(t)));
          miniPin.setLatLng(ll);
          mini.invalidateSize();
          mini.setView(ll, 8, { animate: false });
        }).catch(() => { box.hidden = true; });
      }
      const more = $('.lbp-more', panel);
      more.hidden = !c;
      if (c) {
        more.href = `#/collection/${c.id}`;
        more.innerHTML = `${ll ? 'Approximate location &middot; ' : ''}More from ${esc(c.title)} &rarr;`;
      }
      const when = $('.lbp-when', panel);
      if (p.date) {
        const d = new Date(p.date);
        const day = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        when.innerHTML = p.date.length > 10
          ? `${day}<span class="lbp-time"><b>${pad2(d.getHours())}:${pad2(d.getMinutes())}</b> ${partOfDay(d.getHours())}</span>`
          : day;
      } else when.textContent = 'Date not recorded';
      const e = p.exif || {};
      const rows = [
        ['Camera', e.camera && esc(e.camera)],
        ['Lens', e.lens && esc(e.lens)],
        ['Focal length', e.focal && `${e.focal} mm${e.focal35 ? ` <small>(${e.focal35} mm equiv.)</small>` : ''}`],
        ['Aperture', e.aperture && esc(e.aperture)],
        ['Shutter', e.shutter && esc(e.shutter)],
        ['ISO', e.iso],
        ['Exposure', e.ev ? `${e.ev > 0 ? '+' : ''}${e.ev} EV` : null],
      ].filter(([, x]) => x);
      const quick = [e.aperture, e.shutter, e.iso && `ISO ${e.iso}`, e.focal35 && `${e.focal35} mm`].filter(Boolean);
      $('.lbp-exif', panel).innerHTML = rows.length
        ? `<div class="lbp-strip">${quick.map((s) => `<span>${esc(s)}</span>`).join('')}</div>` + rows.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')
        : '<p class="lbp-none">Camera settings weren’t recorded for this photo.</p>';
      $('.lbp-related', panel).innerHTML = related(p).map((r) =>
        `<button type="button" data-rel="${r.id}" aria-label="${esc(r.title)}, ${esc(placeOf(r))}">${pic(r, { sizes: '110px', alt: '' })}</button>`).join('');
    }
    panel.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rel]');
      if (b) {
        const k = set.findIndex((q) => q.id === b.dataset.rel);
        if (k >= 0) render(k);
        else {
          set = photosIn(byId[b.dataset.rel].collection);
          if (showStrip) buildStrip();
          render(set.findIndex((q) => q.id === b.dataset.rel));
        }
        $('.lb-close', lb).focus({ preventScroll: true });
      }
      if (e.target.closest('.lbp-more')) close();
    });

    // Film-camera style date stamp, pinned to the photo's lower-right corner
    function setImprint(p) {
      if (!p.date) { imprint.textContent = ''; return; }
      const d = new Date(p.date);
      imprint.textContent = `'${String(d.getFullYear()).slice(2)} ${d.getMonth() + 1} ${d.getDate()}`;
    }
    function placeImprint() {
      if (!img.naturalWidth) return;
      const r = img.getBoundingClientRect();
      const fr = fig.getBoundingClientRect();
      imprint.style.right = `${fr.right - r.right + Math.max(10, r.width * 0.025)}px`;
      imprint.style.bottom = `${fr.bottom - r.bottom + Math.max(8, r.height * 0.03)}px`;
      imprint.style.fontSize = `${Math.max(11, Math.min(22, r.width * 0.022))}px`;
    }
    new ResizeObserver(() => { if (isOpen) { sizeBox(); placeImprint(); } }).observe(fig);

    function setInfo(on) {
      showInfo = on;
      lb.classList.toggle('show-panel', on);
      infoBtn.setAttribute('aria-pressed', on);
      store.set('info', on ? '1' : '0');
      if (on && set[i]) fillPanel(set[i]);
      setTimeout(() => { placeImprint(); if (on && mini) mini.invalidateSize(); }, 420);
    }
    infoBtn.addEventListener('click', () => setInfo(!showInfo));

    function buildStrip() {
      strip.innerHTML = set.map((p, n) => `<button type="button" data-n="${n}" aria-label="${esc(p.title)}">${pic(p, { sizes: '110px', alt: '' })}</button>`).join('');
    }
    function markStrip(instant) {
      $$('button', strip).forEach((b, n) => (n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
      const on = strip.children[i];
      if (on) strip.scrollTo({ left: on.offsetLeft - strip.clientWidth / 2 + on.offsetWidth / 2, behavior: instant || reduced ? 'auto' : 'smooth' });
    }
    function setStrip(on) {
      showStrip = on;
      strip.hidden = !on;
      gridBtn.setAttribute('aria-pressed', on);
      gridBtn.setAttribute('aria-label', on ? 'Hide thumbnails' : 'Show thumbnails');
      if (on) { buildStrip(); markStrip(true); }
    }
    gridBtn.addEventListener('click', () => setStrip(!showStrip));
    strip.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) render(+b.dataset.n); });

    // The displayed size decides between the AVIF sizes and the 2400 px JPEG
    // The photo's box: as large as the stage allows, at its own aspect ratio
    function fit(p) {
      const fr = fig.getBoundingClientRect();
      const k = Math.min(fr.width / p.w, fr.height / p.h) || 0;
      const shown = Math.max(1, Math.floor(p.w * k));
      return { shown, h: Math.max(1, Math.floor(p.h * k)), needFull: shown * (window.devicePixelRatio || 1) > 1700 && scaled(p, FULL)[0] > 1600 };
    }
    function sizeBox() {
      const p = set[i];
      if (!p) return;
      const { shown, h } = fit(p);
      [img, blur].forEach((el) => { el.style.width = shown + 'px'; el.style.height = h + 'px'; });
    }
    function loadImage(p) {
      const { shown, needFull } = fit(p);
      if (needFull || triedJpeg) {
        source.removeAttribute('srcset');
        img.removeAttribute('srcset');
      } else {
        source.setAttribute('sizes', `${Math.ceil(shown)}px`);
        source.setAttribute('srcset', avifSet(p));
        img.setAttribute('sizes', `${Math.ceil(shown)}px`);
        img.setAttribute('srcset', jpgSet(p));
      }
      img.src = fullSrc(p);
    }
    img.addEventListener('load', () => {
      if (!isOpen) return;
      img.classList.add('is-loaded');
      fig.classList.add('loaded');
      fig.classList.remove('is-loading');
      requestAnimationFrame(placeImprint);
    });
    img.addEventListener('error', () => {
      if (!isOpen || !img.getAttribute('src')) return;
      if (!triedJpeg) { triedJpeg = true; loadImage(set[i]); return; }
      fig.classList.remove('is-loading');
      errorBox.hidden = false;
      status.textContent = 'This photo couldn’t be loaded.';
    });
    $('button', errorBox).addEventListener('click', () => {
      triedJpeg = false;
      errorBox.hidden = true;
      fig.classList.add('is-loading');
      loadImage(set[i]);
    });

    const preload = (k) => {
      const p = set[(k + set.length) % set.length];
      if (!p) return;
      const { shown, needFull } = fit(p);
      const pre = new Image();
      if (needFull) { pre.src = fullSrc(p); return; }
      pre.sizes = `${Math.ceil(shown)}px`;
      pre.srcset = avifSet(p);
    };

    function syncFav() {
      const p = set[i];
      if (!p) return;
      const on = shortlist.has(p.id);
      favBtn.setAttribute('aria-pressed', on);
      favBtn.setAttribute('aria-label', on ? 'Remove from shortlist' : 'Add to shortlist');
    }
    favBtn.addEventListener('click', () => set[i] && toggleFav(set[i].id));

    function render(k, first) {
      i = (k + set.length) % set.length;
      const p = set[i];
      fig.classList.remove('is-zoomed', 'loaded');
      img.style.transform = '';
      img.classList.remove('is-loaded');
      fig.classList.add('is-loading');
      errorBox.hidden = true;
      triedJpeg = false;
      blur.src = p.blur;
      img.alt = altOf(p);
      sizeBox();
      loadImage(p);
      if (img.complete && img.naturalWidth && img.currentSrc) { img.classList.add('is-loaded'); fig.classList.add('loaded'); fig.classList.remove('is-loading'); }
      setImprint(p);
      if (showInfo) fillPanel(p);
      const place = placeOf(p);
      $('.lb-place', lb).textContent = [place, fmtDate(p.date)].filter(Boolean).join(' · ');
      $('.lb-title', lb).textContent = p.title;
      $('.lb-caption', lb).textContent = p.caption || '';
      $('.lb-count', lb).innerHTML = `<b>${pad2(i + 1)}</b> / ${pad2(set.length)}`;
      status.textContent = `Photo ${i + 1} of ${set.length}: ${p.title}${place ? `, ${place}` : ''}.`;
      syncFav();
      if (showStrip) markStrip(first);
      preload(i + 1);
      preload(i - 1);
      if (playing) schedulePlay();
    }

    function schedulePlay() {
      clearTimeout(playTimer);
      timerBar.classList.remove('run');
      void timerBar.offsetWidth;
      timerBar.style.setProperty('--dur', PLAY + 'ms');
      timerBar.classList.add('run');
      playTimer = setTimeout(() => render(i + 1), PLAY);
    }
    function setPlaying(on) {
      playing = on;
      lb.classList.toggle('is-playing', on);
      $('.lb-play', lb).setAttribute('aria-label', on ? 'Pause slideshow' : 'Play slideshow');
      if (on) schedulePlay(); else { clearTimeout(playTimer); timerBar.classList.remove('run'); }
    }

    function open(items, k, opener) {
      if (!items.length) return;
      set = items;
      if (!isOpen) {
        lastFocus = opener || document.activeElement;
        lb.hidden = false;
        lb.classList.toggle('show-panel', showInfo);
        infoBtn.setAttribute('aria-pressed', showInfo);
        setModal([lb, $('.toast')]);
        requestAnimationFrame(() => lb.classList.add('is-open'));
        isOpen = true;
      }
      if (showStrip) buildStrip();
      render(Math.max(0, k), true);
      $('.lb-close', lb).focus({ preventScroll: true });
    }
    function close(fromRoute) {
      if (!isOpen) return;
      isOpen = false;
      setPlaying(false);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      lb.classList.remove('is-open');
      setModal(null);
      setTimeout(() => { if (!isOpen) lb.hidden = true; }, 300);
      if (!fromRoute && location.hash.startsWith('#/photo/')) history.replaceState(null, '', lastHash || '#/');
      if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    }

    async function share() {
      const p = set[i];
      const url = `${location.origin}${location.pathname}#/photo/${p.id}`;
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({ title: `${p.title} — ${S.name}`, url }); return; } catch { /* cancelled: fall back to copying */ }
      }
      toast(await copyText(url) ? 'Link copied' : 'Could not copy the link');
    }

    $('.lb-prev', lb).addEventListener('click', () => render(i - 1));
    $('.lb-next', lb).addEventListener('click', () => render(i + 1));
    $('.lb-close', lb).addEventListener('click', () => close());
    $('.lb-play', lb).addEventListener('click', () => setPlaying(!playing));
    $('.lb-share', lb).addEventListener('click', share);
    $('.lb-full', lb).addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (lb.requestFullscreen) lb.requestFullscreen().catch(() => {});
    });
    $('.lb-bg', lb).addEventListener('click', () => close());
    $('.lb-stage', lb).addEventListener('click', (e) => { if (e.target === e.currentTarget || e.target === fig) close(); });

    // Zoom on click (desktop)
    let sx = 0, sy = 0, moved = false, down = false;
    img.addEventListener('click', () => {
      if (moved) return;
      const z = fig.classList.toggle('is-zoomed');
      if (!z) img.style.transform = '';
      if (z && playing) setPlaying(false);
    });
    fig.addEventListener('mousemove', (e) => {
      if (!fig.classList.contains('is-zoomed')) return;
      const r = img.getBoundingClientRect();
      img.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
      img.style.transform = 'scale(2.2)';
    });

    // Swipe
    const stage = $('.lb-stage', lb);
    stage.addEventListener('pointerdown', (e) => { down = true; moved = false; sx = e.clientX; sy = e.clientY; });
    stage.addEventListener('pointermove', (e) => { if (down && Math.abs(e.clientX - sx) > 10) moved = true; });
    stage.addEventListener('pointerup', (e) => {
      down = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!fig.classList.contains('is-zoomed') && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) render(i + (dx < 0 ? 1 : -1));
      setTimeout(() => { moved = false; }, 0);
    });

    document.addEventListener('keydown', (e) => {
      if (!isOpen || e.altKey || e.ctrlKey || e.metaKey) return;
      const onButton = e.target.closest && e.target.closest('button, a');
      if (e.key === 'ArrowRight') render(i + 1);
      else if (e.key === 'ArrowLeft') render(i - 1);
      else if (e.key === 'Escape') {
        if (fig.classList.contains('is-zoomed')) { fig.classList.remove('is-zoomed'); img.style.transform = ''; } else close();
      } else if (e.key === ' ' && !onButton) { e.preventDefault(); setPlaying(!playing); }
      else if (e.key.toLowerCase() === 'f') $('.lb-full', lb).click();
      else if (e.key.toLowerCase() === 'g') setStrip(!showStrip);
      else if (e.key.toLowerCase() === 'i') setInfo(!showInfo);
    });

    return { open, close, syncFav, isOpen: () => isOpen };
  })();

  /* =====================================================================
     Menu, header and scroll
     ===================================================================== */
  const header = $('.header');
  const menu = (() => {
    const btn = $('.menu-btn');
    const el = $('#menu');
    const label = $('.menu-btn-label', btn);
    let open = false;
    function set(on, restoreFocus) {
      if (on === open) return;
      open = on;
      btn.setAttribute('aria-expanded', on);
      label.textContent = on ? 'Close' : 'Menu';
      document.body.classList.toggle('menu-open', on);
      if (on) {
        el.hidden = false;
        requestAnimationFrame(() => el.classList.add('is-open'));
        setModal([header, el, $('.toast')]);
        $('a', el).focus();
      } else {
        el.classList.remove('is-open');
        setModal(null);
        setTimeout(() => { if (!open) el.hidden = true; }, 250);
        if (restoreFocus) btn.focus();
      }
    }
    btn.addEventListener('click', () => set(!open));
    el.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) set(false, true); });
    matchMedia('(min-width: 980px)').addEventListener('change', (m) => { if (m.matches) set(false); });
    return { set };
  })();

  const bleed = new Set(['home', 'collection', 'story']);
  const bar = $('.progress span');
  let currentView = null;
  function updateHeader() {
    header.classList.toggle('is-solid', scrollY > 24 || !bleed.has(currentView));
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  }
  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { updateHeader(); ticking = false; });
  }, { passive: true });

  // Skip link: focus the current page's heading instead of following the in-page hash
  $('.skip-link').addEventListener('click', (e) => {
    e.preventDefault();
    const v = $(`.view[data-view="${currentView}"]`);
    const h = v && $('h1', v);
    (h || $('#main-content')).focus();
  });

  /* =====================================================================
     Routing
     ===================================================================== */
  const views = Object.fromEntries($$('.view').map((v) => [v.dataset.view, v]));
  const navFor = { home: 'home', portfolio: 'portfolio', collections: 'collections', collection: 'collections', journal: 'journal', story: 'journal', about: 'about', contact: 'contact' };
  const metaDesc = $('meta[name="description"]');
  const DEFAULT_TITLE = document.title;
  const DEFAULT_DESC = metaDesc.content;
  let lastHash = '#/', booted = false;

  function show(name, { render, section, title, description } = {}) {
    const changed = currentView !== name;
    if (changed) Object.entries(views).forEach(([k, v]) => { v.hidden = k !== name; });
    currentView = name;
    if (render) render();
    document.title = title || DEFAULT_TITLE;
    metaDesc.content = description || DEFAULT_DESC;
    $$('[data-nav]').forEach((a) => (a.dataset.nav === navFor[name] ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    observeReveals(views[name]);
    const target = section && document.getElementById(section);
    if (target) requestAnimationFrame(() => target.scrollIntoView({ behavior: changed || reduced ? 'auto' : 'smooth' }));
    else if (changed || render) window.scrollTo(0, 0);
    updateHeader();
    if (booted) {
      const heading = target ? $('h2', target) : $('h1', views[name]);
      if (heading) {
        if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
  }
  const notFound = () => show('notfound', { title: `Page not found — ${S.name}` });
  const parts = () => location.hash.replace(/^#\/?/, '').split('/').map((s) => { try { return decodeURIComponent(s); } catch { return s; } });

  function route() {
    if (location.hash && !location.hash.startsWith('#/')) return; // plain in-page anchors
    const [a = '', b = ''] = parts();
    if (a !== 'photo') {
      lastHash = location.hash || '#/';
      if (lightbox.isOpen()) lightbox.close(true);
    }
    const n = S.name;
    switch (a) {
      case '':
        return show('home');
      case 'portfolio': case 'archive':
        if (b && b !== 'shortlist' && !cat[b]) return notFound();
        return show('portfolio', {
          render: () => portfolio.show(b),
          title: (cat[b] ? `${cat[b].title} — ` : b === 'shortlist' ? 'Shortlist — ' : '') + `Portfolio — ${n}`,
          description: cat[b] ? `${cat[b].title}: ${cat[b].blurb} ${plural(photosInCat(b).length, 'travel photograph')} from ${andList(countries)}.`
            : `Browse ${plural(P.length, 'travel photograph')} from ${andList(countries)} by theme, journey or place.`,
        });
      case 'collections': case 'trips': case 'destinations': case 'themes': case 'map': case 'journey':
        return show('collections', {
          render: initCollections,
          section: { trips: 'journeys', destinations: 'journeys', themes: 'themes', map: 'map', journey: 'map' }[a],
          title: `Collections — ${n}`,
          description: `Journeys, themes and a map of every place photographed for ${n} in ${andList(countries)}.`,
        });
      case 'journal':
        if (b) {
          const j = postById[b];
          return j ? show('story', { render: () => renderStory(b), title: `${j.title} — ${n}`, description: j.excerpt }) : notFound();
        }
        return show('journal', { render: initJournal, title: `Journal — ${n}`, description: `Stories from the road: ${posts.slice(0, 3).map((j) => j.title).join(', ')} and more.` });
      case 'about':
        return show('about', { render: initAbout, title: `About — ${n}`, description: S.about });
      case 'contact':
        return show('contact', { render: () => contact.show(b), title: `Contact — ${n}`, description: 'Get in touch about a photograph, prints and licensing, or a session.' });
      case 'trip':
        if (!trip[b]) return notFound();
        return show('collection', { render: () => renderTrip(b), title: `${trip[b].label || trip[b].title} — ${n}`, description: trip[b].blurb });
      case 'collection':
        if (!col[b]) return notFound();
        return show('collection', { render: () => renderCollection(b), title: `${col[b].title} — ${n}`, description: col[b].blurb });
      case 'photo': {
        const p = byId[b];
        if (!p) return notFound();
        if (!currentView) show('home');
        lightbox.open(allSorted, allSorted.indexOf(p));
        return undefined;
      }
      default:
        return notFound();
    }
  }
  window.addEventListener('hashchange', route);
  // Re-run the route when a link points at the page we're already on (e.g. back to the top)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#/"]');
    if (a && !e.defaultPrevented && a.getAttribute('href') === location.hash && !a.closest('.tile, .chat')) { e.preventDefault(); route(); }
  });

  // Hooks for chat.js
  window.portfolio = {
    openPhoto(id) { const k = allSorted.findIndex((p) => p.id === id); if (k >= 0) lightbox.open(allSorted, k); },
    placeOf,
    fmtDate,
  };

  /* ---------- Boot ---------- */
  initHome();
  route();
  booted = true;
})();
