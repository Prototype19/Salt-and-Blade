'use strict';

// Run directly with "node tests/world.test.cjs". No browser or packages required.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const W = require('../world.js');

const [lantern, gullwatch] = W.islands;
const rum = 0;
const timber = 1;
const speed = s => Math.hypot(s.p.vx, s.p.vz);
const count = (s, kind) => s.ships.filter(b => b.kind === kind).length;

function run(s, seconds, input = {}, hz = 60) {
  for (let frame = 0; frame < Math.round(seconds * hz); frame++) {
    W.step(s, input, 1 / hz);
  }
}

// Only teleport between fixtures. Every interaction runs through the simulation.
function moor(s, island) {
  Object.assign(s.p, W.offset(island, 0, island.r + 40), { sail: 0, vx: 0, vz: 0 });
  assert.equal(W.dock(s)?.id, island.id);
}
function encounter(kind, distance = 28, yaw = 0) {
  const s = W.init();
  const boat = s.ships.find(b => b.kind === kind);
  s.p.yaw = 0;
  s.ships = boat ? [boat] : [];
  if (boat) Object.assign(boat, W.offset(s.p, yaw, distance));
  return { s, boat };
}
function duel(kind = 'Merchant') {
  const { s, boat } = encounter(kind);
  assert.ok(W.board(s));
  assert.equal(s.duel.id, boat.id);
  return s;
}

test('seeds reproduce the island economies, winds, and initial traffic', () => {
  const a = W.init(21), b = W.init(21);
  assert.equal(W.save(a), W.save(b));
  assert.notEqual(W.save(a), W.save(W.init(22)));
  assert.equal(W.islands.length, 8);
  assert.equal(W.dock(a).id, lantern.id);
  assert.equal(count(a, 'Merchant'), 8);
  assert.equal(count(a, 'Corsair'), 3);
  assert.equal(count(a, 'Treasure'), 1);
  assert.equal(count(a, 'Escort'), 2);
  assert.notEqual(W.wind(0), W.wind(60));
  assert.notEqual(W.wave(0, 0, 0), W.wave(0, 0, 1));
});

test('sails accelerate, coast, reverse, turn, and benefit from rigging and tailwinds', () => {
  function sail(yaw, level, sail = 2) {
    const { s } = encounter();
    s.p.yaw = yaw;
    s.p.levels[1] = level;
    s.p.sail = sail;
    run(s, 2);
    return s;
  }
  const tailwind = sail(W.wind(0), 0);
  assert.ok(speed(tailwind) > speed(sail(W.wind(0) + Math.PI, 0)));
  assert.ok(speed(sail(W.wind(0), 3)) > speed(tailwind));
  assert.ok(sail(0, 0, -1).p.z > 0);
  const s = sail(0, 0);
  assert.ok(s.p.z < 0);
  const v = speed(s);
  s.p.sail = 0;
  W.step(s, { turn: 1 });
  assert.ok(s.p.yaw > 0);
  assert.ok(speed(s) > 0 && speed(s) < v);
  run(s, 3);
  assert.ok(speed(s) < 1);
});

test('a fast reef strike rebounds and drops sail, and the chart edge contains the ship', () => {
  const { s } = encounter();
  const radius = lantern.r + 18;
  Object.assign(s.p, W.offset(lantern, Math.PI, radius + .1), { sail: 3, vz: -20 });
  W.step(s);
  assert.ok(W.dist(s.p, lantern) >= radius - 1e-6);
  assert.ok(s.p.hull < W.maxHull(s));
  assert.ok(s.p.vz > 0);
  assert.equal(s.p.sail, 0);
  Object.assign(s.p, { x: W.bounds.x, z: -W.bounds.z, vx: 12, vz: -12 });
  W.step(s);
  assert.ok(s.p.x <= W.bounds.x && s.p.z >= -W.bounds.z);
});

test('separating overlapping NPC ships cannot push them through the reef', () => {
  const s = W.init();
  s.ships = s.ships.slice(0, 2);
  for (const [j, b] of s.ships.entries()) {
    Object.assign(b, W.offset(lantern, Math.PI, lantern.r + 18 + 4*j));
  }
  W.step(s);
  for (const b of s.ships) assert.ok(W.dist(b, lantern) >= lantern.r + 18 - 1e-6);
});

