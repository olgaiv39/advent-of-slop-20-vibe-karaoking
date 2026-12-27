import test from 'node:test';
import assert from 'node:assert/strict';
import { deferred } from './media-doubles.mjs';

class Element {
  children = [];
  handlers = new Map();
  isConnected = true;
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this[name] = value; }
  getAttribute(name) { return { day: '20', name: 'Fixture' }[name]; }
  attachShadow() { return this.shadowRoot = new Element(); }
  addEventListener(name, callback) { this.handlers.set(name, callback); }
  emit(name, event) { return this.handlers.get(name)?.(event); }
}

let Badge;
Object.defineProperty(globalThis, 'HTMLElement', { value: Element });
Object.defineProperty(globalThis, 'customElements', { value: { define(_name, type) { Badge = type; } } });
Object.defineProperty(globalThis, 'location', { value: { origin: 'https://example.test', pathname: '/fixture/' } });
await import('../src/badge.ts');

function setup(clipboard) {
  Object.defineProperties(globalThis, {
    navigator: { value: { clipboard }, configurable: true },
    window: { value: new Element(), configurable: true },
    document: { value: Object.assign(new Element(), {
      createElement: () => new Element(), createElementNS: () => new Element(),
    }), configurable: true },
  });
  const badge = new Badge();
  badge.connectedCallback();
  const [opener, menu] = badge.shadowRoot.children[1].children.slice(-2);
  const copy = menu.children.find(node => node.textContent === 'Copy link');
  opener.emit('click');
  return { badge, opener, copy, menu, feedback: () => menu.children.find(node => node.role === 'status')?.textContent ?? '' };
}

test('clipboard success updates the badge only after copying the original URL', async () => {
  const gate = deferred(), written = [];
  const { copy, feedback } = setup({ writeText(value) { written.push(value); return gate.promise; } });
  const attempt = copy.emit('click');
  assert.equal(copy.textContent, 'Copy link');
  assert.deepEqual(written, ['https://example.test/fixture/']);
  gate.resolve();
  await attempt;
  assert.equal(copy.textContent, 'Link copied');
  assert.equal(feedback(), '');
});

test('badge reports unavailable, rejected and synchronously failing clipboard writes', async () => {
  for (const clipboard of [undefined, {}, { writeText: async () => { throw Error('denied'); } },
    { writeText() { throw Error('unavailable'); } }]) {
    const { copy, feedback } = setup(clipboard);
    await assert.doesNotReject(Promise.resolve().then(() => copy.emit('click')));
    assert.equal(copy.textContent, 'Copy link');
    assert.match(feedback(), /could not copy.*browser/i);
  }
});

test('stale clipboard rejection cannot replace a newer success', async () => {
  const gate = deferred();
  let calls = 0;
  const { copy, feedback } = setup({ writeText() { if (!calls++) return gate.promise; return Promise.resolve(); } });
  const stale = copy.emit('click').catch(error => error);
  await copy.emit('click');
  assert.equal(copy.textContent, 'Link copied');
  gate.reject(Error('obsolete denial'));
  assert.equal(await stale, undefined);
  assert.equal(copy.textContent, 'Link copied');
  assert.equal(feedback(), '');
});

test('closing or leaving the badge ignores outstanding clipboard feedback', async () => {
  for (const close of [({ opener }) => opener.emit('click'), () => window.emit('pagehide'),
    ({ badge }) => { badge.isConnected = false; }]) {
    const gate = deferred();
    const ui = setup({ writeText: () => gate.promise });
    const copy = ui.copy.emit('click').catch(error => error);
    close(ui);
    gate.resolve();
    await copy;
    assert.equal(ui.copy.textContent, 'Copy link');
    assert.equal(ui.feedback(), '');
  }
});
