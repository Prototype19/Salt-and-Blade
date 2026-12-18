"use strict";

// All distances are local metres. Work in harbour coordinates so the quay,
// the cottages and the approach between the headlands share a sight line.
function buildIsland(m, island, detail = true) {
  const { id, r, volcano } = island;
  const { cos, sin, atan2, sqrt, min, max, PI, hypot } = Math;
  const TAU = PI * 2;
  const facing = [.9273, -0.80, -0.82, .55, 1.37, 2.21, 3.28, -2.06][id];
  const cs = cos(facing), sn = sin(facing);
  // Each cottage follows the curve of the harbour instead of a rigid grid.
  let plot=null;
  const normalToWorld=([x,y,z])=>[x*cs+z*sn,y,z*cs-x*sn];
  const P = p => {
    if(!plot)return normalToWorld(p);
    const x=p[0]-plot.x, z=p[2]-plot.z;
    return normalToWorld([plot.x+x*plot.c+z*plot.s,p[1],plot.z+z*plot.c-x*plot.s]);
  };
  const tri = (a,b,c,col,n) => m.tri(P(a),P(b),P(c),col,n && n.map(normalToWorld));
  const quad = (a,b,c,d,col,n) => m.quad(P(a),P(b),P(c),P(d),col,n && n.map(normalToWorld));
  const pole = (a,b,radius,col,n=5,tip=radius) => m.beam(P(a),P(b),radius,col,n,tip);
  const V = (x,y,z) => [x*r, y, z*r];
  // Independent streams keep the silhouettes in place when the LOD changes.
  function random(key) {
    let seed = ((id+27)*322763 + key*97819) >>> 0;
    return () => {
      seed = (Math.imul(seed,1664525)+1013904223)>>>0;
      return seed / 4294967296;
    };
  }
  const choose = (pool,n) => pool[Math.floor(n*pool.length)];
  const clamp = v => max(0,min(1,v));
  const smooth = v => {const n=clamp(v); return n*n*(3-2*n);};
  const shift = (p,x,y,z) => [p[0]+x,p[1]+y,p[2]+z];
  const scale = (p,v,t) => [p[0]+v[0]*t,p[1]+v[1]*t,p[2]+v[2]*t];
  const unit = ([x,y,z]) => {
    const length=hypot(x,y,z)||1;
    return [x/length,y/length,z/length];
  };
  const mix = (a,b,t) => a+(b-a)*t;
  const darken = (color,value) => {
    const c=parseInt(color.slice(1),16), part=n=>Math.round(min(255,n*value));
    const rgb=part(c>>16)*65536+part((c>>8)&255)*256+part(c&255);
    return '#'+rgb.toString(16).padStart(6,'0');
  };
  // Smooth land-space fields drive rock strata, vegetation and runoff channels.
  // The same continuous surface is sampled at both mesh resolutions.
  function noise(x,z) {
    const hash=(i,j)=>{
      let n=Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(id+31,83492791);
      n=Math.imul(n^(n>>>15),2246822519);
      return ((n^(n>>>13))>>>0)/4294967296;
    };
    const i=Math.floor(x), j=Math.floor(z), u=smooth(x-i), v=smooth(z-j);
    return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
  }
  const timber='#785139', beam='#4b3b2e', plank='#a48160', tar='#2d302d';
  const ivory='#e4d9ba', brass='#bb934e', tile='#9d4e36', blue='#376661';
  const accent=['#a53e30','#306d71','#9e4127','#356277','#a86d34','#7c3b32','#96372c','#bd7d36'][id];
  const banner=['#dfaf58','#e2c28c','#df983a','#d6bc85','#d96d49','#c6a871','#d35a34','#3d8583'][id];
  const woodRoof=['#8f503d','#ac6748','#914534','#775448','#a85c42','#7e5840'];
  const paint=['#d7bc85','#c88469','#dfd3b6','#83a59b','#e6cd9c','#d7a469'];
  const leaves=volcano
    ? ['#23382a','#3b5131','#566935','#8b9147']
    : ['#183e2e','#285434','#426d32','#709038'];
  const sand=volcano
    ? ['#6d6257','#8b8073','#877c6f','#716859']
    : ['#b69c7a','#e8d2aa','#e0caa3','#cdb88e'];
  const rock=volcano
    ? ['#332f33','#3f3c3e','#494749','#594e49']
    : ['#554f47','#756551','#80715d','#97806b'];
  const cliff = id===3 ? ['#726958','#a69980','#bcae95','#d9c49d'] : rock;
  const woodShades=['#9c7858','#a88162','#987457','#967457','#ad8961'];

  // Closed planks, posts, walls and foundations use the same harbour basis.
  function block(x,y,z,w,h,d,col) {
    const X=x+w/2, Z=z+d/2, Y=y+h/2;
    x-=w/2; z-=d/2; y-=h/2;
    const a=[x,y,z], b=[X,y,z], c=[X,y,Z], e=[x,y,Z];
    const f=[x,Y,z], g=[X,Y,z], k=[X,Y,Z], l=[x,Y,Z];
    quad(a,b,c,e,col); quad(f,l,k,g,col);
    quad(a,f,g,b,col); quad(b,g,k,c,col);
    quad(c,k,l,e,col); quad(e,l,f,a,col);
  }
  function panel(x,y,z,w,h,col) {
    quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],col);
  }
  function radial(origin,a,length,height=0) {
    return shift(origin,length*cos(a),height,length*sin(a));
  }
  function islandRadius(a) {
    const k=id*1.73;
    const rough=.964+.046*sin(3*a+k)+.034*sin(6*a-k)+.024*sin(11*a+.7*k)+.009*cos(19*a-k);
    const bay=.986+.016*cos(8*a+k)+.008*sin(17*a-k);
    return mix(rough,bay,smooth((sin(a)-.66)*5));
  }
  const beaconSide = [1, -1, 1, -1, -1, 1, -1, 1][id];
  const beaconX = beaconSide*.66, beaconZ=.385;
  const outcrop = (x,z) => hypot(x-beaconX,z-beaconZ);
  const hillProfiles = [
    [[-.29,-.28,.56,.41],[.25,-.36,.48,.29],[.47,.02,.35,.19]],
    [[-.32,-.28,.51,.28],[.30,-.22,.49,.40],[.57,.13,.28,.16]],
    [],
    [[-.35,-.29,.35,.30],[.19,-.34,.42,.38],[.57,.04,.30,.35]],
    [[.01,-.26,.68,.42],[.44,-.06,.47,.25],[-.52,-.1,.37,.23]],
    [[.1,-.29,.68,.31],[-.30,.02,.43,.23],[.52,.04,.32,.14]],
    [],
    [[.0,-.23,.60,.29],[-.46,-.24,.36,.28],[.47,-.08,.32,.26]]
  ];
  function height(x,z) {
    const a=atan2(z,x), t=hypot(x,z)/islandRadius(a);
    const beach=noise(17*x,17*z)-.5;
    const base=(t>.95 ? 18*(1-t) : t>.77 ? .9+11.5*(.95-t) : 2.97+1.8*(.77-t))
      + beach*.34*smooth((1-t)*14);
    const apron=volcano
      ? smooth((z-.131)/.251)*smooth((.69-Math.abs(x))/.125)
      : smooth((z-.30)/.16)*smooth((.70-Math.abs(x))/.17);
    let ridge=0;
    if(volcano) {
      const crest = .132+.011*sin(6*a+id)+.006*cos(11*a);
      if(t<.11) return r*1.05;
      if(t<crest) return r*(1.05+.042*smooth((t-.11)/(crest-.11)));
      const cone=clamp((t-crest)/.68);
      const channels=.05*sin(8*a+id+3*t)+.035*sin(14*a-5*t)+.032*cos(3*a+t);
      const vents=(noise(13*x,13*z)-.5)*.151+(noise(x*37,z*37)-.5)*.057;
      ridge=r*(1.049+channels+vents)*(1-cone)**(id===2?1.67:1.94);
    } else {
      const u=x+.089*(noise(x*4,z*5)-.5),v=z+.106*(noise(4.5*x+27,z*4)-.5);
      for(const [hx,hz,radius,h] of hillProfiles[id]) {
        const f=hypot(u-hx,v-hz)/radius;
        const crest=h*r*smooth((1-f)*1.14);
        // Soft ridgelines join neighbouring peaks without a radial seam.
        ridge=max(ridge,crest)+min(ridge,crest)*.18;
      }
      const folds=(noise(7*u,7*v)-.5)*.21+(noise(x*16,z*16)-.5)*.14;
      const grit=(noise(x*36,z*36)-.5)*1.34;
      ridge=max(0,ridge*(.987+folds)+grit*smooth(ridge*.29));
      if(id===5)ridge=max(ridge,16*smooth((.59-hypot(x+.06,z-.13))/.24));
    }
    const point=(id===5?13:9.5)*smooth((.232-outcrop(x,z))/.143);
    return base + max(point, ridge*(1-apron))*smooth((.984-t)/.18);
  }
  function landscape() {
    const rand=random(1);
    const n=detail ? 116 : 44;
    const fractions=detail
      ? [1.038,1,.977,.955,.93,.90,.87,.844,.81,.785,.75,.713,.68,.64,.596,.552,.511,
         .468,.426,.39,.35,.314,.279,.247,.215,.188,.167,.149,.134,.121,.108,.083,.047]
      : [1.038,1,.955,.878,.803,.745,.659,.555,.45,.35,.259,.19,.143,.11,.072];
    const normal=(x,z)=>{
      const d=.012;
      return unit([height(x-d,z)-height(x+d,z),d*2*r,height(x,z-d)-height(x,z+d)]);
    };
    const rings = fractions.map((t,k)=>Array.from({length:n},(_,j)=>{
      const bend=volcano ? (.059*sin(t*11+id)+.027*cos(23*t))*(1-smooth((t-.67)/.2)) : 0;
      const a=TAU*(j+.16*sin(4*j+2*k))/n+bend;
      const scallop=t>=1 ? 0 : min(.006,t*.024)*sin(17*j-k);
      const s=(t+scallop)*islandRadius(a);
      const x=s*cos(a), z=s*sin(a);
      return V(x,t>1?-3.6:height(x,z),z);
    }));
    const normals=rings.map(ring=>ring.map(([x,,z])=>normal(x/r,z/r)));
    const grass=id===4 ? ['#526438','#586938','#61703c','#757d46'] : ['#565f31','#676d38','#777b41','#828249'];
    for(let k=1;k<rings.length;k++) for(let j=0;j<n;j++) {
      const l=(j+1)%n;
      const a=rings[k-1][j], b=rings[k-1][l], c=rings[k][l], d=rings[k][j];
      const na=normals[k-1][j],nb=normals[k-1][l],nc=normals[k][l],nd=normals[k][j];
      const t=fractions[k], slope=(na[1]+nb[1]+nc[1]+nd[1])/4;
      const lava=volcano && t<.113;
      const village=a[2]>.37*r && Math.abs(a[0])<.57*r;
      const surf=noise(a[0]*.048,a[2]*.048), drainage=noise(a[0]*.124,a[2]*.124);
      const apron=t+.053*(surf-.5)+.034*(drainage-.5);
      const rocky=(slope<.817 && t<.978) || (volcano && t<.683 && !village);
      const dry=apron>.796 || (village && t>.55);
      const tint=.64*surf+.26*drainage+.10*rand();
      m.material=lava ? 'lava' : rocky ? 'rock' : dry ? 'sand' : volcano ? 'rock':'grass';
      const col=lava ? (rand()>.3?'#ff9c14':'#ff581a')
        : rocky ? choose(cliff,clamp(tint*.98))
        : t>=.953 ? sand[0]
        : dry ? (tint>.44?sand[2]:sand[1])
        : apron>=.767 ? sand[3]
        : choose(volcano ? rock : grass,tint);
      tri(a,d,c,col,[na,nd,nc]);
      tri(a,c,b,col,[na,nc,nb]);
    }
    const inner=rings[rings.length-1], center=[0,height(0,0),0], innerN=normals[normals.length-1];
    m.material=volcano ? 'lava' : 'grass';
    for(let j=0;j<n;j++)tri(inner[j],center,inner[(j+1)%n],volcano?'#ffbd32':grass[1],
      [innerN[j],normal(0,0),innerN[(j+1)%n]]);
    m.material='';
    if(!volcano)return;
    m.material='lava';
    // Fold the molten seams directly onto the same surface triangles.
    const paths=id===2?[.14,.68,1.46,2.37,3.45,4.5,5.42]:[.32,1.9,2.5,3.4,4.22,5.75];
    for(let k=0;k<paths.length;k++){
      const j=Math.round(n*paths[k]/TAU)%n;
      const at=(a,b,u)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u+.12,a[2]+(b[2]-a[2])*u];
      const end=sin(paths[k])>.8?.24:k%2?.47:.72;
      for(let row=fractions.length-2;row>0 && fractions[row-1] <= end;row--){
        const ring=rings[row], next=rings[row-1];
        const a=ring[j], b=ring[(j+1)%n], c=next[(j+1)%n], d=next[j];
        const u=.5+.16*sin(row+k), v=.5+.16*sin(row-1+k);
        const half=min(.31,(detail?.24:.108)/fractions[row]*.38);
        // The mesh splits along d-b, so kink the seam on that diagonal.
        const ribbon=(w,h,color)=>{
          const p=(a,b,f)=>shift(at(a,b,f),0,h,0);
          const mid=(u+v)/2;
          quad(p(a,b,u-w),p(a,b,u+w),p(d,b,mid+w),p(d,b,mid-w),color);
          quad(p(d,b,mid-w),p(d,b,mid+w),p(d,c,v+w),p(d,c,v-w),color);
        };
        ribbon(half,0,'#c02b0a');
        if(detail)ribbon(half*.42,.06,'#ff7f18');
      }
    }
    m.material='';
  }
  landscape();

  // Faceted crowns, shoreline boulders and sea stacks. Extra rings at the
  // foot and shoulder stop steep silhouettes from looking like pyramids.
  function crown(base,rx,h,rz,colors,key,n=6) {
    const rng=random(key), phase=rng()*TAU;
    const low=shift(base,0,-h*.18,0), peak=shift(base,(rng()-.5)*rx*.55,h,(rng()-.5)*rz*.55);
    const ring=[], upper=[];
    for(let j=0;j<n;j++){
      const a=phase+j*TAU/n, b=a+.24;
      const u=.77+.36*rng(), v=.55+.31*rng();
      ring.push(shift(base,rx*u*cos(a),h*(.11+.21*rng()),rz*u*sin(a)));
      upper.push(shift(base,rx*v*cos(b),h*(.57+.28*rng()),rz*v*sin(b)));
    }
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      tri(low,ring[j],ring[k],colors[0]);
      if(detail || n===5){
        tri(ring[j],upper[j],upper[k],colors[1]);
        tri(ring[j],upper[k],ring[k],rng()>.47?colors[2]:colors[1]);
        tri(peak,upper[k],upper[j],rng()>.47?colors[2]:colors[3]);
      } else tri(peak,ring[k],ring[j],colors[2]);
    }
  }
  function canopy(center,w,h,tint,key,n=5) {
    // Each branch terminates in a separate, irregular clump. Smooth outward
    // normals keep large masses in shadow beneath the finer sunlit tips.
    const rnd=random(key), phase=rnd()*TAU;
    const bottom=shift(center,0,-h*.61,0), top=shift(center,0,h*.83,0);
    const ring=[], cap=[], side=[], up=[];
    for(let j=0;j<n;j++){
      const a=phase+TAU*j/n,b=a+.31;
      ring.push(radial(center,a,w*(.78+.25*rnd()),h*(rnd()*.44-.34)));
      cap.push(radial(center,b,w*(.55+.23*rnd()),h*(rnd()*.30+.31)));
      side.push(unit([cos(a),rnd()*.33-.19,sin(a)]));
      up.push(unit([cos(b)*.81,.71,sin(b)*.81]));
    }
    const lower=darken(leaves[1],tint), upper=darken(leaves[2],tint);
    const highlight=darken(leaves[3],tint*.91);
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      tri(bottom,ring[j],ring[k],lower,[[0,-1,0],side[j],side[k]]);
      if(detail) {
        quad(ring[j],cap[j],cap[k],ring[k],upper,[side[j],up[j],up[k],side[k]]);
        tri(top,cap[k],cap[j],highlight,[[0,1,0],up[k],up[j]]);
      }else tri(top,ring[k],ring[j],upper,[[0,1,0],side[k],side[j]]);
    }
  }
  function trees() {
    const rng=random(31);
    const total=volcano?39:128;
    let count=0;
    for(let j=0;j<total*12 && count<total;j++){
      const a=TAU*rng(), t=(volcano?.46:.045)+rng()*(volcano?.377:.775);
      const x=t*cos(a), z=t*sin(a);
      if(outcrop(x,z)<.155 || (z>.254 && Math.abs(x)<.56))continue;
      if(id===5 && z>-.20 && Math.abs(x)<.44)continue;
      if(volcano && (t<.667 || z<.08 && rng()>.31))continue;
      const y=height(x,z), h=5.3+7.25*rng(), w=h*(.36+.246*rng()), tint=.71+.44*rng();
      const key=1000+j*23, local=random(key);
      const foot=V(x,y-.72,z), lean=h*(local()-.5)*.13;
      const leader=shift(foot,lean,h*.75,h*(local()-.5)*.16);
      if(detail){
        m.material='trunk';
        pole(shift(foot,0,-1,0),leader,h*.035,timber,4,h*.012);
      } else {
        m.material='trunk';
        tri(shift(foot,-.37,-1,0),shift(foot,.37,-1,0),leader,beam);
        tri(shift(foot,0,-1,-.37),shift(foot,0,-1,.37),leader,beam);
      }
      m.material='leaf';
      canopy(leader,w*(detail?.9:1.09),h*(detail?.38:.51),tint,key+1,detail?7:5);
      const limbs=detail ? 4 : count%4===0?2:0;
      for(let k=0;k<limbs;k++){
        const b=a+k*2.39996, rad=(.62+.22*local())*w;
        const bud=radial(leader,b,rad,(local()-.66)*h*.51);
        if(detail && k%2===0){
          m.material='trunk';
          pole(shift(foot,lean*.5,h*.33,0),bud,h*.015,beam,3,h*.006);
        }
        m.material='leaf';
        canopy(bud,w*(.544+.19*local()),h*.298,tint*(.81+.27*local()),key+k+2,4);
        if(!detail)continue;
        // Small sprays across the outside edge break the silhouette into leaves.
        for(let spray=0;spray<5;spray++) {
          const a=b+(local()-.5)*2.5, p=radial(bud,a,w*.35,h*(local()-.33)*.14);
          const tip=radial(p,a,w*(.31+.225*local()),h*(.16*local()-.083));
          const side=radial(p,a+.82,w*.158,h*.085);
          const q=radial(p,a-.53,w*.21,h*.061);
          quad(p,side,tip,q,local()>.48?leaves[2]:leaves[3]);
        }
      }
      count++;
    }
    m.material='';
  }

  function palm(x,z,heightM,lean,key,back=false) {
    const rng=random(key), h=heightM*1.13;
    const foot=V(x,height(x,z)-.53,z);
    const tip=shift(foot,lean,h,(rng()-.4)*h*.33);
    const bark=['#72604a','#75634e','#806d53','#88765d'];
    m.material='trunk';
    if(detail){
      // Curved palm bole. Faint swollen rings mark the old frond sheaths.
      const n=back?5:7, layers=back?6:11;
      let ring=[], normals=[];
      for(let j=0;j<=layers;j++){
        const u=j/layers;
        const bend=u*(1.61-.61*u);
        const p=shift(foot,lean*bend,h*u,(tip[2]-foot[2])*u*u);
        const width=h*(.021-.011*sqrt(u)+.005*u**6)*(j%3===1?1.09:1);
        const now=[], side=[];
        for(let k=0;k<n;k++){
          const a=TAU*k/n;
          now.push(radial(p,a,width));
          side.push(unit([cos(a),-lean*(1.61-1.22*u)*cos(a)/h,sin(a)]));
        }
        if(j)for(let k=0;k<n;k++){
          const l=(k+1)%n;
          quad(ring[k],ring[l],now[l],now[k],bark[j%4],[normals[k],normals[l],side[l],side[k]]);
        }
        ring=now;normals=side;
      }
    } else pole(foot,tip,h*.024,bark[0],4,h*.014);
    // Each frond follows a descending parabola. Paired, pointed leaflets
    // bend away from the rachis, leaving sun gaps between their tips.
    const n=detail?(back?12:17):10, spin=rng()*TAU;
    m.material='leaf';
    for(let j=0;j<n;j++){
      const a=spin+2.39996*j;
      const age=j/(n-1), dry=age>.911;
      const reach=h*(.26+.204*sin(PI*age)+.074*rng());
      const rise=(.47-.23*age)*h, fall=(.3+.33*age)*h;
      const edge=[-sin(a),0,cos(a)];
      const twist=(rng()-.5)*.14*h;
      const at=t=>scale(radial(tip,a,reach*t,t*(rise-fall*t)),edge,t*t*twist);
      const hue=(.76+.27*rng())*(1-.19*age);
      const light=darken(dry?'#a78752':leaves[3],hue);
      const shade=darken(dry?'#7c6747':leaves[2],hue);
      if(!detail){
        const mid=at(.54), w=h*.069;
        quad(tip,scale(mid,edge,w),at(1),scale(mid,edge,-w),age<.5?light:shade);
        continue;
      }
      const pairs=back?6:10;
      const width=h*(.058+.022*rng());
      const start=at(.06);
      for(const dir of [-1,1]) {
        const rib=scale(at(.5),edge,dir*h*.009);
        tri(tip,at(.5),rib,light);tri(at(.5),at(1),rib,shade);
        let p=start;
        for(let k=1;k<=pairs;k++){
          const t=k/pairs, t0=(k-.58)/pairs;
          const next=at(.06+.94*t);
          const len=width*(.24+.84*sin(PI*t0))*(.83+.32*rng());
          const mid=at(min(1,t0+.126));
          const leafTip=shift(scale(mid,edge,dir*len),0,-len*(.31+.59*rng()),0);
          const q=shift(scale(at(min(1,t0+.05)),edge,dir*len*.61),0,-.1*len,0);
          const col=rng()>.56?shade:light;
          if(back)tri(p,leafTip,next,col);
          else {
            tri(p,q,next,col);
            tri(q,leafTip,next,dir<0?shade:col);
          }
          p=next;
        }
      }
    }
    m.material='';
    if(detail&&!back)for(let i=0;i<4;i++){
      const p=radial(tip,i*2.09,.267,-.26);
      crown(shift(p,0,-.291,0),.208,.41,.203,['#594023','#8c5c25','#ac8735','#c1a050'],key+i,4);
    }
  }
  function crag(p,w,h,key,stack=false) {
    // Erosion cuts shelves into a tilted, irregular column of bedrock.
    const rng=random(key), n=detail?(stack?11:7):5, layers=detail?(stack?7:3):2;
    const phase=rng()*TAU, lean=(rng()-.5)*w*.51;
    const profile=Array.from({length:n},()=>.74+.42*rng());
    let last, prev;
    const low=shift(p,0,-.12*h,0), top=shift(p,lean,h,0);
    for(let k=0;k<=layers;k++){
      const u=k/layers, row=[], normals=[];
      for(let j=0;j<n;j++) {
        const a=phase+j*TAU/n+.12*u;
        const taper=(stack?1-u**3*.54:1-.6*u**2);
        const radius=w*profile[j]*taper*(.86+.23*rng());
        const v=shift(p,lean*u,0,0);
        const q=radial(v,a,radius,h*(.87*u+.063*(rng()-.5)+.087*cos(a)*u));
        row.push(q);
        normals.push(unit([cos(a),.09+.74*u**3,sin(a)]));
      }
      for(let j=0;j<n;j++){
        const l=(j+1)%n;
        if(k===0)tri(low,row[j],row[l],cliff[0]);
        else {
          const c=cliff[1+(profile[j]>.93?1:0)];
          quad(last[j],row[j],row[l],last[l],c,[prev[j],normals[j],normals[l],prev[l]]);
        }
        if(k===layers)tri(top,row[l],row[j],cliff[2],[[0,1,0],normals[l],normals[j]]);
      }
      last=row;prev=normals;
    }
  }
  function brush(x,z,w,key) {
    const rng=random(key), root=V(x,height(x,z)-.19,z);
    for(let j=0;j<12;j++){
      const a=rng()*TAU, reach=w*(.4+.65*rng()), high=w*(.58+.74*rng());
      const mid=radial(root,a,reach*.53,high*.76);
      const end=radial(root,a,reach,high*(.42+.78*rng()));
      const edge=radial(mid,a+1.57,w*.158,-w*.064);
      const tip=radial(mid,a-1.57,w*.115,-w*.062);
      tri(root,edge,end,leaves[1+Math.floor(rng()*2)]);
      tri(root,end,tip,leaves[2+Math.floor(rng()*2)]);
    }
  }
  function shore() {
    const rng=random(44);
    const count=detail?54:29;
    m.material='rock';
    for(let j=0;j<count;j++) {
      const a=TAU*rng();
      if(sin(a)>.63 && Math.abs(cos(a))<.71)continue;
      const t=.812+.108*rng(), x=t*cos(a), z=t*sin(a);
      const w=3.4+rng()*6.4, h=w*(.64+1.04*rng()), foot=V(x,height(x,z)-h*.31,z);
      crag(foot,w,h,318+j);
      if(detail) {
        const off=radial(foot,a+.96,w*.62,.06*h);
        crown(off,w*.49,h*.62,w*.62,cliff,1481+j,5);
      }
    }
    if(id===3 || id===6 || id===1){
      const stacks=id===3 ? [[-.58,.06,32],[-.73,-.05,48],[-.64,-.27,27],[.63,.16,32],[.76,.08,23]]
        : id===6 ? [[-.58,.06,20],[-.73,.02,33],[.72,.14,19],[.82,.03,27]]
        : [[.57,.13,15],[.71,.11,19],[.75,-.05,24]];
      for(const [x,z,h] of stacks) {
        const p=V(x,height(x,z)-5,z);
        crag(p,r*.15,h,Math.floor(h*22),true);
        if(!volcano) {
          m.material='leaf';
          canopy(shift(p,0,h*.924,0),r*.09,h*.16,.96,h*33,6);
          m.material='rock';
        }
      }
    }
    if(volcano){
      const rand=random(78);
      for(let j=0;j<(detail?47:9);j++){
        const a=PI-.26+rand()*3.61, t=.49+.24*rand(), x=t*cos(a), z=t*sin(a);
        const w=2.62+rand()*4.74, h=w*(1.31+rand()*1.46);
        crag(V(x,height(x,z)-h*.51,z),w,h,91123+j);
      }
      // Collapsed lava columns and talus run down to the inner edge of town.
      for(let k=0;k<(detail?19:5);k++){
        const x=(rand()-.5)*.762, z=.277+rand()*.038;
        const heightM=height(x,z)+8+rand()*12;
        crag(V(x,.6,z),3.5+rand()*3.8,heightM,5612+k,true);
        if(detail)for(let j=0;j<6;j++){
          const offX=x+.132*(rand()-.5), offZ=z+.044*rand();
          const q=V(offX,1.2,offZ);
          crag(q,1.8+2.62*rand(),height(offX,offZ)+rand()*5.21,617+j*61+k);
        }
      }
    }
    m.material='';
    const palms=[
      [-.61,.585,14,-4.3],[.58,.62,15,4.5],[-.72,.537,11,-4.5],
      [-.39,.792,10.4,-4],[.36,.808,10.2,3.1],[.505,.71,12.8,2.6],
      [-.24,.79,9.5,2.5],[-.54,.662,11.4,-1.3],[.19,.714,10.,-2.6],
      [-.32,.844,7.7,-1.3],[.721,.48,8.7,1.3],[.435,.775,7.9,2.8]
    ];
    palms.forEach(([x,z,h,l],j)=>{
      if(volcano&&j%2===1)return;
      palm(x,z,h,l,854+j);
    });
    const border=random(112);
    for(let j=0;j<(volcano?4:12);j++){
      const a=-PI-.5+4.19*border(), t=.71+.16*border(), x=t*cos(a), z=t*sin(a);
      if(outcrop(x,z)>.235)palm(x,z,8+7*border(),cos(a)*(2+4*border()),919+j,true);
    }
    if(!detail)return;
    // Clusters of palmetto and sea grape grow above the tideline, away from
    // the wharf. Both approach angles retain clear sight lines to the market.
    m.material='leaf';
    for(let j=0;j<(volcano?37:72);j++){
      const a=TAU*rng(), t=.69+.165*rng(), x=t*cos(a), z=t*sin(a);
      if(z>.43&&Math.abs(x)<.46)continue;
      brush(x,z,1.1+2.1*rng(),311+j);
    }
    for(let j=0;j<112;j++) {
      const x=(rng()-.5)*1.61, z=(.77+.155*rng())*sqrt(1-x*x);
      if(Math.abs(x)<.074||Math.abs(x+.315)<.073)continue;
      const p=V(x,height(x,z)-.092,z), w=.25+.57*rng();
      for(let k=0;k<9;k++){
        const a=TAU*rng(), h=w*(.41+rng());
        tri(radial(p,a-.19,.27,-.16),radial(p,a+.19,.27,-.16),radial(p,a,h*.72,h),
          rng()>.5?'#878745':'#666d3a');
      }
    }
    // Thin lines of shell grit, pebbles, dried weed and driftwood follow
    // the highest wash of the surf instead of covering the whole beach.
    for(let j=0;j<138;j++) {
      const a=.72+1.74*rng(), t=(.889+.078*rng())*islandRadius(a);
      const x=t*cos(a), z=t*sin(a);
      if(Math.abs(x)<.057||Math.abs(x+.315)<.046)continue;
      const p=V(x,height(x,z)-.035,z);
      if(j%21===0) {
        m.material='trunk';
        const end=radial(p,a+1.38,1.68+rng()*2.51,.099);
        pole(p,end,.124,woodShades[j%5],5,.079);
        pole(end,radial(end,a+.46,.874,.335),.062,beam,4,.029);
      } else if(j%4===0) {
        m.material='rock';
        const w=.14+.68*rng()**2;
        crown(shift(p,0,-w*.16,0),w,w*.67,w*.71,rock,232+j,4);
      } else {
        m.material='sand';
        const col=rng()>.54?'#bdad8c':volcano?'#66574a':'#9e815f';
        for(let k=0;k<5;k++){
          const c=radial(p,a+1.58,k*.224,.051+.04*rng()), q=.066+.193*rng();
          tri(radial(c,a,q,.038),radial(c,a+2,q*.66,.094),radial(c,a+4,q,.036),col);
        }
      }
    }
    m.material='';
  }
  trees();
  shore();

  function streamer(origin,h,col,dir=1) {
    const previous=m.material;
    m.material='wood';
    const [x,y,z]=origin;
    pole(origin,[x,y+h,z],.072*h/4,timber,4,.057*h/4);
    const b=[x,y+h,z], l=.81*h*dir;
    const c=shift(b,l*.56,-.06*h,.111*h), d=shift(b,l,.04*h,-.04*h);
    const u=shift(b,0,-.35*h,0), v=shift(c,0,-.32*h,0), w=shift(d,0,-.33*h,0);
    m.material='flag';
    quad(b,u,v,c,col);quad(c,v,w,d,col);
    if(detail) {
      const q=shift(c,0,-.15*h,.011);
      tri(shift(q,-l*.11,0,0),shift(q,0,.13*h,.04),shift(q,l*.11,0,0),ivory);
      tri(shift(q,-l*.11,0,0),shift(q,0,-.13*h,.04),shift(q,l*.11,0,0),ivory);
    }
    m.material=previous;
  }
  function line(a,b,flags=false) {
    const previous=m.material;
    m.material='rope';
    const length=hypot(a[0]-b[0],a[2]-b[2]), depth=flags?.651:.335;
    const at=t=>[mix(a[0],b[0],t),mix(a[1],b[1],t)-depth*t*(1-t)*4,mix(a[2],b[2],t)];
    const segments=flags?6:4;
    for(let j=0;j<segments;j++)pole(at(j/segments),at((j+1)/segments),.038,'#856a4e',3);
    if(flags) {
      m.material='cloth';
      const n=Math.max(4,Math.floor(length/.98));
      for(let j=0;j<n;j++)tri(at((j+.1)/n),at((j+.9)/n),shift(at((j+.5)/n),0,-.63,.18),[banner,accent,ivory,blue][j%4]);
    }
    m.material=previous;
  }
  function house(index,x,z,w,d,h,levels=1) {
    const u=x*r,v=z*r, rng=random(6812+index);
    const angle=-x*.48+.102*(rng()-.5);
    plot={x:u,z:v,c:cos(angle),s:sin(angle)};
    const variance=max(height(x,z),height(x+w*.38/r,z-d*.38/r),height(x-w*.38/r,z-d*.38/r));
    h*=.897+.103*rng();
    const pitch=.21+rng()*.116, y=variance+.156, y1=y+h, Y=y1+w*pitch, doorZ=v+d/2;
    const colour=volcano ? ['#b37455','#af8768','#c8aa84'][index%3] : paint[(index+id)%paint.length];
    const thatch=!volcano && (index===5||index===6||index===2&&id===4);
    const roof=thatch?'#9d7950':volcano ? (index%2?tile:'#634941') : woodRoof[(index*5+id)%woodRoof.length];
    const hip=index%3===1 || thatch;
    const frame=[blue,'#766446','#694034','#476450','#524638'][index%5];
    const X=w/2+.523, Z=d/2+.55;
    m.material='stucco';
    if(!detail) {
      block(u,(y1+1)/2,v,w,y1-1,d,colour);
    } else {
      m.material='rock';
      block(u,(y+.16)/2,v,w+.31,y-.16,d+.27,'#7b6b59');
      m.material='stucco';
      block(u,y+h/2,v,w,h,d,colour);
      block(u,y+.193,v,w+.09,.396,d+.092,darken(colour,.69));
    }
    const end=hip ? Z*.55 : Z;
    const top=[u,Y,v+end], back=[u,Y,v-end], lt=[u-X,y1,v+Z], rt=[u+X,y1,v+Z];
    if(!hip){
      tri([u-w/2,y1,doorZ],[u+w/2,y1,doorZ],[u,Y,doorZ],colour);
      tri([u-w/2,y1,v-d/2],[u,Y,v-d/2],[u+w/2,y1,v-d/2],colour);
      if(detail){
        m.material='wood';
        const eave=y1+(Y-y1)*.18;
        panel(u,eave,doorZ+.03,1.16,.742,tar);
        for(let j=0;j<5;j++)panel(u,eave+.14*j+.037,doorZ+.054,1.18,.076,frame);
      }
    }
    m.material=thatch?'thatch':'stucco';
    if(hip){
      tri(lt,rt,top,roof);
      tri([u-X,y1,v-Z],back,[u+X,y1,v-Z],roof);
    }
    quad(lt,top,back,[u-X,y1,v-Z],roof);
    quad(top,rt,[u+X,y1,v-Z],back,roof);
    m.material='wood';
    if(!detail){
      panel(u,y,doorZ+.066,1.69,2.48,timber);
      for(const s of [-1,1])for(let j=0;j<levels;j++)
        panel(u+s*w*.318,y+j*h/levels+.89,doorZ+.072,1.81,1.69,tar);
      if(index<4) {
        quad([u-w*.5,y+3.27,doorZ],[u+w*.5,y+3.27,doorZ],
             [u+w*.5,y+2.71,doorZ+2.43],[u-w*.5,y+2.71,doorZ+2.43],index%2?accent:blue);
        panel(u,y+2.49,doorZ+2.43,w,.235,ivory);
      }
      plot=null;
      m.material='';
      return;
    }
    // Overlapping rows follow the pitch of the roof all the way to the hip.
    // An uneven fringe breaks the edge on palm thatch roofs.
    m.material=thatch?'thatch':'stucco';
    for(const side of [-1,1]){
      const rows=thatch?6:10;
      const at=(s,t,dy)=>[u+side*X*(1-s),mix(y1,Y,s)+dy,v+t*mix(Z,end,s)];
      for(let row=0;row<rows;row++){
        const low=row/rows,high=(row+1)/rows;
        for(let j=0;j<4;j++){
          const a=j/2-1, b=a+.5, lift=.049+.034*rng();
          quad(at(low,a,lift),at(low,b,lift),at(high,b,.008),at(high,a,.008),darken(roof,.85+rng()*.22));
        }
        if(hip) {
          const ridge=(s,t,dy)=>[u+t*X*(1-s),mix(y1,Y,s)+dy,v+side*mix(Z,end,s)];
          const color=darken(roof,.89+rng()*.16);
          if(high===1)tri(ridge(low,-1,.069),ridge(low,1,.069),ridge(high,1,.009),color);
          else quad(ridge(low,-1,.069),ridge(low,1,.069),ridge(high,1,.009),ridge(high,-1,.009),color);
        }
      }
      if(thatch)for(let j=0;j<26;j++){
        const a=j/13-1;
        tri(at(.042,a,.07),at(.04,a+.086,.07),at(-.042*rng(),a+.043,-.31*rng()),roof);
      }
    }
    m.material='wood';
    // Roof caps, fascia and shutters.
    pole(top,back,.161,roof,5);
    pole(lt,top,.119,plank,4);pole(rt,top,.119,plank,4);
    pole(shift(lt,0,-.105,-.018),shift(top,0,-.106,-.018),.086,beam,4);
    pole(shift(rt,0,-.105,-.018),shift(top,0,-.106,-.018),.086,beam,4);
    if(hip)pole(lt,rt,.126,beam,4);
    block(u,y1-.15,v,w+.28,.27,d+.29,timber);
    for(const s of [-1,1]){
      block(u+s*(w/2-.115),y+h/2,doorZ+.054,.24,h,.14,timber);
      for(let j=0;j<levels;j++){
        const wy=y+j*h/levels+.96;
        const ux=u+s*w*.312;
        panel(ux,wy,doorZ+.032,1.55,1.54,frame);
        panel(ux,wy+.113,doorZ+.044,1.27,1.31,'#232925');
        panel(ux,wy+.095,doorZ+.073,.064,1.36,ivory);
        for(let l=0;l<2;l++)panel(ux,wy+.511+l*.44,doorZ+.077,1.269,.05,ivory);
        for(const dir of [-1,1]){
          const sx=ux+dir*.99;
          panel(sx,wy,doorZ+.092,.484,1.513,darken(frame,.784));
          for(let k=0;k<9;k++)panel(sx,wy+.061+k*.153,doorZ+.123,.46,.11,frame);
        }
        block(ux,wy-.025,doorZ+.135,1.862,.124,.401,ivory);
        const sx=u+s*(w/2+.031);
        for(const sign of [-1,1]){
          const vz=v+sign*d*.23;
          quad([sx,wy,vz-.67],[sx,wy,vz+.67],[sx,wy+1.47,vz+.67],[sx,wy+1.47,vz-.67],tar);
          quad([sx+.012*s,wy,vz-.055],[sx+.012*s,wy,vz+.055],[sx+.012*s,wy+1.47,vz+.055],[sx+.012*s,wy+1.47,vz-.055],ivory);
        }
      }
    }
    panel(u,y,doorZ+.061,1.793,2.541,ivory);
    panel(u,y,doorZ+.071,1.51,2.387,beam);
    for(let k=0;k<6;k++)panel(u+(k-2.5)*.248,y+.025,doorZ+.083,.229,2.301,darken(timber,.91+.116*rng()));
    for(const off of [0.32,1.81])panel(u,y+off,doorZ+.106,1.47,.11,beam);
    block(u+.461,y+1.14,doorZ+.142,.11,.147,.18,brass);
    block(u,y-.06,doorZ+.34,2.18,.25,.91,plank);
    if(levels===2){
      const balcony=y+h/2;
      block(u,balcony,doorZ+.49,w+.6,.23,1.53,timber);
      block(u,balcony+.99,doorZ+1.15,w+.47,.14,.14,timber);
      for(let j=-8;j<=8;j++)block(u+j*w/16,balcony+.5,doorZ+1.15,.069,1,.068,frame);
      panel(u,balcony,doorZ+.057,1.441,2.486,frame);
      for(const sign of [-1,1])pole([u+sign*w*.385,balcony-.916,doorZ+.05],
        [u+sign*w*.385,balcony-.14,doorZ+1.09],.112,timber,4);
    }
    if(index%3===1){
      const chimney=u+w*.245;
      block(chimney,Y-.385,v-1,.83,2.5,.83,colour);
      block(chimney,Y+.855,v-1,1,.22,1,timber);
    }
    if(index===0 || index===4)streamer([u,Y,v],3.58,accent);
    if(y-height(x,z+d*.52/r)>2.6) {
      const front=doorZ+.208;
      block(u,y-.255,front,w+.43,.34,.48,timber);
      for(const s of [-1,1])panel(u+s*w*.24,y-2.68,front,1.25,1.54,tar);
      const span=y-height(x,z+d*.52/r);
      const count=min(27,Math.ceil(span/.32));
      for(let j=0;j<count;j++)
        block(u,y-j*(span/count)-.21,front+.26+j*.32,2.64,.4,.35,plank);
    }
    if(index<4){
      const shelf=doorZ+2.34;
      for(const s of [-1,1]){
        pole([u+s*w*.422,y-.54,shelf],[u+s*w*.422,y+2.79,shelf],.084,timber,5);
        pole([u+s*w*.422,y+2.05,shelf],[u+s*w*.283,y+2.729,shelf],.065,beam,4);
      }
      pole([u-w*.49,y+2.71,shelf],[u+w*.49,y+2.71,shelf],.076,beam,5);
      // Sun-bleached canvas slopes over the vendors. The free edge sags
      // between poles and the short flaps are individually cut.
      m.material='cloth';
      const canvas=index===0 ? ['#4d766f','#d6c7a1'] : index===1 ? ['#a35842','#e9daba']
        : index===2 ? ['#b09060','#c5a878'] : ['#7c4c38','#ae7954'];
      for(let j=0;j<10;j++){
        const col=canvas[j%2], a=j/10, b=a+.1;
        const p=(s,t,dy)=>[u+(s-.5)*w,y+3.198-.423*t-.081*sin(t*PI)-.145*sin(s*PI)*t+dy,
          doorZ+.063+t*2.29];
        quad(p(a,0,0),p(b,0,0),p(b,.53,0),p(a,.53,0),col);
        quad(p(a,.53,0),p(b,.53,0),p(b,1,0),p(a,1,0),col);
        quad(p(a,1,0),p(b,1,0),p(b,1,-.17-.11*rng()),p(a,1,-.17-.11*rng()),darken(col,.91));
      }
      m.material='wood';
      block(u,y+.61,shelf-.38,w*.87,1.21,.8,timber);
      block(u,y+1.236,shelf-.38,w*.91,.13,1,plank);
      m.material='';
      // Trays of produce and rolls of cloth under the market awnings.
      for(let j=-1;j<=1;j++){
        const X=u+j*w*.264, col=[accent,'#e8b433','#7da436'][j+1];
        block(X,y+1.36,shelf-.38,1.85,.14,.8,beam);
        for(let k=-1;k<=1;k++){
          const px=X+k*.53;
          if(!j)pole([px,y+1.64,shelf-.72],[px,y+1.64,shelf+.03],.214,col,5);
          else crown([px,y+1.42,shelf-.365],.295,.399,.299,[timber,col,col,banner],index*14+k+41,4);
        }
      }
    }
    plot=null;
    m.material='';
  }
  function village() {
    // A stepped market street with an open central path to the harbour.
    const eastMarket=id===3 || id===7;
    house(0,-.128,.606,10.3,7.1,eastMarket?4.35:7.7,eastMarket?1:2);
    house(1,.132,.586,9.3,7.3,eastMarket?7.65:4.36,eastMarket?2:1);
    house(2,-.323,.549,9.4,7.04,4.18);
    house(3,.325,.476,10.3,7.13,7.8,2);
    house(4,.018,.436,9.36,7,7.6,2);
    house(5,-.445,.36,7.95,6.66,4.15);
    house(6,.45,.34,7.2,6.51,4.73);
    if(!volcano && id!==5){
      house(7,-.222,.335,9.2,7.6,4.32);
      house(8,.232,.278,8.68,7.17,5.19);
    }
    if(!detail)return;
    const left=V(-.13,9.29,.697), right=V(.13,8.55,.681);
    line(left,right,true);
    for(const p of [left,right])pole(p,[p[0],1,p[2]],.106,timber,5);
    // Individual planks follow the grade down from the town to the jetty.
    m.material='wood';
    const z0=.65*r, z1=.875*r;
    const planks=Math.ceil((z1-z0)/.44);
    for(let j=0;j<planks;j++){
      const z=z0+(z1-z0)*(j+.5)/planks;
      block(0,max(2.52,height(0,z/r)+.16),z,4+.092*sin(j*3.7),.186,(z1-z0)/planks-.026,woodShades[j%5]);
    }
    m.material='';
  }
  village();

  function pier(x,start,end,width,main) {
    m.material='wood';
    const y=2.43, n=main?6:4;
    block(x,y-.22,(start+end)/2,width,.47,end-start,timber);
    if(main)block(x,y-.21,end,12.6,.55,3.64,plank);
    if(!detail){
      for(const d of [-1,1])block(x+d*width*.45,.85,end,width*.11,4.92,.48,tar);
      return;
    }
    const total=Math.ceil((end-start)/.434);
    const rng=random(main?5453:5383);
    for(let j=0;j<total;j++) {
      block(x,y+.06+.01*rng(),start+(j+.5)*(end-start)/total,width+.153+.114*rng(),.13,(end-start)/total-.031,choose(woodShades,rng()));
    }
    for(const d of [-1,1]){
      const X=x+d*(width/2-.06);
      for(let j=0;j<=n;j++){
        const z=start+j*(end-start)/n, top=y+1.12;
        pole([X,-1.62,z],[X,top,z],.216,beam,7,.176);
        // Tarry waterline, rope collar and splintered endgrain.
        pole([X,-.65,z],[X,.81,z],.218,'#37362d',7,.204);
        pole([X,top-.24,z],[X,top-.074,z],.197,'#c1a378',7);
        if(j%2===0&&j<n){
          pole([X,.566,z],[X,2.224,z+(end-start)/n],.122,timber,4);
        }
        if(j>0 && j!==n)line([X,top-.285,z],[X,top-.285,z-(end-start)/n]);
      }
    }
    if(main){
      for(let j=0;j<24;j++) {
        block(x-6.04+.525*j,y+.095,end,.495,.105,3.69,choose(woodShades,rng()));
      }
      for(const d of [-1,1]){
        pole([x+d*5.85,-1.75,end],[x+d*5.85,y+1.44,end],.37,timber,6,.29);
        pole([x+d*5.85,y+1.1,end],[x+d*5.85,y+1.48,end],.34,tar,6);
        const p=[x+d*width*.51,y-.67,start+3.45];
        pole(p,shift(p,0,6.85,0),.139,timber);
        streamer(shift(p,0,6.85,0),2.52,d>0?accent:blue);
        m.material='glass';
        const lens=[x+d*width*.51,y+4.78,start+3.73];
        block(...lens,.442,.582,.449,'#ffc76b');
        m.material='metal';
        block(...shift(lens,0,-.323,0),.516,.088,.52,tar);
        pole(shift(lens,0,.277,0),shift(lens,0,.573,0),.47,tar,6,.101);
        for(const h of [-1,1])for(const k of [-1,1])
          block(...shift(lens,h*.236,0,k*.236),.046,.59,.046,tar);
        m.material='wood';
      }
      line([x-width*.51,y+5.76,start+3.45],[x+width*.51,y+5.76,start+3.45],true);
    }
    const chest=(x,z,y)=>{
      block(x,y+.59,z,1.24,1.18,1.29,plank);
      for(const side of [-1,1])block(x+side*.48,y+.59,z,.116,1.225,1.337,timber);
      for(const up of [.12,1.049])block(x,y+up,z,1.28,.112,1.344,timber);
      pole([x-.56,y+.09,z+.668],[x+.56,y+1.11,z+.668],.072,timber,4);
    };
    chest(x-width*.328,end-2.44,y+.14);
    if(main){
      chest(x-4.04,end-.54,y+.09);
      chest(x-4.04,end+.82,y+.09);
      chest(x-4.04,end,y+1.32);
      for(let k=0;k<3;k++){
        const p=[x+3.56+(k===1?1.13:0),y+.09,end+(k===2?.66:-.51)];
        pole(p,shift(p,0,.745,0),.466,timber,10,.544);
        pole(shift(p,0,.745,0),shift(p,0,1.446,0),.544,timber,10,.466);
        m.material='metal';
        for(const h of [.155,.58,1.197]){
          const radius=h>.5&&h<.9?.563:.511;
          pole(shift(p,0,h,0),shift(p,0,h+.085,0),radius,tar,10);
        }
        m.material='wood';
      }
    }
  }
  pier(0,.861*r,r+11.14,5.13,true);
  pier(-.315*r,.79*r,.941*r+7.2,3.22,false);
  m.material='';

  function mariner(p,style,waving=false) {
    const coat=[ivory,blue,accent,banner,'#b18a60'][style%5];
    const skin=['#a86846','#784932','#ba7750','#cca07d'][style%4];
    const trousers=style%2 ? '#504843' : '#31404b';
    const yaw=waving?-.29:(style%2?-1:1)*(.67+.344*(style%6));
    const at=(x,y,z)=>shift(p,x*cos(yaw)+z*sin(yaw),y,z*cos(yaw)-x*sin(yaw));
    // Loose breeches, rolled sleeves, sash, and a broad seafarer's hat.
    for(const s of [-1,1]){
      const f=s<0?-.099:.075;
      const ankle=at(s*.142,.093,f), knee=at(s*.119,.439,f*.47+.034);
      m.material='cloth';
      pole(ankle,knee,.056,darken(trousers,1.23),5,.082);
      pole(knee,at(s*.076,.866,.014),.088,trousers,5,.107);
      pole(at(s*.111,.36,f*.4+.03),at(s*.119,.427,f*.47+.034),.094,trousers,5,.096);
      m.material='';
      pole(at(s*.143,.061,f-.086),at(s*.161,.058,f+.16),.077,beam,5,.068);
      const shoulder=at(s*.176,1.313,0);
      const elbow=waving&&s>0 ? at(.431,1.474,.004) : at(s*.265,1.026,.025);
      const wrist=waving&&s>0 ? at(.449,1.751,.075) : at(s*.214,.887,.182);
      const hand=waving&&s>0 ? at(.447,1.87,.083) : at(s*.188,.821,.196);
      m.material='cloth';
      pole(shoulder,elbow,.102,coat,6,.075);
      pole(elbow,shift(elbow,0,.047,0),.094,ivory,5,.089);
      m.material='skin';
      pole(elbow,wrist,.074,skin,5,.046);
      pole(wrist,hand,.046,skin,5,.039);
    }
    m.material='cloth';
    pole(at(0,.775,0),at(0,.966,0),.174,coat,7,.162);
    pole(at(0,.966,0),at(0,1.31,.016),.16,coat,7,.229);
    pole(at(0,1.31,.016),at(0,1.407,.018),.224,coat,7,.094);
    pole(at(0,.836,0),at(0,.937,0),.182,style%2?accent:tar,8,.176);
    pole(at(0,1.393,.019),at(0,1.442,.02),.126,blue,7,.103);
    m.material='skin';
    pole(at(0,1.375,.02),at(0,1.556,.021),.071,skin,6,.068);
    const sides=waving?10:6;
    pole(at(0,1.476,.059),at(0,1.604,.027),.079,skin,sides,.117);
    pole(at(0,1.604,.027),at(0,1.715,.012),.117,skin,sides,.097);
    if(waving) {
      const nose=at(0,1.569,.176);
      tri(nose,at(-.027,1.556,.143),at(0,1.624,.139),skin);
      tri(nose,at(0,1.624,.139),at(.027,1.556,.143),skin);
      for(const s of [-1,1]){
        pole(at(s*.094,1.582,.05),at(s*.123,1.605,.011),.023,skin,5);
        pole(at(s*.023,1.608,.143),at(s*.066,1.605,.122),.007,tar,4);
        pole(at(s*.019,1.642,.131),at(s*.073,1.636,.105),.011,beam,4,.006);
      }
      pole(at(-.04,1.525,.135),at(.04,1.523,.135),.006,beam,4);
    }
    m.material='cloth';
    const hat=style%2?'#bda575':tar;
    pole(at(0,1.686,0),at(0,1.714,-.003),.277,hat,sides,.269);
    pole(at(0,1.71,0),at(0,1.838,-.022),.148,hat,sides,.112);
    pole(at(0,1.717,0),at(0,1.754,-.003),.154,accent,sides,.144);
    m.material='';
  }
  function skiff() {
    m.material='wood';
    // Resting above the ebb line with the spars and oars laid over the seats.
    const x=.252,z=.901, y=height(x,z)-.11, p=V(x,y,z);
    const at=(a,b,c)=>shift(p,a*.94+c*.34,b-a*.08,c*.94-a*.34);
    const frames=[[-3.61,.59,.91],[-2.67,.96,.73],[-.42,1.16,.68],[1.71,.96,.86],[2.89,.54,1],[3.73,.043,1.41]];
    for(let j=1;j<frames.length;j++){
      const [a,w,h]=frames[j-1], [b,W,H]=frames[j];
      for(const s of [-1,1]){
        const lo=at(a,-.2,s*w*.38), hi=at(b,-.2,s*W*.38);
        const u=at(a,h,s*w),v=at(b,H,s*W);
        const l=at(a,h-.23,s*w*.86),q=at(b,H-.23,s*W*.86);
        quad(lo,hi,q,l,blue); quad(l,q,v,u,ivory);
        pole(u,v,.064,timber,4);
      }
      if(j===1)quad(at(a,-.2,-.24),at(a,-.2,.24),at(a,h,w),at(a,h,-w),timber);
      if(j!==frames.length-1)pole(at(a,h-.12,w),at(a,h-.12,-w),.143,plank,4);
    }
    pole(at(-2.81,.97,.69),at(2.52,1.07,-.62),.067,timber,5);
    pole(at(2.48,1.07,-.62),at(3.44,1.13,-.84),.081,plank,4,.162);
    m.material='rope';
    pole(at(3.74,1.4,0),at(5.36,.35,.32),.048,tar,3);
    m.material='wood';
    pole(at(5.36,-.36,.32),at(5.36,.76,.32),.129,timber,5);
    m.material='';
  }
  if(detail){
    mariner([1.68,2.57,r+10.67],id,true);
    mariner(V(-.315,2.59,.941),id+1);
    for(const [j,[x,z]] of [[-.092,.742],[.14,.679],[.119,.712],[-.37,.66],[.379,.62],[.294,.871]].entries())
      mariner(V(x,height(x,z)-.046,z),j+id);
    skiff();
  }

  function beacon() {
    const y=height(beaconX,beaconZ);
    m.material='stucco';
    const p=V(beaconX,y-.6,beaconZ), n=detail?20:7;
    const stack=(y1,y2,w1,w2,col)=>pole(shift(p,0,y1,0),shift(p,0,y2,0),w1,col,n,w2);
    stack(-4.3,1.22,5.66,4.82,rock[2]);
    stack(1.2,6.1,4.07,3.53,ivory);
    stack(6.1,9.9,3.53,3.04,accent);
    stack(9.9,14.4,3.04,2.62,ivory);
    m.material='metal';
    stack(14.4,15.54,2.68,3.72,tar);
    m.material='glass';
    stack(15.54,19.25,2.22,2.22,'#ffd37a');
    m.material='metal';
    stack(19.25,21.9,3.03,.14,accent);
    if(!detail)return;
    stack(.97,1.31,4.93,4.93,tar);
    stack(15.54,15.82,3.84,3.84,timber);
    stack(19.,19.39,2.84,2.84,tar);
    stack(21.7,22.29,.34,.30,brass);
    streamer(shift(p,0,22.24,0),4.31,accent);
    const point=(a,r,h)=>radial(p,a,r,h);
    for(let j=0;j<9;j++){
      const a=TAU*j/9, b=a+TAU/9;
      pole(point(a,2.22,15.63),point(a,2.22,19.13),.105,tar,4);
      pole(point(a,3.59,15.65),point(a,3.59,16.86),.078,tar,4);
      pole(point(a,3.59,16.86),point(b,3.59,16.86),.077,tar,4);
    }
    for(let i=0;i<8;i++){
      const a=i*TAU/4+.76, Y=i<4?4.27:11.27, w=i<4?3.82:3.05;
      quad(point(a-.12,w,Y),point(a+.12,w,Y),point(a+.12,w-.12,Y+1.4),point(a-.12,w-.12,Y+1.4),tar);
    }
    panel(p[0],p[1]+1.28,p[2]+4.13,1.64,2.81,timber);
  }
  beacon();
  m.material='';

  // Landmarks make each port readable at sea, before map labels appear.
  function mill(x,z) {
    const y=height(x,z), p=V(x,y,z);
    const stack=(a,b,w,d,c)=>pole(shift(p,0,a,0),shift(p,0,b,0),w,c,detail?10:5,d);
    stack(-6.4,10.3,4.9,3.35,ivory);
    stack(10.3,13.66,4.3,.25,tile);
    const hub=shift(p,0,9.26,4.28);
    if(detail)pole(shift(hub,0,0,-3),shift(hub,0,0,1),.56,tar,8);
    for(let i=0;i<4;i++){
      const a=i*PI/2+.615;
      const F=(u,v)=>shift(hub,u*cos(a)-v*sin(a),u*sin(a)+v*cos(a),0);
      pole(hub,F(8.51,0),.12,timber,4);
      quad(F(1.54,0),F(8.51,0),F(8.51,2.16),F(1.54,1.14),ivory);
      if(detail){
        pole(F(1.54,1.14),F(8.51,2.16),.087,timber,4);
        for(let j=0;j<5;j++){
          const t=j/4, w=1.54+6.97*t;
          pole(F(w,0),F(w,1.14+t*1.02),.064,timber,4);
        }
      }
    }
  }
  function fort() {
    const p=V(-.062,17.5,.119);
    const stone='#a18f7c', plaster='#d8bd8d';
    block(p[0],p[1]+4,p[2],36,14,12,stone);
    block(p[0],p[1]+10,p[2],37,1.25,12.6,plaster);
    for(const sign of [-1,1]){
      const q=shift(p,sign*16,0,3.21);
      pole(shift(q,0,-6.64,0),shift(q,0,14,0),6.72,plaster,detail?10:5,5.6);
      if(detail)for(let j=0;j<10;j++)block(...radial(q,TAU*j/10,4.92,14.67),1.51,1.36,1.51,plaster);
      streamer(shift(q,0,13.5,0),6.46,accent);
    }
    if(detail)for(let j=-4;j<=4;j++){
      block(p[0]+j*2.23,p[1]+11.57,p[2]+5.42,1.23,1.41,1.18,plaster);
      if(j%2)continue;
      panel(p[0]+j*2.23,p[1]+5.8,p[2]+6.036,2.47,2.1,tar);
      pole(shift(p,j*2.23,6.82,5.26),shift(p,j*2.23,6.86,9.46),.57,'#3b3a3d',7,.416);
    }
  }
  function shipyard() {
    const a=V(-.325,2.52,.837);
    pole(a,shift(a,0,13.7,0),.57,beam,6,.41);
    pole(shift(a,0,5.26,0),shift(a,8.41,13.72,0),.39,timber,5);
    pole(shift(a,-4.85,11.46,0),shift(a,10.32,14.47,0),.44,timber,5);
    if(!detail)return;
    pole(shift(a,9.95,14.4,0),shift(a,9.95,4.62,0),.06,tar,4);
    for(let j=0;j<3;j++){
      const off=shift(a,9.95,j===2?4.71:3.97,j===0?.48:j===1?-.48:0);
      pole(shift(off,-2.84,0,0),shift(off,2.84,0,0),.47,plank,7);
    }
    for(let j=0;j<3;j++){
      const q=shift(a,-6.5,1.57,2+j*3.3);
      for(const sign of [-1,1])pole(shift(q,0,-3.8,0),shift(q,sign*2.91,.76,0),.25,timber,4);
    }
  }
  function dome() {
    const x=id===7?-.175:.135, z=.088, y=height(x,z);
    const p=V(x,y,z);
    const layer=(a,b,w,d,col)=>pole(shift(p,0,a,0),shift(p,0,b,0),w,col,detail?12:6,d);
    layer(-7.8,9.1,5.46,5.42,ivory);
    layer(9.1,10.1,6.13,6.13,blue);
    layer(10.1,12.31,5.69,5.27,brass);
    layer(12.31,14.58,5.27,3.77,'#ffcc53');
    layer(14.58,16.15,3.77,.21,brass);
    if(detail) {
      streamer(shift(p,0,16.1,0),4.44,banner);
      for(let j=0;j<10;j++){
        const a=j*TAU/10;
        pole(radial(p,a,5.5,1.5),radial(p,a,5.5,9.14),.23,blue,5);
      }
    }
  }
  m.material='stucco';
  if(id===0)mill(-.287,-.26);
  if(id===3 || id===7)dome();
  if(id===4)mill(.024,-.224);
  if(id===5)fort();
  m.material='wood';
  if(id===1)shipyard();
  m.material='';
}