test('a neutral anchored captain is protected in harbour, but a wanted one is exposed', () => {
  const { s, boat } = encounter('Corsair', 67);
  boat.cool = 0;
  assert.equal(W.dock(s).id, lantern.id);
  run(s, 1.6);
  assert.equal(s.p.hull, W.maxHull(s));
  assert.equal(s.shots.length, 0);
  s.p.heat = 50;
  boat.cool = 0;
  W.step(s);
  assert.ok(s.shots.some(q => !q.friendly));
  run(s, 1.6);
  assert.ok(s.p.hull < W.maxHull(s));
});

test('multiple units reprice individually and an immediate round trip loses money', () => {
  const s = W.init(), other = W.init();
  const initial = s.p.gold, ask = W.price(s, 0, rum);
  const stock = s.market[0][rum];
  assert.equal(W.trade(s, 0, rum, 9), 9);
  for (let j = 0; j < 9; j++) assert.equal(W.trade(other, 0, rum, 1), 1);
  assert.equal(s.p.gold, other.p.gold);
  assert.ok(W.price(s, 0, rum) > ask);
  assert.equal(s.market[0][rum], stock - 9);
  assert.equal(W.trade(s, 0, rum, -99), 9);
  assert.equal(s.market[0][rum], stock);
  assert.ok(s.p.gold < initial);
  assert.equal(s.stats.profit, s.p.gold - initial);
});

test('the starting trade run reaches Gullwatch under sail on the initial map', () => {
  const s = W.init(), initial = s.p.gold;
  assert.equal(W.trade(s, lantern.id, rum, 5), 5);
  s.p.sail = 3;
  for (let frame = 0; frame < 60*60 && W.dock(s)?.id !== gullwatch.id; frame++) {
    const error = W.wrap(W.bearing(s.p, gullwatch) - s.p.yaw);
    W.step(s, { turn: W.clamp(error * 2, -1, 1) });
  }
  assert.equal(W.dock(s)?.id, gullwatch.id);
  s.p.sail = 0;
  assert.equal(W.trade(s, gullwatch.id, rum, -5), 5);
  assert.ok(s.p.gold > initial);
  assert.ok(s.seals[0]);
  assert.equal(s.stats.losses, 0);
});

test('the market respects stock, money, inventory, cargo space and dock access', () => {
  const s = W.init();
  assert.equal(W.trade(s, 1, rum, 1), 0);
  assert.equal(W.trade(s, 0, -1, 1), 0);
  assert.equal(W.trade(s, 0, rum, .5), 0);
  assert.equal(W.trade(s, 0, rum, -1), 0);
  s.p.gold = W.price(s, 0, rum) - 1;
  assert.equal(W.trade(s, 0, rum, 1), 0);
  s.p.gold = 9000;
  s.market[0][rum] = 2;
  assert.equal(W.trade(s, 0, rum, 50), 2);
  assert.equal(s.market[0][rum], 0);
  const space = W.capacity(s) - W.used(s);
  assert.equal(W.trade(s, 0, timber, 50), space);
  assert.equal(W.capacity(s), W.used(s));
  assert.equal(W.trade(s, 0, 2, 1), 0);
  run(s, 12.2);
  assert.ok(s.market[0][rum] > 0);
});

test('a Gullwatch buyback cannot stand in for a rum delivery from another island', () => {
  const s = W.init();
  moor(s, gullwatch);
  assert.equal(W.trade(s, 1, rum, 5), 5);
  assert.equal(W.trade(s, 1, rum, -5), 5);
  assert.equal(s.rum, 0);
  assert.equal(s.seals[0], false);
  moor(s, lantern);
  assert.equal(W.trade(s, 0, rum, 5), 5);
  const loaded = W.restore(W.save(s));
  moor(loaded, gullwatch);
  assert.equal(W.trade(loaded, 1, rum, -5), 5);
  assert.equal(loaded.rum, 5);
  assert.equal(loaded.seals[0], true);
});

test('shipyard upgrades are paid for once per grade and stop at grade three', () => {
  const s = W.init();
  s.p.gold = 0;
  assert.equal(W.upgrade(s, 0), false);
  s.p.gold = 10000;
  for (const [i] of W.upgrades.entries()) {
    for (let grade = 1; grade <= 3; grade++) {
      const before = s.p.gold, fee = W.cost(s, i);
      assert.ok(W.upgrade(s, i));
      assert.equal(s.p.gold, before - fee);
      assert.equal(s.p.levels[i], grade);
    }
    const before = s.p.gold;
    assert.equal(W.upgrade(s, i), false);
    assert.equal(s.p.gold, before);
  }
  assert.equal(W.maxHull(s), 205);
  assert.equal(s.p.hull, W.maxHull(s));
  assert.equal(W.capacity(s), 50);
});

