// Execute the actual inline UI script with a small DOM/canvas stand-in.
// This tests model behavior and controls; it does not render browser CSS.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../layouts/shortcodes/landscape-window-lab.html'), 'utf8');
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1];
class Element {
  constructor() {
    this.dataset = {}; this.attributes = {}; this.listeners = {};
    this.children = []; this.value = '0'; this.hidden = false; this.textContent = '';
  }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(event, listener) { this.listeners[event] = listener; }
  appendChild(child) { this.children.push(child); }
  replaceChildren() { this.children = []; }
  dispatch(event, value) { if (value !== undefined) this.value = String(value); this.listeners[event]({target:this}); }
  getContext() { return {fillRect(){}, strokeRect(){}}; }
}
function make(mode) {
  const names = ['interactive','offset','offset-value','previous','next','boundary','reset','column','readout','world','screen'];
  names.push(...(mode === 'pixels' ? ['rule','formula'] : ['page','source-columns','source-bytes','target-columns','target-bytes','ranges']));
  const elements = Object.fromEntries(names.map(name => [`[data-${name}]`, new Element()]));
  elements['[data-world]'].width = 480; elements['[data-world]'].height = 320;
  elements['[data-screen]'].width = 160; elements['[data-screen]'].height = 320;
  if (mode === 'pixels') elements['[data-formula]'].hidden = true;
  const root = {dataset:{mode}, matches:selector => selector === '[data-landscape-lab]', querySelector:selector => elements[selector] || null};
  const document = {currentScript:{previousElementSibling:root}, createElement:() => new Element()};
  vm.runInNewContext(script, {document, Uint8Array});
  return {root, get:name => elements[`[data-${name}]`]};
}
const fixtures = {};
for (const mode of ['pixels','bytes']) {
  const ui = make(mode); fixtures[mode] = ui;
  assert.equal(ui.root.dataset.ready, 'true');
  assert.equal(ui.get('interactive').hidden, false);
  ui.get('previous').dispatch('click');
  assert.equal(ui.get('offset').value, '23');
  ui.get('next').dispatch('click');
  assert.equal(ui.get('offset').value, '0');
  ui.get('boundary').dispatch('click');
  assert.equal(ui.get('offset').value, '22');
  for (let offset = 0; offset < 24; offset++) for (let column = 0; column < 8; column++) {
    ui.get('offset').dispatch('input', offset);
    ui.get('column').dispatch('change', column);
    const sourceX = (offset + column) % 24;
    const result = ui.get('readout').textContent;
    if (mode === 'pixels') {
      assert.ok(result.includes(`Screen column ${column} comes from world column ${sourceX}`));
      assert.ok(result.includes(Array.from({length:8}, (_, x) => (offset + x) % 24).join(', ')));
    } else {
      for (let page = 0; page < 2; page++) {
        ui.get('page').dispatch('change', page);
        assert.ok(ui.get('readout').textContent.includes(`(flat index ${page * 8 + column})`));
        assert.ok(ui.get('readout').textContent.includes(`(flat index ${page * 24 + sourceX})`));
        const src = ui.get('source-bytes').children;
        const dst = ui.get('target-bytes').children;
        assert.equal(src.length, 24); assert.equal(dst.length, 8);
        dst.forEach((cell, x) => assert.equal(cell.textContent, src[(offset + x) % 24].textContent));
        assert.equal(src.filter(cell => cell.dataset.selected).length, 8);
      }
    }
  }
  ui.get('reset').dispatch('click');
  assert.equal(ui.get('offset').value, '0'); assert.equal(ui.get('column').value, '0');
}
const pixels = fixtures.pixels;
pixels.get('rule').dispatch('click');
assert.equal(pixels.get('formula').hidden, false);
assert.equal(pixels.get('rule').attributes['aria-expanded'], 'true');
pixels.get('reset').dispatch('click');
assert.equal(pixels.get('formula').hidden, true);
const bytes = fixtures.bytes;
bytes.get('boundary').dispatch('click'); bytes.get('page').dispatch('change', 1);
assert.ok(bytes.get('ranges').textContent.includes('source[46:48] → destination[8:10]'));
assert.ok(bytes.get('ranges').textContent.includes('source[24:30] → destination[10:16]'));
assert.equal(pixels.get('offset').value, '0', 'Models should retain independent control state');
bytes.get('reset').dispatch('click');
assert.equal(bytes.get('page').value, '0');
console.log('PASS pixel/page models: all offsets and screen columns, both pages, wrap buttons, exclusive ranges, independent instances, formula reveal, and reset');
