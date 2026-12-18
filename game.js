"use strict";

(() => {
  const sea=document.getElementById('sea'),hud=document.getElementById('hud'),panel=document.getElementById('panel');
  const ctx=hud.getContext('2d'), G=Isles, audio=Soundscape();
  const saveKey='SaltAndBlade.v'+G.version;
  const key=Object.create(null);
  let state=G.init(),screen='title',parent='title',tab='market',chosen=1;
  let last=0,lag=0,saveTimer=0,drag=null,block=false,renderer,saveError=false,oldSave=null;
  let thunderAt=-10;
  let w=0,h=0,ratio=1,notice='',messageUntil=0,needsRender=true;
  const view={clock:0,title:true,orbit:-.35,pitch:0,distance:42,bow:false,helm:false,quality:2,glass:false,message:''};
  try{
    const raw=localStorage.getItem(saveKey);
    if(raw)oldSave=G.restore(raw);
  }catch{saveError=true;}
  const btn=(action,label,cls='',disabled=false)=>'<button data-act="'+action+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
  const close=()=>btn('back','Esc &nbsp; ×','close');
  const div=(a,b)=>'<div class="row">'+a+b+'</div>';
  const article=(tag,title,body,cls='')=>'<article class="'+cls+'">'+close()+'<small>'+tag+'</small><h2>'+title+'</h2>'+body+'</article>';
  const money=n=>n.toLocaleString('en-US')+' g';
  const show=(msg,time=3)=>{view.message=msg;messageUntil=view.clock+time;};
  const crest=`<svg class="crest" viewBox="0 0 180 118" aria-hidden="true" fill="none" stroke="currentColor">
    <circle cx="90" cy="58" r="42" stroke-width="1.5"/>
    <circle cx="90" cy="58" r="38" stroke-dasharray="1 4"/>
    <path d="M90 1L97 48L159 58L97 66L90 115L83 66L21 58L83 49Z" fill="#164049" stroke-width="2"/>
    <path d="M90 1V58L83 49ZM159 58H90L97 48ZM90 115V58L97 66ZM21 58H90L83 66Z" fill="currentColor"/>
    <g id="sword" stroke-width="1.5"><path d="M57 86Q90 64 132 16Q130 33 118 44L61 91Z" fill="#ffd58d"/>
    <path d="M46 101L61 86M49 80Q59 82 66 98M45 97L51 103" stroke-width="4"/></g>
    <use href="#sword" transform="translate(180 0) scale(-1 1)"/>
    <circle cx="90" cy="58" r="9" fill="#122e36" stroke-width="2"/><circle cx="90" cy="58" r="3" fill="currentColor"/>
  </svg>`;
  function titlePage(){
    return '<main>'+crest+'<h1>Salt<span class="amp">&amp;</span>Blade</h1><div class="eyebrow">The Cinder Isles</div>'+
      '<div class="title-actions">'+(oldSave?btn('continue','Continue voyage','primary'):'')+
      btn('new','New voyage',oldSave?'':'primary')+btn('help','How to play')+'</div>'+
      (saveError?'<p>Local save unavailable. You can still sail.</p>':'')+'</main><small class="byline">A single-player adventure</small>';
  }
  function helpPage(){
    const rows=[
      ['W / S','Tap to raise or lower sails. Below anchor is reverse.'],
      ['A / D','Hold to turn. Watch the wind arrow and your momentum.'],
      ['Drag / V','Look around or cycle between chase, helm and bow views. Double-click to recenter. Hold Shift for the spyglass.'],
      ['F / R','Visit a nearby port, or spend a timber to patch 25 hull at sea.'],
      ['L / Z','Hold L to pump out flooding. Z cycles round shot, chain shot for rigging, and grapeshot for crews.'],
      ['H','Hide or restore the sailing HUD for a clear view.'],
      ['M / J','Choose a course on the chart or check your captain’s log.'],
      ['Q / E','Fire port or starboard guns. A gold weapon label shows a target in firing range.'],
      ['Space / B','Fire the bow gun or board a ship within 38 metres.'],
      ['W S / A D','In a duel, move in or out and dodge left or right.'],
      ['Arrows','Set your guard. Match the attack direction and hold right click or Shift to parry.'],
      ['Click / 1–9','Attack or switch weapon. Strike past a guard from a different direction. X retreats for 9 hull.'],
      ['Esc / P','Pause, change sound, save, or return to the menu.']
    ];
    return article('Sailing orders','How to play',
      '<p>Claim three seals and return to Lantern Cay for the Cinder Crown. Start by pressing <b>F</b> to buy five rum. Follow the gold diamond northeast to Gullwatch and sell them there.</p>'+
      '<div class="controls">'+rows.map(([a,b])=>'<div><span class="key">'+a+'</span></div><div>'+b+'</div>').join('')+'</div><hr>'+
      '<p class="info">Merchants deliver real cargo. Raids drive up prices and draw escorts. When anchored at a port and no longer wanted, you’re safe from patrols. A wreck costs 20% of your gold and half your cargo.</p>'+
      btn('back','Understood','primary'));
  }
  function goodsTable(i,live){
    const p=state.p,stock=state.market[i];
    return '<table><thead><tr><th>Goods</th><th>Stock</th><th>Buy</th><th>Sell</th><th>Hold</th>'+(live?'<th>Trade</th>':'')+'</tr></thead><tbody>'+
      G.goods.map((g,j)=>{
        const bid=G.price(state,i,j),ask=G.price(state,i,j,false);
        const buy=!stock[j]||p.gold<bid||G.used(state)===G.capacity(state);
        const sell=!p.cargo[j];
        return '<tr><td>'+g.name+'</td><td>'+stock[j]+'</td><td>'+bid+'</td><td>'+ask+'</td><td>'+p.cargo[j]+'</td>'+
          (live?'<td>'+btn('buy:'+j,'Buy','',buy)+btn('bulk:'+j,'+5','',buy)+btn('sell:'+j,'Sell','',sell)+btn('all:'+j,'All','',sell)+'</td>':'')+'</tr>';
      }).join('')+'</tbody></table>';
  }
  function portPage(){
    const i=G.dock(state),p=state.p,full=G.maxHull(state),missing=Math.ceil(full-p.hull);
    if(!i)return '';
    const row=div('<b>◈ '+money(p.gold)+'</b>','<b>Hull '+Math.ceil(p.hull)+' / '+full+' &nbsp; · &nbsp; Cargo '+G.used(state)+' / '+G.capacity(state)+'</b>');
    const tabs='<nav>'+btn('market','Market',tab==='market'?'active':'')+btn('yard','Shipyard',tab==='yard'?'active':'')+btn('map','Chart')+btn('log','Log')+'</nav>';
    let body='<p>'+i.lore+'</p>'+row+tabs;
    if(tab==='market'){
      body+='<div class="info">Local export &nbsp; <b>'+G.goods[i.source].name+'</b> &nbsp; · &nbsp; In demand &nbsp; <b>'+G.goods[i.demand].name+'</b></div>'+goodsTable(i.id,true)+
        '<p class="info">Prices in gold per unit. +5 buys up to five at successive prices. All sells that entire stack.</p>';
      if(!state.seals[0])body+='<p><em>Salt Seal</em> &nbsp; Deliver '+(5-state.rum)+' more imported rum to Gullwatch. You have '+p.importedRum+' aboard.</p>';
    }else{
      body+=div('Repair hull &nbsp; <em>1 gold per point</em>',btn('fix','Repair · '+money(Math.min(p.gold,missing)),'',!missing||!p.gold))+
        '<hr>'+div('Refill shots, knives, flasks and grenades',btn('refill','Refill · 35 g','',p.gold<35||p.bullets+p.throws.reduce((a,b)=>a+b,0)===22))+
        '<h3>Permanent upgrades</h3>'+G.upgrades.map(([name,desc],k)=>{
          const grade=p.levels[k],cost=G.cost(state,k);
          return '<hr>'+div('<span>'+name+' &nbsp; <b>'+grade+' / 3</b><br><span class="info">'+desc+'</span></span>',
            btn('upgrade:'+k,grade===3?'Max grade':'Fit · '+money(cost),'',grade===3||p.gold<cost));
        }).join('');
    }
    if(i.id===0&&state.seals.every(Boolean)&&!state.won)body+='<hr>'+btn('crown','Claim the Cinder Crown','primary');
    return article('Port of call',i.name,body+'<div class="notice">'+notice+'</div>'+btn('leave','Cast off','primary'));
  }

  const seaNames=['Kraken','Megalodon','Sirens','North whirlpool','West whirlpool'];
  function chartPage(){
    const p=state.p,x=b=>336+b.x*.184,z=b=>290+b.z*.184;
    const at=id=>id<8?G.islands[id]:id===8?state.ships.find(b=>b.kind==='Treasure'):state.creatures[id-9];
    const name=id=>id<8?G.islands[id].name:id===8?'Treasure fleet':seaNames[id-9];
    const waypoint=at(chosen);
    let svg='<svg class="map" viewBox="0 0 672 580" aria-label="Sea chart">';
    svg+='<defs><pattern id="grid" width="46" height="46" patternUnits="userSpaceOnUse"><path d="M46 0H0V46" fill="none" stroke="#69918b" opacity=".35"/></pattern></defs><rect width="672" height="580" fill="url(#grid)"/>';
    svg+='<path d="M24 30L31 53L24 48L17 53Z" fill="#ffdb91"/><text x="18" y="24" fill="#ffdb91">N</text>';
    if(waypoint)svg+='<line x1="'+x(p)+'" y1="'+z(p)+'" x2="'+x(waypoint)+'" y2="'+z(waypoint)+'" stroke="#ffe29e" stroke-dasharray="5 6" stroke-width="2"/>';
    for(const b of state.ships){
      if(b.kind==='Treasure')continue;
      svg+='<path transform="translate('+x(b)+' '+z(b)+') rotate('+b.yaw*180/Math.PI+')" d="M0 -6L4 5L0 3L-4 5Z" fill="'+(G.hostile(state,b)?'#ff8f6b':'#afdcdf')+'"/>';
    }
    const order=[...Array(14).keys()].filter(i=>i!==8).concat(8);
    for(const id of order){
      const b=at(id);if(!b)continue;
      const color=id===8?'#ffcf59':id>8?'#daa5fd':b.volcano?'#fa9169':'#dfc280';
      const u=x(b),v=z(b);
      const radius=id<8?b.r*.184:id===8?10:6;
      svg+='<g data-act="select:'+id+'" transform="translate('+u+' '+v+')">';
      if(id>8)svg+='<circle r="'+b.r*.184+'" fill="#bb6cc82b" stroke="#cf92e456" stroke-dasharray="3 4"/>';
      svg+='<circle r="'+radius+'" fill="'+color+'" stroke="'+(chosen===id?'white':'#074854')+'" stroke-width="'+(chosen===id?4:2)+'"/>';
      if(id<8)svg+='<circle r="'+(radius-4)+'" fill="'+(b.volcano?'#903e27':'#45856d')+'"/>';
      svg+='<text y="'+(radius+17)+'" fill="'+color+'" text-anchor="middle" stroke="#082634" stroke-width="4" paint-order="stroke" font-size="16">'+name(id)+'</text></g>';
    }
    svg+='<path transform="translate('+x(p)+' '+z(p)+') rotate('+p.yaw*180/Math.PI+')" d="M0 -12L8 10L0 6L-8 10Z" fill="#92ffdd" stroke="#072530" stroke-width="2"/></svg>';
    let desc='<h3>'+name(chosen)+'</h3>';
    if(waypoint){
      const degrees=Math.round((G.bearing(p,waypoint)*180/Math.PI+360)%360)%360;
      desc+='<b>'+degrees+'° &nbsp; · &nbsp; '+Math.round(G.dist(p,waypoint))+' m</b>';
    }
    if(chosen<8){
      desc+='<p class="info">'+waypoint.lore+'</p>'+goodsTable(chosen,false);
    }else if(chosen===8){
      desc+='<p>'+(waypoint?'Bound for '+G.islands[waypoint.target].name+'. The flagship carries the Iron Seal. Expect armed escorts.':'Next departure in '+Math.ceil(state.fleet)+' seconds.')+'</p>';
    }else{
      desc+='<p>'+['Break free of its arms with full sail. Strike the head with broadsides.',
        'Keep moving. The shark circles between charges.','Turn away from the song. Hit the rocks with your cannons.',
        'Point away from the dark centre. Raise all sails.','The current can spin you around. Countersteer with full sail.'][chosen-9]+'</p>';
      if(waypoint.respawn>0)desc+='<p>Returns in '+Math.ceil(waypoint.respawn)+' seconds.</p>';
    }
    desc+='<nav>'+btn('course','Set course','primary',!waypoint)+btn('select:8','Fleet')+'</nav>'+
      '<p class="info">Choose a label to inspect it. The diamond on your compass marks the course. Steer manually with A and D.</p>'+
      '<div class="minor">'+G.islands.map(i=>btn('select:'+i.id,i.name)).join('')+'</div>';
    return article('Navigation  /  Waters of the Cinder Isles','Sea chart','<div class="atlas"><div>'+svg+
      '<p class="info">Mint arrow · You &nbsp; / &nbsp; Red · Hostile &nbsp; / &nbsp; Pale · Neutral &nbsp; / &nbsp; Violet · Danger</p></div><div>'+desc+'</div></div>','chart');
  }
  function journal(){
    const st=state.stats;
    return article('Captain’s log','The Cinder Crown',
      '<p>'+(state.won?'The Crown is yours. The sea remains open.':'Earn three seals and return to Lantern Cay for 1,000 gold.')+'</p>'+
      G.goals.map((goal,i)=>'<hr>'+div('<span><b>'+G.flagNames[i]+'</b><br>'+goal+(i===0&&!state.seals[0]?' · '+state.rum+' / 5':'')+'</span>',
        state.seals[i]?'<em>Earned</em>':btn('track:'+[1,8,11][i],'Track'))).join('')+
      '<hr><p class="info">Ships sunk '+st.sunk+' &nbsp; · &nbsp; Ships captured '+st.boarded+' &nbsp; · &nbsp; Beasts defeated '+st.monsters+' &nbsp; · &nbsp; Wrecks '+st.losses+'</p>'+
      '<h3>Recent entries</h3>'+state.log.slice(0,7).map(e=>'<div class="info">'+Math.floor(e.t/60)+'m '+String(Math.floor(e.t%60)).padStart(2,'0')+'s &nbsp; '+e.msg+'</div>').join('')+
      '<hr>'+btn('back','Back'));
  }
  function pausePage(){
    return article('At anchor','Voyage paused',
      '<p>Day '+(1+Math.floor(state.time/510))+' &nbsp; · &nbsp; '+Math.floor(state.time/60)+' minutes at sea &nbsp; · &nbsp; '+money(state.p.gold)+'</p>'+
      '<nav>'+btn('back','Resume','primary')+btn('save','Save voyage')+btn('sound',audio.enabled?'Sound on':'Sound off')+btn('help','Controls')+btn('quality','Graphics · '+['Low','High','Ultra'][view.quality])+'</nav>'+
      '<p class="info">Progress saves in this browser every 20 seconds and when you leave port.</p>'+
      '<div class="notice">'+notice+'</div><hr>'+btn('title','Save & return to title'));
  }
  function page(name,keep=false){
    if(!keep)notice='';
    screen=name;
    for(const k in key)key[k]=false;
    block=false;drag=null;view.glass=false;needsRender=true;
    panel.className=name==='title'?'cover':'';
    const pages={
      title:titlePage,help:helpPage,port:portPage,map:chartPage,pause:pausePage,log:journal,
      reset:()=>article('New voyage','Leave your last voyage?','<p>Starting again replaces the saved voyage in this browser.</p>'+btn('start','Start again','primary')+' '+btn('back','Cancel')),
      win:()=>article('All three seals earned','The Cinder Crown','<p>Lantern Cay raises your flag. The harbourmaster hands you 1,000 gold. Your ship, upgrades and crew are yours to command.</p>'+btn('back','Keep sailing','primary'))
    };
    panel.innerHTML=pages[name]?pages[name]():'';
    audio.ambient(!screen&&!state.duel);
  }
  function storeVoyage(){
    if(view.title)return false;
    try{
      const raw=G.save(state);
      oldSave=G.restore(raw);
      localStorage.setItem(saveKey,raw);
      saveTimer=0;saveError=false;return true;
    }catch{
      saveError=true;show('Local save unavailable. Check browser storage.');return false;
    }
  }
  function launch(s){
    state=s;
    Object.assign(view,{clean:false,title:false,orbit:-.35,pitch:0,distance:42,bow:false,helm:false,glass:false,message:''});
    if(s.duel)s.duel.block=false;
    lag=0;saveTimer=0;page('');storeVoyage();audio.play('bell');
  }
  function back(){
    if(screen==='title')return;
    if(screen==='port'){storeVoyage();page('');}
    else if(['help','log','map','reset'].includes(screen))page(parent);
    else page('');
  }
  function inspect(kind){
    parent=screen;
    if(kind==='map')chosen=state.route;
    page(kind);
  }
  function setCourse(id){
    state.route=id;page('');
    show('Course marked  ·  Steer toward the gold diamond');
  }

  function activate(action){
    const [name,arg]=action.split(':'),id=Number(arg);
    if(name==='back'||name==='leave'){back();return;}
    if(name==='new'){if(oldSave)inspect('reset');else launch(G.init());return;}
    if(name==='start'){launch(G.init());return;}
    if(name==='continue'&&oldSave){launch(G.restore(G.save(oldSave)));return;}
    if(name==='title'){storeVoyage();state=G.init();view.title=true;page('title');return;}
    if(['help','map','log'].includes(name)){inspect(name);return;}
    if(name==='save'){notice=storeVoyage()?'Saved in this browser.':'Save failed. Check local storage.';page('pause',true);return;}
    if(name==='quality'){view.quality=(view.quality+1)%3;resize();page('pause');return;}
    if(name==='sound'){audio.toggle();page('pause');return;}
    if(name==='select'){chosen=id;page('map');return;}
    if(name==='course'||name==='track'){setCourse(name==='course'?chosen:id);return;}
    if(screen!=='port')return;
    const i=G.dock(state);
    if(!i){page('');return;}
    if(name==='market'||name==='yard'){tab=name;page('port');return;}
    if(name==='crown'&&G.crown(state)){storeVoyage();page('win');return;}
    if(name==='upgrade')notice=G.upgrade(state,id)?'Fitted '+G.upgrades[id][0]+'.':'Cannot afford this upgrade.';
    if(name==='fix')notice=G.repair(state,true)?'Repairs complete.':'No repairs available.';
    if(name==='refill')notice=G.provision(state)?'Weapons restocked.':'Cannot refill.';
    if(['buy','bulk','sell','all'].includes(name)){
      const n={buy:1,bulk:5,sell:-1,all:-state.p.cargo[id]}[name];
      const before=state.p.gold,earned=state.seals[0],count=G.trade(state,i.id,id,n);
      notice=count?(n>0?'Bought ':'Sold ')+count+' '+G.goods[id].name+' for '+money(Math.abs(state.p.gold-before))+'.':'No trade available.';
      if(!earned&&state.seals[0]){
        state.route=8;notice='Salt Seal earned! The treasure fleet is now marked on your compass.';
      }
    }
    page('port',true);
  }
  panel.addEventListener('click',e=>{
    const el=e.target.closest('[data-act]');
    if(!el||el.disabled)return;
    audio.unlock();activate(el.dataset.act);
  });
  function visit(){
    const i=G.dock(state);
    if(!i){show('Move within 66 m of an island’s shore.');return;}
    Object.assign(state.p,{vx:0,vz:0,sail:0});state.port=i.id;
    tab='market';page('port');storeVoyage();
  }
  function recenter(){
    Object.assign(view,{orbit:view.bow||view.helm?0:-.35,pitch:0,distance:42});
  }
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    const k=e.code;
    if(e.repeat)return;
    if(k==='Tab')return;
    audio.unlock();
    if(screen){
      if(k==='Escape'||k==='KeyP'&&screen==='pause'||k==='KeyM'&&screen==='map'||k==='KeyJ'&&screen==='log'||k==='KeyF'&&screen==='port'){
        e.preventDefault();back();
      }else if(k==='Enter'&&screen==='title'&&e.target.tagName!=='BUTTON'){
        e.preventDefault();activate(oldSave?'continue':'new');
      }
      return;
    }
    if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k))e.preventDefault();
    key[k]=true;
    const d=state.duel,p=state.p;
    if(k==='Escape'||k==='KeyP'){page('pause');return;}
    if(d){
      if(/^Digit[1-9]$/.test(k))p.weapon=Number(k.slice(5))-1;
      const guard=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(k);
      if(guard!==-1)d.guard=guard;
      if(k==='Space')G.strike(state);
      if(k==='KeyX')G.disengage(state);
      return;
    }
    if(k==='KeyW'||k==='KeyS'){
      p.sail=G.clamp(p.sail+(k==='KeyW'?1:-1),-1,3);
      audio.play('wood');
    }
    if(k==='KeyF')visit();
    if(k==='KeyJ')inspect('log');
    if(k==='KeyM')inspect('map');
    if(k==='KeyV'){
      const helm=view.helm;
      view.helm=!view.bow&&!helm;view.bow=helm;recenter();
      show(view.helm?'Helm view':view.bow?'Bow view':'Chase view',1.2);
    }
    if(k==='KeyZ'){
      p.ammo=(p.ammo+1)%3;
      show(G.ammo[p.ammo]+'  ·  '+['Hull damage','Tear sails and slow ships','Weaken enemy crews'][p.ammo]);
    }
    if(k==='KeyH')view.clean=!view.clean;
    if(k==='KeyR'&&!G.repair(state))show(p.hull>=G.maxHull(state)?'Hull intact':p.repair>0?'Repairs cooling down':'Purchase timber to repair at sea.');
    if(k==='KeyB'){
      if(!G.board(state))show('Bring a ship within 38 m to board.');
      else {block=false;view.glass=false;audio.ambient(false);}
    }
  });
  window.addEventListener('keyup',e=>{key[e.code]=false;});
  hud.addEventListener('contextmenu',e=>e.preventDefault());
  hud.addEventListener('pointerdown',e=>{
    if(screen)return;
    audio.unlock();
    if(state.duel){
      if(e.button===2)block=true;
      if(e.button===0)G.strike(state);
    }else drag={x:e.clientX,y:e.clientY};
  });
  hud.addEventListener('dblclick',()=>{if(!state.duel)recenter();});
  window.addEventListener('pointerup',e=>{if(e.button===2)block=false;drag=null;});
  window.addEventListener('pointermove',e=>{
    if(screen||!drag||state.duel)return;
    view.orbit=G.wrap(view.orbit+(e.clientX-drag.x)*.006);
    view.pitch=G.clamp(view.pitch+(e.clientY-drag.y)*.0025,view.helm||view.bow?-.92:-.22,.72);
    drag={x:e.clientX,y:e.clientY};
  });
  hud.addEventListener('wheel',e=>{
    if(screen||state.duel)return;
    e.preventDefault();
    view.distance=G.clamp(view.distance+e.deltaY*.04,29,74);
  },{passive:false});
  function pauseHidden(){
    if(!view.title&&!screen){storeVoyage();page('pause');}
  }
  window.addEventListener('blur',pauseHidden);
  window.addEventListener('pagehide',()=>{if(!view.title)storeVoyage();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseHidden();});
  function resize(){
    w=window.innerWidth;h=window.innerHeight;
    ratio=Math.min(2,window.devicePixelRatio||1);
    hud.width=Math.round(w*ratio);hud.height=Math.round(h*ratio);
    const renderScale=Math.min(ratio,Math.sqrt([1000000,1750000,3400000][view.quality]/(w*h)));
    sea.width=Math.round(w*renderScale);sea.height=Math.round(h*renderScale);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    needsRender=true;
  }
  function advance(dt){
    const input={
      turn:Number(!!key.KeyD)-Number(!!key.KeyA),
      advance:Number(!!key.KeyW)-Number(!!key.KeyS),
      pump:!!key.KeyL,block:block||key.ShiftLeft||key.ShiftRight
    };
    view.glass=!!(input.block&&!state.duel);
    if(!state.duel){
      if(key.Space)G.fire(state);
      if(key.KeyQ)G.fire(state,-1);
      if(key.KeyE)G.fire(state,1);
    }
    lag+=dt;
    const before=state.duel;
    const seals=state.seals.filter(Boolean).length;
    while(lag>=1/60){G.step(state,input);lag-=1/60;}
    if(before&&!state.duel){audio.ambient(true);block=false;}
    if(seals!==state.seals.filter(Boolean).length){
      state.route=state.seals.every(Boolean)?0:!state.seals[0]?1:!state.seals[1]?8:11;
    }
    saveTimer+=dt;
    if(saveTimer>=20){storeVoyage();saveTimer=0;}
  }
  function effects(){
    for(const e of state.signals){
      if(e.x!==undefined&&G.dist(state.p,e)>345)continue;
      if(!view.title)audio.play(e.type);
      if(e.type==='damage')view.flash=.23;
      renderer.fx(e);
    }
    state.signals.length=0;
  }
  function frame(now){
    const dt=Math.min(.12,Math.max(0,(now-last)/1000));last=now;
    view.clock+=dt;
    if(view.clock>messageUntil)view.message='';
    if(!screen){
      advance(dt);
      if(!state.duel){
        const wind=G.weather(state.time);
        audio.weather(wind.storm,Math.hypot(state.p.vx,state.p.vz));
        if(wind.lightning>.37&&view.clock>thunderAt+5){audio.play('thunder');thunderAt=view.clock;}
      }
    }
    effects();
    if(!screen||needsRender||screen==='title'){
      ctx.clearRect(0,0,w,h);
      if(state.duel){
        drawDuel(ctx,w,h,state,view.clock);
        Helm.draw(ctx,w,h,state,null,view);
      }else{
        const cam=renderer.render(state,view,dt);
        if(!view.title){
          if(view.flash>0){
            ctx.fillStyle='rgba(238,50,22,'+view.flash+')';ctx.fillRect(0,0,w,h);
            view.flash-=dt;
          }
          Helm.weather(ctx,w,h,state.time,state.p.yaw+view.orbit);
          if(!view.clean)Helm.draw(ctx,w,h,state,cam,view);
        }
      }
      needsRender=false;
    }
    requestAnimationFrame(frame);
  }
  function fail(error){
    console.error(error);
    panel.className='';
    panel.innerHTML='<article><small>Graphics unavailable</small><h2>Unable to set sail</h2><p>Open this folder’s index.html in an updated desktop browser with WebGL 2 and hardware acceleration enabled.</p><p id="detail" class="info"></p></article>';
    document.getElementById('detail').textContent=String(error.message||error);
  }
  window.addEventListener('error',e=>fail(e.error||e));
  sea.addEventListener('webglcontextlost',e=>{e.preventDefault();pauseHidden();});
  sea.addEventListener('webglcontextrestored',()=>{renderer=Ocean.create(sea);needsRender=true;});
  try{
    window.addEventListener('resize',resize);
    resize();renderer=Ocean.create(sea);page('title');requestAnimationFrame(frame);
    if(window.requestIdleCallback)window.requestIdleCallback(()=>{
      if(view.title)drawDuel.preload?.();
    });
  }catch(e){fail(e);}
})();