test('repairs at sea consume timber and have a cooldown, dock repairs use gold', () => {
  const { s } = encounter();
  assert.equal(W.repair(s), false);
  Object.assign(s.p, { x: 370, z: 65, hull: 40 });
  assert.equal(W.dock(s), undefined);
  assert.equal(W.repair(s, true), false);
  assert.equal(W.upgrade(s, 0), false);
  assert.ok(W.repair(s));
  assert.equal(s.p.hull, 65);
  assert.equal(s.p.cargo[timber], 2);
  assert.equal(W.repair(s), false);
  run(s, 6.1);
  assert.ok(W.repair(s));
  assert.equal(s.p.hull, 90);
  moor(s, lantern);
  s.p.gold = 3;
  assert.ok(W.repair(s, true));
  assert.equal(s.p.gold, 0);
  assert.equal(s.p.hull, 93);
  s.p.gold = 100;
  assert.ok(W.repair(s, true));
  assert.equal(s.p.hull, W.maxHull(s));
  assert.equal(s.p.gold, 93);
});

test('merchant voyages deliver goods, lower prices, then load local exports', () => {
  const { s, boat } = encounter('Merchant');
  const before = s.market[1][rum], lumber = s.market[1][timber];
  const quote = W.price(s, 1, rum), qty = boat.qty;
  assert.equal(boat.load, rum);
  assert.equal(boat.target, 1);
  Object.assign(boat, W.offset(gullwatch, 0, gullwatch.r + 40), { yaw: Math.PI });
  run(s, 2.2);
  assert.equal(s.market[1][rum], before + qty);
  assert.ok(W.price(s, 1, rum) < quote);
  assert.equal(boat.source, gullwatch.id);
  assert.notEqual(boat.target, boat.source);
  assert.equal(boat.load, timber);
  assert.equal(s.market[1][timber], lumber - boat.qty);
});

test('fore gun and broadsides track different targets and reload independently', () => {
  const { s, boat } = encounter('Merchant', 33, Math.PI / 2);
  assert.equal(W.aim(s, 0).target, null);
  assert.equal(W.aim(s, 1).target, boat);
  assert.ok(W.fire(s, 1));
  assert.equal(s.shots.length, 3);
  assert.equal(W.fire(s, 1), false);
  assert.ok(W.fire(s, 0));
  assert.ok(W.fire(s, -1));
  assert.equal(s.shots.length, 7);
  run(s, .35);
  assert.equal(boat.hp, boat.max - 3 * 18);
  assert.ok(W.hostile(s, boat));
  assert.ok(s.p.heat > 0);
  run(s, 1.1);
  assert.ok(W.fire(s));
  assert.equal(W.fire(s, 1), false);
  run(s, 2.3);
  assert.ok(W.fire(s, 1));
});

test('reefs stop stray cannonballs and open-water shots expire', () => {
  const { s } = encounter();
  s.p.yaw = W.bearing(s.p, lantern);
  assert.ok(W.fire(s));
  run(s, .7);
  assert.equal(s.shots.length, 0);
  assert.ok(s.signals.some(a => a.type === 'splash'));
  s.p.yaw = Math.PI;
  run(s, 1);
  assert.ok(W.fire(s));
  run(s, 3.6);
  assert.equal(s.shots.length, 0);
});

test('intercepting a merchant tightens its destination supply and salvaging respects capacity', () => {
  const { s, boat } = encounter('Merchant', 60, Math.PI / 2);
  const quote = W.price(s, boat.target, boat.load);
  assert.ok(W.upgrade(s, 2));
  assert.ok(W.fire(s, 1));
  assert.equal(s.shots[0].damage, 28);
  run(s, .7);
  assert.equal(s.stats.sunk, 1);
  assert.equal(count(s, 'Merchant'), 0);
  assert.ok(W.price(s, boat.target, boat.load) > quote);
  assert.equal(s.drops.length, 1);
  assert.equal(s.drops[0].qty, boat.qty);
  s.p.cargo[timber] = W.capacity(s) - 2;
  const pile = s.drops[0];
  Object.assign(s.p, { x: pile.x, z: pile.z });
  W.step(s);
  assert.equal(W.used(s), W.capacity(s));
  assert.equal(s.p.cargo[rum], 2);
  assert.equal(s.p.importedRum, 2);
  assert.equal(s.drops[0].qty, boat.qty - 2);
  pile.life = .001;
  W.step(s);
  assert.equal(s.drops.length, 0);
  s.reinforcements = .01;
  W.step(s);
  assert.equal(count(s, 'Merchant'), 1);
});

