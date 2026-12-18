'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../world.js');
function run(s,t,keys={}){
  for(let i=0;i<Math.round(t*60);i++)G.step(s,keys);
}
function fixture(range=60){
  const s=G.init();
  const b=s.ships[0];
  s.ships=[b];
  Object.assign(s.p,{x:260,z:350,yaw:0});
  Object.assign(b,G.offset(s.p,Math.PI/2,range),{yaw:0});
  return {s,b};
}
test('captains can use chain to slow a merchant, or close in with grape to soften a boarding fight',()=>{
  const {s,b}=fixture();
  s.p.ammo=1;
  G.fire(s,1);
  run(s,.69);
  assert(b.rig<.5&&b.hp>40&&b.speed<5);
  const other=fixture();
  other.s.p.ammo=2;
  G.fire(other.s,1);run(other.s,.67);
  assert(other.b.crew<.6&&other.b.hp>55);
  Object.assign(other.s.p,G.offset(other.b,0,25));
  assert(G.board(other.s));assert(other.s.duel.hp<48);
});
test('ammunition range caps, broadside recoil, gravity and water impact are simulated',()=>{
  const {s,b}=fixture(165);
  s.p.ammo=2;assert.equal(G.aim(s,1).target,null);
  s.p.ammo=1;assert.equal(G.aim(s,1).target,b);
  s.p.ammo=0;G.fire(s,1);
  assert(s.p.vx<0&&s.p.heel>0);
  const q=s.shots[1],vy=q.vy;
  run(s,.3);assert(q.y>2&&Math.abs(vy-q.vy-9.81*.3)<.0001);
  q.y=-15;G.step(s);assert(!s.shots.includes(q));
  assert(s.signals.some(e=>e.type==='splash'));
});
test('a damaged hull floods away from ports and can be pumped, patched, or lost',()=>{
  const {s}=fixture();s.ships=[];
  s.p.hull=35;run(s,8);assert(s.p.bilge>13);
  run(s,2,{pump:true});assert.equal(s.p.bilge,0);
  run(s,8);assert(G.repair(s));assert.equal(s.p.bilge,0);
  run(s,3);assert.equal(s.p.bilge,0);
  s.p.hull=30;s.p.bilge=99.99;G.step(s);
  assert.equal(s.stats.losses,1);
  assert.equal(s.p.bilge,0);assert.equal(G.dock(s).id,0);
});
test('the helm eases toward full lock, and storm swell is stronger than calm water',()=>{
  const {s}=fixture();s.p.sail=3;
  G.step(s,{turn:1});
  assert(s.p.helm>0&&s.p.helm<.16);
  run(s,.8,{turn:1});assert(s.p.helm>.9&&Math.abs(s.p.heel)>.01);
  run(s,1);assert(s.p.helm<.02);
  assert(G.weather(146).swell>2*G.weather(0).swell);
  assert(G.weather(146).storm===1&&G.weather(0).storm===0);
  const saved=G.restore(G.save(s));
  assert.deepEqual(saved.p,s.p);
});

test('full sail and steering outward escape the north whirlpool on eight headings',()=>{
  for(let k=0;k<8;k++){
    const s=G.init();
    s.ships=[];
    const h=s.creatures.find(c=>c.kind==='Whirlpool');
    const angle=k*Math.PI/4;
    Object.assign(s.p,G.offset(h,angle,25),{yaw:angle,sail:3});
    for(let i=0;i<60*75&&G.dist(s.p,h)<h.r&&!s.stats.losses;i++){
      const turn=G.clamp(G.wrap(G.bearing(h,s.p)-s.p.yaw)*4,-1,1);
      G.step(s,{turn});
    }
    assert.equal(s.stats.losses,0);
    assert(G.dist(s.p,h)>=h.r);
    assert(s.p.hull<100);
  }
});
