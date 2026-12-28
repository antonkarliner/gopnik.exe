// Seeded command replays for the four strategies used in the balance audit.
// Run from the repository root with Node 23+: node tools/replay.mjs [strategy]
// --baseline runs the original strategies against b6d6574, --details prints each run.
// --original-policy tests the old inputs on the current game, even if a command
// is now forbidden. Default policies fall back to legal actions in those cases.
// Add --train-backup to the backup strategy for a separate gym-only control.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { InputQueue } from '../src/input.js';

const baseline = process.argv.includes('--baseline');
const original = baseline || process.argv.includes('--original-policy');
const trainBackup = process.argv.includes('--train-backup');
const file = new URL('../src/states/play.js', import.meta.url);
const source = baseline
  ? execFileSync('git', ['show', 'b6d6574:src/states/play.js'], { encoding: 'utf8' })
  : readFileSync(file, 'utf8');
const memory = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  },
});

// Append an observer in memory. All changes to the game go through normal
// initialization and the input queue. No diagnostic exports in production.
const inspectSource =
  source.replace(/from '([.][^']+)'/g, (_, path) => 'from ' + JSON.stringify(new URL(path, file).href)) +
  `\nexport const inspect = () => ({
    s:STATE, e:${baseline ? 'ENCOUNTER' : 'STATE.encounter'}, mode, items:inStock(DEALER_ITEMS),
    market:inStock(MARKET_ITEMS), repairCost, scaledPrice, dealerPrice, bossKillGate,
    cap:curDistrict().trainCap, mul:districtMul(), fractureCost,
    heat:${baseline ? 'denThefts' : 'STATE.denThefts'}
  });`;
const { play, armNewGame, CLASS_LIST, inspect } = await import(
  'data:text/javascript;base64,' + Buffer.from(inspectSource).toString('base64')
);

function melee() {
  return function decide(a) {
    const { s, e, mode, items, market, repairCost, scaledPrice, dealerPrice, bossKillGate } = a;
    const hpMissing = s.max_hp - s.hp,
      hurt = s.hp / s.max_hp < (s.district_kills >= bossKillGate() ? 0.88 : 0.73),
      breaks = s.broken_jaw || s.broken_leg;
    const reserve = Math.max(0, scaledPrice(9) - (hpMissing > 0 && s.found.rep ? repairCost(hpMissing) : 0));
    const afford = (p, k = 0) => s.money >= p + k;
    const dealer = () => {
      const cs = items
        .map((it, i) => ({ ...it, num: i + 1 }))
        .filter((it) => afford(dealerPrice(it.price), reserve));
      const weapon = () =>
        cs.filter((it) => it.dmg > s.weapon_dmg).sort((a, b) => b.dmg - a.dmg || a.price - b.price)[0];
      return (
        (s.weapon_dmg < 2 && weapon()) ||
        (!s.jaw_guard && cs.find((it) => it.jaw)) ||
        cs
          .filter((it) => it.jacket?.armor > (s.jacket?.armor || 0))
          .sort((a, b) => b.jacket.armor - a.jacket.armor)[0] ||
        weapon()
      )?.num;
    };
    const train = () =>
      s.str < [11, 18, 26][s.district] && afford(scaledPrice(3), reserve)
        ? '1'
        : s.dex < [6, 8, 11][s.district] && afford(scaledPrice(4), reserve)
        ? '2'
        : s.district > 0 && s.vitality < [4, 7, 10][s.district] && afford(scaledPrice(5), reserve)
        ? '3'
        : null;
    const food = () => {
      if (!hurt || s.broken_jaw) return null;
      let i = market.findIndex((it) => it.name === 'Шаурма');
      if (i >= 0 && hpMissing >= 7 && afford(scaledPrice(market[i].price))) return String(i + 1);
      if (hpMissing >= 4 && s.drunk >= 3 && afford(scaledPrice(8))) return '1';
      return null;
    };
    if (mode === 'magic') return '0';
    if (mode === 'vet')
      return hurt && afford(repairCost(hpMissing)) ? 'h' : breaks && afford(scaledPrice(7)) ? 'r' : 'w';
    if (mode === 'shop_gym') return train() ?? '0';
    if (mode === 'shop_dealer') return String(dealer() ?? 0);
    if (mode === 'shop_market') return food() ?? '0';
    if (mode !== 'cmd') throw new Error(mode);
    if (e) return 'k';
    if (s.found.bmar && s.junk.length) return 'x';
    if (s.found.rep && ((hurt && afford(repairCost(hpMissing))) || (breaks && afford(scaledPrice(7)))))
      return 'rep';
    if (hurt && s.found.girl && s.klass === 'pacan' && afford(scaledPrice(12))) return 'girl';
    if (hurt && s.found.mar && food()) return 'mar';
    if (
      hurt &&
      !s.broken_jaw &&
      afford(scaledPrice(5)) &&
      s.drunk < 3 &&
      (s.klass !== 'otmorozok' || s.hp < s.max_hp * 0.42)
    )
      return 'h';
    if (s.found.bmar && dealer()) return 'bmar';
    if (s.found.trn && train()) return 'trn';
    return 'w';
  };
}