test('treasure convoys move together, defend the flagship and return after a loss', () => {
  const s = W.init(), leader = s.ships.find(b => b.kind === 'Treasure');
  const escorts = s.ships.filter(b => b.leader === leader.id);
  const start = { ...leader };
  assert.equal(escorts.length, 2);
  run(s, 3);
  assert.ok(W.dist(start, leader) > 19);
  for (const b of escorts) assert.ok(W.dist(b, leader) < 65);
  Object.assign(s.p, W.offset(leader, Math.PI, 31), { yaw: 0 });
  leader.hp = 12;
  assert.equal(W.aim(s, 0).target, leader);
  assert.ok(W.fire(s));
  run(s, .43);
  assert.equal(count(s, 'Treasure'), 0);
  assert.equal(s.seals[1], true);
  assert.ok(s.p.gold >= 240 + 345);
  assert.ok(escorts.every(b => W.hostile(s, b)));
  s.fleet = .03;
  run(s, .1);
  assert.equal(count(s, 'Treasure'), 1);
  const second = s.ships.find(b => b.kind === 'Treasure');
  assert.notEqual(second.id, leader.id);
  assert.equal(s.ships.filter(b => b.leader === second.id).length, 2);
});

test('kraken slows a vessel, megalodon closes in, and sirens draw the helm off course', () => {
  for (const [index, distance] of [[0, 68], [1, 70], [2, 60]]) {
    const { s } = encounter(), h = s.creatures[index];
    Object.assign(s.p, W.offset(h, Math.PI / 2, distance), { yaw: 0 });
    if (h.kind === 'Kraken') {
      s.p.vx = 12;
      run(s, .5);
      assert.ok(speed(s) < 4);
    } else if (h.kind === 'Megalodon') {
      run(s, 1);
      assert.ok(W.dist(h, s.p) < distance - 10);
    } else {
      run(s, 1);
      assert.ok(W.dist(h, s.p) < distance - 5);
      assert.ok(s.p.yaw < -.3);
    }
    assert.ok(h.active);
    run(s, 4);
    assert.ok(s.p.hull < W.maxHull(s), h.kind + ' failed to attack');
  }
});

test('a whirlpool pulls and rotates the ship, then damages it at the core', () => {
  const { s } = encounter(), h = s.creatures.find(c => c.kind === 'Whirlpool');
  Object.assign(s.p, W.offset(h, Math.PI / 2, 55), { yaw: 0 });
  run(s, 1);
  assert.ok(h.active);
  assert.ok(W.dist(h, s.p) < 55);
  assert.ok(s.p.yaw > .3);
  assert.ok(Math.abs(s.p.z - h.z) > 5);
  run(s, 3);
  assert.ok(s.p.hull < W.maxHull(s));
});

test('eruptions deplete the affected market, warn before impact and damage nearby vessels', () => {
  const { s, boat } = encounter('Merchant');
  const e = s.eruptions[0], port = W.islands[e.id];
  const stock = s.market[port.id].slice(), other = s.market[0].slice();
  e.next = .001;
  W.step(s);
  assert.ok(e.left > 0);
  assert.ok(s.market[port.id].every((v, i) => v < stock[i]));
  assert.deepEqual(s.market[0], other);
  assert.equal(s.fires.length, 1);
  assert.ok(s.fires[0].life > 2);
  assert.equal(s.p.hull, W.maxHull(s));
  Object.assign(s.fires[0], { x: s.p.x, z: s.p.z - 14, life: .001 });
  W.step(s);
  assert.equal(s.p.hull, W.maxHull(s) - 21);
  assert.equal(boat.hp, boat.max - 21);
  assert.equal(s.fires.length, 0);
});

