// Playtest regression suite — JJ's arena playtest, 2026-12-02.
//
// JJ played the single-file static bundle and reported: no buttons
// worked, empty username gave zero errors, tier dropdowns never
// populated, join-by-code untested. Root cause: the hand-rolled
// rebundle's greedy import regex deleted the arena's game logic
// and never inlined gate-core's index.js, so the shipped script
// failed to parse at all. These tests pin every complaint:
//
//   1. The bundle compiles, inlines Gate, and references only
//      element ids that exist (dead buttons cannot ship quietly).
//   2. The bundle actually RUNS headlessly: tiers populate, empty
//      names are refused inline, solo play declares/grants/acts,
//      the walkthrough inverts and snaps back, the party porch
//      gates guests until accept.
//   3. Join-by-code works end to end on the real server, and the
//      static build refuses duo joins honestly.
//   4. Entry helpers: name validation, tier lists, class cards
//      carry no elo (secret stays secret).

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import {
  CLASSES, validatePlayerName, tiersForClass, validateJoinCode,
  STATIC_JOIN_MESSAGE, CLASS_CARDS, TRUST_AGE_PATH, PARTY_CONSENT_LINE,
} from '../src/handshake.js';
import { buildBundle } from '../../../scripts/bundle-static.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..', '..');

// --- 4. Entry helpers ------------------------------------------------

test('playtest: empty and whitespace names are refused with a friendly error; valid names trim', () => {
  for (const bad of ['', '   ', null, undefined]) {
    const v = validatePlayerName(bad);
    assert.equal(v.ok, false);
    assert.match(v.error, /name/i);
  }
  const good = validatePlayerName('  JJ  Gator ');
  assert.equal(good.ok, true);
  assert.equal(good.name, 'JJ Gator');
  assert.equal(validatePlayerName('x'.repeat(25)).ok, false);
});

test('playtest: every class yields non-empty tier options; unknown class falls back, never empty', () => {
  for (const key of Object.keys(CLASSES)) {
    const tiers = tiersForClass(key);
    assert.ok(tiers.length >= 3, `${key} tiers`);
    for (const t of tiers) { assert.ok(t.key); assert.ok(t.label); assert.ok(t.blurb); }
  }
  assert.ok(tiersForClass('nope').length >= 3);
  assert.deepEqual(tiersForClass('user').map((t) => t.label), ['Basic User', 'Power User', 'Advanced User']);
});

test('playtest: class cards cover every class and carry no elo; trust path is the earned ladder', () => {
  for (const key of Object.keys(CLASSES)) {
    const card = CLASS_CARDS[key];
    assert.ok(card, key);
    assert.ok(card.accent && card.glow && card.cursor && card.tagline);
    assert.equal('startElo' in card, false);
    assert.equal('elo' in card, false);
  }
  assert.deepEqual(TRUST_AGE_PATH.map((s) => s.name), ['Seedling', 'Steward', 'Gatekeeper', 'Sovereign']);
  assert.equal(validateJoinCode('  ').ok, false);
  assert.equal(validateJoinCode(' room-1 ').code, 'room-1');
  assert.match(STATIC_JOIN_MESSAGE, /live server/);
});

// --- 1. Bundle integrity ----------------------------------------------

const bundle = buildBundle();
const bundleScript = bundle.match(/<script>([\s\S]*?)<\/script>/)[1];