function prepared(c) {
  let healed = false,
    doTheft = [false, false, false],
    help = 0,
    beer = false,
    active = null,
    runFailed = 0;
  const threshold = [5, 6, 7],
    gate = [6, 8, 10],
    targetD = [10, 14, 20],
    targetS = [13, 20, 30],
    targetV = [5, 8, 13],
    targetL = [5, 9, 13];
  return function choose({ s, e, mode, items }) {
    const d = s.district,
      near = s.district_kills >= threshold[d],
      missing = s.max_hp - s.hp,
      mul = [1, 1.15, 1.3][d],
      cost = (p) => Math.max(1, Math.round(p * mul)),
      dcost = (p) => (c === 3 ? Math.ceil(cost(p) * 0.75) : cost(p)),
      repair = cost(5 + Math.ceil(missing / 6));
    const usableHeal = (s.found.rep && s.money >= repair) || (c === 0 && s.found.girl && s.money >= cost(12));
    const reserve = missing >= 6 && s.found.rep ? repair : d > 0 ? 6 : 1;
    const gym = () => {
      if (s.str < Math.min(targetS[d], [7, 14, 22][d]) && s.money >= cost(3) + reserve) return '1';
      if (s.dex < targetD[d] && s.money >= cost(4) + reserve) return '2';
      if (s.str < targetS[d] && s.money >= cost(3) + reserve) return '1';
      if (s.vitality < targetV[d] && s.money >= cost(5) + reserve) return '3';
      if (s.luck < targetL[d] && s.money >= cost(5) + reserve) return '4';
    };
    const dealer = () => {
      const stock = items;
      function idx(test) {
        const k = stock.findIndex((it) => test(it) && s.money >= dcost(it.price) + reserve);
        return k < 0 ? undefined : String(k + 1);
      }
      const strong = stock.filter((it) => it.dmg !== undefined).reduce((a, b) => (a.dmg > b.dmg ? a : b));
      return (
        idx((it) => it.dmg === strong.dmg && it.dmg > s.weapon_dmg) ||
        idx((it) => it.jaw && !s.jaw_guard) ||
        idx((it) => it.jacket?.armor === (d > 0 ? 4 : 2) && it.jacket.armor > (s.jacket?.armor || 0)) ||
        idx((it) => it.dmg === 2 && s.weapon_dmg === 0 && s.str < 7) ||
        idx((it) => d > 0 && it.gun && !s.has_gun) ||
        idx((it) => d > 0 && it.silencer && s.has_gun && !s.silencer) ||
        idx((it) => d > 0 && it.ammo && s.has_gun && s.ammo < (near ? (d === 2 ? 9 : 6) : 3)) ||
        idx((it) => d > 0 && it.phone && !s.has_phone)
      );
    };
    const den = () => {
      if (!s.found.trn || !s.found.bmar) return 'a';
      if (missing >= 5 && !healed && !usableHeal && (original || !s.denHealed)) {
        healed = true;
        return 'hp';
      }
      if (!doTheft[d] && s.money < 12 && (c === 3 || c === 2 || s.hp <= s.max_hp * 0.45)) {
        doTheft[d] = true;
        return 'd';
      }
      if (near && s.pont <= gate[d] && s.money >= 5 + reserve) return 'p';
    };
    if (mode === 'magic') return '0';
    if (mode === 'den') return den() || '0';
    if (mode === 'shop_gym') return gym() || '0';
    if (mode === 'shop_dealer') return dealer() || '0';
    if (mode === 'vet') {
      if ((s.broken_jaw || s.broken_leg) && s.money >= cost(7)) return 'r';
      if (missing && s.money >= repair) return 'h';
      return 'w';
    }
    if (mode !== 'cmd') return '0';
    if (e) {
      if (active !== e) {
        active = e;
        help = 0;
        beer = false;
        healed = false;
        runFailed = 0;
      }
      if (e.isBoss && help < (original ? 2 : 1) && s.pont >= gate[d]) {
        help++;
        return 'v';
      }
      if (d && s.ammo && s.has_gun && (e.isBoss || e.isManiac || s.hp < s.max_hp * 0.45)) return 'f';
      if (
        !e.isBoss &&
        !s.broken_leg &&
        !runFailed &&
        ((e.isManiac && s.str + s.weapon_dmg < e.str + e.armor) || s.hp <= 5)
      ) {
        runFailed++;
        return 'run';
      }
      if (
        !beer &&
        !s.broken_jaw &&
        s.money >= cost(5) &&
        s.hp <= 7 &&
        s.hp + 3 > Math.ceil(e.str * 0.65) - (s.jacket?.armor || 0) - s.armor
      ) {
        beer = true;
        return 'h';
      }
      return 'k';
    }
    if (s.junk.length) return 'x';
    if (s.found.rep && (s.broken_leg || s.broken_jaw) && s.money >= cost(7)) return 'rep';
    const needHeal = missing >= (near ? 5 : Math.max(7, Math.ceil(s.max_hp * 0.25)));
    if (needHeal && s.found.rep && s.money >= repair) return 'rep';
    if (needHeal && c === 0 && s.found.girl && s.money >= cost(12)) return 'girl';
    if (
      s.found.pr &&
      (!s.found.trn ||
        !s.found.bmar ||
        (needHeal && !healed && !usableHeal && (original || !s.denHealed)) ||
        (!doTheft[d] && s.money < 12 && (c === 3 || c === 2 || s.hp <= s.max_hp * 0.45)))
    )
      return 'pr';
    if (s.found.bmar && (s.weapon_dmg < 4 || (!s.jaw_guard && s.str >= 7) || near) && dealer()) return 'bmar';
    if (s.found.trn && gym()) return 'trn';
    if (s.found.bmar && dealer()) return 'bmar';
    if (near && s.found.pr && s.pont <= gate[d] && s.money >= 5 + reserve) return 'pr';
    if (needHeal && !healed && !s.broken_jaw && s.money >= cost(5) && s.hp < s.max_hp * 0.4) {
      healed = true;
      return 'h';
    }

    return 'w';
  };
}
function opportunist() {
  let purpose = '';
  return function choose(
    { s, e, mode, heat, items: dealer, dealerPrice, repairCost, cap, mul, fractureCost },
    last
  ) {
    const d = s.district,
      missing = s.max_hp - s.hp,
      broken = s.broken_jaw || s.broken_leg;
    // Restock before a possible boss instead of walking out during the fight.
    const wantGun =
      d > 0 &&
      (original
        ? e?.isBoss && (!s.has_gun || !s.ammo)
        : !e && s.district_kills >= [5, 6, 7][d] && (!s.has_gun || s.ammo < (d === 1 ? 9 : 12)));
    const canSteal = original || heat < 3;
    const canHeal = original || !s.denHealed;
    const deal = wantGun
      ? dealer.findIndex((it) => (!s.has_gun ? it.gun : it.ammo))
      : dealer.findIndex((it) =>
          d === 0 ? it.name === 'Дубинка' : d === 1 ? it.name === 'Ножик' : it.name === 'Тесак'
        );
    const jacket = dealer.findIndex((it) => it.jacket?.armor === (d > 0 ? 4 : 2));
    const jaw = dealer.findIndex((it) => it.jaw);
    const canBuy = (idx) => idx >= 0 && s.money >= dealerPrice(dealer[idx].price);
    let buy = (wantGun || dealer[deal]?.dmg > s.weapon_dmg) && deal >= 0 ? deal : -1;
    if (buy < 0 && s.armor === 0) buy = jaw;
    if (buy < 0 && dealer[jacket].jacket.armor > (s.jacket?.armor || 0)) buy = jacket;
    let train = [
      ['str', 3, Math.min(cap.str, [13, 19, 24][d])],
      ['dex', 4, [9, 10, 12][d]],
      ['vitality', 5, [6, 9, 13][d]],
      ['luck', 5, [5, 8, 10][d]],
    ];
    if (s.str >= 6 && s.dex < 7) train = [train[1], train[0], ...train.slice(2)];
    const options = train.map(([k, p, t]) => ({
      idx: ['str', 'dex', 'vitality', 'luck'].indexOf(k) + 1,
      can: s[k] < t && s.money >= Math.round(p * mul),
      need: s[k] < t,
    }));
    const stat = options.find((t) => t.can);
    const prep = e?.isBoss || (!e && s.district_kills >= [5, 6, 7][d] - 1);
    const shouldHeal = e
      ? s.hp <= Math.max(e.str * 2 - (s.armor + (s.jacket?.armor || 0)), e.isBoss ? 25 : 10)
      : missing >= (s.ring ? 15 : 10);
    if (mode === 'magic') {
      return '0';
    }
    if (mode === 'vet') {
      return broken && s.money >= fractureCost()
        ? 'r'
        : shouldHeal && missing > 0 && s.money >= repairCost(missing)
        ? 'h'
        : '0';
    }
    if (mode === 'den') {
      if (purpose === 'discover') {
        return !s.found.trn || !s.found.bmar ? 'a' : '0';
      }
      if (purpose === 'heal') {
        return canHeal && s.hp < s.max_hp ? 'hp' : '0';
      }
      if (purpose === 'theft') {
        return last === 'd' ? '0' : 'd';
      }
      return '0';
    }
    if (mode === 'shop_dealer') {
      return canBuy(buy) ? String(buy + 1) : '0';
    }
    if (mode === 'shop_gym') {
      return stat ? String(stat.idx) : '0';
    }
    if (mode !== 'cmd') {
      return '0';
    }
    if (!original && e) {
      if (e.isBoss && d > 0 && s.ammo) return 'f';
      if (
        !e.itemUsed &&
        shouldHeal &&
        missing > 0 &&
        !s.broken_jaw &&
        s.money >= Math.round(5 * mul) &&
        s.hp < e.str
      )
        return 'h';
      if (
        !e.isBoss &&
        !s.broken_leg &&
        !s.found.pr &&
        s.hp <= e.str &&
        e.hp > Math.max(1, s.str + s.weapon_dmg)
      )
        return 'run';
      return 'k';
    }
    if (wantGun && s.found.bmar && canBuy(buy)) {
      return 'bmar';
    }
    if (e?.isBoss && d > 0 && s.ammo) {
      return 'f';
    }
    if (s.found.pr && (!s.found.trn || !s.found.bmar)) {
      purpose = 'discover';
      return 'pr';
    }
    if (s.found.rep && broken && s.money >= fractureCost()) {
      return 'rep';
    }
    if (s.found.pr && shouldHeal && missing > 0 && canHeal) {
      purpose = 'heal';
      return 'pr';
    }
    if (s.junk.length >= 1 && (s.money < 30 || prep)) {
      return 'x';
    }
    if (s.found.bmar && canBuy(buy) && (wantGun || buy === deal || prep)) {
      return 'bmar';
    }
    if (s.found.trn && stat && (!e || !s.found.pr || prep) && !wantGun) {
      return 'trn';
    }
    if (
      s.found.pr &&
      canSteal &&
      (wantGun || prep) &&
      ((buy >= 0 && !canBuy(buy)) || (!e?.isBoss && options.some((t) => t.need) && !stat))
    ) {
      purpose = 'theft';
      return 'pr';
    }
    if (s.found.rep && shouldHeal && missing > 0 && s.money >= repairCost(missing)) {
      return 'rep';
    }
    if (
      shouldHeal &&
      missing > 0 &&
      !s.broken_jaw &&
      s.money >= Math.round(5 * mul) &&
      s.hp < (e ? e.str : 8)
    ) {
      return 'h';
    }
    if (e) {
      if (
        !e.isBoss &&
        !s.broken_leg &&
        !s.found.pr &&
        s.hp <= e.str &&
        e.hp > Math.max(1, s.str + s.weapon_dmg)
      ) {
        return 'run';
      }
      return 'k';
    }
    if (s.found.pr && canSteal && s.found.trn && s.money < 3 && s.str < 7) {
      purpose = 'theft';
      return 'pr';
    }

    return 'w';
  };
}