test('boarding selects the nearest ship in reach, freezes sea time and prevents cannon fire', () => {
  const { s, boat } = encounter('Merchant', 45);
  assert.equal(W.board(s), false);
  Object.assign(boat, W.offset(s.p, Math.PI, 27));
  const corsair = W.init().ships.find(b => b.kind === 'Corsair');
  Object.assign(corsair, W.offset(s.p, 0, 18));
  s.ships.push(corsair);
  s.p.sail = 2;
  s.p.vx = 7;
  assert.equal(W.boardable(s), corsair);
  assert.ok(W.board(s));
  assert.equal(s.p.sail, 0);
  assert.equal(speed(s), 0);
  assert.equal(W.board(s), false);
  assert.equal(W.fire(s), false);
  run(s, 1.2);
  assert.equal(s.time, 0);
  assert.equal(s.duel.phase, 'tell');
  W.disengage(s);
  assert.equal(s.duel, null);
  assert.equal(s.p.hull, W.maxHull(s) - 9);
});

test('all four guard directions can parry and open a stronger riposte', () => {
  for (let dir = 0; dir < 4; dir++) {
    const s = duel(), d = s.duel;
    Object.assign(d, { phase: 'tell', timer: .001, range: 2, aim: 0, dir, guard: dir });
    W.step(s, { block: true });
    assert.equal(d.phase, 'stun');
    assert.equal(d.player, 100);
    assert.ok(d.reply > 0);
    assert.ok(W.strike(s));
    assert.ok(d.max - d.hp > W.gear[0].damage);
    assert.equal(d.reply, 0);
    assert.equal(W.strike(s), false);
  }
});

test('a wrong guard takes damage while moving out of reach avoids it', () => {
  const s = duel(), d = s.duel;
  Object.assign(d, { phase: 'tell', timer: .001, range: 2, aim: 0, dir: 1, guard: 3 });
  W.step(s, { block: true });
  assert.equal(d.player, 84);
  Object.assign(d, { phase: 'tell', timer: .001, range: 4, aim: 0 });
  W.step(s);
  assert.equal(d.player, 84);
  Object.assign(d, { phase: 'tell', timer: .001, range: 2, aim: -1, side: .3 });
  W.step(s);
  assert.equal(d.player, 84);
});

test('cutlass and rapier can be guarded, broadsword breaks through, rapier reaches farther', () => {
  for (const weapon of [0, 1, 2]) {
    const s = duel(), d = s.duel;
    s.p.weapon = weapon;
    Object.assign(d, { phase: 'tell', dir: 3, guard: 3, range: 2 });
    assert.ok(W.strike(s));
    assert.equal(d.hp, d.max - (weapon === 2 ? W.gear[weapon].damage : 0));
    if (weapon === 2) assert.equal(d.phase, 'stun');
  }
  const s = duel(), d = s.duel;
  d.range = 3;
  assert.ok(W.strike(s));
  assert.equal(d.hp, d.max);
  s.p.weapon = 1;
  d.cd = 0;
  assert.ok(W.strike(s));
  assert.equal(d.hp, d.max - W.gear[1].damage);
});

test('firearms share ammunition and a reload, and blunderbuss damage falls with range', () => {
  for (const weapon of [3, 4, 5]) {
    const s = duel('Treasure'), d = s.duel;
    s.p.weapon = weapon;
    const before = s.p.bullets;
    assert.ok(W.strike(s));
    assert.equal(s.p.bullets, before - 1);
    assert.ok(d.hp < d.max);
    if (weapon === 4) assert.ok(d.max - d.hp < W.gear[weapon].damage);
    else assert.equal(d.max - d.hp, W.gear[weapon].damage);
    s.p.weapon = weapon === 3 ? 5 : 3;
    run(s, .6);
    assert.equal(W.strike(s), false);
    run(s, W.gear[weapon].cool);
    assert.ok(W.strike(s));
    assert.equal(s.p.bullets, before - 2);
  }
});

test('knives interrupt, fire burns over time, grenades detonate after their fuse', () => {
  for (const weapon of [6, 7, 8]) {
    const s = duel('Treasure'), d = s.duel;
    s.p.weapon = weapon;
    const before = s.p.throws.slice();
    assert.ok(W.strike(s));
    before[weapon - 6]--;
    assert.deepEqual(s.p.throws, before);
    if (weapon === 6) {
      assert.equal(d.phase, 'stun');
      assert.equal(d.max - d.hp, W.gear[weapon].damage);
    } else if (weapon === 7) {
      assert.equal(d.burn, 4);
      const hp = d.hp;
      run(s, 1);
      assert.ok(d.hp < hp);
    } else {
      run(s, .7);
      assert.equal(d.hp, d.max);
      run(s, .3);
      assert.equal(d.hp, d.max - W.gear[weapon].damage);
    }
  }
});

