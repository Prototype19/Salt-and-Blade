"use strict";

const Helm = (() => {
  const {sin,cos,PI}=Math;
  const paper='#fff2d6',gold='#ffd386',mint='#8eead3',red='#ff936d',ink='#071f2aeb';
  function draw(ctx,width,height,s,cam,view){
    const scale=Math.min(width/1030,height/575,Math.max(1,width/1520));
    const w=width/scale,h=height/scale,p=s.p;
    ctx.save();ctx.scale(scale,scale);ctx.lineJoin='round';ctx.lineCap='round';
    function text(str,x,y,size=13,color=paper,align='left',serif=false) {
      ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';
      ctx.font=(serif?'':'bold ')+size+(serif?'px Georgia':'px "Segoe UI",Arial,sans-serif');
      ctx.fillText(str,x,y);
    }
    function line(x1,y1,x2,y2,color,width=1){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    }
    function circle(x,y,r,color,stroke=0){
      ctx.beginPath();ctx.arc(x,y,r,0,2*PI);
      if(stroke){ctx.strokeStyle=color;ctx.lineWidth=stroke;ctx.stroke();}
      else {ctx.fillStyle=color;ctx.fill();}
    }
    function plate(x,y,b,d,edge='#ba9b618a',color=ink){
      ctx.beginPath();
      const cut=Math.min(7,d*.2);
      ctx.moveTo(x+cut,y);ctx.lineTo(x+b-cut,y);ctx.lineTo(x+b,y+cut);
      ctx.lineTo(x+b,y+d-cut);ctx.lineTo(x+b-cut,y+d);ctx.lineTo(x+cut,y+d);ctx.lineTo(x,y+d-cut);ctx.lineTo(x,y+cut);ctx.closePath();
      ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=edge;ctx.lineWidth=1;ctx.stroke();
    }
    function chip(str,x,y,color=paper,size=13,b=0){
      ctx.font='bold '+size+'px "Segoe UI",Arial,sans-serif';
      const a=b||ctx.measureText(str).width+26;
      plate(x-a/2,y-14,a,28,'#c0ba9366');
      text(str,x,y,size,color,'center');
    }
    function bar(x,y,b,val,color=mint){
      ctx.fillStyle='#ffffff26';ctx.fillRect(x,y,b,6);
      ctx.fillStyle=color;ctx.fillRect(x,y,b*Isles.clamp(val,0,1),6);
    }
    function arrow(x,y,a,size,color){
      ctx.save();ctx.translate(x,y);ctx.rotate(a);
      ctx.beginPath();ctx.moveTo(0,-size);ctx.lineTo(.7*size,size*.8);ctx.lineTo(0,size*.46);
      ctx.lineTo(-.7*size,size*.8);ctx.closePath();ctx.strokeStyle='#09232d';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=color;ctx.fill();ctx.restore();
    }
    function status(x,y,title,current,max,color){
      plate(x,y,229,59);text(title,x+13,y+19,13,color);text(Math.ceil(current)+' / '+max,x+215,y+19,13,paper,'right');
      bar(x+13,y+37,202,current/max,color);
    }
    function diamond(x,y,r){
      ctx.save();ctx.translate(x,y);ctx.rotate(PI/4);
      ctx.fillStyle=gold;ctx.fillRect(-r,-r,2*r,2*r);
      ctx.fillStyle='#8e5d28';ctx.fillRect(-r*.4,-r*.4,r*.8,r*.8);ctx.restore();
    }
    function duel(d){
      status(20,18,'CAPTAIN',d.player,100,mint);
      status(w-249,18,d.kind.toUpperCase(),d.hp,d.max,red);
      const weapon=Isles.gear[p.weapon],gun=p.weapon>=3&&p.weapon<6;
      const ammo=p.weapon<3?'':gun?'   ·   '+p.bullets+' shots':'   ·   '+p.throws[p.weapon-6]+' left';
      const anim=d.phase==='tell'||d.phase==='strike';
      if(anim){
        const col=d.dir===d.guard&&d.block?mint:gold;
        plate(w/2-123,19,246,52,col);
        text('PARRY  '+Isles.directions[d.dir]+'   '+['↑','→','↓','←'][d.dir],w/2,37,17,col,'center');
        bar(w/2-109,55,218,d.timer/(d.kind==='Treasure'?.82:1.13),col);
      }else chip(d.phase==='stun'?'OPEN TO ATTACK':'BOARDING  ·  '+d.range.toFixed(1)+' m',w/2,42,mint);
      if(d.notice>0)chip(d.feedback,w/2,h*.212,d.hit>.2?gold:paper,15);
      const timer=gun?Math.max(d.cd,d.reload):d.cd;
      plate(w/2-187,h-106,374,62);
      text((p.weapon+1)+'   '+weapon.name+ammo,w/2,h-85,20,paper,'center',true);
      text((timer>0?'Ready in '+timer.toFixed(1)+'s':weapon.note)+'   /   '+(d.block?'Blocking ':'Guard ')+Isles.directions[d.guard],w/2,h-60,13,timer>0?gold:mint,'center');
      chip('W S  Range    ·    A D  Dodge    ·    Arrows  Guard    ·    Hold right click  Block    ·    Click  Attack    ·    1–9  Weapon    ·    X  Retreat',w/2,h-20,paper,12);
      for(let i=0;i<4;i++){
        const a=i*PI/2;
        arrow(w/2+sin(a)*50,h*.51-cos(a)*49,a,10,i===d.guard?mint:anim&&i===d.dir?red:'#fff6d593');
      }
    }
    if(s.duel){duel(s.duel);ctx.restore();return;}
    const heading=p.yaw;
    const cx=w/2;
    const tracked=s.route<8?Isles.islands[s.route]:s.route===8?s.ships.find(b=>b.kind==='Treasure'):s.creatures[s.route-9];
    function compass(){
      const b=Math.min(404,w-580),r=b/2;
      plate(cx-r,17,b,43);
      const names=['N','NE','E','SE','S','SW','W','NW'];
      for(let k=0;k<72;k++){
        const delta=Isles.wrap(k*PI/36-heading);
        if(Math.abs(delta)>1.67)continue;
        const x=cx+delta*r/1.78;
        if(k%9===0)text(names[k/9],x,34,13,k===0?gold:paper,'center');
        else line(x,31,x,36,k%3===0?'#f8e6bfaa':'#f8e6bf50');
      }
      arrow(cx,52,0,6,paper);
      if(tracked){
        const a=Isles.wrap(Isles.bearing(p,tracked)-heading);
        const x=cx+Isles.clamp(a/1.78,-.95,.95)*r;
        if(Math.abs(a)>1.78)arrow(x,46,Math.sign(a)*PI*.5,6,gold);
        else diamond(x,47,4.7);
        chip((tracked.name||tracked.kind)+'   ·   '+Math.round(Isles.dist(p,tracked))+' m',cx,80,gold,12);
      }
    }
    function mini(){
      const r=83,x=w-111,y=h-121;
      circle(x,y,r+6,'#062331e8');circle(x,y,r+4,'#e2c582',1.25);
      circle(x,y,r,'#617772',1);
      ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,PI*2);ctx.clip();
      const k=r/435;
      line(x-r,y,x+r,y,'#74c3c435');line(x,y-r,x,y+r,'#74c3c435');
      circle(x,y,r*.52,'#74c3c435',1);
      const project=b=>[x+(b.x-p.x)*k,y+(b.z-p.z)*k];
      for(const i of Isles.islands){
        const [u,v]=project(i);circle(u,v,i.r*k+3,'#2e7377');circle(u,v,i.r*k,'#e5c17e');
        circle(u,v,i.r*k-3,i.volcano?'#935742':'#548658');
      }
      for(const c of s.creatures)if(c.hp>0||c.kind==='Whirlpool'){
        const [u,v]=project(c);circle(u,v,c.r*k,'#9168ba46');circle(u,v,4,'#d8aeff');
      }
      for(const b of s.ships)arrow(...project(b),b.yaw,5,b.kind==='Treasure'?gold:Isles.hostile(s,b)?red:'#cfecf4');
      for(const b of s.drops)circle(...project(b),3,gold);
      if(tracked){
        const a=Isles.bearing(p,tracked),len=Math.min(Isles.dist(p,tracked)*k,r-6);
        diamond(x+sin(a)*len,y-cos(a)*len,4.4);
      }
      arrow(x,y,p.yaw,9,mint);ctx.restore();
      text('N',x,y-r+10,11,paper,'center');
      chip('M   SEA CHART',x,y+r+18,gold,11);
    }
    function labels(){
      const queue=[];
      for(const b of [...s.ships,...s.creatures,...s.drops]){
        const distance=Isles.dist(p,b);
        if(distance>370||b.respawn>0)continue;
        const loc=cam.project([b.x,b.g!==undefined?6:b.kind==='Whirlpool'?3:26,b.z]);
        if(!loc||loc[0]<.06||loc[0]>.94||loc[1]<.145||loc[1]>.84)continue;
        const x=w*loc[0],y=h*loc[1];
        const loot=b.g!==undefined;
        const col=loot||b.kind==='Treasure'?gold:b.homeX!==undefined?'#efc7ff':Isles.hostile(s,b)?red:paper;
        const name=loot?Isles.goods[b.g].name:b.kind;
        queue.push({x,y,distance,col,name,b});
      }
      const occupied=[];
      for(const {x,y,distance,col,name,b} of queue.sort((a,b)=>a.distance-b.distance)){
        if(occupied.some(([u,v])=>Math.abs(x-u)<145&&Math.abs(y-v)<43))continue;
        if((y<106&&(x<290||x>w-305))||(x>w-220&&y>h-222))continue;
        occupied.push([x,y]);
        chip(name+'  ·  '+Math.round(distance)+' m',x,y,col,12);
        if(b.hp&&b.hp<b.max)bar(x-47,y+13,94,b.hp/b.max,red);
      }
    }

    if(view.glass){
      ctx.fillStyle='#01131ae8';
      ctx.beginPath();ctx.rect(0,0,w,h);ctx.arc(cx,h/2,h*.46,0,2*PI,true);ctx.fill('evenodd');
      circle(cx,h/2,h*.46,gold,3);
    }
    if(view.bow||view.glass){
      line(cx-11,h/2,cx+11,h/2,paper,1.4);line(cx,h/2-11,cx,h/2+11,paper,1.4);
    }
    labels();compass();
    status(19,17,'HULL',p.hull,Isles.maxHull(s),p.hull<34?red:mint);
    plate(19,80,229,32);circle(39,96,7,gold);circle(39,96,4,'#ae6e2e',1.4);text(p.gold+' gold',54,96,14,gold);
    text('Hold '+Isles.used(s)+' / '+Isles.capacity(s),233,96,13,paper,'right');
    const seals=s.seals.filter(Boolean).length;
    const goal=s.won?'Crown claimed':seals===3?'Return to Lantern Cay':
      s.route>=9&&s.route<=11&&!s.seals[2]?'Defeat a sea creature':
      s.route===8&&!s.seals[1]?'Take a treasure flagship':!s.seals[0]?
      'Deliver rum to Gullwatch  '+s.rum+'/5':!s.seals[1]?'Take a treasure flagship':'Defeat a sea creature';
    plate(w-287,17,268,65);
    text('CINDER CROWN    '+seals+' / 3',w-272,36,12,gold);
    text(goal,w-272,60,16,paper,'left',true);
    const speed=Math.hypot(p.vx,p.vz);
    plate(19,h-143,191,103);
    text(['REVERSE','ANCHORED','REEFED','HALF SAIL','FULL SAIL'][p.sail+1],33,h-122,13,gold);
    text((speed*1.944).toFixed(1)+' kn',197,h-122,14,paper,'right');
    text('WIND',33,h-91,12,mint);
    arrow(89,h-91,Isles.wind(s.time)-p.yaw,11,mint);
    text('Timber  '+p.cargo[1],197,h-91,13,paper,'right');
    text(p.repair>0?'Patch in '+p.repair.toFixed(1)+'s':'R   Patch hull',33,h-61,13,p.repair>0?gold:paper);
    chip('Z   '+Isles.ammo[p.ammo].toUpperCase(),114,h-164,gold,12,186);
    if(p.heat>0)chip('WANTED    '+Math.ceil(p.heat)+'s',114,h-196,red);
    if(p.bilge>0)chip('L   Pump bilge   '+Math.ceil(p.bilge)+'%',135,135,red,13);
    mini();
    for(const side of [-1,0,1]){
      const x=cx+side*138,cd=p.cool[side+1],target=Isles.aim(s,side).target;
      const key=side<0?'Q':side>0?'E':'SPACE';
      const col=cd>0?'#b2bcc1':target?gold:paper;
      plate(x-65,h-92,130,52,target?'#f2c276':'#bac8bd70');
      text(key+'   '+(side<0?'PORT':side>0?'STBD':'BOW'),x,h-76,12,col,'center');
      text(cd>0?cd.toFixed(1)+'s':target?target.kind:'Ready',x,h-56,13,target?gold:mint,'center');
    }
    const port=Isles.dock(s),ship=Isles.boardable(s);
    if(port||ship)chip([port&&'F   Visit '+port.name,ship&&'B   Board '+ship.kind].filter(Boolean).join('    /    '),cx,h-119,gold,14);
    const trouble=s.creatures.find(b=>b.active&&Isles.dist(b,p)<b.r);
    if(trouble)chip(trouble.kind==='Whirlpool'?'WHIRLPOOL   ·   Full sail outward!':trouble.kind.toUpperCase()+'   ·   Hostile waters',cx,121,red);
    const news=s.log.slice(0,3).filter(e=>s.time-e.t<6);
    const message=view.message||news[0]?.msg;
    if(message)chip(message,cx,h-161,mint,13);
    const hints=w>1200?'W S   Sails      A D   Helm      Drag   Look      V   View      Shift   Spyglass      M   Chart      J   Log      Esc   Menu':
      'W S   Sails    A D   Helm    Drag   Look    V   View    M   Chart    J   Log    Esc   Menu';
    chip(hints,cx,h-18,paper,12);
    ctx.restore();
  }
  function weather(ctx,w,h,t,bearing){
    const {storm,lightning}=Isles.weather(t);
    if(storm<.035)return;
    const theta=Isles.wind(t)-bearing, side=Math.sin(theta)*.35;
    ctx.save();
    ctx.lineCap='round';
    const mod=(x,d)=>x-Math.floor(x/d)*d;
    const count=Math.floor(Math.min(775,w*h/3100)*storm);
    for(let layer=0;layer<3;layer++){
      ctx.lineWidth=.72+layer*.39;
      ctx.strokeStyle='rgba(205,227,251,'+(.26*storm/(1+layer*.45))+')';
      ctx.beginPath();
      for(let i=1;i<=count;i++){
        const speed=(831+i*7%270)*(1+layer*.38), length=11+layer*7+i%9;
        const x=mod(i*348.719+layer*62.75+t*speed*side,w+70)-35;
        const y=mod(i*67.187+layer*45+t*speed,h+80)-40;
        ctx.moveTo(x,y);ctx.lineTo(x+length*side,y+length);
      }
      ctx.stroke();
    }
    if(lightning>.17){
      ctx.fillStyle='rgba(201,225,255,'+(.24*lightning)+')';ctx.fillRect(0,0,w,h);
    }
    ctx.restore();
  }
  return {draw,weather};
})();
