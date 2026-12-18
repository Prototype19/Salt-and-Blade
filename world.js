"use strict";

// The sea is measured in metres. North is -Z and bearings turn clockwise.
const Isles = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
  const dist = (a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
  const bearing = (a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
  const wrap = a=>Math.atan2(Math.sin(a),Math.cos(a));
  const offset = (p,a,d)=>({x:p.x+Math.sin(a)*d,z:p.z-Math.cos(a)*d});
  const goods = [
    {name:'Rum',base:19}, {name:'Timber',base:14}, {name:'Cloves',base:34},
    {name:'Silk',base:48}, {name:'Powder',base:26}
  ];
  const islands = [
    ['Lantern Cay', -104, -78, 78, 0, 3, 'Sugar cane and distilleries line the lagoon.'],
    ['Gullwatch', 475, -525, 71, 1, 0, 'The shipwrights pay well for a barrel of rum.'],
    ['Cinder Reach', 966, -985, 105, 4, 1, 'Black sand and sulphur. Watch for the red tide.'],
    ['Pearl Harbour', -554, -931, 86, 3, 4, 'Pearl divers and weavers trade at the tide steps.'],
    ['Clove Key', -1260, -387, 72, 2, 0, 'A grove of clove trees overlooks the west passage.'],
    ['Keelport', -1040, 681, 94, 1, 2, 'A fortress protects the western lumber trade.'],
    ['Sable Rock', 38, 1090, 101, 4, 1, 'Lava beds surround the powder mills.'],
    ['Marigold', 1138, 642, 87, 3, 2, 'Island tailors cut silk for the admiralty.']
  ].map(([name,x,z,r,source,demand,lore],id)=>({name,x,z,r,source,demand,lore,id,volcano:id===2||id===6}));
  const bounds = {x:1640,z:1430};
  const hazards = [
    {kind:'Kraken',x:-713,z:-425,r:155,hp:250},
    {kind:'Megalodon',x:659,z:248,r:210,hp:185},
    {kind:'Sirens',x:-465,z:472,r:158,hp:110},
    {kind:'Whirlpool',x:65,z:-809,r:152,hp:0},
    {kind:'Whirlpool',x:-1390,z:275,r:144,hp:0}
  ];
  const gear = [
    ['Cutlass',24,.51,2.65,'Quick slash'],
    ['Rapier',18,.36,3.15,'Long thrust'],
    ['Broadsword',40,.91,2.8,'Breaks a guard'],
    ['Flintlock',39,2.6,12,'Steady shot'],
    ['Blunderbuss',68,3.8,6.8,'Close scatter'],
    ['Musket',54,4.4,20,'Long shot'],
    ['Throwing knife',19,.55,10,'Fast interrupt'],
    ['Fire flask',17,1.9,10,'Burns for 4s'],
    ['Grenade',62,2.4,12,'Delayed blast']
  ].map(([name,damage,cool,range,note],id)=>({name,damage,cool,range,note,id}));
  const upgrades = [
    ['Oak frames','+35 maximum hull',170],
    ['Silk rigging','+16% sail speed',145],
    ['Long guns','+10 damage per hit',200],
    ['Deep hold','+10 cargo spaces',125]
  ];
  const directions = ['HIGH','RIGHT','LOW','LEFT'];
  const flagNames = ['The Salt Seal','The Iron Seal','The Deep Seal'];
  const goals = ['Deliver 5 rum to Gullwatch','Capture or sink a treasure flagship','Defeat a sea creature'];
  const version = 5;
  const ammo=['Round shot','Chain shot','Grapeshot'];
  const capacity = s=>20+10*s.p.levels[3];
  const maxHull = s=>100+35*s.p.levels[0];
  const used = s=>s.p.cargo.reduce((a,b)=>a+b,0);
  const wind = t=>1.1+Math.sin(t*.011)*1.8+Math.sin(t*.032)*.45;
  function weather(t){
    const phase=(t+13)%268;
    const f=clamp((39-Math.abs(phase-159))/21,0,1);
    const storm=f*f*(3-2*f);
    const lightning=storm*(Math.pow(Math.max(0,Math.sin(t*.89)),90)*Math.pow(Math.abs(Math.cos(t*12)),8));
    return {storm,lightning,swell:.84+.09*Math.sin(t*.076)+1.12*storm};
  }
  const vortices=hazards.filter(h=>h.kind==='Whirlpool');
  function depression(x,z){
    const r=Math.min(...vortices.map(v=>Math.hypot(x-v.x,z-v.z)));
    return r>200?0:9*Math.exp(-r*.059);
  }
  // Frequencies approximate the deep water relation w^2 = g |k|.
  const wave = (x,z,t)=>weather(t).swell*(.61*Math.sin(.071*x-.052*z-.929*t)
    +.36*Math.sin(.121*x-.139*z-1.344*t)+.19*Math.sin(-.153*x+.041*z-1.247*t)
    +.16*Math.sin(.244*x-.106*z-1.615*t)+.087*Math.sin(.42*x-.23*z-2.167*t)
    +.047*Math.sin(.13*x-.74*z-2.718*t)+.029*Math.sin(.927*x+.17*z-3.041*t))-depression(x,z);
  function rng(s) {
    s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;
    return s.seed/4294967296;
  }
  function event(s,msg,sound='bell') {
    s.log.unshift({msg,t:s.time});
    s.log.length=Math.min(18,s.log.length);
    s.signals.push({type:sound});
  }
  function effect(s,type,pos) {
    s.signals.push({type,x:pos.x,z:pos.z});
  }
  function seal(s,i) {
    if (s.seals[i]) return;
    s.seals[i]=true;
    event(s,flagNames[i]+' earned  ·  '+s.seals.filter(Boolean).length+' / 3','seal');
    if(s.seals.every(Boolean))event(s,'Return to Lantern Cay to claim the Cinder Crown.','seal');
  }
  function init(seed=1729) {
    const s={
      version, time:0,seed,nextId:1,log:[],signals:[],shots:[],drops:[],ships:[],fires:[],
      p:{x:0,z:0,yaw:.05,sail:0,vx:0,vz:0,helm:0,heel:0,hull:100,gold:240,ammo:0,bilge:0,
         levels:[0,0,0,0],cargo:[0,3,0,0,0],cool:[0,0,0],heat:0,
         weapon:0,bullets:12,throws:[5,3,2],importedRum:0,repair:0,immunity:0},
      market:[],
      creatures:hazards.map((h,id)=>({...h,id,homeX:h.x,homeZ:h.z,max:h.hp,cool:2,respawn:0,active:false,phase:0})),
      eruptions:islands.filter(i=>i.volcano).map((i,k)=>({id:i.id,next:15+k*48,left:0,cool:0})),
      duel:null, fleet:0, trade:12, reinforcements:45, rum:0, seals:[false,false,false],won:false,
      stats:{sunk:0,boarded:0,delivered:0,monsters:0,losses:0,profit:0},route:1,port:0
    };
    s.market=islands.map(i=>goods.map((_,j)=>j===i.source?50:j===i.demand?8:23+Math.floor(rng(s)*9)));
    for(let i=0;i<islands.length;i++)spawn(s,'Merchant',i,(i+1)%islands.length,i===0?.29:.13+.63*rng(s));
    for (const i of [2,4,6])spawn(s,'Corsair',i,(i+1)%8,.51);
    fleet(s);
    event(s,'Lantern Cay  ·  Buy 5 rum for the Gullwatch run.');
    return s;
  }
  // Local availability drives both quotes. A small spread prevents dockside arbitrage.
  function price(s,port,g,buy=true) {
    const i=islands[port], stock=s.market[port][g];
    const local=g===i.source?.79:g===i.demand?1.39:1;
    return Math.max(2,Math.round(goods[g].base*local*(1.57-clamp(stock,0,60)*.019)*(buy?1.06:.94)));
  }
  function dock(s) {
    return islands.find(i=>dist(i,s.p)<=i.r+66);
  }
  function trade(s,port,g,amount) {
    if(dock(s)?.id!==port||!Number.isInteger(amount)||!goods[g])return 0;
    const p=s.p, stock=s.market[port], dir=Math.sign(amount);
    let count=0;
    while(count<Math.abs(amount)) {
      const cost=price(s,port,g,dir>0);
      if(dir>0?(p.gold<cost||used(s)>=capacity(s)||stock[g]<1):!p.cargo[g])break;
      p.gold-=dir*cost;
      p.cargo[g]+=dir;
      s.stats.profit-=dir*cost;
      stock[g]-=dir;
      const imported=g===0&&dir<0&&p.importedRum>0;
      if(g===0&&dir>0&&port!==1)p.importedRum++;
      if(imported)p.importedRum--;
      if(dir<0){
        s.stats.delivered++;
        if(port===1&&imported){
          s.rum++;
          if(s.rum>=5)seal(s,0);
        }
      }
      count++;
    }
    if(count)s.signals.push({type:'coin'});
    return count;
  }
  function cost(s,i){return upgrades[i][2]*(1+s.p.levels[i]);}
  function upgrade(s,i) {
    const p=s.p;
    if(!dock(s)||!upgrades[i]||p.levels[i]>=3||p.gold<cost(s,i))return false;
    p.gold-=cost(s,i);p.levels[i]++;
    if(i===0)p.hull+=35;
    event(s,upgrades[i][0]+' fitted  ·  Grade '+p.levels[i],'coin');
    return true;
  }
  function repair(s,atPort=false) {
    const p=s.p, missing=maxHull(s)-p.hull;
    if(missing<=0)return false;
    if(atPort){
      if(!dock(s))return false;
      const n=Math.min(Math.ceil(missing),p.gold);
      if(!n)return false;
      p.gold-=n;p.hull=Math.min(maxHull(s),p.hull+n);
    } else {
      if(p.repair||p.cargo[1]<1)return false;
      p.cargo[1]--;p.hull=Math.min(maxHull(s),p.hull+25);p.repair=6;
    }
    p.bilge=atPort?0:Math.max(0,p.bilge-35);
    event(s,'Hull patched  ·  '+Math.ceil(p.hull)+' / '+maxHull(s),'wood');return true;
  }
  function provision(s){
    const p=s.p;
    if(!dock(s)||p.gold<35||p.bullets+sum(p.throws)>=22)return false;
    p.gold-=35;p.bullets=12;p.throws=[5,3,2];s.signals.push({type:'coin'});return true;
  }
  const sum=a=>a.reduce((a,b)=>a+b,0);
  function crown(s){
    if(!s.seals.every(Boolean)||s.won||dock(s)?.id!==0)return false;
    s.won=true;s.p.gold+=1000;event(s,'Cinder Crown claimed  ·  +1,000 gold','seal');return true;
  }
  function tickMarket(s) {
    islands.forEach(i=>s.market[i.id].forEach((n,g,a)=>{
      const target=g===i.source?50:g===i.demand?8:26;
      a[g]=Math.max(0,n+Math.sign(target-n)*Math.min(Math.abs(target-n),g===i.source?3:1));
    }));
  }

  function spawn(s,kind,source,target,fraction=0) {
    const a=islands[source],b=islands[target], yaw=bearing(a,b);
    const start=offset(a,yaw,a.r+34+fraction*(dist(a,b)-a.r-b.r-68));
    const max={Merchant:70,Corsair:84,Treasure:148,Escort:90}[kind];
    const boat={...start,id:s.nextId++,kind,source,target,yaw,hp:max,max,cool:1+rng(s)*3,
      angry:0,speed:0,load:a.source,qty:0,leader:null,wing:0,rig:1,crew:1};
    if(kind==='Merchant')load(boat,s);
    s.ships.push(boat);return boat;
  }
  function load(boat,s){
    const origin=islands[boat.source], stock=s.market[origin.id];
    boat.load=origin.source;boat.qty=Math.min(6,stock[boat.load]);
    stock[boat.load]-=boat.qty;
  }
  function fleet(s){
    const leader=spawn(s,'Treasure',3,7,.12);
    for(const k of [-1,1]){
      const e=spawn(s,'Escort',3,7);
      e.leader=leader.id;e.wing=k;
      Object.assign(e,offset(leader,leader.yaw+k*2,43));
    }
    s.fleet=150;
    event(s,'Treasure fleet under way from Pearl Harbour.','bell');
  }
  function hostile(s,b){
    return b.kind==='Corsair'||b.angry>0||(b.kind==='Escort'&&s.p.heat>0);
  }
  function anger(s,b){
    if(b.kind!=='Corsair')s.p.heat=60;
    b.angry=35;
    if(b.kind==='Treasure'||b.kind==='Escort'){
      for(const v of s.ships)if(v.kind==='Treasure'||v.kind==='Escort')v.angry=55;
    }
  }
  function plunder(s,b,boarded){
    if(b.dead)return;
    b.dead=true;
    const p=s.p, value={Merchant:46,Corsair:81,Treasure:345,Escort:98}[b.kind];
    const gold=Math.round(value*(boarded?1.7:1));
    p.gold+=gold;
    if(boarded)s.stats.boarded++;else s.stats.sunk++;
    if(b.kind==='Merchant'){
      // Lost shipments tighten supply and increase the local price.
      const market=s.market[b.target];
      market[b.load]=Math.max(0,market[b.load]-Math.ceil(b.qty/2));
    }
    let g=b.kind==='Merchant'?b.load:b.kind==='Treasure'?3:4;
    const qty=b.kind==='Merchant'?b.qty:4;
    const cargo=boarded?Math.min(capacity(s)-used(s),qty):0;
    p.cargo[g]+=cargo;
    if(g===0)p.importedRum+=cargo;
    if(qty>cargo)s.drops.push({x:b.x,z:b.z,g,qty:qty-cargo,life:95});
    effect(s,'splash',b);
    event(s,(boarded?'Captured ':'Sank ')+b.kind+'  ·  +'+gold+' gold'+(cargo?'  ·  '+cargo+' '+goods[g].name:''),'coin');
    if(b.kind==='Treasure')seal(s,1);
  }
  function hurt(s,amount,source,force=false) {
    const p=s.p;if(p.immunity>0&&!force)return;
    p.hull-=amount;
    effect(s,'damage',p);
    if(p.hull>0)return;
    const port=islands[s.port];
    Object.assign(p,offset(port,port.id===0?2.2:bearing(port,{x:0,z:0}),port.r+45),
       {yaw:bearing(port,{x:0,z:0}),helm:0,heel:0,bilge:0,hull:maxHull(s),gold:Math.floor(p.gold*.8),
       cargo:p.cargo.map(n=>Math.floor(n/2)),sail:0,vx:0,vz:0,immunity:12,heat:0});
    p.importedRum=Math.min(p.importedRum,p.cargo[0]);
    s.shots=[];s.stats.losses++;s.duel=null;
    event(s,source+' sank you  ·  Rescued at '+port.name+' with half the cargo.','wreck');
  }
  function fireShot(s,from,angle,damage,friendly,speed=90,range=260){
    const a=offset(from,angle,6),load=friendly?s.p.ammo:0;
    const distance=Math.min(range,[355,210,95][load]);
    const flight=Math.max(.12,(distance-6)/speed);
    // Set the gun elevation to cross the selected range at the waterline plus two metres.
    const y=2.15+wave(a.x,a.z,s.time)*.55;
    const vy=4.905*flight+(2.05-y)/flight;
    s.shots.push({...a,y,vy,load,from:from.id||0,angle,damage,friendly,speed,life:friendly?[3.45,2.12,.96][load]:3.2,
      vx:speed*Math.sin(angle),vz:-speed*Math.cos(angle)});
    effect(s,'gun',a);
  }
  function aim(s,side) {
    const p=s.p,a=p.yaw+side*Math.PI/2, speed=104;
    let target=null,best=Infinity,angle=a;
    for(const b of [...s.ships,...s.creatures]){
      if(b.dead||b.hp<=0)continue;
      const d=dist(p,b);
      if(d>[345,210,95][p.ammo])continue;
      const lead=b.speed?offset(b,b.yaw,b.speed*d/speed):b;
      const delta=wrap(bearing(p,lead)-a);
      if(Math.abs(delta)>(side?.64:.58))continue;
      const score=d+Math.abs(delta)*142;
      if(score<best){best=score;target=b;angle=a+delta;}
    }
    return {target,angle};
  }
  function fire(s,side=0) {
    const p=s.p,index=side+1;
    if(p.cool[index]>0||s.duel)return false;
    const {angle,target}=aim(s,side);
    const range=target?dist(p,target):318;
    const damage=18+10*p.levels[2];
    if(!side)fireShot(s,p,angle,damage,true,104,range);
    else for(const k of [-1,0,1]){
      fireShot(s,offset(p,p.yaw,k*2.6),angle+k*.012,damage,true,104,range);
    }
    p.cool[index]=side?3.6:1.35;
    p.vx-=Math.sin(angle)*(side?1.18:.32);p.vz+=Math.cos(angle)*(side?1.18:.32);
    p.heel+=side*.052;
    return true;
  }
  function hitCreature(s,b,damage) {
    b.hp-=damage;b.active=true;
    if(b.hp>0)return;
    b.hp=0;b.respawn=130;b.active=false;
    const gold=b.kind==='Kraken'?370:b.kind==='Megalodon'?265:175;
    s.p.gold+=gold;s.stats.monsters++;
    effect(s,'splash',b);event(s,b.kind+' vanquished  ·  +'+gold+' gold','coin');seal(s,2);
  }
  function shots(s,dt){
    for(const q of s.shots){
      q.life-=dt;q.x+=q.vx*dt;q.z+=q.vz*dt;
      q.y+=q.vy*dt-4.905*dt*dt;q.vy-=9.81*dt;
      if(q.life<=0||q.y<wave(q.x,q.z,s.time)||islands.some(i=>dist(i,q)<i.r-2)){
        effect(s,'splash',q);q.life=0;continue;
      }
      if(q.friendly){
        const b=s.ships.find(v=>!v.dead&&dist(v,q)<7.7&&q.y<(q.load===1?17:6.7));
        if(b){
          anger(s,b);
          b.hp-=Math.round(q.damage*[1,.36,.18][q.load]);
          if(q.load===1)b.rig=Math.max(.27,b.rig-.235);
          if(q.load===2)b.crew=Math.max(.33,b.crew-.18);
          effect(s,'impact',q);q.life=0;
          if(b.hp<=0)plunder(s,b,false);
          continue;
        }
        const c=s.creatures.find(v=>v.hp>0&&dist(v,q)<(v.kind==='Kraken'?17:12));
        if(c&&q.y<17){q.life=0;effect(s,'impact',q);hitCreature(s,c,Math.round(q.damage*[1,.65,1.4][q.load]));}
      } else if(dist(s.p,q)<7&&q.y<7){
        q.life=0;hurt(s,q.damage,'Cannon fire');
      }
    }
    s.shots=s.shots.filter(q=>q.life>0);
  }
  function keepAfloat(s,v,player=false) {
    for(const i of islands) {
      const d=dist(i,v),limit=i.r+18;
      if(d>=limit)continue;
      const a=bearing(i,v);
      Object.assign(v,offset(i,a,limit));
      if(player){
        const inward=Math.cos(a)*v.vz-Math.sin(a)*v.vx;
        if(inward>0){
          v.vx+=Math.sin(a)*inward*1.32;
          v.vz-=Math.cos(a)*inward*1.32;
          if(inward>9){hurt(s,Math.round(inward*.42),'The reef');v.sail=0;}
        }
      }
    }
    v.x=clamp(v.x,-bounds.x,bounds.x);v.z=clamp(v.z,-bounds.z,bounds.z);
  }
  function sail(s,input,dt) {
    const p=s.p;
    p.immunity=Math.max(0,p.immunity-dt);
    p.heat=Math.max(0,p.heat-dt);
    p.repair=Math.max(0,p.repair-dt);
    p.cool=p.cool.map(t=>Math.max(0,t-dt));
    const speed=Math.hypot(p.vx,p.vz);
    const sea=weather(s.time);
    p.helm+=((input.turn||0)-p.helm)*(1-Math.exp(-dt*4.4));
    p.yaw=wrap(p.yaw+p.helm*dt*(.72-.012*Math.min(17,speed)));
    const w=wind(s.time),along=Math.cos(w-p.yaw),beam=Math.sin(w-p.yaw);
    const windPower=1+.14*sea.storm+.043*Math.sin(s.time*.61);
    const drive=(.69+.29*along+.17*beam*beam)*(1+.16*p.levels[1])*windPower;
    const load=used(s)/capacity(s);
    if(p.hull<maxHull(s)*.45&&!dock(s))p.bilge+=dt*(1.85+sea.storm*1.7);
    if(input.pump||dock(s))p.bilge=Math.max(0,p.bilge-13*dt);
    if(p.bilge>=100){hurt(s,p.hull,'Flooding',true);return;}
    const target=p.sail*(p.sail<0?2.6:3.96)*drive*(1-.085*load)*(1-p.bilge*.004);
    const heel=-beam*(p.sail/3)*(.113+.128*sea.storm)+p.helm*speed*.006;
    p.heel+=(heel-p.heel)*(1-Math.exp(-dt*1.5));
    const drag=1-Math.exp(-dt*(p.sail?.42:1.65)/(1+.32*load));
    const drift=p.sail?.49+.72*sea.storm:0;
    p.vx+=(Math.sin(p.yaw)*target+drift*Math.sin(w)-p.vx)*drag;
    p.vz+=(-Math.cos(p.yaw)*target-drift*Math.cos(w)-p.vz)*drag;
    p.vx+=wave(p.x,p.z,s.time)*dt*.8;
    p.vz+=wave(p.z,-p.x,s.time)*dt*.65;
    p.x+=p.vx*dt;p.z+=p.vz*dt;
    keepAfloat(s,p,true);
    for(const b of s.ships){
      const d=dist(p,b);
      if(!b.dead&&d<12){
        Object.assign(p,offset(b,bearing(b,p),12));
        p.vx*=.9;p.vz*=.9;
      }
    }
    for(const d of s.drops){
      d.life-=dt;
      if(dist(p,d)<24&&used(s)<capacity(s)){
        const n=Math.min(d.qty,capacity(s)-used(s));p.cargo[d.g]+=n;d.qty-=n;
        if(d.g===0)p.importedRum+=n;
        event(s,'Salvaged '+n+' '+goods[d.g].name,'wood');
      }
    }
    s.drops=s.drops.filter(d=>d.life>0&&d.qty>0);
  }

  function navigate(s,b,dt){
    b.angry=Math.max(0,b.angry-dt);b.cool-=dt;
    const port=islands[b.target],d=dist(s.p,b);
    let target=port, speed={Merchant:8.4,Corsair:12,Treasure:7.2,Escort:10}[b.kind];
    let leader=s.ships.find(v=>!v.dead&&v.id===b.leader);
    if(b.kind==='Escort'&&!leader){b.kind='Corsair';b.leader=null;b.retiring=true;}
    if(leader){
      target=offset(leader,leader.yaw+2*b.wing,43);
      speed=clamp(dist(b,target)*.42,0,15);
    }
    const protectedPort=s.p.sail===0&&s.p.heat<=0&&dock(s);
    const chase=hostile(s,b)&&d<245&&s.p.immunity<=0&&!protectedPort;
    if(chase){
      if(b.kind!=='Merchant'&&b.kind!=='Treasure'){
        target=offset(s.p,bearing(s.p,b)+.96,54);
        speed=d>85?15:8.2;
      }
      if(b.cool<=0&&d<188){
        const a=bearing(b,{x:s.p.x+s.p.vx*d/110,z:s.p.z+s.p.vz*d/110});
        fireShot(s,b,a+(rng(s)-.5)*.083,b.kind==='Merchant'?5:9,false,65,d);
        b.cool=(3.9+1.4*rng(s))/b.crew;
      }
    }
    if(!leader&&dist(b,port)<port.r+29&&target===port){
      if(b.retiring){b.dead=true;return;}
      if(b.kind==='Merchant'){
        s.market[port.id][b.load]+=b.qty;
        b.source=port.id;
        // Downstream ports that import this good are the most likely destination.
        const clients=islands.filter(i=>i.demand===port.source);
        b.target=clients.length&&rng(s)<.65?clients[Math.floor(rng(s)*clients.length)].id:(port.id+1)%islands.length;
        load(b,s);
      }else if(b.kind==='Treasure'){
        b.source=port.id;b.target=port.id===7?3:7;
        event(s,'Treasure fleet turning for '+islands[b.target].name+'.');
      }else b.target=(port.id+1)%islands.length;
      return;
    }
    let desired=bearing(b,target);
    for(const i of islands){
      if(i===target)continue;
      const r=dist(b,i);
      if(r>i.r+88)continue;
      const a=bearing(b,i),delta=wrap(desired-a);
      const arc=Math.asin(Math.min(1,(i.r+24)/Math.max(1,r)));
      if(Math.abs(delta)<arc) desired=a+(delta>=0?1:-1)*(arc+.15);
    }
    b.yaw=wrap(b.yaw+clamp(wrap(desired-b.yaw),-dt*.85,dt*.85));
    b.speed=speed*(b.hp<b.max*.42?.48:1)*b.rig;
    Object.assign(b,offset(b,b.yaw,b.speed*dt));
    for(const v of s.ships)if(v!==b&&dist(v,b)<14){
      Object.assign(b,offset(v,bearing(v,b),14));
    }
    keepAfloat(s,b);
  }
  function creatures(s,dt) {
    const p=s.p;
    for(const h of s.creatures){
      const d=dist(p,h),a=bearing(p,h);
      h.phase+=dt;
      if(h.kind==='Whirlpool'){
        h.active=d<h.r;
        if(h.active){
          const force=1-d/h.r;
          const spin=Math.min(force*16,d*.32),pull=force*4.3;
          p.x+=(-Math.cos(a)*spin+Math.sin(a)*pull)*dt;
          p.z+=(-Math.sin(a)*spin-Math.cos(a)*pull)*dt;
          p.yaw+=dt*.585*force;
          h.cool-=dt;
          if(d<46&&h.cool<=0){hurt(s,7,'A whirlpool');h.cool=1.2;}
        }
        continue;
      }
      if(h.hp<=0){
        h.respawn-=dt;
        if(h.respawn<=0)Object.assign(h,{hp:h.max,x:h.homeX,z:h.homeZ,cool:2,phase:0});
        continue;
      }
      if(!h.active&&d<h.r){h.active=true;h.cool=2.8;event(s,h.kind+' sighted!','danger');}
      if(h.active&&d>h.r+180)h.active=false;
      if(!h.active){
        const home={x:h.homeX,z:h.homeZ};
        if(dist(h,home)>2)Object.assign(h,offset(h,bearing(h,home),7*dt));
        continue;
      }
      h.cool-=dt;
      if(h.kind==='Megalodon'){
        h.yaw=bearing(h,p)+(d<48?.8:0);
        h.speed=h.cool<1.3?28:14;
        Object.assign(h,offset(h,h.yaw,h.speed*dt));
        if(d<17&&h.cool<=0){
          hurt(s,17,'A megalodon');h.cool=4.5;
          Object.assign(h,offset(h,a+.4,52));effect(s,'splash',h);
        }
      }else if(h.kind==='Kraken'){
        if(d>37)Object.assign(h,offset(h,a+Math.PI,8.5*dt));
        if(d<108){
          p.vx*=Math.exp(-dt);p.vz*=Math.exp(-dt);
          if(h.cool<=0){hurt(s,14,'The kraken');h.cool=3.6;effect(s,'splash',p);}
        }
      }else if(d<h.r){
        // Steering and full sail resist the sirens' pull.
        const strength=1-d/h.r;
        p.yaw+=clamp(wrap(a-p.yaw),-.55,.55)*dt*(.65+strength);
        Object.assign(p,offset(p,a,dt*(3+strength*8)));
        if(h.cool<=0){hurt(s,d<40?14:6,'The sirens');h.cool=4;effect(s,'song',h);}
      }
    }
  }
  function volcanoes(s,dt){
    for(const e of s.eruptions){
      const i=islands[e.id];
      e.next-=dt;
      if(e.next<=0){
        e.next=99+rng(s)*49;e.left=24;
        for(let j=0;j<goods.length;j++)s.market[i.id][j]=Math.max(0,s.market[i.id][j]-9);
        event(s,i.name+' is erupting  ·  Stocks lost.','rumble');
      }
      if(e.left<=0)continue;
      e.left-=dt;e.cool-=dt;
      if(e.cool<=0){
        e.cool=.69;
        const land=dist(i,s.p)<300&&rng(s)<.35?
          offset(s.p,rng(s)*TAU,10*rng(s)):offset(i,rng(s)*TAU,i.r+10+180*rng(s));
        s.fires.push({...land,id:e.id,life:3});
      }
    }
    for(const f of s.fires){
      f.life-=dt;
      if(f.life<=0){
        effect(s,'blast',f);
        if(dist(f,s.p)<18)hurt(s,21,'Falling magma');
        for(const b of s.ships)if(dist(b,f)<17)b.hp=Math.max(1,b.hp-21);
      }
    }
    s.fires=s.fires.filter(f=>f.life>0);
  }
  function boardable(s){
    return s.ships.filter(b=>!b.dead&&dist(s.p,b)<38).sort((a,b)=>dist(s.p,a)-dist(s.p,b))[0];
  }
  function board(s){
    const b=boardable(s);
    if(!b||s.duel)return false;
    anger(s,b);s.p.sail=0;s.p.vx=s.p.vz=0;
    const max={Merchant:82,Corsair:121,Escort:135,Treasure:170}[b.kind];
    s.duel={id:b.id,kind:b.kind,hp:Math.ceil(max*(.55+.45*b.hp/b.max)*b.crew),max,
      player:100,range:5.5,side:0,dir:0,guard:0,phase:'approach',timer:1,block:false,
      swing:0,hit:0,hurt:0,burn:0,bomb:0,cd:0,reload:0,reply:0,feedback:'',notice:0};
    s.signals.push({type:'wood'});return true;
  }
  function disengage(s,defeat=false){
    if(!s.duel)return;
    const b=s.ships.find(b=>b.id===s.duel.id);
    if(b)b.cool=3;
    s.duel=null;
    const losses=s.stats.losses;
    hurt(s,defeat?28:9,defeat?'A lost duel':'Retreat',true);
    if(s.stats.losses!==losses)return;
    s.p.immunity=3;
    event(s,defeat?'Repelled  ·  28 hull lost':'Retreated  ·  9 hull lost','wood');
  }
  function feedback(d,text){
    d.feedback=text;d.notice=.72;
  }
  function strike(s){
    const d=s.duel,p=s.p,w=gear[p.weapon];
    if(!d||d.cd>0)return false;
    const gun=w.id>=3&&w.id<6;
    if(gun&&d.reload>0){feedback(d,'Reloading');return false;}
    if(gun&&p.bullets<=0||w.id>=6&&!p.throws[w.id-6]){
      feedback(d,'Empty  ·  switch to a blade');return false;
    }
    d.swing=1;d.cd=gun?.52:w.cool;d.block=false;
    if(gun){p.bullets--;d.reload=w.cool;}
    if(w.id>=6)p.throws[w.id-6]--;
    s.signals.push({type:gun?'gun':w.id<3?'slash':'throw'});
    if(d.range>w.range){feedback(d,'Out of reach');return true;}
    if(w.id===8){d.bomb=.86;feedback(d,'Fuse lit');return true;}
    if(w.id<3&&d.reply<=0&&d.phase==='tell'&&d.guard===d.dir&&w.id!==2){
      feedback(d,'Guarded  ·  change angle');s.signals.push({type:'parry'});return true;
    }
    const damage=Math.round(w.damage*(w.id===4?clamp(1.3-d.range*.14,.32,1):1)*(d.reply>0&&w.id<3?1.65:1));
    d.hp-=damage;d.hit=1;feedback(d,(d.reply>0?'Riposte  ':'')+'−'+damage);d.reply=0;
    if(w.id===7)d.burn=4;
    if(w.id===6||w.id===2&&d.phase==='tell'&&d.guard===d.dir){d.phase='stun';d.timer=.54;}
    return true;
  }
  function duelStep(s,input,dt){
    const d=s.duel;
    for(const k of ['cd','reload','reply','notice'])d[k]=Math.max(0,d[k]-dt);
    for(const k of ['hurt','swing','hit'])d[k]=Math.max(0,d[k]-dt*3.15);
    d.block=!!input.block&&d.swing<.38;
    d.side=clamp(d.side+(input.turn||0)*dt*1.65,-1,1);
    d.range=clamp(d.range-(input.advance||0)*dt*3.1,1.4,8);
    if(d.burn>0){d.burn=Math.max(0,d.burn-dt);d.hp-=dt*9;}
    if(d.bomb>0){
      d.bomb=Math.max(0,d.bomb-dt);
      if(d.bomb===0){d.hp-=62;d.hit=1;s.signals.push({type:'blast'});feedback(d,'Blast  −62');}
    }
    if(d.hp<=0){
      const b=s.ships.find(b=>b.id===d.id);
      plunder(s,b,true);s.ships=s.ships.filter(v=>!v.dead);s.duel=null;s.p.immunity=4;return;
    }
    d.timer-=dt;
    if(d.phase==='approach'){
      if(d.range>2.1)d.range-=dt*2.5;
      if(d.range<3.35&&d.timer<=0){
        d.dir=Math.floor(rng(s)*4);d.phase='tell';d.timer=d.kind==='Treasure'?.82:1.13;
        d.aim=d.side;
      }
    }else if(d.timer<=0){
      if(d.phase==='tell'){
        d.phase='strike';d.timer=.28;
        if(d.range>3.35||Math.abs(d.side-d.aim)>1){
          feedback(d,'Evaded');
        }else if(d.block&&d.dir===d.guard){
          d.phase='stun';d.timer=1.18;d.reply=1.2;
          feedback(d,'Parried!  ·  strike now');s.signals.push({type:'parry'});
        }else{
          d.player-=d.kind==='Merchant'?16:23;d.hurt=1;
          feedback(d,'Hit  ·  match their angle');s.signals.push({type:'damage'});
          if(d.player<=0)disengage(s,true);
        }
      }else if(d.phase==='strike'){d.phase='recover';d.timer=.69;}
      else {d.phase='approach';d.timer=.22;}
    }
  }

  function step(s,input={},dt=1/60){
    if(s.duel){duelStep(s,input,dt);return;}
    s.time+=dt;
    sail(s,input,dt);
    for(const b of s.ships)if(!b.dead)navigate(s,b,dt);
    shots(s,dt);
    creatures(s,dt);
    volcanoes(s,dt);
    keepAfloat(s,s.p,true);
    s.ships=s.ships.filter(b=>!b.dead);
    s.trade-=dt;
    if(s.trade<=0){tickMarket(s);s.trade=12;}
    if(!s.ships.some(b=>b.kind==='Treasure')){
      s.fleet-=dt;
      if(s.fleet<=0)fleet(s);
    }
    s.reinforcements-=dt;
    if(s.reinforcements<=0){
      for(const [kind,n] of [['Merchant',8],['Corsair',3]]){
        if(s.ships.filter(b=>b.kind===kind).length<n){
          let i=Math.floor(rng(s)*8);if(dist(islands[i],s.p)<250)i=(i+3)%8;
          spawn(s,kind,i,(i+1)%8);
        }
      }
      s.reinforcements=36;
    }
  }
  function save(s){return JSON.stringify({...s,signals:[]});}
  function restore(raw){
    const s=JSON.parse(raw);
    const numeric=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(v=>Number.isFinite(v)&&v>=0);
    const placed=b=>b&&Number.isFinite(b.x)&&Number.isFinite(b.z);
    if(!s||s.version!==version||!placed(s.p)||!Number.isFinite(s.p.helm)||!Number.isFinite(s.p.heel)||!Number.isFinite(s.p.bilge)||!ammo[s.p.ammo]||!Number.isFinite(s.time)||!Number.isFinite(s.p.hull)||
       !numeric(s.p.cargo,goods.length)||!numeric(s.p.levels,4)||!numeric(s.p.throws,3)||
       !numeric(s.p.cool,3)||!Number.isInteger(s.p.importedRum)||!gear[s.p.weapon]||
       !Array.isArray(s.market)||s.market.length!==islands.length||!s.market.every(a=>numeric(a,goods.length))||
       !['ships','creatures','shots','fires','drops'].every(k=>Array.isArray(s[k])&&s[k].every(placed))||
       s.creatures.length!==hazards.length||!Array.isArray(s.eruptions)||!Array.isArray(s.log)||
       !s.stats||!Array.isArray(s.seals)||s.seals.length!==3||!s.seals.every(v=>typeof v==='boolean')||
       !s.ships.every(b=>islands[b.source]&&islands[b.target]&&Number.isFinite(b.yaw)&&Number.isFinite(b.hp))||
       !s.eruptions.every(e=>islands[e?.id]?.volcano&&Number.isFinite(e.next))||
       !s.p.levels.every(v=>Number.isInteger(v)&&v<=3)||!islands[s.port]||
       s.duel&&!s.ships.some(b=>b.id===s.duel.id))
      throw Error('Invalid voyage');
    s.signals=[];return s;
  }
  return {init,step,save,restore,version,goods,islands,bounds,hazards,gear,upgrades,directions,flagNames,goals,ammo,
    clamp,dist,bearing,wrap,offset,wind,wave,weather,capacity,maxHull,used,price,dock,trade,cost,upgrade,repair,provision,crown,
    aim,fire,boardable,board,disengage,strike,hostile,event};
})();
if(typeof module!=='undefined')module.exports=Isles;