test('playtest: static bundle compiles with Gate inlined and no import/export leftovers', () => {
  assert.doesNotThrow(() => new vm.Script(bundleScript));
  assert.match(bundleScript, /class Gate\b/);
  assert.match(bundleScript, /function scoreNeedForHuman\b/);
  assert.doesNotMatch(bundleScript, /^\s*import\s/m);
  assert.doesNotMatch(bundleScript, /^\s*export\s/m);
  assert.doesNotMatch(bundleScript, /\bimport\s*\(/);
  assert.match(bundleScript, /const STATIC_BUILD = true;/);
  // The exact regression: startLocal and localCall must survive.
  assert.match(bundleScript, /async function startLocal/);
  assert.match(bundleScript, /function localCall/);
  assert.match(bundleScript, /\$\('solo'\)\.onclick/);
});

test('playtest: bundle keeps the invariants and the new entry copy', () => {
  assert.ok(bundle.includes('Fake ID energy. Real receipts.'));
  assert.ok(bundle.includes('You held the gate. We kept the ledger.'));
  assert.ok(bundle.includes(PARTY_CONSENT_LINE));
  const ui = bundleScript.split('// ===== arena UI =====')[1];
  // Secret elo seeds may surface only in the graduation reveal
  // ("Started at …"), never in entry, cards, or live play.
  for (const line of ui.split('\n').filter((l) => l.includes('startElo'))) {
    assert.match(line, /Started at|graduation/i, `startElo outside graduation: ${line.trim()}`);
  }
  const htmlIds = new Set([...bundle.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const m of bundleScript.matchAll(/\$\('([^']+)'\)/g)) {
    assert.ok(htmlIds.has(m[1]), `missing element id: ${m[1]}`);
  }
});

// --- 2. Headless run: the buttons actually work ------------------------

function makeElement(id = '') {
  const el = {
    id, tagName: 'DIV', children: [], dataset: {}, style: { setProperty(k, v) { this[k] = v; } },
    _html: '', _text: '', value: '', _qs: {},
    classList: {
      _set: new Set(),
      add(c) { this._set.add(c); }, remove(c) { this._set.delete(c); },
      contains(c) { return this._set.has(c); },
      toggle(c, force) { if (force === undefined) { this._set.has(c) ? this._set.delete(c) : this._set.add(c); } else force ? this._set.add(c) : this._set.delete(c); },
    },
    setAttribute() {}, focus() {}, select() {}, remove() {},
    addEventListener(type, fn) { (this._listeners ??= {})[type] = fn; },
    appendChild(child) { this.children.push(child); return child; },
    querySelector(sel) { return (this._qs[sel] ??= makeElement()); },
    click() { return this.onclick?.(); },
  };
  Object.defineProperty(el, 'innerHTML', {
    get() { return this._html; },
    set(v) {
      this._html = String(v);
      this.children = [];
      const opts = [...this._html.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);
      if (opts.length && !opts.includes(this.value)) this.value = opts[0];
    },
  });
  Object.defineProperty(el, 'textContent', {
    get() { return this._text; }, set(v) { this._text = String(v); },
  });
  return el;
}

function bootBundle() {
  const elements = new Map();
  for (const m of bundle.matchAll(/<[^>]* id="([^"]+)"[^>]*>/g)) {
    const el = makeElement(m[1]);
    const cls = m[0].match(/class="([^"]+)"/)?.[1] ?? '';
    for (const c of cls.split(/\s+/).filter(Boolean)) el.classList.add(c);
    elements.set(m[1], el);
  }
  elements.get('classPath').value = 'user';
  const storage = new Map();
  const document = {
    getElementById: (id) => elements.get(id) ?? elements.set(id, makeElement(id)).get(id),
    createElement: () => makeElement(),
    documentElement: makeElement(), body: makeElement(), head: makeElement(),
  };
  const sandbox = {
    console, document, performance, URLSearchParams,
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {},
    requestAnimationFrame: (cb) => setTimeout(() => cb(performance.now()), 0),
    localStorage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    location: { search: '', origin: 'http://localhost', pathname: '/handshake-arena.html' },
    navigator: { clipboard: { writeText: async () => {} } },
    fetch: async () => { throw new Error('static: no server'); },
  };
  sandbox.window = {
    matchMedia: () => ({ matches: true }), // reduced motion: deterministic
    prompt: () => 'Guest',
    addEventListener: () => {},
  };
  vm.createContext(sandbox);
  new vm.Script(bundleScript).runInContext(sandbox);
  return { elements, $: (id) => elements.get(id) };
}

const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));

