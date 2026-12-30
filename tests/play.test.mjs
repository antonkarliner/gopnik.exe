import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { InputQueue } from '../src/input.js';
import { makeBuffer } from '../src/render.js';
import { exportSave, importSave } from '../src/save_transfer.js';

const key = 'gopnik.state.v3';
const db = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: (k) => db.get(k) ?? null, setItem: (k, v) => db.set(k, v) },
});
const saved = () => JSON.parse(db.get(key));
const random = Math.random;
afterEach(() => {
  Math.random = random;
  db.clear();
});

let session = 0;
async function boot(overrides) {
  if (overrides) {
    db.set(
      key,
      JSON.stringify({
        first_game: false,
        nick: 'Проверка',
        money: 200,
        hp: 18,
        found: { mar: true, bmar: true, pr: true, rep: true, trn: true, girl: true, kl: true },
        ...overrides,
      })
    );
  }
  const game = await import('../src/states/play.js?session=' + ++session);
  game.play.enter();
  return game.play;
}
function press(state, ...keys) {
  const q = new InputQueue();
  for (const key of keys) q.push({ key });
  return state.update(q);
}
function submit(play, ...commands) {
  for (const cmd of commands) {
    const next = press(play, ...cmd, 'Enter');
    if (next) return next;
  }
}
function screen(state) {
  const buf = makeBuffer();
  state.draw(buf);
  return buf.cells.map((c) => c.ch).join('');
}
function boss(overrides = {}) {
  return {
    name: 'главный отморозок ОбьГЭСа',
    hp: 90,
    max_hp: 90,
    str: 17,
    dex: 9,
    luck: 5,
    level: 9,
    armor: 4,
    isBoss: true,
    ...overrides,
  };
}

test('cold title → Continue keeps character, progress and district-specific cred', async () => {
  const first = await boot({ klass: 'vor', money: 15, hp: 7, district: 2, pont: 19, str: 14, vitality: 5 });
  submit(first, 'save');
  const before = saved();
  // Load the actual module URL the title uses, as on a new page.
  const { title } = await import('../src/states/title.js');
  const { play } = await import('../src/states/play.js?v=65');
  title.enter();
  assert.match(screen(title), /продолжить за «Проверка»/);
  assert.equal(press(title, 'Enter'), 'play');
  play.enter();
  submit(play, 'save');
  assert.deepEqual(saved(), before);
  assert.equal(saved().pont, 19);
  assert.equal(saved().klass, 'vor');
});

test('legacy saves and checkpoints use the incoming district and repair old stacked guards', async () => {
  db.set(
    'gopnik.state.v1',
    JSON.stringify({ nick: 'Старый', first_game: false, district: 1, pont: 18, armor: 6, jaw_guard: true })
  );
  const play = await boot();
  submit(play, 'save');
  assert.equal(saved().nick, 'Старый');
  assert.equal(saved().pont, 16);
  assert.equal(saved().armor, 2);
  assert.ok(saved().found.trn);
  db.set('gopnik.checkpoint.v1', JSON.stringify({ ...saved(), district: 2, pont: 20 }));
  submit(play, 'cp');
  assert.equal(saved().pont, 20);
});

test('boss, HP, backup and item limits survive Escape, cold reload and JSON transfer', async () => {
  Math.random = () => 0.1;
  let play = await boot({ district: 1, pont: 16, encounter: boss() });
  submit(play, 'v', 'h');
  const before = saved();
  assert.equal(before.pont, 15);
  assert.ok(before.encounter.hp < 90);
  assert.deepEqual(importSave(exportSave(before)), before);
  assert.equal(press(play, 'Escape'), 'title');
  play.enter();
  assert.match(screen(play), /БОСС/);
  play = await boot();
  for (const cmd of [
    'run',
    'load',
    'import',
    'cp',
    'pr',
    'mar',
    'bmar',
    'trn',
    'rep',
    'kl',
    'girl',
    'wes',
    'x',
    'w',
    'v',
    'h',
    'mh',
    'kos',
  ]) {
    submit(play, cmd, 'save');
    assert.deepEqual(saved(), before, cmd);
    assert.match(screen(play), /БОСС/);
  }
  submit(play, 'k');
  assert.ok(saved().hp < before.hp);
});

