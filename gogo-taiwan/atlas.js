/* GoGo Taiwan travel notebook. No accounts, tracking, keys or autoplay media. */
(() => {
  'use strict';
  const root = document.querySelector('[data-gogo-atlas]');
  if (!root) return;
  const base = root.dataset.assets;
  const pageTitle = document.title;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const http = value => /^https?:\/\//i.test(value || '') ? esc(value) : '#';
  const stamp = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  const anchor = (url, text, cls = '') => `<a class="${cls}" href="${http(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
  const route = (kind, value, point) => `#atlas/${kind}/${encodeURIComponent(value)}${point ? `/${encodeURIComponent(point)}` : ''}`;
  const shape = name => ({
    compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',
    pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    book: '<path d="M12 5c-4-3-9-2-9-2v16s5-1 9 2c4-3 9-2 9-2V3s-5-1-9 2Zm0 0v16"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18"/>',
    wave: '<path d="M2 8q3-4 6 0t6 0 6 0M2 14q3-4 6 0t6 0 6 0M2 20q3-4 6 0t6 0 6 0"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
  }[name] || '');
  const icon = name => `<svg class="ga-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${shape(name)}</svg>`;
  let data, geometry, overviewMap, lessonMap, currentLesson, activePoint, lastRegion = 'all';
  let overviewSignature = '', lessonSignature = '', initial = true, viewKey = '';
  const find = selector => root.querySelector(selector);
  const allPlaces = () => data.lessons.flatMap(l => l.places.map(p => ({...p, lesson: l})));
  const photo = (place, lesson) => ({
    src: base + (place.photo?.path || lesson.image),
    alt: place.photo?.alt || `${lesson.title} — source episode thumbnail, not a location photograph`,
    label: place.photo ? 'Location photo' : 'Episode preview',
  });
  const lessonById = id => data.lessons.find(l => l.id === id);
  const mapped = lesson => lesson.places.filter(p => p.located);
  const displayRegion = code => `${data.regions[code].name} · ${data.regions[code].nameEn}`;
  const compactName = place => place.name.split('（')[0];

  function shell() {
    const options = Object.values(data.regions).sort((a, b) => a.nameEn.localeCompare(b.nameEn));
    root.innerHTML = `
      <header class="ga-masthead">
        <a class="ga-wordmark" href="#atlas">${icon('compass')}<span>GoGo Taiwan<small>我的台灣旅行筆記</small></span></a>
        <span class="ga-edition">A growing travel notebook · First 3 lessons</span>
      </header>
      <div class="ga-overview" data-overview>
        <div class="ga-intro"><div><p class="ga-kicker">Learn the places behind the words</p>
          <h2>Put Taiwan on your mental map.</h2>
          <p>Pick a region. Peek at a place. Follow the story.</p></div>
          <div class="ga-passport" aria-label="This pilot covers northern Taiwan"><span>北</span><strong>Northern<br>Taiwan</strong><small>河岸 · 溫泉 · 漁港</small></div>
        </div>
        <div class="ga-toolbar">
          <div class="ga-region-tabs" aria-label="Covered regions">
            <button type="button" data-region="all" aria-pressed="true">${icon('globe')}All Taiwan</button>
            <button type="button" data-region="63000" aria-pressed="false">臺北 Taipei</button>
            <button type="button" data-region="65000" aria-pressed="false">新北 New Taipei</button>
            <button type="button" data-region="10017" aria-pressed="false">基隆 Keelung</button>
          </div>
          <label class="ga-region-select"><span class="ga-sr">Explore any county or city</span><select data-region-select aria-label="Explore any county or city"><option value="all">All counties & cities</option>${options.map(r => `<option value="${r.code}">${esc(displayRegion(r.code))}</option>`).join('')}</select></label>
        </div>
        <div class="ga-explorer">
          <div class="ga-map-wrap"><div class="ga-map ga-map-main" data-overview-map aria-label="Interactive Taiwan county map"></div>
            <div class="ga-map-instruction">${icon('pin')}Click a region, then a photo pin. Nearby stops group together.</div>
          </div>
          <aside class="ga-sidebar" aria-label="Region and lesson explorer">
            <div class="ga-region-heading"><p class="ga-kicker" data-region-kicker>Begin in the north</p><h3 data-region-title>Three lessons, one bigger picture.</h3><p data-region-intro></p></div>
            <div class="ga-statline" data-region-stats></div>
            <div class="ga-lesson-cards" data-lesson-cards></div>
            <details class="ga-region-stops"><summary>Browse the mapped places as a list</summary><div data-region-stops></div></details>
          </aside>
        </div>
        <p class="ga-map-legend"><span><i class="ga-legend-fill"></i>Covered by these lessons</span><span><i class="ga-legend-fill ga-legend-muted"></i>More lessons to come</span><span>Map anchors, not navigation instructions</span></p>
        <div class="ga-orientation"><span>${icon('wave')}</span><div><strong>One river. Two cities. A different coastline.</strong><p>Dadaocheng is in Taipei City. Tamsui, Bali and Jinshan are in New Taipei. Keelung is a separate port city to the northeast.</p></div></div>
      </div>
      <div data-lesson-view hidden></div>
      <div class="ga-status ga-sr" role="status" aria-live="polite" data-status></div>
      <footer class="ga-footer"><p>Slow down. Notice the geography. Keep a few useful words.</p><details><summary>Sources, photos & map credits</summary><div data-credits></div></details></footer>`;
    root.addEventListener('click', event => {
      const region = event.target.closest('[data-region]');
      if (region) navigate('region', region.dataset.region);
      const locate = event.target.closest('[data-locate]');
      if (locate) selectPlace(locate.dataset.locate, true, false, true);
      const print = event.target.closest('[data-print]');
      if (print) window.print();
    });
    find('[data-region-select]').addEventListener('change', event => navigate('region', event.target.value));
    find('[data-credits]').innerHTML = `
      <p>${esc(data.method)}</p><p>Checked ${esc(data.checked)}. These are historical episodes; access and businesses can change. No opening hours or prices are assumed current.</p>
      <p>Episode covers: 民視綜藝娛樂 Formosa TV Entertainments, linked to their original YouTube episodes. A cover used in a pin is labelled “Episode preview”; it is not presented as a photograph of that location.</p>
      <p>County boundaries: 內政部／內政部國土測繪中心, COUNTY_MOI_1140318 (18 March 2025), via ${anchor('https://github.com/plotdb/pdmaptw', 'pdmaptw')}. ${anchor('https://data.gov.tw/license', 'Open Government Data License 1.0')}. Simplified for orientation, not measurement. Offshore islands remain at their real coordinates.</p>
      <p>Map software: ${anchor('https://leafletjs.com/', 'Leaflet 1.9.4')} (BSD-2-Clause), ${anchor('https://github.com/Leaflet/Leaflet.markercluster', 'MarkerCluster 1.5.3')} (MIT). Base-map credits appear on each map.</p>
      <p>Licensed location photos below may be visually cropped to fit; their original files and licences are linked. No claim is made that they are frames from the source episodes.</p>
      <ul>${allPlaces().filter(p => p.photo).map(p => `<li>${esc(p.name)}: ${anchor(p.photo.source, p.photo.creator)} · ${anchor(p.photo.licenseUrl, p.photo.license)}</li>`).join('')}</ul>`;
  }

  function navigate(kind, value, point) {
    if (kind === 'region') overviewSignature = '';
    const hash = kind === 'region' && value === 'all' ? '#atlas' : route(kind, value, point);
    if (location.hash === hash) render(); else location.hash = hash;
  }

  function readRoute() {
    let parts;
    try { parts = location.hash.slice(1).split('/').map(decodeURIComponent); } catch { return {kind: 'region', value: 'all'}; }
    if (parts[0] !== 'atlas') return {kind: 'region', value: 'all'};
    if (parts[1] === 'lesson' && lessonById(parts[2])) return {kind: 'lesson', value: parts[2], point: parts[3]};
    if (parts[1] === 'region' && data.regions[parts[2]]) return {kind: 'region', value: parts[2]};
    return {kind: 'region', value: 'all'};
  }

  function lessonCard(lesson, region) {
    const places = lesson.places.filter(p => p.located && (region === 'all' || p.region === region));
    return `<a class="ga-lesson-card" style="--trip:${lesson.color}" href="${route('lesson', lesson.id)}">
      <div class="ga-cover"><img src="${base + lesson.image}" alt="${esc(lesson.title)} — episode preview" loading="lazy" width="480" height="360"><span>Lesson ${lesson.id.padStart(2, '0')}</span></div>
      <div class="ga-card-text"><p class="ga-card-meta">Ep${esc(lesson.episode)} · ${esc(lesson.published.slice(0, 4))} · ${places.length} map anchors${region !== 'all' ? ' here' : ''}</p><h4>${esc(lesson.shortTitle)}</h4><p lang="zh-Hant">${esc(lesson.title)}</p><span class="ga-card-action">Open the field guide</span></div></a>`;
  }

  function renderOverview(region) {
    document.title = pageTitle;
    lastRegion = region;
    currentLesson = null;
    find('[data-overview]').hidden = false;
    find('[data-lesson-view]').hidden = true;
    root.querySelectorAll('[data-region]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.region === region)));
    find('[data-region-select]').value = region;
    const lessons = data.lessons.filter(l => region === 'all' || l.regions.includes(region));
    const places = allPlaces().filter(p => p.located && (region === 'all' || p.region === region));
    find('[data-region-kicker]').textContent = region === 'all' ? 'Begin in the north' : data.regions[region].name;
    find('[data-region-title]').textContent = region === 'all' ? 'Three lessons, one bigger picture.' : data.regions[region].nameEn;
    find('[data-region-intro]').textContent = region === 'all' ? 'Follow the water from the old city to hot springs, fishing villages and the open coast.' : data.regions[region].intro;
    find('[data-region-stats]').innerHTML = `<span>${lessons.length} ${lessons.length === 1 ? 'lesson' : 'lessons'}</span><span>${places.length} map anchors</span>`;
    find('[data-lesson-cards]').innerHTML = lessons.length ? lessons.map(l => lessonCard(l, region)).join('') : `<div class="ga-empty"><h4>A blank page for now.</h4><p>This pilot covers Taipei, New Taipei and Keelung. This region can join the notebook when its lessons are added.</p><button type="button" data-region="all">Return to the first three lessons</button></div>`;
    find('[data-region-stops]').innerHTML = places.length ? places.map(p => `<a href="${route('lesson', p.lesson.id, p.id)}"><strong>${esc(compactName(p))}</strong><span>Lesson ${p.lesson.id} · ${esc(p.nameEn)}</span></a>`).join('') : '<p>No mapped places in this pilot yet.</p>';
    if (window.L) {
      overviewMap ||= createMap(find('[data-overview-map]'), true);
      overviewMap.invalidateSize();
      overviewMap.eachRegion((layer, code) => layer.setStyle(regionStyle(code, region)));
      overviewMap.setPlaces(places);
      if (overviewSignature !== region) { overviewMap.focusRegion(region); overviewSignature = region; }
    }
    announce(region === 'all' ? 'Showing the first three lessons across northern Taiwan.' : `${displayRegion(region)}. ${lessons.length} lessons, ${places.length} mapped places.`);
  }

  function stopCard(place, lesson) {
    const image = photo(place, lesson);
    return `<article class="ga-stop ${place.located ? '' : 'ga-stop-unlocated'}" id="ga-stop-${place.id}" data-stop="${place.id}">
      <div class="ga-stop-top"><span class="ga-stop-number">${String(place.order).padStart(2, '0')}</span><div><p class="ga-place-kind">${esc(data.regions[place.region].nameEn)} · ${place.located ? place.approximate ? 'Area anchor' : 'Place anchor' : 'Not pinned'}</p><h4 lang="zh-Hant">${esc(place.name)}</h4><p class="ga-stop-english">${esc(place.nameEn)}</p></div></div>
      <div class="ga-stop-body"><div class="ga-stop-image"><img src="${image.src}" alt="${esc(image.alt)}" loading="lazy" width="480" height="320"><span>${image.label}</span></div><div>
        <p>${esc(place.description)}</p>${place.address ? `<p class="ga-address"><strong>Address / area</strong><span lang="zh-Hant">${esc(place.address)}</span></p>` : ''}
        ${!place.located ? '<p class="ga-location-warning">The exact filming location is unverified. This stop stays in the story, but has no invented map pin.</p>' : ''}
        <div class="ga-stop-actions">${place.located ? `<button type="button" data-locate="${place.id}">${icon('pin')}Find on map</button>` : ''}${anchor(`${lesson.youtubeUrl}&t=${place.seconds}s`, `Watch at ${stamp(place.seconds)}`)}</div>
      </div></div>
      <details class="ga-place-sources"><summary>Visit notes & location sources</summary><p>${esc(place.precision)}</p>${place.visitNotes.map(n => `<p>${esc(n)}</p>`).join('')}
        ${place.subStops.length ? `<p>Also in this segment: ${place.subStops.map(s => `${esc(s.name)} (${stamp(s.timestampSeconds)})`).join('; ')}.</p>` : ''}
        <ul>${place.sources.map(s => `<li>${anchor(s.url, s.title)}</li>`).join('')}</ul>
        ${place.photo ? `<p>Photo: ${anchor(place.photo.source, place.photo.creator)} · ${anchor(place.photo.licenseUrl, place.photo.license)}. Displayed as a cropped thumbnail.</p>` : ''}
      </details></article>`;
  }

  function renderLesson(lesson, point) {
    document.title = `Lesson ${lesson.id}: ${lesson.shortTitle} · GoGo Taiwan`;
    find('[data-overview]').hidden = true;
    const panel = find('[data-lesson-view]');
    panel.hidden = false;
    currentLesson = lesson;
    if (lessonSignature !== lesson.id) {
      if (lessonMap) { lessonMap.remove(); lessonMap = null; }
      panel.innerHTML = `
        <nav class="ga-breadcrumb" aria-label="Notebook navigation"><a href="${lastRegion === 'all' ? '#atlas' : route('region', lastRegion)}">${icon('globe')}Back to the Taiwan map</a><span>Lesson ${lesson.id.padStart(2, '0')}</span></nav>
        <header class="ga-lesson-heading" style="--trip:${lesson.color}"><div><p class="ga-kicker">Lesson ${lesson.id.padStart(2, '0')} · GoGo Taiwan Ep${esc(lesson.episode)}</p><h2 tabindex="-1" data-lesson-title>${esc(lesson.shortTitle)}</h2><p class="ga-zh-title" lang="zh-Hant">${esc(lesson.title)}</p><p>${esc(lesson.summary)}</p>
          <div class="ga-lesson-links">${anchor(lesson.youtubeUrl, 'Watch the source episode', 'ga-primary-link')}${anchor(lesson.lingqUrl, 'LingQ lesson (account access required)')}<button type="button" data-print>Print these notes</button></div></div>
          <figure><img src="${base + lesson.image}" alt="${esc(lesson.title)}" width="480" height="360"><figcaption>Source episode preview · uploaded ${esc(lesson.published)}</figcaption></figure></header>
        <div class="ga-lesson-layout"><aside class="ga-lesson-aside"><div class="ga-lesson-map" data-lesson-map aria-label="Map of this lesson's verified location anchors"></div>
          <div class="ga-geography"><h3>${icon('compass')}Where you are</h3><p>${esc(lesson.geography)}</p><p class="ga-secondary">${mapped(lesson).length} mapped anchors · ${lesson.places.length - mapped(lesson).length} unpinned entries. Not a navigation route.</p></div>
          <div class="ga-mini-itinerary"><h3>Find a stop</h3>${lesson.places.map(p => `<a href="${route('lesson', lesson.id, p.id)}"><span>${p.order}</span>${esc(compactName(p))}${!p.located ? '<small>Unpinned</small>' : ''}</a>`).join('')}</div>
        </aside><div class="ga-itinerary"><div class="ga-itinerary-heading"><h3>The episode, place by place</h3><p>The programme’s order—not a promise that it all fits into one day.</p></div>
          ${lesson.places.map(p => stopCard(p, lesson)).join('')}
          ${lesson.segments.length ? `<details class="ga-segment-list"><summary>Full segment sequence, including return visits</summary><ol>${lesson.segments.map(s => `<li>${esc(s.name)} · ${stamp(s.timestampSeconds)}${s.note ? `<p>${esc(s.note)}</p>` : ''}</li>`).join('')}</ol></details>` : ''}
          <section class="ga-vocabulary"><h3>A few words to take with you</h3><dl>${lesson.vocabulary.map(w => `<div><dt lang="zh-Hant">${esc(w.word)}${w.pinyin ? `<small>${esc(w.pinyin)}</small>` : ''}</dt><dd>${esc(w.meaning)}</dd></div>`).join('')}</dl></section>
          <div class="ga-lesson-pagination">${data.lessons.map(l => `<a href="${route('lesson', l.id)}" ${l.id === lesson.id ? 'aria-current="page"' : ''}>Lesson ${l.id}: ${esc(l.shortTitle)}</a>`).join('')}</div>
        </div></div>`;
      if (window.L) {
        lessonMap = createMap(find('[data-lesson-map]'), false);
        lessonMap.setPlaces(lesson.places.filter(p => p.located).map(p => ({...p, lesson})));
        lessonMap.fitPlaces();
      }
      lessonSignature = lesson.id;
    }
    if (lessonMap) { lessonMap.invalidateSize(); }
    activePoint = null;
    if (point && lesson.places.some(p => p.id === point)) selectPlace(point, true, false);
    announce(`Lesson ${lesson.id}: ${lesson.titleEn}. ${lesson.places.length} waypoint entries.`);
  }

  function selectPlace(id, focusMap = false, scrollCard = true, bringMap = false) {
    if (!currentLesson) return;
    const place = currentLesson.places.find(p => p.id === id);
    if (!place) return;
    activePoint = id;
    panelSelect(id);
    history.replaceState(null, '', route('lesson', currentLesson.id, id));
    if (focusMap && place.located && lessonMap) lessonMap.showPlace(id);
    if (bringMap && place.located) find('[data-lesson-map]').scrollIntoView({behavior: reduced ? 'instant' : 'smooth', block: 'center'});
    const card = root.querySelector(`[data-stop="${CSS.escape(id)}"]`);
    if (scrollCard && card) card.scrollIntoView({behavior: reduced ? 'instant' : 'smooth', block: 'nearest'});
    announce(`${place.nameEn}. ${place.located ? 'Selected on the lesson map.' : 'Location unverified; this entry has no map pin.'}`);
  }

  function panelSelect(id) {
    root.querySelectorAll('[data-stop]').forEach(card => card.classList.toggle('ga-stop-selected', card.dataset.stop === id));
  }

  function regionStyle(code, selected) {
    const covered = ['63000', '65000', '10017'].includes(code);
    return {color: selected === code ? '#004b52' : '#537a80', weight: selected === code ? 2.8 : 1,
      fillColor: selected === code ? '#e8a76a' : covered ? '#55b8a6' : '#e4eee4',
      fillOpacity: selected === code ? .68 : covered ? .66 : .62};
  }

  function createMap(element, overview) {
    const L = window.L;
    element.setAttribute('role', 'region');
    const map = L.map(element, {scrollWheelZoom: false, maxZoom: 19, minZoom: 5, zoomControl: false, preferCanvas: false});
    L.control.zoom({position: 'topright'}).addTo(map);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19, subdomains: 'abcd', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    }).addTo(map);
    const regionLayers = new Map();
    L.geoJSON(geometry, {
      style: f => ({...regionStyle(f.properties.code, 'all'), fillOpacity: overview ? regionStyle(f.properties.code, 'all').fillOpacity : .1}),
      onEachFeature: (feature, layer) => {
        const code = feature.properties.code;
        regionLayers.set(code, layer);
        if (overview) {
          layer.bindTooltip(displayRegion(code), {sticky: true, className: 'ga-tooltip'});
          layer.on('click', () => navigate('region', code));
        }
      },
    }).addTo(map);
    const clusters = L.markerClusterGroup ? L.markerClusterGroup({
      showCoverageOnHover: false, maxClusterRadius: 52, animate: !reduced,
      spiderfyOnMaxZoom: true, zoomToBoundsOnClick: true,
      iconCreateFunction: group => {
        const p = group.getAllChildMarkers()[0].options.gaPlace;
        const image = photo(p, p.lesson);
        return L.divIcon({className: 'ga-marker-cluster', iconSize: [66, 62], iconAnchor: [33, 58],
          html: `<div class="ga-cluster-frame"><img src="${image.src}" alt="${esc(image.label)}"><strong>${group.getChildCount()}</strong></div><span>nearby stops</span>`});
      },
    }) : L.layerGroup();
    clusters.addTo(map);
    const markers = new Map();
    let places = [];
    map.setView([23.7, 121.0], 7);
    const api = {
      invalidateSize: () => map.invalidateSize({pan: false}),
      remove: () => map.remove(),
      eachRegion: cb => regionLayers.forEach((layer, code) => cb(layer, code)),
      setPlaces(value) {
        places = value;
        clusters.clearLayers(); markers.clear();
        value.forEach(p => {
          const image = photo(p, p.lesson);
          const marker = L.marker([p.lat, p.lng], {keyboard: true, title: `${p.nameEn}, lesson ${p.lesson.id}, stop ${p.order}`, gaPlace: p,
            icon: L.divIcon({className: 'ga-photo-marker', iconSize: [60, 58], iconAnchor: [30, 55],
              html: `<div style="--trip:${p.lesson.color}"><img src="${image.src}" alt="${esc(image.label)}"><b>${p.order}</b></div><i></i>`}),
          });
          marker.bindTooltip(`<strong>${esc(compactName(p))}</strong><br>Lesson ${p.lesson.id} · ${esc(p.nameEn)}<br><small>${image.label}</small>`, {direction: 'top', offset: [0, -42], className: 'ga-tooltip'});
          marker.on('click', () => overview ? navigate('lesson', p.lesson.id, p.id) : selectPlace(p.id, false, true));
          clusters.addLayer(marker); markers.set(p.id, marker);
        });
      },
      fitPlaces() {
        if (places.length) map.fitBounds(L.latLngBounds(places.map(p => [p.lat, p.lng])), {padding: [45, 45], maxZoom: 15, animate: false});
      },
      focusRegion(code) {
        if (code === 'all') map.fitBounds([[21.78, 119.18], [25.58, 122.2]], {padding: [20, 20], animate: !reduced});
        else if (regionLayers.has(code)) {
          const coordinates = [];
          const walk = value => {
            if (typeof value[0] === 'number') { if (value[0] > 118 && value[0] < 123 && value[1] > 21.7 && value[1] < 26.5) coordinates.push([value[1], value[0]]); }
            else value.forEach(walk);
          };
          walk(regionLayers.get(code).feature.geometry.coordinates);
          if (coordinates.length) map.fitBounds(L.latLngBounds(coordinates), {padding: [32, 32], maxZoom: 14, animate: !reduced});
        }
      },
      showPlace(id) {
        const marker = markers.get(id);
        if (!marker) return;
        const show = () => { map.setView(marker.getLatLng(), Math.max(16, map.getZoom()), {animate: !reduced}); marker.openTooltip(); };
        if (clusters.zoomToShowLayer) clusters.zoomToShowLayer(marker, show); else show();
      },
    };
    return api;
  }

  function announce(message) { find('[data-status]').textContent = message; }

  function render() {
    const state = readRoute();
    const nextKey = state.kind + '/' + state.value;
    const changedView = nextKey !== viewKey;
    if (state.kind === 'lesson') renderLesson(lessonById(state.value), state.point);
    else renderOverview(state.value);
    if (!initial) {
      const heading = find('[data-lesson-view]:not([hidden]) [data-lesson-title]');
      if (heading) heading.focus({preventScroll: true});
    }
    if (changedView && (state.kind === 'lesson' || !initial)) root.scrollIntoView({behavior: reduced ? 'instant' : 'smooth', block: 'start'});
    else if (!changedView && state.kind === 'lesson' && state.point) {
      root.querySelector(`[data-stop="${CSS.escape(state.point)}"]`)?.scrollIntoView({behavior: reduced ? 'instant' : 'smooth', block: 'nearest'});
    }
    viewKey = nextKey;
    initial = false;
    requestAnimationFrame(() => { overviewMap?.invalidateSize(); lessonMap?.invalidateSize(); });
  }

  Promise.all([fetch(base + 'atlas.json').then(r => {if (!r.ok) throw Error('lesson data'); return r.json();}),
    fetch(base + 'taiwan-counties.geojson').then(r => {if (!r.ok) throw Error('boundaries'); return r.json();})])
    .then(([atlas, boundaries]) => {
      data = atlas; geometry = boundaries;
      shell();
      if (!window.L) find('[data-status]').classList.remove('ga-sr');
      render();
      if (!window.L) announce('The map library could not load. You can still open every lesson and use the text-only index.');
      window.addEventListener('hashchange', render);
      window.addEventListener('resize', () => { overviewMap?.invalidateSize(); lessonMap?.invalidateSize(); });
    }).catch(() => {
      root.innerHTML = '<div class="ga-loading"><h2>The map could not unfold.</h2><p>Please reload, or use the text-only lesson index just below. All source links remain available there.</p></div>';
    });
})();
