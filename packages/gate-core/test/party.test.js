// Handshake Party proofs: the loading count lands exactly on the
// real sealed count, trust-age classes derive from sealed outcomes
// without any elo leak, and the lobby porch is real — a guest sees
// no party data until they accept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createSealedLedger, loadingPercent, loadingFrame,
  TRUST_AGE_CLASSES, sealedOutcomes, trustAgeClass,
  createParty, PARTY_REACTIONS, PARTY_ASYNC_NOTE, PARTY_CONSENT_LINE,
} from '../src/handshake.js';

// --- Loading: the wait lands on receipts -----------------------------------

test('loading: percent climbs fast-start, monotonic, and IS 100 at the end', () => {
  assert.equal(loadingPercent(0), 0);
  assert.equal(loadingPercent(1), 100);
  let prev = -1;
  for (let p = 0; p <= 1.0001; p += 0.05) {
    const v = loadingPercent(p);
    assert.ok(v >= prev && v <= 100, `monotonic and bounded at p=${p.toFixed(2)}`);
    prev = v;
  }
  // Fast start, gentle landing: quarter progress is past halfway,
  // and the 33 → 58 → 99 spirit holds (early frames already high).
  assert.ok(loadingPercent(0.25) > 50, 'fast start');
  assert.ok(loadingPercent(0.5) >= 85, 'deep into the climb by halfway');
  assert.ok(loadingPercent(0.9) >= 99, '99 before the landing');
});

test('loading frame: sealed display lands exactly on the real sealed count', () => {
  const l = createSealedLedger();
  for (let i = 1; i <= 7; i++) l.seal(`room-${i}`, { players: ['JJ'] });
  const target = l.count();
  const end = loadingFrame(1, target);
  assert.equal(end.sealedDisplay, target, 'final frame IS the sealed count');
  assert.equal(end.percent, 100);
  assert.equal(end.done, true);
  assert.equal(loadingFrame(0, target).sealedDisplay, 0);
  let prev = -1;
  for (let p = 0; p <= 1.0001; p += 0.05) {
    const f = loadingFrame(p, target);
    assert.ok(f.sealedDisplay >= prev && f.sealedDisplay <= target, `sealed display monotonic at p=${p.toFixed(2)}`);
    prev = f.sealedDisplay;
  }
  // Praise escalates across the climb and rests at Sovereign.
  assert.equal(loadingFrame(0, target).praise, 'Warm');
  assert.equal(loadingFrame(0.3, target).praise, 'Steady');
  assert.equal(loadingFrame(0.6, target).praise, 'Brave');
  assert.equal(loadingFrame(1, target).praise, 'Sovereign');
  // Honest zero: an empty arena loads to 0, never a fake base.
  assert.equal(loadingFrame(1, 0).sealedDisplay, 0);
});

// --- Trust-age: sealed outcomes only, elo never enters ----------------------

test('trust-age: classes climb by sealed outcomes; Sovereign needs both sides of consent', () => {
  assert.deepEqual(TRUST_AGE_CLASSES, ['Seedling', 'Steward', 'Gatekeeper', 'Sovereign']);
  assert.equal(trustAgeClass({}), 'Seedling');
  assert.equal(trustAgeClass({ sealed: 2 }), 'Seedling');
  assert.equal(trustAgeClass({ sealed: 3 }), 'Steward');
  assert.equal(trustAgeClass({ sealed: 4, acted: 4 }), 'Gatekeeper');
  assert.equal(trustAgeClass({ sealed: 6, acted: 6, honoredWithdrawals: 3 }), 'Sovereign');
  // Depth alone is not Sovereign: no honored withdrawal, no crown.
  assert.equal(trustAgeClass({ sealed: 20, acted: 20 }), 'Gatekeeper');
  // Honored withdrawals climb the same ladder as standing yeses.
  assert.equal(trustAgeClass({ honoredWithdrawals: 8 }), 'Gatekeeper');
  assert.equal(sealedOutcomes({ sealed: 2, acted: 3, honoredWithdrawals: 1 }), 6);
  assert.equal(sealedOutcomes({ sealed: -5 }), 0, 'negatives never count');
});

test('trust-age: elo cannot leak in — extra fields change nothing, output carries none', () => {
  const honest = { sealed: 4, acted: 4, honoredWithdrawals: 1 };
  const spiked = { ...honest, elo: 9999, secretElo: 9999, startElo: 1250 };
  assert.equal(trustAgeClass(spiked), trustAgeClass(honest), 'elo fields are ignored entirely');
  const party = createParty({ hostName: 'JJ', hostOutcomes: spiked });
  const view = party.partyView('host');
  assert.ok(!JSON.stringify(view).includes('elo'), 'party view carries no elo');
  assert.equal(view.members[0].trustAge, trustAgeClass(honest));
  assert.equal(view.members[0].sealed, 4, 'only the sealed count is public');
});

