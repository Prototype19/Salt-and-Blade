"use strict";

// Procedural surf and short cues keep the game self-contained, including offline.
function Soundscape(){
  let context,master,waves,rain,buffer,enabled=true,atSea=false;
  try{enabled=localStorage.getItem('salt.audio')!=='off';}catch{}
  function noise(frequency,loop=false){
    const node=context.createBufferSource(),filter=context.createBiquadFilter();
    node.buffer=buffer;node.loop=loop;
    filter.type='lowpass';filter.frequency.value=frequency;
    node.connect(filter);node.start();
    return {node,filter};
  }
  function unlock(){
    if(!window.AudioContext)return;
    if(!context){
      context=new AudioContext();
      master=context.createGain();master.gain.value=enabled?.27:0;master.connect(context.destination);
      buffer=context.createBuffer(1,context.sampleRate*3,context.sampleRate);
      const data=buffer.getChannelData(0);
      for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1;
      const surf=noise(670,true);
      waves=context.createGain();waves.gain.value=0;surf.filter.connect(waves);waves.connect(master);
      const lfo=context.createOscillator(),mod=context.createGain();
      lfo.frequency.value=.16;mod.gain.value=235;
      lfo.connect(mod);mod.connect(surf.filter.frequency);lfo.start();
      const shower=noise(5650,true);
      rain=context.createGain();rain.gain.value=0;shower.filter.connect(rain);rain.connect(master);
      ambient(atSea);
    }
    if(context.state==='suspended')context.resume().catch(()=>{});
  }
  function ambient(v){
    atSea=v;
    if(rain&&!v)rain.gain.setTargetAtTime(0,context.currentTime,.18);
    if(waves)waves.gain.setTargetAtTime(v?.27:0,context.currentTime,.28);
  }
  let lastWeather=-1;
  function weather(storm,speed){
    if(!context||!atSea||context.currentTime<lastWeather+.21)return;
    lastWeather=context.currentTime;
    waves.gain.setTargetAtTime(.205+Math.min(speed*.019,.29)+storm*.21,lastWeather,.45);
    rain.gain.setTargetAtTime(.21*storm,lastWeather,.36);
  }
  function envelope(peak,t,duration){
    const gain=context.createGain();
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(peak,t+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    gain.connect(master);return gain;
  }
  function tone(f,to,duration,amount,type='sine',delay=0){
    const osc=context.createOscillator(),t=context.currentTime+delay;
    osc.type=type;osc.frequency.setValueAtTime(f,t);
    osc.frequency.exponentialRampToValueAtTime(to,t+duration);
    osc.connect(envelope(amount,t,duration));osc.start(t);osc.stop(t+duration+.03);
  }
  function burst(freq,duration,amount){
    const t=context.currentTime,src=noise(freq);
    src.filter.connect(envelope(amount,t,duration));src.node.stop(t+duration+.03);
  }
  const cues={
    seal:()=>[294,370,440,587].forEach((f,i)=>tone(f,f,.8,.36,'triangle',i*.13)),
    coin:()=>{tone(990,990,.18,.26);tone(1480,1480,.36,.19,'sine',.07);},
    bell:()=>{tone(530,517,.9,.22);tone(1060,1040,.62,.12);},
    gun:()=>{burst(1950,.45,.78);tone(137,32,.69,.86);},
    impact:()=>burst(1200,.34,.87),blast:()=>{burst(900,1.2,1.7);tone(110,21,.83,.82);},
    splash:()=>burst(2350,.77,.42),wood:()=>tone(206,105,.16,.23,'triangle'),
    damage:()=>{burst(870,.32,.86);tone(164,44,.33,.52,'triangle');},
    slash:()=>burst(1800,.22,.38),throw:()=>tone(518,185,.28,.23),
    parry:()=>{burst(7200,.16,.4);tone(1368,1180,.56,.3);tone(1912,1824,.35,.14);},
    danger:()=>tone(160,96,1,.36,'triangle'),rumble:()=>burst(233,2.7,1.2),
    song:()=>[523,659,784].forEach((f,i)=>tone(f,f*1.12,1.4,.19,'sine',i*.21)),
    thunder:()=>{tone(62,22,2.4,.52,'sine',.34);burst(267,2.8,1.39);},
    wreck:()=>{tone(164,46,2,.46,'triangle');burst(710,2,.76);}
  };
  function play(name){if(context&&enabled&&cues[name])cues[name]();}
  function toggle(){
    enabled=!enabled;
    if(master)master.gain.setTargetAtTime(enabled?.27:0,context.currentTime,.04);
    try{localStorage.setItem('salt.audio',enabled?'on':'off');}catch{}
    play('bell');
  }
  return {unlock,ambient,weather,play,toggle,get enabled(){return enabled;}};
}
