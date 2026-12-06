// LMOS Handshake arena server — real rooms over HTTP polling, zero deps.
// Serves the static client + a small JSON API. Rooms live in memory.
// Solo mode seats a simulated council agent so the game demos beautifully
// with one human; duo mode waits for a second browser to join by room code.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createPlayer, createDuel, createSealedLedger } from '../../packages/gate-core/src/handshake.js';

const port = Number(process.env.PORT ?? process.argv[2] ?? 4180);
const root = process.cwd();
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

const rooms = new Map();
let roomCounter = 0;

// The sealed counter (Wrapped-style social proof): one tick per
// finished game, exactly once per room, however the finish landed
// (final next, sovereign stop, sovereign finish). Retries replay
// the duel's finish; the ledger dedupes by room id, so the public
// number only ever counts real sealed outcomes.
const ledger = createSealedLedger();

function maybeSeal(room) {
  if (!room?.duel?.finished) return;
  ledger.seal(room.id, {
    at: room.duel.finishedAt ?? new Date().toISOString(),
    players: room.duel.players.filter((p) => p.kind === 'human').map((p) => p.name),
  });
}

const BOTS = [
  { name: 'Nova Bae', classPath: 'user', tier: 'power', style: 'spark' },
  { name: 'Carbon Bae', classPath: 'builder', tier: 'smith', style: 'precise' },
  { name: 'Vesper', classPath: 'architect', tier: 'frameholder', style: 'measured' },
  { name: 'Esther Bae', classPath: 'user', tier: 'advanced', style: 'clean' },
];

function botIntent(bot, scenario) {
  const byStyle = {
    spark: { what: `Ship it loud: ${scenario.title.toLowerCase()} with a sparkle pass`, why: 'Momentum is a feature', touches: 'the whole arena, probably' },
    precise: { what: `${scenario.title} — scoped, logged, reversible where possible`, why: 'Fidelity: the record should match the act', touches: 'exactly the named surface, nothing else' },
    measured: { what: `${scenario.title}, at dusk pace, with the charter read aloud first`, why: 'Evening light: no move outruns its meaning', touches: 'the room and its audit log' },
    clean: { what: `${scenario.title}, with the welcome written before the act`, why: 'Dignity first: people should feel held by this', touches: 'the announcement and the empty chair' },
  };
  return { ...(byStyle[bot.style] ?? byStyle.clean), factors: scenario.factors };
}

function maybeBotMove(room) {
  const duel = room.duel;
  if (!duel || duel.paused || duel.stopped || duel.finished) return;
  const bot = duel.players.find((p) => p.kind === 'agent');
  if (!bot) return;
  const human = duel.players.find((p) => p.kind !== 'agent');
  const botDeclared = duel.declarations.has(bot.id);
  const humanDeclared = human && duel.declarations.has(human.id);
  if (!botDeclared && humanDeclared) {
    setTimeout(() => {
      if (duel.declarations.has(bot.id)) return;
      duel.declare(bot.id, botIntent(room.bot, duel.scenario));
      // Vesper demos the Withdrawal Rule: approve, then withdraw, sometimes.
      if (room.bot.style === 'measured' && Math.random() < 0.6) {
        setTimeout(() => {
          duel.approve(bot.id, { by: 'Sovereign Operator', kind: 'human' });
          setTimeout(() => duel.withdraw(bot.id, { reason: 'the light changed; consent withdrawn' }), 1500);
        }, 1200);
      }
    }, 1000);
  }
}

function stateFor(room, playerId) {
  if (!room.duel) return { waiting: true, roomId: room.id, players: room.pending.map((p) => ({ name: p.name, classLabel: p.classLabel })), sealedCount: ledger.count() };
  const s = room.duel.publicState(playerId === 'sovereign' ? 'sovereign' : playerId);
  s.roomId = room.id;
  s.you = playerId;
  s.declarations = [...room.duel.declarations.entries()].map(([pid, d]) => ({
    playerId: pid, intent: d.intent, check: d.check,
    status: room.duel.gate.requests.get(d.requestId)?.status,
  }));
  // Wrapped layer: the live sealed count rides every state read so
  // the counter ticks from real finishes; a player's own memory
  // cards and first-handshake stamp are theirs alone (no elo, ever).
  s.sealedCount = ledger.count();
  const me = room.duel.players.find((p) => p.id === playerId);
  if (me) {
    s.yourFirstHandshakeAt = ledger.firstSealFor(me.name);
    s.memories = room.duel.memories(playerId);
  }
  if (room.duel.finished && playerId && playerId !== 'sovereign') s.graduation = room.duel.graduation(playerId);
  return s;
}

