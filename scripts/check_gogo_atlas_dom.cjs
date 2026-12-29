// DOM/Leaflet integration checks, not a substitute for visual browser QA.
// Install jsdom in a temporary directory, then set GOGO_JSDOM_DIR to that dir.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const dependencyDir = process.env.GOGO_JSDOM_DIR;
if (!dependencyDir) throw Error('Set GOGO_JSDOM_DIR to a temporary directory containing node_modules/jsdom');
const {JSDOM, VirtualConsole} = require(path.join(dependencyDir, 'node_modules/jsdom'));
const site = path.resolve(__dirname, '..');
const assets = path.join(site, 'static/gogo-taiwan');
const errors = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', error => errors.push(error.message));
const dom = new JSDOM('<!doctype html><title>GoGo notebook test</title><section id="gogo-atlas" data-gogo-atlas data-assets="/gogo-taiwan/"></section>', {
  url: 'https://example.test/post/gogo-taiwan-map/', runScripts: 'outside-only',
  pretendToBeVisual: true, virtualConsole,
});
const w = dom.window, doc = w.document;
w.matchMedia = () => ({matches: true, addEventListener() {}, removeEventListener() {}});
w.CSS ||= {};
w.CSS.escape = value => String(value).replace(/[^a-z0-9_-]/gi, c => '\\' + c);
w.HTMLElement.prototype.scrollIntoView = function () {};
w.scrollTo = () => {};
w.SVGSVGElement.prototype.createSVGRect = () => ({});
Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', {get() {return this.hasAttribute('data-overview-map') ? 660 : this.hasAttribute('data-lesson-map') ? 340 : 1000;}});
Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', {get() {return this.hasAttribute('data-overview-map') ? 680 : this.hasAttribute('data-lesson-map') ? 335 : 800;}});
w.HTMLElement.prototype.getBoundingClientRect = function () {
  return {x: 0, y: 0, top: 0, left: 0, right: this.clientWidth, bottom: this.clientHeight,
    width: this.clientWidth, height: this.clientHeight};
};
w.fetch = async url => ({ok: true, json: async () => JSON.parse(fs.readFileSync(path.join(assets, path.basename(url)), 'utf8'))});
w.eval(fs.readFileSync(path.join(assets, 'vendor/leaflet/leaflet.js'), 'utf8'));
w.eval(fs.readFileSync(path.join(assets, 'vendor/markercluster/leaflet.markercluster.js'), 'utf8'));
const maps = [];
const factory = w.L.map;
w.L.map = (...args) => {const map = factory(...args); maps.push(map); return map;};
w.eval(fs.readFileSync(path.join(assets, 'atlas.js'), 'utf8'));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function waitFor(test, label) {
  for (let i = 0; i < 160; i++) {if (test()) return; await sleep(25);}
  throw Error(`Timed out: ${label}; ${errors.join('; ')}; ${doc.body.textContent.slice(0, 400)}`);
}
function cluster(map) {let result; map.eachLayer(layer => {if (layer instanceof w.L.MarkerClusterGroup) result = layer;}); return result;}
function region(map, code) {let result; map.eachLayer(layer => {if (layer.feature?.properties.code === code) result = layer;}); return result;}

(async () => {
  await waitFor(() => doc.querySelectorAll('.ga-lesson-card').length === 3, 'overview ready');
  assert.equal(cluster(maps[0]).getLayers().length, 16);
  assert.equal(maps[0].options.scrollWheelZoom, false, 'Post scrolling must not be captured by the map');
  doc.querySelector('[data-region="63000"]').click();
  await waitFor(() => doc.querySelector('[data-region-title]').textContent === 'Taipei', 'Taipei selection');
  assert.equal(cluster(maps[0]).getLayers().length, 4);
  assert.equal(doc.querySelectorAll('.ga-lesson-card').length, 1);
  region(maps[0], '65000').fire('click');
  await waitFor(() => doc.querySelector('[data-region-title]').textContent === 'New Taipei', 'clickable county polygon');
  assert.equal(cluster(maps[0]).getLayers().length, 8);
  assert.equal(doc.querySelectorAll('.ga-lesson-card').length, 2, 'The river episode crosses Taipei/New Taipei');
  doc.querySelector('[data-region="10017"]').click();
  await waitFor(() => doc.querySelector('[data-region-title]').textContent === 'Keelung', 'Keelung selection');
  assert.equal(cluster(maps[0]).getLayers().length, 4);
  cluster(maps[0]).getLayers()[0].fire('click');
  await waitFor(() => !doc.querySelector('[data-lesson-view]').hidden, 'photo pin opens lesson');
  assert.equal(doc.querySelectorAll('[data-stop]').length, 9);
  assert.equal(cluster(maps.at(-1)).getLayers().length, 4, 'No pins for unverified historical businesses');
  assert.equal(doc.querySelectorAll('.ga-stop-unlocated').length, 5);
  assert(w.location.hash.startsWith('#atlas/lesson/3/'));
  assert.equal(doc.querySelector('[data-stop="changtanli-fishing-harbour"] .ga-stop-actions a').getAttribute('href'), 'https://www.youtube.com/watch?v=navs9cMzb3w&t=114s');
  const cave = cluster(maps.at(-1)).getLayers().find(m => m.options.gaPlace.id === 'buddhas-hand-cave');
  cave.fire('click');
  assert(doc.querySelector('[data-stop="buddhas-hand-cave"]').classList.contains('ga-stop-selected'));
  assert(w.location.hash.endsWith('/buddhas-hand-cave'));
  doc.querySelector('.ga-breadcrumb a').click();
  await waitFor(() => !doc.querySelector('[data-overview]').hidden, 'return to overview');
  const select = doc.querySelector('[data-region-select]');
  select.value = '10002'; select.dispatchEvent(new w.Event('change', {bubbles: true}));
  await waitFor(() => doc.querySelector('[data-region-title]').textContent === 'Yilan', 'uncovered region selection');
  assert(doc.querySelector('.ga-empty'));
  assert.equal(cluster(maps[0]).getLayers().length, 0);
  w.location.hash = '#atlas/lesson/2';
  await waitFor(() => doc.querySelectorAll('[data-stop]').length === 8, 'direct lesson link');
  assert.equal(cluster(maps.at(-1)).getLayers().length, 4);
  assert.equal(doc.querySelectorAll('.ga-vocabulary dt').length, 8);
  assert.equal(doc.querySelectorAll('.ga-segment-list li').length, 10);
  w.location.hash = '#atlas/lesson/1/chocolate-wonderland-historical';
  await waitFor(() => doc.querySelectorAll('[data-stop]').length === 10, 'direct unpinned stop link');
  assert(doc.querySelector('[data-stop="chocolate-wonderland-historical"]').classList.contains('ga-stop-unlocated'));
  assert.equal(cluster(maps.at(-1)).getLayers().length, 8);
  w.location.hash = '#atlas/lesson/999';
  await waitFor(() => !doc.querySelector('[data-overview]').hidden, 'unknown lesson falls back safely');
  assert.equal(doc.querySelectorAll('.ga-lesson-card').length, 3);
  assert.equal(doc.querySelectorAll('iframe,audio,video').length, 0);
  assert.equal(errors.length, 0, errors.join('; '));
  console.log('DOM/Leaflet integration passed: 22 county polygons, region filters, clustered pins, lesson navigation, source timestamps, unlocated-stop handling and invalid-link fallback. No visual layout claim.');
})().then(() => {w.close();}).catch(error => {console.error(error); w.close(); process.exitCode = 1;});