function backup() {
  return function choose({ s, e, mode, heat, scaledPrice }, last) {
    if (trainBackup) {
      // Same build targets as melee. Keep five rubles for the next round at the den.
      const d = s.district;
      const train = () => {
        if (s.str < [11, 18, 26][d] && s.money >= scaledPrice(3) + 5) return '1';
        if (s.dex < [6, 8, 11][d] && s.money >= scaledPrice(4) + 5) return '2';
        if (s.vitality < [4, 7, 10][d] && s.money >= scaledPrice(5) + 5) return '3';
      };
      if (mode === 'shop_gym') return train() || '0';
      if (mode === 'cmd' && !e && s.found.trn && train()) return 'trn';
    }
    const cap = [12, 16, 20][s.district],
      gate = cap / 2;
    if (mode === 'magic') return '0';
    if (mode === 'den') {
      if (!e && s.hp < s.max_hp && (original || !s.denHealed)) return 'hp';
      if ((e || !original) && s.pont < cap - 1 && s.money >= 5) return 'p';
      if ((e || !original) && s.pont < gate && last !== 'd' && (original || heat < 3)) return 'd';
      return '0';
    }
    if (mode !== 'cmd') throw Error(mode);
    if (s.junk.length && (!e || original)) return 'x';
    if (e) {
      if (s.pont >= gate && (original || !e.backupUsed)) return 'v';
      return original && s.found.pr ? 'pr' : 'k';
    }
    if (s.found.pr && s.hp < s.max_hp / 2 && (original || !s.denHealed)) return 'pr';
    // No bought gear. Stock up between fights, then fall back
    // to ordinary strikes when the one backup call is spent.
    if (!original && s.found.pr && s.pont < gate && (s.money >= 5 || heat < 3)) return 'pr';
    return 'w';
  };
}
const strategies = { melee, prepared, opportunist, backup };
function replay(strategy, cls, seed) {
  let x = seed;
  Math.random = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
  memory.clear();
  armNewGame(cls.id, 'Tester');
  play.enter();
  const choose = strategies[strategy](cls.id);
  const r = {
    strategy,
    klass: cls.key,
    seed,
    n: 0,
    bossAttempts: [0, 0, 0],
    bossWins: [0, 0, 0],
    bossKOs: 0,
    kos: 0,
    maniac: [0, 0, 0],
    maniacKOs: [0, 0, 0],
    maxStreak: 0,
    injuredArrivals: 0,
    midHeals: 0,
    stolen: 0,
    thefts: 0,
    blocked: 0,
    unopposed: 0,
  };
  let streak = 0,
    last = '',
    bossHurt = false;
  while (r.n < 600 && !inspect().s.rector_done) {
    const state = inspect(),
      { s, e, mode } = state;
    const d = s.district,
      xp = s.exp,
      money = s.money,
      hp = s.hp;
    const cmd = choose(state, last);
    const queue = new InputQueue();
    for (const key of [...cmd, 'Enter']) queue.push({ key });
    const transition = play.update(queue);
    r.n++;
    last = cmd;
    const after = inspect();
    if (!e && after.e?.isBoss) {
      r.bossAttempts[d]++;
      bossHurt = false;
    }
    if (!e && after.e?.isManiac) r.maniac[d]++;
    if (e?.isBoss && s.hp < hp) bossHurt = true;
    if (e && cmd === 'hp' && s.hp > hp) r.midHeals++;
    if (mode === 'den' && cmd === 'd') {
      r.thefts++;
      if (s.money > money) r.stolen++;
    }
    if (e && !after.e && cmd !== 'run') {
      if (s.exp === xp) {
        r.kos++;
        r.maxStreak = Math.max(++streak, r.maxStreak);
        if (e.isBoss) r.bossKOs++;
        if (e.isManiac) r.maniacKOs[d]++;
      } else streak = 0;
    }
    if (
      e &&
      after.e &&
      mode === 'cmd' &&
      ['pr', 'rep', 'trn', 'bmar', 'x', 'girl', 'mar', 'kl'].includes(cmd) &&
      after.mode === 'cmd' &&
      s.money === money &&
      s.hp === hp
    )
      r.blocked++;
    if (transition === 'victory') {
      r.bossWins[d]++;
      if (!bossHurt) r.unopposed++;
      if (!s.rector_done) {
        if (s.hp < s.max_hp / 2) r.injuredArrivals++;
        play.enter();
      }
    }
  }
  const { s } = inspect();
  return { ...r, win: s.rector_done, district: s.district, last };
}
function summary(runs) {
  const sum = (f) => runs.reduce((total, r) => total + f(r), 0);
  const median = (values) => {
    values.sort((a, b) => a - b);
    return values.length ? (values[(values.length - 1) >> 1] + values[values.length >> 1]) / 2 : null;
  };
  const byDistrict = (key) => [0, 1, 2].map((d) => sum((r) => r[key][d]));
  const wins = runs.filter((r) => r.win);
  return {
    games: runs.length,
    wins: wins.length,
    median: median(wins.map((r) => r.n)),
    kos: sum((r) => r.kos),
    bossKOs: sum((r) => r.bossKOs),
    maxStreakMedian: median(runs.map((r) => r.maxStreak)),
    worst: Math.max(...runs.map((r) => r.maxStreak)),
    bossWins: byDistrict('bossWins'),
    bossAttempts: byDistrict('bossAttempts'),
    unopposed: sum((r) => r.unopposed),
    maniac: byDistrict('maniac'),
    maniacKOs: byDistrict('maniacKOs'),
    injuredArrivals: sum((r) => r.injuredArrivals),
    midHeals: sum((r) => r.midHeals),
    thefts: sum((r) => r.thefts),
    stolen: sum((r) => r.stolen),
    blocked: sum((r) => r.blocked),
  };
}
const selected = process.argv.slice(2).filter((a) => !a.startsWith('--'));
for (const strategy of selected.length ? selected : Object.keys(strategies)) {
  const runs = [];
  for (const cls of CLASS_LIST)
    for (let seed = 10001; seed <= 10012; seed++) runs.push(replay(strategy, cls, seed));
  console.log(
    JSON.stringify({
      version: baseline ? 'b6d6574' : 'workspace',
      policy: original ? 'original' : 'adapted',
      trainBackup: strategy === 'backup' && trainBackup,
      strategy,
      ...summary(runs),
      classes: Object.fromEntries(
        CLASS_LIST.map((cls) => [cls.key, summary(runs.filter((r) => r.klass === cls.key))])
      ),
      runs: process.argv.includes('--details') ? runs : undefined,
    })
  );
}