test('playtest headless: tiers populate per class and class cards re-palette', async () => {
  const { $ } = bootBundle();
  await tick();
  assert.match($('tier').innerHTML, /Basic User/);
  assert.equal(($('tier').innerHTML.match(/<option/g) ?? []).length, 3);
  $('classPath').value = 'builder';
  $('classPath').onchange();
  assert.match($('tier').innerHTML, /Smith/);
  assert.ok($('tierBlurb').textContent.length > 0);
  $('classPath').value = 'architect';
  $('classPath').onchange();
  assert.match($('tier').innerHTML, /Sovereign Architect/);
  // Cards: three seats, clicking one drives class + tiers.
  assert.equal($('classCards').children.length, 3);
  $('classCards').children[1].onclick();
  assert.equal($('classPath').value, 'builder');
  assert.match($('tier').innerHTML, /Tinker/);
});

test('playtest headless: empty name blocks entry with an inline error; valid name plays solo to a commit', async () => {
  const { $ } = bootBundle();
  await tick();
  $('name').value = '   ';
  await $('solo').onclick();
  assert.ok($('nameError').textContent.length > 0, 'inline error shows');
  assert.equal($('arena').classList.contains('hidden'), true, 'arena stays closed');
  $('name').value = 'JJ';
  $('name')._listeners.input();
  assert.equal($('nameError').textContent, '', 'error clears on valid input');

  await $('solo').onclick();
  await tick();
  assert.equal($('arena').classList.contains('hidden'), false, 'arena opens');
  assert.match($('scenario').innerHTML, /Round 1/);
  assert.equal($('players').children.length, 2);

  $('what').value = 'Publish the season announcement now';
  $('why').value = 'Dates must be public';
  $('touches').value = 'announcement channel';
  await $('declare').onclick();
  assert.match($('checkOut').innerHTML, /need-for-human/);
  await tick(1200); // bot declares
  const me = $('players').children[0];
  const row = me.querySelector('.row');
  const grant = row.children.find((b) => /Grant/.test(b.textContent));
  assert.ok(grant, 'grant button rendered');
  await grant.onclick();
  // Render rebuilds the player cards; re-fetch before hunting Act.
  const meAfter = $('players').children[0];
  const act = meAfter.querySelector('.row').children.find((b) => /^Act \(/.test(b.textContent));
  assert.ok(act, 'act button rendered after grant');
  await act.onclick();
  assert.match($('scenario').innerHTML, /committed changes: <b>1<\/b>/);
  await $('judge').onclick();
  assert.match($('verdicts').innerHTML, /Round 1/);
});

test('playtest headless: static duo join refuses honestly; walkthrough inverts and snaps back', async () => {
  const { $ } = bootBundle();
  await tick();
  $('name').value = 'JJ';
  $('joinCode').value = '';
  await $('joinRoom').onclick();
  assert.match($('lobbyMsg').textContent, /room code/i);
  $('joinCode').value = 'room-1';
  await $('joinRoom').onclick();
  assert.equal($('lobbyMsg').textContent, STATIC_JOIN_MESSAGE);
  assert.equal($('arena').classList.contains('hidden'), true, 'no fake room seated');

  $('walkBtn').onclick();
  assert.equal($('walkthrough').classList.contains('hidden'), false);
  assert.equal($('walkTitle').textContent, 'Say it plain');
  assert.match($('walkExample').textContent, /Lived example/, 'every step carries a lived game example');
  assert.match($('walkMove').textContent, /Your move/, 'every step names the next best action');
  for (let i = 0; i < 4; i++) $('walkNext').onclick();
  assert.match($('walkTitle').textContent, /Nah/);
  assert.equal($('walkInvertNote').classList.contains('hidden'), false);
  assert.match($('walkExample').textContent, /Committed changes: 0/);
  $('walkNext').onclick();
  assert.equal($('walkTitle').textContent, 'Keep the ledger');
  $('walkNext').onclick();
  assert.equal($('walkthrough').classList.contains('hidden'), true, 'walkthrough closes into the arena');
});

test('playtest headless: party porch gates guests until accept; reactions land', async () => {
  const { $ } = bootBundle();
  await tick();
  $('name').value = 'JJ';
  await $('partyGo').onclick();
  await tick(500);
  assert.equal($('partyTitle').classList.contains('hidden'), false);
  $('hostParty').onclick();
  assert.equal($('hostConsent').textContent, PARTY_CONSENT_LINE);
  $('hostGo').onclick();
  assert.equal($('partyLobby').classList.contains('hidden'), false);
  assert.equal($('partyCount').textContent, '1/10');
  $('inviteBtn').onclick();
  const code = $('inviteCode').value.match(/party=([^&]+)/)[1];
  $('guestName').value = 'Guest';
  $('guestCode').value = 'wrong-code';
  $('guestJoin').onclick();
  assert.ok($('guestMsg').textContent.length > 0, 'bad code named, not silent');
  $('guestCode').value = code;
  $('guestJoin').onclick();
  assert.equal($('partyPorch').classList.contains('hidden'), false, 'guest lands on porch');
  assert.equal($('partyLobby').classList.contains('hidden'), true, 'party data hidden pre-accept');
  $('porchAccept').onclick();
  assert.equal($('partyLobby').classList.contains('hidden'), false);
  assert.equal($('partyCount').textContent, '2/10');
  $('reactBar').children[0].onclick();
  assert.match($('reactRecent').textContent, /💚/);
});

// --- 3. Join-by-code on the real server --------------------------------

const PORT = 4199; // 4197 arena-server, 4198 wrapped — parallel files, distinct ports
const BASE = `http://localhost:${PORT}`;
let server;

async function api(path, body) {
  const r = await fetch(`${BASE}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
}

before(async () => {
  server = spawn('node', ['apps/handshake-arena/server.mjs', String(PORT)], { cwd: repoRoot, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`${BASE}/`); if (r.ok) return; } catch { /* booting */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('arena server did not start');
});
after(() => server?.kill());

test('playtest server: duo join by code seats the second player; bad and reused codes refuse', async () => {
  const room = await api('/api/room', { name: 'JJ', classPath: 'user', tier: 'basic', mode: 'duo' });
  assert.equal(room.status, 200);
  assert.equal(room.body.state.waiting, true);
  const joined = await api('/api/join', { roomId: room.body.roomId, name: 'Guest', classPath: 'builder', tier: 'smith' });
  assert.equal(joined.status, 200);
  assert.ok(joined.body.state.scenario, 'joined state carries the scenario');
  assert.equal(joined.body.state.players.length, 2);
  const bad = await api('/api/join', { roomId: 'room-999', name: 'Late' });
  assert.equal(bad.status, 404);
  assert.ok(bad.body.error);
  const reuse = await api('/api/join', { roomId: room.body.roomId, name: 'Third' });
  assert.equal(reuse.status, 404, 'a started room refuses a third seat');
});

test('playtest server: solo still seats a council agent and stats stay honest', async () => {
  const solo = await api('/api/room', { name: 'JJ', classPath: 'architect', tier: 'sovereign', mode: 'solo' });
  assert.equal(solo.status, 200);
  assert.equal(solo.body.state.players.length, 2);
  const stats = await (await fetch(`${BASE}/api/stats?name=JJ`)).json();
  assert.ok(Number.isInteger(stats.sealedCount));
});

// JJ playthrough regression 2026-12-04: "Enter the arena" must dismiss
// the walkthrough. Guards the hidden-class specificity bug and the
// click wiring so the tutorial can never trap a mouse user again.
import { readFileSync } from 'node:fs';
test('walkthrough Enter/Skip dismissal is wired and cannot be overridden', () => {
  const html = readFileSync(new URL('../../../apps/handshake-arena/index.html', import.meta.url), 'utf8');
  assert.match(html, /\.walk-overlay\.hidden[^{]*\{[^}]*display:none/);
  assert.match(html, /walkNext'\)\.onclick = /);
  assert.match(html, /walkSkip'\)\.onclick = /);
  assert.match(html, /function closeWalk\(\) \{[^}]*style\.display = 'none'/s);
});