// --- Lobby: the porch is real ------------------------------------------------

test('party: guest sees porch only until accept; party data refuses before, renders after', () => {
  const party = createParty({ hostName: 'JJ', hostOutcomes: { sealed: 5 }, codeFactory: () => 'party-test1' });
  assert.equal(party.countLine(), '1/10');
  const inv = party.invite();
  assert.equal(inv.code, 'party-test1');
  assert.equal(inv.link, '?party=party-test1');

  // Wrong code refused at the door.
  assert.deepEqual(party.requestJoin('party-nope', 'Guest'), { ok: false, reason: 'bad_code' });

  const joined = party.requestJoin('party-test1', 'Guest');
  assert.equal(joined.ok, true);
  assert.equal(joined.status, 'porch');
  const porch = joined.porch;
  assert.equal(porch.view, 'porch');
  assert.equal(porch.partyName, "JJ's Handshake Party");
  assert.equal(porch.hostName, 'JJ');
  assert.equal(porch.consentLine, PARTY_CONSENT_LINE);
  assert.equal(porch.asyncNote, PARTY_ASYNC_NOTE);
  // The porch carries no party data: no member list, no trust-age, no sealed counts.
  assert.ok(!('members' in porch), 'porch has no member list');
  assert.ok(!JSON.stringify(porch).includes('trustAge'), 'porch hides trust-age classes');
  assert.ok(!JSON.stringify(porch).includes('"sealed":'), 'porch hides sealed counts');

  // Asking for party data from the porch is refused, with the porch returned.
  const refused = party.partyView(joined.guestId);
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, 'not_accepted');
  assert.equal(refused.porch.view, 'porch');
  // Reactions and chat are party acts: refused from the porch too.
  assert.equal(party.react(joined.guestId, '💚').ok, false);
  assert.equal(party.chat(joined.guestId, 'hi').ok, false);
  assert.equal(party.count(), 1, 'a porch guest is not a member yet');

  // Accept is the guest's own mark; only then does the party render.
  const accepted = party.accept(joined.guestId, { sealed: 3, honoredWithdrawals: 1 });
  assert.equal(accepted.ok, true);
  assert.equal(accepted.member.trustAge, 'Steward');
  assert.equal(party.countLine(), '2/10');
  const view = party.partyView(joined.guestId);
  assert.equal(view.ok, true);
  assert.equal(view.view, 'party');
  assert.equal(view.members.length, 2);
  assert.equal(view.members[0].role, 'host');
  assert.equal(view.members[0].trustAge, 'Steward', 'host chip derives from sealed outcomes');
  assert.equal(view.asyncNote, 'Friends can play live, or catch up within 24 hours.');
  // Now reactions and chat land.
  assert.equal(party.react(joined.guestId, '🐲').ok, true);
  assert.equal(party.chat(joined.guestId, 'sealed it').ok, true);
  assert.equal(party.partyView(joined.guestId).reactions.length, 1);
  assert.equal(party.partyView(joined.guestId).chat[0].local, true, 'chat is honestly local');
  // Accepting twice is refused: the guest record is gone.
  assert.equal(party.accept(joined.guestId).ok, false);
});

test('party: rename, capacity, and reaction vocabulary hold', () => {
  const party = createParty({ hostName: 'JJ', capacity: 2, codeFactory: () => 'party-cap' });
  assert.equal(party.rename('  Dragon Table  '), 'Dragon Table');
  assert.equal(party.rename(''), 'Dragon Table', 'empty rename keeps the name');
  party.invite();
  const g1 = party.requestJoin('party-cap', 'One');
  assert.equal(party.accept(g1.guestId).ok, true);
  assert.equal(party.isFull(), true);
  assert.equal(party.countLine(), '2/2');
  assert.deepEqual(party.requestJoin('party-cap', 'Two'), { ok: false, reason: 'party_full' });
  assert.deepEqual(PARTY_REACTIONS, ['💚', '🧡', '💙', '🤍', '❤️‍🔥', '🐲']);
  assert.equal(party.react('host', '🔥').ok, false, 'off-vocabulary reaction refused');
  assert.equal(party.react('host', '❤️‍🔥').ok, true);
  assert.equal(party.chat('host', '   ').ok, false, 'empty chat refused');
});