test('a crossed line allows one extra crew per district, even across a reload', async () => {
  Math.random = () => 0.1;
  const setup = { district: 1, pont: 16, has_phone: true, encounter: boss() };
  let play = await boot(setup);
  submit(play, 'v');
  assert.match(screen(play), /в трубке чужой голос/);
  const first = saved();
  assert.equal(first.redialUsed, false);
  play = await boot();
  submit(play, 'v');
  const second = saved();
  assert.match(screen(play), /с соседнего двора/);
  assert.ok(second.encounter.hp < first.encounter.hp);
  assert.equal(second.pont, 14);
  assert.equal(second.redialUsed, true);
  submit(play, 'v');
  assert.deepEqual(saved(), second);

  // Another opponent, same district, full cred again.
  play = await boot({ ...second, ...setup });
  submit(play, 'v', 'v');
  assert.equal(saved().pont, 15);
  assert.doesNotMatch(screen(play), /чужой голос/);
  play = await boot({ ...saved(), encounter: boss({ hp: 1 }) });
  assert.equal(submit(play, 'v'), 'victory');
  assert.equal(saved().redialUsed, false);
  assert.equal(saved().has_phone, true);
});

test('a phone below full cred gives no extra call, and a finishing hit wastes no secret', async () => {
  Math.random = () => 0;
  const setup = { district: 2, pont: 19, has_phone: true, encounter: boss() };
  let play = await boot(setup);
  submit(play, 'v', 'v');
  assert.equal(saved().pont, 18);
  assert.doesNotMatch(screen(play), /чужой голос/);
  play = await boot({ ...setup, pont: 20, encounter: boss({ hp: 1, isBoss: false }) });
  submit(play, 'v');
  assert.equal(saved().encounter, null);
  assert.equal(saved().redialUsed, false);
  assert.doesNotMatch(screen(play), /чужой голос/);
});

test('den heat, healing and loans survive re-entry and reload, a win restores access', async () => {
  Math.random = () => 0;
  let play = await boot({ klass: 'vor', pont: 10, hp: 5 });
  submit(play, 'pr', 'r', 'hp', 'd', '0');
  assert.equal(saved().hp, 11);
  const once = saved();
  play = await boot();
  submit(play, 'pr', 'hp', 'r');
  assert.deepEqual(saved(), once);
  submit(play, 'd', '0', 'pr', 'd', '0');
  const limit = saved();
  assert.equal(limit.denThefts, 3);
  submit(play, 'pr', 'd', '0');
  assert.deepEqual(saved(), limit);
  play = await boot({ ...limit, encounter: boss({ hp: 1, isBoss: false, armor: 0 }) });
  submit(play, 'k');
  assert.equal(saved().denThefts, 2);
  assert.equal(saved().denBorrowed, false);
  assert.equal(saved().denHealed, false);
  submit(play, 'pr', 'hp');
  assert.equal(saved().hp, 17);
});

test('even a lucky thief can fail the first job and the attempt raises heat', async () => {
  Math.random = () => 0.99;
  const play = await boot({ klass: 'vor', luck: 18 });
  submit(play, 'pr', 'd');
  assert.ok(saved().money < 200);
  assert.equal(saved().denThefts, 1);
});

test('duplicate mouthguards are free to decline, jaw blocks all market consumables', async () => {
  const play = await boot({ broken_jaw: true });
  submit(play, 'bmar', '4', '4', '4', '0');
  assert.equal(saved().armor, 2);
  assert.equal(saved().money, 170);
  const before = saved();
  submit(play, 'h', 'mh', 'kos', 'mar', '1', '2', '3', '0');
  assert.deepEqual(saved(), before);
});

test('s and sv use actual turn modifiers and bounded critical chances', async () => {
  const play = await boot({
    district: 1,
    high: 2,
    drunk: 2,
    luck: 80,
    encounter: boss({ luck: 90, dex: 8 }),
  });
  submit(play, 's');
  assert.match(screen(play), /Урон: 3-5 +Точность: 55% +Крит: 54%/);
  submit(play, 'sv');
  assert.match(screen(play), /Точность 75%/);
  assert.match(screen(play), /Крит 30%/);
  Math.random = () => 0.99;
  submit(play, 'k');
  assert.equal(saved().high, 1);
  assert.equal(saved().drunk, 1);
});

test('only the first gunshot prevents retaliation, even across a reload', async () => {
  Math.random = () => 0.2;
  let play = await boot({ district: 1, encounter: boss(), has_gun: true, ammo: 3, hp: 28 });
  submit(play, 'f');
  assert.equal(saved().hp, 28);
  play = await boot();
  submit(play, 'f');
  assert.ok(saved().hp < 28);
  assert.equal(saved().ammo, 1);
});