test('empty firearms and throwables fail without spending stock, resupply charges once', () => {
  const s = duel();
  s.p.bullets = 0;
  s.p.throws = [0, 0, 0];
  for (const weapon of [3, 4, 5, 6, 7, 8]) {
    s.p.weapon = weapon;
    assert.equal(W.strike(s), false);
  }
  W.disengage(s);
  const before = s.p.gold;
  assert.ok(W.provision(s));
  assert.equal(s.p.bullets, 12);
  assert.deepEqual(s.p.throws, [5, 3, 2]);
  assert.equal(W.provision(s), false);
  assert.equal(s.p.gold, before - 35);
});

test('a full merchant boarding takes the cargo and pays more than sinking', () => {
  const s = duel();
  const boat = s.ships[0], before = s.p.gold;
  s.p.weapon = 5;
  assert.ok(W.strike(s));
  run(s, .6);
  s.p.weapon = 8;
  assert.ok(W.strike(s));
  run(s, 1);
  assert.equal(s.duel, null);
  assert.equal(s.ships.length, 0);
  assert.equal(s.stats.boarded, 1);
  assert.equal(s.stats.sunk, 0);
  assert.equal(s.p.cargo[boat.load], boat.qty);
  assert.equal(s.p.importedRum, boat.qty);
  assert.ok(s.p.gold - before > 46);
  assert.equal(s.drops.length, 0);
});

test('losing a duel normally costs hull, and a lethal retreat preserves the rescue grace period', () => {
  const s = duel('Corsair');
  for (let frame = 0; frame < 24 * 60 && s.duel; frame++) W.step(s);
  assert.equal(s.duel, null);
  assert.equal(s.p.hull, 72);
  s.p.hull = 1;
  s.port = 1;
  assert.ok(W.board(s));
  W.disengage(s);
  assert.equal(s.stats.losses, 1);
  assert.equal(s.p.hull, W.maxHull(s));
  assert.equal(s.p.immunity, 12);
  assert.equal(s.p.gold, 192);
  assert.equal(s.p.cargo[timber], 1);
  assert.equal(W.dock(s).id, gullwatch.id);
  assert.match(s.log[0].msg, /rescu/i);
});

test('a wreck never leaves credit for rum lost overboard', () => {
  const { s } = encounter('Merchant');
  assert.equal(W.trade(s, lantern.id, rum, 5), 5);
  s.p.hull = 1;
  assert.ok(W.board(s));
  W.disengage(s);
  assert.equal(s.p.cargo[rum], 2);
  assert.equal(s.p.importedRum, 2);
  moor(s, gullwatch);
  assert.equal(W.trade(s, gullwatch.id, rum, -5), 2);
  assert.equal(W.trade(s, gullwatch.id, rum, 3), 3);
  assert.equal(W.trade(s, gullwatch.id, rum, -3), 3);
  assert.equal(s.rum, 2);
  assert.equal(s.seals[0], false);
});

test('a mid-duel save preserves a live fuse, drops old sound cues, and replays deterministically', () => {
  const s = duel('Treasure');
  s.p.weapon = 8;
  assert.ok(W.strike(s));
  run(s, .35);
  const copy = W.restore(W.save(s));
  assert.ok(copy.duel.bomb > 0);
  assert.deepEqual(copy.signals, []);
  run(s, 2.3, { block: true });
  run(copy, 2.3, { block: true });
  assert.equal(W.save(copy), W.save(s));
});

test('restore rejects malformed JSON, obsolete versions, broken inventory and dangling duels', () => {
  assert.throws(() => W.restore('{'));
  for (const damage of [
    s => { s.version += 1; },
    s => { s.p.levels = null; },
    s => { s.market[0] = []; },
    s => { s.p.cargo[1] = -1; },
    s => { s.ships[0].x = null; },
    s => { s.ships[0].target = 99; },
    s => { s.ships[0].source = -1; },
    s => { s.eruptions[0].id = 99; },
    s => { s.eruptions[0].id = lantern.id; },
    s => { s.p.levels[0] = 4; },
    s => { s.p.levels[1] = .5; },
    s => { s.seals = 'yes'; },
    s => { s.seals[2] = 1; },
    s => { s.duel = { id: 999 }; }
  ]) {
    const s = W.init();
    damage(s);
    assert.throws(() => W.restore(W.save(s)), 'Unexpectedly accepted ' + damage);
  }
});

