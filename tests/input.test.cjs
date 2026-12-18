'use strict';

// Drive the shipped scripts with synthetic browser events. The GPU and audio
// devices are stubbed. This tests event wiring, rather than pixel accuracy.
const vm=require('node:vm');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

const bundled=process.argv.includes('--portable');
const html=read(bundled?'dist/Salt and Blade.html':'index.html');
const files=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
const events={},store=new Map();
let frames=0,draws=0,nextFrame,now=0;
const noop=()=>{};
function checked(...args){
  for(const a of args){
    if(typeof a==='number'&&!Number.isFinite(a))throw Error('Non-finite draw argument');
    if(Array.isArray(a))checked(...a);
  }
}
function target(name){
  const listeners=events[name]={};
  return {addEventListener(k,fn){listeners[k]=fn;},innerHTML:'',style:{}};
}
const gl=new Proxy({
  getParameter:()=>4096,getUniformLocation:(_,n)=>n,
  getShaderParameter:()=>true,getProgramParameter:()=>true,
  checkFramebufferStatus:()=>100,FRAMEBUFFER_COMPLETE:100,
  createProgram:()=>({}),createBuffer:()=>({}),createShader:()=>({}),
  createFramebuffer:()=>({}),createTexture:()=>({}),createVertexArray:()=>({}),
  createRenderbuffer:()=>({}),
  drawArrays(type,start,n){assert(n>0&&Number.isInteger(n));draws++;},
  bufferData(t,v){assert(v.every(Number.isFinite));}
},{get:(o,k)=>o[k]??(k===k.toUpperCase()?100:checked)});
const grad=()=>({addColorStop:checked});
const brush=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getTransform:()=>({a:1,b:0}),measureText:t=>({width:t.length*7}),
  createRadialGradient:grad,createLinearGradient:grad,createPattern:()=>({setTransform:noop})
},{get:(o,k)=>o[k]??checked});
const panel=target('panel'),hud={...target('hud'),getContext:()=>brush};
const sea={...target('sea'),getContext:()=>gl};
const window={...target('window'),innerWidth:1280,innerHeight:720,devicePixelRatio:1};
const document={...target('document'),getElementById:k=>({sea,hud,panel})[k],
  createElement:()=>({getContext:()=>brush})};
const env=vm.createContext({
  window,document,console,Path2D:class{},performance:{now:()=>now},
  requestAnimationFrame:fn=>{nextFrame=fn;},
  localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}
});
function boot(){
  if(bundled){
    const parts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert(parts.length>8);
    parts.forEach(([,src],i)=>vm.runInContext(src,env,{filename:'portable-'+i}));
  }else for(const file of files)vm.runInContext(read(file),env,{filename:file});
}
function tick(n=1){
  for(let i=0;i<n;i++){
    assert(nextFrame,'No render loop');
    const frame=nextFrame;nextFrame=null;
    now+=1000/60;frame(now);frames++;
  }
}
function press(code){
  events.window.keydown({code,preventDefault:noop,target:{tagName:'BODY'}});
  tick();
  events.window.keyup({code});tick();
}
function click(act){
  assert(panel.innerHTML.includes('data-act="'+act+'"'),'Missing menu command '+act);
  events.panel.click({target:{closest:()=>({dataset:{act}})}});
  tick();
}
const saved=()=>JSON.parse([...store].find(([k])=>k.startsWith('SaltAndBlade'))[1]);
boot();tick();
assert.match(panel.innerHTML,/New voyage/);
click('help');assert.match(panel.innerHTML,/How to play/);press('Escape');
click('new');assert.equal(panel.innerHTML,'');
press('KeyF');assert.match(panel.innerHTML,/Lantern Cay/);
click('bulk:0');assert.match(panel.innerHTML,/Bought 5 Rum/);
click('yard');click('upgrade:3');assert.match(panel.innerHTML,/Deep hold/);
click('map');click('select:2');assert.match(panel.innerHTML,/Black sand/);
press('Escape');click('leave');
assert.equal(saved().p.cargo[0],5);
assert.equal(saved().p.levels[3],1);
press('KeyM');click('select:8');assert.match(panel.innerHTML,/flagship/i);click('course');
press('KeyJ');click('track:8');
press('KeyW');press('KeyW');press('KeyW');
press('KeyZ');press('KeyQ');press('Space');
press('KeyV');press('KeyV');press('KeyV');press('ShiftLeft');press('KeyH');press('KeyH');
events.hud.pointerdown({button:0,clientX:400,clientY:400});
events.window.pointermove({clientX:520,clientY:430});events.window.pointerup({button:0});
events.hud.dblclick();events.hud.wheel({deltaY:33,preventDefault:noop});
press('Escape');click('quality');click('quality');click('quality');click('sound');click('save');
assert.equal(saved().p.sail,3);
assert.equal(saved().p.ammo,1);
assert.equal(saved().route,8);
assert(saved().p.cool[0]>0);
const time=saved().time;tick(6);click('save');assert.equal(saved().time,time);
click('title');click('continue');
events.window.blur();tick();assert.match(panel.innerHTML,/paused/);
assert(saved().time>=time);
click('title');click('new');assert.match(panel.innerHTML,/replaces/);click('back');click('continue');
window.innerWidth=960;window.innerHeight=540;events.window.resize();tick();
assert.equal(hud.width,960);
events.window.pagehide();
// Reload a saved encounter with a nearby merchant to exercise the duel controls.
const fixture=saved();
fixture.p.sail=0;fixture.p.vx=0;fixture.p.vz=0;
Object.assign(fixture.ships[0],{x:fixture.p.x+22,z:fixture.p.z});
store.set('SaltAndBlade.v'+fixture.version,JSON.stringify(fixture));
vm.runInContext(read('game.js'),env,{filename:'restored-game.js'});
tick();click('continue');press('KeyB');press('ArrowRight');press('Digit6');
events.hud.pointerdown({button:0});tick(5);events.window.pagehide();
assert(saved().duel,'Duel did not start');
assert.equal(saved().duel.guard,1);
assert.equal(saved().p.bullets,11);
assert(saved().duel.hit>0);
tick(35);
press('Digit9');press('Space');tick(62);events.window.pagehide();
assert.equal(saved().duel,null);
assert.equal(saved().stats.boarded,1);
assert.equal(saved().p.throws[2],1);
assert(draws>200);
console.log('Passed menu, trade, shipyard, chart, voyage, controls, resize, pause and save flows.',frames,'frames,',draws,'draw calls.');
