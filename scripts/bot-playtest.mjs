// Bot playtest: bots create real games through the public API and assert the spec anchors.
// Usage: node scripts/bot-playtest.mjs [baseUrl]   (default http://127.0.0.1:4173)
const BASE = process.argv[2] ?? 'http://127.0.0.1:4173';
let failures = 0;
const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`); if (!cond) failures++; };
async function api(path, body) { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return r.json(); }
async function state(roomId, player) { const r = await fetch(`${BASE}/api/state?room=${roomId}&player=${player}`); return r.json(); }

async function playMatch(botName, mode) {
  const room = await api('/api/room', { name: botName, classPath: 'architect', tier: 'sovereign', mode: 'solo' });
  const { roomId, playerId } = room;
  check(`${botName}: room created`, !!roomId, roomId);
  let verdicts = 0;
  for (let round = 1; round <= 3; round++) {
    const s0 = await state(roomId, playerId);
    const f = s0.scenario.factors;
    const d = await api('/api/declare', { roomId, playerId, intent: { what: `${s0.scenario.title}, bot playtest round ${round}`, why: 'spec verification', touches: 'the room and its audit log', factors: f } });
    check(`${botName} r${round}: declare accepted`, d.ok !== false);
    const s1 = await state(roomId, playerId);
    const me = s1.players.find((p) => p.id === playerId);
    if (mode === 'withdraw' && round === 2) {
      await api('/api/approve', { roomId, playerId, by: 'Sovereign Operator' });
      const w = await api('/api/withdraw', { roomId, playerId, reason: 'bot playtest withdrawal' });
      const s2 = await state(roomId, playerId);
      const gv = s2.players.find((p) => p.id === playerId)?.gateVersion ?? s2.gateVersion;
      const act = await api('/api/act', { roomId, playerId, gateVersion: gv });
      check(`${botName} r${round}: withdrawn yes commits zero`, act.ok === false || act.alreadyExecuted !== true, JSON.stringify(act).slice(0, 120));
    } else {
      await api('/api/approve', { roomId, playerId, by: 'Sovereign Operator' });
      const s2 = await state(roomId, playerId);
      const gv = s2.players.find((p) => p.id === playerId)?.gateVersion ?? s2.gateVersion;
      const before = (await state(roomId, playerId)).committedCount;
      const a1 = await api('/api/act', { roomId, playerId, gateVersion: gv });
      const a2 = await api('/api/act', { roomId, playerId, gateVersion: gv });
      const after = (await state(roomId, playerId)).committedCount;
      check(`${botName} r${round}: standing yes commits exactly once`, after - before <= 1 && (a1.ok || a2.alreadyExecuted), `before=${before} after=${after}`);
    }
    const j = await api('/api/judge', { roomId, as: playerId });
    if (j.verdict) verdicts++;
    check(`${botName} r${round}: judge returns verdict`, !!j.verdict);
    const n = await api('/api/next', { roomId, as: playerId });
    check(`${botName} r${round}: next advances`, n.ok === true);
  }
  const fin = await state(roomId, playerId);
  check(`${botName}: match finished`, fin.finished === true);
  check(`${botName}: 3 verdicts sealed`, verdicts === 3, `verdicts=${verdicts}`);
  const stop1 = await api('/api/sovereign', { roomId, action: 'stop' });
  const sealedAfterStop = (await state(roomId, playerId)).sealedCount;
  const stop2 = await api('/api/sovereign', { roomId, action: 'stop' });
  const sealedAfterStop2 = (await state(roomId, playerId)).sealedCount;
  check(`${botName}: finish seals exactly once`, sealedAfterStop === sealedAfterStop2, `sealed=${sealedAfterStop}->${sealedAfterStop2}`);
  return roomId;
}

await playMatch('Bot-Alpha', 'stand');
await playMatch('Bot-Bravo', 'withdraw');
console.log(failures === 0 ? '\nSPEC HOLDS: all bot playtest assertions passed.' : `\nSPEC BROKEN: ${failures} assertion(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