test('one voyage earns all three seals and claims the crown exactly once at Lantern Cay', () => {
  const s = W.init();
  assert.equal(W.crown(s), false);
  const startingGold = s.p.gold;
  assert.equal(W.trade(s, 0, rum, 5), 5);
  moor(s, gullwatch);
  assert.equal(W.trade(s, 1, rum, -5), 5);
  assert.ok(s.p.gold > startingGold);
  assert.deepEqual(s.seals, [true, false, false]);

  const flagship = s.ships.find(b => b.kind === 'Treasure');
  Object.assign(s.p, W.offset(flagship, Math.PI, 22));
  assert.ok(W.board(s));
  assert.equal(s.duel.kind, 'Treasure');
  s.p.weapon = 5;
  assert.ok(W.strike(s));
  run(s, .6);
  s.p.weapon = 8;
  assert.ok(W.strike(s));
  run(s, 2.5);
  assert.ok(W.strike(s));
  run(s, .9);
  assert.equal(s.duel, null);
  assert.deepEqual(s.seals, [true, true, false]);

  const sirens = s.creatures.find(h => h.kind === 'Sirens');
  Object.assign(s.p, W.offset(sirens, Math.PI, 60), { yaw: Math.PI / 2 });
  // Two broadsides deal 108 damage. Finish the encounter with the bow cannon.
  for (let volley = 0; volley < 2; volley++) {
    s.p.yaw = W.bearing(s.p, sirens) + Math.PI / 2;
    assert.equal(W.aim(s, -1).target, sirens);
    assert.ok(W.fire(s, -1));
    run(s, volley === 0 ? 3.7 : .6);
  }
  s.p.yaw = W.bearing(s.p, sirens);
  assert.ok(W.fire(s));
  run(s, .7);
  assert.equal(s.stats.monsters, 1);
  assert.equal(sirens.hp, 0);
  assert.ok(sirens.respawn > 0);
  assert.deepEqual(s.seals, [true, true, true]);
  assert.equal(W.crown(s), false);
  moor(s, lantern);
  const gold = s.p.gold;
  assert.ok(W.crown(s));
  assert.equal(s.p.gold, gold + 1000);
  const restored = W.restore(W.save(s));
  assert.equal(restored.won, true);
  assert.equal(W.crown(restored), false);
  assert.equal(restored.p.gold, gold + 1000);
  sirens.respawn = .02;
  run(s, .1);
  assert.equal(sirens.hp, sirens.max);
});

test('fifteen simulated minutes keep ports, merchants, escorts and hazards in bounds', () => {
  let s = W.init(738);
  const merchants = s.ships.filter(b => b.kind === 'Merchant').map(b => b.id);
  const deliveries = new Set();
  let turns = 0;
  // Use 20 Hz for this endurance run. Collision and timing cases above run at 60 Hz.
  for (let second = 0; second < 900; second++) {
    const before = new Map(s.ships.map(b => [b.id, b.source]));
    run(s, 1, {}, 20);
    s.signals.length = 0;
    for (const b of s.ships) {
      assert.ok(Number.isFinite(b.x) && Number.isFinite(b.z));
      assert.ok(Math.abs(b.x) <= W.bounds.x && Math.abs(b.z) <= W.bounds.z);
      for (const port of W.islands) assert.ok(W.dist(b, port) >= port.r + 18 - 1e-6);
      if (b.source !== before.get(b.id)) {
        if (b.kind === 'Merchant') deliveries.add(b.id);
        if (b.kind === 'Treasure') turns++;
      }
    }
    assert.ok(s.market.every(row => row.every(v => Number.isInteger(v) && v >= 0)));
    assert.ok(s.p.hull > 0 && s.p.hull <= W.maxHull(s));
    assert.ok(W.used(s) <= W.capacity(s));
    assert.ok(s.log.length <= 18);
    assert.ok(s.fires.length <= 10);
    if (second % 90 === 0) s = W.restore(W.save(s));
  }
  assert.equal(s.stats.losses, 0);
  assert.ok(merchants.every(id => deliveries.has(id)));
  assert.ok(turns >= 2);
  assert.equal(count(s, 'Treasure'), 1);
  assert.equal(count(s, 'Escort'), 2);
});