test('an arbitrarily large XP total cannot create an unbounded maniac or cop', async () => {
  Math.random = () => 0;
  for (const [district, max] of [6, 15, 25].entries()) {
    for (const mentHeat of [0, 5]) {
      const play = await boot({ district, exp: 999999, district_kills: 99, mentHeat });
      submit(play, 'w');
      const enemy = saved().encounter;
      assert.ok(mentHeat ? enemy.isMent : enemy.isManiac);
      assert.ok(enemy.level <= max);
    }
  }
});

test('loss names the right boss, preserves treatment money and grants one safe walk', async () => {
  Math.random = () => 0;
  let play = await boot({ hp: 1, money: 10, district: 1, found: {}, encounter: boss() });
  submit(play, 'k');
  assert.match(screen(play), /Тебя замочил главный отморозок ОбьГЭСа/);
  assert.equal(saved().money, 10);
  assert.equal(saved().hp, 17);
  play = await boot();
  submit(play, 'w');
  assert.ok(saved().found.rep);
  assert.equal(saved().hp, 23);
  assert.equal(saved().encounter, null);
  assert.equal(saved().recovering, false);
  submit(play, 'w');
  assert.ok(saved().encounter);
});

test('district victory restores health and bones while resetting discovery', async () => {
  Math.random = () => 0;
  const play = await boot({
    district: 1,
    hp: 1,
    broken_jaw: true,
    broken_leg: true,
    encounter: boss({ hp: 1, armor: 0 }),
  });
  assert.equal(submit(play, 'k'), 'victory');
  const s = saved();
  assert.equal(s.district, 2);
  assert.equal(s.hp, s.max_hp);
  assert.equal(s.broken_jaw || s.broken_leg, false);
  assert.deepEqual(s.found, {});
  assert.equal(s.encounter, null);
});

test('first boss gives the player a gym and waits for 65% health', async () => {
  Math.random = () => 0;
  const play = await boot({
    hp: 18,
    found: {},
    district_kills: 4,
    encounter: boss({ hp: 1, armor: 0, isBoss: false }),
  });
  submit(play, 'k');
  assert.equal(saved().district_kills, 5);
  assert.ok(saved().found.trn);
  // No discovery or maniac, then a successful boss roll.
  Math.random = () => 0.2;
  submit(play, 'w');
  assert.equal(saved().encounter, null);
  submit(play, 'h', 'w');
  assert.equal(saved().encounter.name, 'Ректор');
  assert.equal(saved().encounter.hp, 42);
});

test('consumables change actual attacks, and cannot be chained mid-fight', async () => {
  const ordinary = { district: 1, hp: 10, encounter: boss({ armor: 0, dex: 3, str: 4 }) };
  let play = await boot(ordinary);
  Math.random = () => 0.2;
  submit(play, 'mh', 'kos', 'k');
  assert.equal(saved().drunk, 4);
  assert.equal(saved().high, 0);
  assert.equal(saved().encounter.hp, 87);
  assert.equal(saved().hp, 16);
  play = await boot(ordinary);
  // 55% would connect against an unmodified 60% hit rate.
  Math.random = () => 0.55;
  submit(play, 'kos', 'k');
  assert.equal(saved().high, 1);
  assert.equal(saved().hp, 10);
  assert.equal(saved().encounter.hp, 88);
  assert.equal(saved().drunk, 0);
});

test('escape applies the stat penalty and checks the previous round only', async () => {
  Math.random = () => 0;
  const setup = { pont: 8, encounter: boss({ isBoss: false, str: 2, luck: 0, armor: 0 }) };
  let play = await boot(setup);
  submit(play, 'k');
  assert.ok(saved().encounter.broken_jaw);
  play = await boot();
  submit(play, 'run');
  assert.equal(saved().encounter, null);
  assert.equal(saved().str, 2);
  assert.equal(saved().pont, 8);
  play = await boot(setup);
  submit(play, 'k', 'sv');
  assert.match(screen(play), /Сломана челюсть/);
  submit(play, 'run');
  assert.equal(saved().encounter, null);
  assert.equal(saved().str, 2);
  assert.equal(saved().pont, 8);
  play = await boot(setup);
  submit(play, 'k', 'k', 'sv', 'run');
  assert.equal(saved().pont, 0);
  play = await boot({ ...setup, broken_leg: true });
  submit(play, 'k', 'sv', 'run');
  assert.ok(saved().encounter);
});