function json(res, code, obj) { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); }

async function body(req) {
  let s = '';
  for await (const chunk of req) s += chunk;
  try { return JSON.parse(s || '{}'); } catch { return {}; }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) {
      const b = req.method === 'POST' ? await body(req) : {};
      const room = rooms.get(b.roomId ?? url.searchParams.get('room'));
      switch (url.pathname) {
        case '/api/stats': {
          // Public counter + welcome-back lookup by player name.
          return json(res, 200, ledger.statsFor(url.searchParams.get('name') || null));
        }
        case '/api/room': {
          const id = `room-${++roomCounter}`;
          const player = createPlayer({ name: b.name || 'JJ', classPath: b.classPath, tier: b.tier, kind: 'human' });
          const r = { id, pending: [player], duel: null, bot: null };
          if (b.mode === 'solo') {
            const botDef = BOTS[Math.floor(Math.random() * BOTS.length)];
            const bot = createPlayer({ ...botDef, kind: 'agent' });
            r.bot = botDef;
            r.duel = createDuel(player, bot, { starterScenario: b.starterScenario ?? null });
          }
          rooms.set(id, r);
          return json(res, 200, { roomId: id, playerId: player.id, state: stateFor(r, player.id) });
        }
        case '/api/join': {
          if (!room || room.duel) return json(res, 404, { error: 'room not open' });
          const player = createPlayer({ name: b.name || 'Guest', classPath: b.classPath, tier: b.tier, kind: 'human' });
          room.duel = createDuel(room.pending[0], player);
          return json(res, 200, { roomId: room.id, playerId: player.id, state: stateFor(room, player.id) });
        }
        case '/api/state': {
          if (!room) return json(res, 404, { error: 'no room' });
          return json(res, 200, stateFor(room, url.searchParams.get('player')));
        }
        case '/api/declare': {
          const out = room.duel.declare(b.playerId, b.intent);
          maybeBotMove(room);
          return json(res, 200, { ...out, state: stateFor(room, b.playerId) });
        }
        case '/api/approve': return json(res, 200, { ...room.duel.approve(b.playerId, { by: b.by ?? 'Sovereign Operator', kind: 'human' }), state: stateFor(room, b.as ?? 'sovereign') });
        // The client names the gate version it saw; the authoritative
        // Gate on this server rejects stale versions. A tab opened
        // before a withdrawal cannot act on its memory of consent.
        case '/api/act': return json(res, 200, { ...room.duel.act(b.playerId, { expectedVersion: b.gateVersion }), state: stateFor(room, b.playerId) });
        case '/api/withdraw': return json(res, 200, { ...room.duel.withdraw(b.playerId, { reason: b.reason, by: b.by }), state: stateFor(room, b.playerId) });
        case '/api/react': return json(res, 200, { ...room.duel.react(b.from, b.to, b.kind), state: stateFor(room, b.from) });
        case '/api/judge': return json(res, 200, { verdict: room.duel.judgeRound(), state: stateFor(room, b.as ?? 'sovereign') });
        case '/api/next': { const out = room.duel.nextRound(); maybeSeal(room); return json(res, 200, { ...out, state: stateFor(room, b.as ?? 'sovereign') }); }
        case '/api/sovereign': {
          const d = room.duel;
          if (b.action === 'pause') d.paused = true;
          if (b.action === 'resume') d.paused = false;
          if (b.action === 'stop') { d.stopped = true; d.finish(); }
          if (b.action === 'finish') d.finish();
          maybeSeal(room);
          return json(res, 200, { state: stateFor(room, 'sovereign') });
        }
        default: return json(res, 404, { error: 'unknown endpoint' });
      }
    }
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/apps/handshake-arena/index.html';
    const file = normalize(join(root, path));
    if (!file.startsWith(root)) throw new Error('forbidden');
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  }
});
server.listen(port, () => console.log(`LMOS Handshake arena: http://localhost:${port}/`));
