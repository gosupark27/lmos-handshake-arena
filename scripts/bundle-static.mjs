// bundle-static.mjs — build the single-file static Handshake Arena.
//
// Why this exists (JJ's playtest, 2026-12-02): the first hand-rolled
// rebundle used a greedy import-stripping regex that ate the arena's
// game logic and never inlined gate-core's index.js (Gate,
// scoreNeedForHuman). The shipped file failed to parse, so no
// button worked and the tier dropdown never populated. This bundler
// is deliberately boring: anchored, exact-match transforms only,
// then a compile check and leftover scan before anything is written.
//
// Transforms:
//   1. gate-core/src/index.js  — strip leading `export ` prefixes.
//   2. gate-core/src/handshake.js — drop its one import line (the
//      names come from step 1), strip `export ` prefixes.
//   3. apps/handshake-arena/index.html — take the module script,
//      drop ONLY its static import statement (anchored to the exact
//      handshake.js import), flip STATIC_BUILD to true.
//   4. Assemble one classic <script>: index + handshake + UI.
//      No dynamic imports remain (the UI imports statically now).
// Validation: the assembled script must compile (node:vm), contain
// no import/export leftovers, define Gate, and reference only
// element ids that exist in the HTML.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = join(here, '..');

const INDEX_PATH = join(REPO_ROOT, 'packages/gate-core/src/index.js');
const HANDSHAKE_PATH = join(REPO_ROOT, 'packages/gate-core/src/handshake.js');
const ARENA_PATH = join(REPO_ROOT, 'apps/handshake-arena/index.html');

function stripExports(src) {
  return src.replace(/^export /gm, '');
}

export function buildBundle({ indexSrc, handshakeSrc, arenaHtml } = {}) {
  const indexJs = stripExports(indexSrc ?? readFileSync(INDEX_PATH, 'utf8'));

  let handshakeJs = handshakeSrc ?? readFileSync(HANDSHAKE_PATH, 'utf8');
  const importLine = "import { Gate, scoreNeedForHuman } from './index.js';";
  if (!handshakeJs.includes(importLine)) throw new Error('handshake.js import line not found — bundler anchor stale');
  handshakeJs = stripExports(handshakeJs.replace(importLine, '// (Gate + scoreNeedForHuman inlined above from gate-core index.js)'));

  const html = arenaHtml ?? readFileSync(ARENA_PATH, 'utf8');
  const scriptMatch = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  if (!scriptMatch) throw new Error('arena module script not found');
  let uiJs = scriptMatch[1];

  // Drop ONLY the static import statement: anchored at line start,
  // ending at its own semicolon on the same statement. Never a
  // greedy multi-line sweep (that was the playtest bug).
  const staticImport = /^import \{[^}]*\} from '\.\.\/\.\.\/packages\/gate-core\/src\/handshake\.js';$/m;
  if (!staticImport.test(uiJs)) throw new Error('arena static import not found — bundler anchor stale');
  uiJs = uiJs.replace(staticImport, '// (gate-core inlined above: index.js + handshake.js)');

  if (!uiJs.includes('const STATIC_BUILD = false;')) throw new Error('STATIC_BUILD marker not found');
  uiJs = uiJs.replace('const STATIC_BUILD = false;', 'const STATIC_BUILD = true;');

  const script = [
    '// ===== gate-core: index.js (Gate, scoreNeedForHuman) =====',
    indexJs,
    '// ===== gate-core: handshake.js (engine) =====',
    handshakeJs,
    '// ===== arena UI =====',
    uiJs,
  ].join('\n');

  validateBundle(script, html);
  return html.replace(scriptMatch[0], `<script>\n${script}\n</script>`);
}

export function validateBundle(script, html) {
  const problems = [];
  if (/^\s*import\s/m.test(script)) problems.push('leftover static import');
  if (/^\s*export\s/m.test(script)) problems.push('leftover export');
  if (/\bimport\s*\(/.test(script)) problems.push('leftover dynamic import');
  if (!/class Gate\b/.test(script)) problems.push('Gate class missing (index.js not inlined)');
  if (!/function scoreNeedForHuman\b/.test(script)) problems.push('scoreNeedForHuman missing');
  if (!script.includes('const STATIC_BUILD = true;')) problems.push('STATIC_BUILD not flipped');
  try {
    new vm.Script(script);
  } catch (e) {
    problems.push(`script does not compile: ${e.message}`);
  }
  // Every $('id') / getElementById('id') the UI touches must exist
  // in the HTML, or that button dies silently in the browser.
  const htmlIds = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  const usedIds = new Set([
    ...[...script.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]),
    ...[...script.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]),
  ]);
  for (const id of usedIds) {
    if (!htmlIds.has(id)) problems.push(`UI references missing element id: ${id}`);
  }
  if (problems.length) throw new Error(`bundle validation failed:\n- ${problems.join('\n- ')}`);
  return { htmlIds, usedIds };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2] ?? join(REPO_ROOT, 'dist/handshake-arena.html');
  const bundle = buildBundle();
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, bundle);
  console.log(`static bundle written: ${out} (${bundle.length} bytes)`);
}