test('the first encounter uses the name on arrival and resumes the correct turn', async () => {
  Math.random = () => 0.2;
  const setup = { hp: 28, district_kills: 5 };
  let play = await boot(setup);
  submit(play, 'name', 'Ректор', 'w');
  assert.ok(saved().encounter.isBoss);
  play = await boot();
  submit(play, 'k');
  assert.equal(saved().hp, 28);
  assert.match(screen(play), /А я тогда кто/);
  play = await boot();
  submit(play, 'k');
  assert.ok(saved().hp < 28);
  play = await boot(setup);
  submit(play, 'w', 'name', 'Ректор', 'k');
  assert.ok(saved().hp < 28);
  play = await boot({ ...setup, nick: 'Ректор', district: 1, district_kills: 6 });
  submit(play, 'w', 'k');
  assert.ok(saved().hp < 28);
});

test('firearm accounting survives successful and failed attempts, reload and resupply', async () => {
  const setup = { district: 1, encounter: boss({ str: 1, luck: 0 }), has_gun: true, ammo: 1 };
  Math.random = () => 0.1;
  let play = await boot(setup);
  submit(play, 'f');
  const first = saved();
  assert.equal(first.ammo, 0);
  submit(play, 'f');
  const second = saved();
  assert.equal(second.ammo, 0);
  assert.ok(second.encounter.hp < first.encounter.hp);
  assert.equal(second.mentHeat, 4);
  assert.ok(second.hp < first.hp);
  play = await boot();
  submit(play, 'f');
  assert.deepEqual(saved(), second);
  Math.random = () => 0.9;
  play = await boot({ ...setup, ammo: 0 });
  submit(play, 'f');
  Math.random = () => 0;
  play = await boot();
  submit(play, 'f');
  assert.equal(saved().encounter.hp, 90);
  play = await boot({ ...saved(), encounter: null });
  submit(play, 'bmar', '11', '0');
  assert.equal(saved().ammo, 3);
  play = await boot({ ...saved(), encounter: setup.encounter });
  submit(play, 'f', 'f', 'f', 'f');
  assert.equal(saved().ammo, 0);
  assert.equal(saved().mentHeat, 8);
});

test('club context survives a rejected stake, then expires until travel', async () => {
  Math.random = () => 0.8;
  let play = await boot({ pont: 8 });
  submit(play, 'kl', 'sv', 'k 10');
  assert.equal(saved().money, 190);
  submit(play, 'm', 'sv', 'k 9999', '0');
  const before = saved().money;
  play = await boot();
  submit(play, 'kl', 'k 10');
  assert.equal(saved().money, before + 10);
  submit(play, 'sv', 'k 10');
  assert.equal(saved().money, before);
  play = await boot({ ...saved(), encounter: boss({ hp: 1, armor: 0 }) });
  Math.random = () => 0.2;
  assert.equal(submit(play, 'k'), 'victory');
  play = await boot({ ...saved(), found: { kl: true } });
  Math.random = () => 0.8;
  const cash = saved().money;
  submit(play, 'kl', 'sv', 'k 10');
  assert.equal(saved().money, cash + 10);
});

test('the visit resolves once and preserves the ordinary path in other cases', async () => {
  const setup = { district: 1, klass: 'vor', hp: 3, luck: 4 };
  Math.random = () => 0;
  let play = await boot(setup);
  submit(play, 'bmar', '9', '0');
  const cash = saved().money;
  play = await boot();
  submit(play, 'girl');
  assert.equal(saved().money, cash);
  assert.equal(saved().has_phone, false);
  assert.equal(saved().hp, saved().max_hp);
  assert.equal(saved().luck, 6);
  play = await boot();
  submit(play, 'bmar', '9', '0', 'girl');
  assert.equal(saved().has_phone, true);
  assert.equal(saved().luck, 6);
  play = await boot(setup);
  submit(play, 'bmar', '9', '0', 's', 'girl');
  assert.equal(saved().has_phone, true);
  assert.equal(saved().hp, 11);
  Math.random = () => 0.9;
  play = await boot(setup);
  submit(play, 'bmar', '9', '0', 'girl');
  Math.random = () => 0;
  submit(play, 'girl');
  assert.equal(saved().has_phone, true);
  assert.equal(saved().luck, 4);
});
