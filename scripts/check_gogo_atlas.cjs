// Static, deterministic checks; DOM integration and visual browser QA are separate.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const site = path.resolve(__dirname, '..');
const assets = path.join(site, 'static/gogo-taiwan');
const data = JSON.parse(fs.readFileSync(path.join(assets, 'atlas.json'), 'utf8'));
const hugoData = JSON.parse(fs.readFileSync(path.join(site, 'data/gogo_taiwan_atlas.json'), 'utf8'));
const geometry = JSON.parse(fs.readFileSync(path.join(assets, 'taiwan-counties.geojson'), 'utf8'));
assert.deepEqual(data, hugoData, 'Hugo fallback and interactive map must use the same data');
assert.equal(data.lessons.length, 3);
assert.deepEqual(data.lessons.map(l => l.videoId), ['LpWhxGrLl3M', 'nGnxhJ6O1PY', 'navs9cMzb3w']);
assert.equal(geometry.features.length, 22);
assert.equal(Object.keys(data.regions).length, 22);
const ids = new Set();
let mapped = 0, unlocated = 0, photos = 0;
for (const lesson of data.lessons) {
  assert(fs.existsSync(path.join(assets, lesson.image)));
  assert(lesson.summary && lesson.geography && lesson.title && lesson.titleEn);
  assert(lesson.youtubeUrl.startsWith('https://www.youtube.com/watch?v='));
  assert(lesson.lingqUrl.startsWith('https://www.lingq.com/'));
  let previous = -1;
  for (const [index, place] of lesson.places.entries()) {
    assert(!ids.has(place.id), `Duplicate waypoint ID: ${place.id}`); ids.add(place.id);
    assert.equal(place.order, index + 1);
    assert(place.name && place.nameEn && place.description && place.precision);
    assert(place.sources.length > 0, `No sources for ${place.id}`);
    place.sources.forEach(source => assert(/^https?:\/\//.test(source.url)));
    assert(data.regions[place.region], 'Unknown county/city code');
    assert(place.seconds >= previous); previous = place.seconds;
    if (place.located) {
      mapped++;
      assert(Number.isFinite(place.lat) && place.lat > 21 && place.lat < 27);
      assert(Number.isFinite(place.lng) && place.lng > 118 && place.lng < 123);
    } else {
      unlocated++;
      assert.equal(place.lat, null); assert.equal(place.lng, null);
    }
    if (place.photo) {
      photos++;
      assert(fs.existsSync(path.join(assets, place.photo.path)));
      assert(place.photo.creator && place.photo.license && place.photo.licenseUrl && place.photo.source);
    }
  }
  for (const segment of lesson.segments) assert(lesson.places.some(p => p.id === segment.placeId));
}
assert.equal(mapped, 16);
assert.equal(unlocated, 11);
assert.equal(data.lessons[0].places.find(p => p.id === 'chocolate-wonderland-historical').located, false);
assert.notEqual(data.lessons[2].places.find(p => p.id === 'matsumoto-fashion-old-house').id,
                data.lessons[2].places.find(p => p.id === 'zhengbin-charcoal-chikuwa').id);
const js = fs.readFileSync(path.join(assets, 'atlas.js'), 'utf8');
const css = fs.readFileSync(path.join(assets, 'atlas.css'), 'utf8');
assert(!/\.gogo-atlas\s+svg\s*\{/.test(css), 'Icon sizing must not shrink the Leaflet SVG map renderer');
assert(js.includes('class="ga-icon"'), 'Decorative SVG icons have their own sizing class');
assert(!/<iframe|<audio|<video|autoplay\s*[:=]/i.test(js), 'No unsolicited embedded/autoplay media');
assert(!/api[_-]?key|Authorization:\s*['"]/.test(js), 'No runtime keys');
assert(js.includes("'hashchange'"), 'Shareable lesson/region links must handle browser navigation');
console.log(`GoGo atlas checks passed: 3 lessons, 22 regions, ${mapped} map anchors, ${unlocated} explicitly unpinned stops, ${photos} credited photos.`);
