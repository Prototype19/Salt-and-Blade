"use strict";

// Local ship coordinates: +X starboard, -Z forward, Y above the waterline.
function buildShip(m, kind, grade = 0, detail = true, sailState = 3) {
  const palettes = {
    //           strake      shadow      brass       flag       cloth       seams      insignia
    Player:    ['#215956','#132f34','#dab264','#973437','#f0e2bf','#dfceaa','#1f5054'],
    Merchant:  ['#8f5133','#432d29','#c29a62','#b97239','#e9d6ac','#d4c097','#8b4f37'],
    Treasure:  ['#843231','#3f2330','#e6bc58','#bf7f35','#efe0bc','#debd87','#862d33'],
    Escort:    ['#324762','#192c42','#d0ab6c','#3a5880','#e9e5d4','#c6ceca','#364f71'],
    Corsair:   ['#512837','#2a1924','#b38e69','#bc453a','#594044','#482f32','#ead7b0']
  };
  const [paint, deep, gold, flag, sail, seam, mark] = palettes[kind] || palettes.Player;
  const bark = '#503328', timber = '#724934', spar = '#966341', oak = '#af7c4e';
  const tar = '#241e1e', rope = '#49392a', hemp = '#846b49', bronze = '#aa793e', gun = '#363538';
  const brass = grade >= 1 || kind === 'Treasure' ? gold : bronze;
  const pi = Math.PI, {sin,cos,sqrt} = Math;
  const mix = (a,b,u) => a.map((v,i)=>v+u*(b[i]-v));
  const add = (a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub = (a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const scaled = (a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  const unit = a=>scaled(a,1/(Math.hypot(...a)||1));
  const perpendicular = ([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const tone=(hex,ratio)=>{
    const c=parseInt(hex.slice(1),16);
    const shade=x=>Math.min(255,Math.round((x&255)*ratio));
    return '#'+((1<<24)+(shade(c>>16)<<16)+(shade(c>>8)<<8)+shade(c)).toString(16).slice(1);
  };
  const metals = new Map([[gold,'brass'],[bronze,'brass'],[gun,'metal'],[tar,'metal'],
    [rope,'rope'],[hemp,'rope'],['#ffdf89','glass'],['#ffcf70','glass'],
    ['#ffaf4a','glass'],['#ffcd71','glass']]);
  let finish = 'wood';
  const surface=c=>{
    m.material=finish==='wood' ? metals.get(c)||finish : finish;
    return m;
  };
  const tri=(a,b,c,t,n)=>surface(t).tri(a,b,c,t,n);
  const cross=(a,b,c,d,t,n)=>surface(t).quad(a,b,c,d,t,n);
  const line=(a,b,r,c,n=5,tip=r)=>surface(c).beam(a,b,r,c,n,tip);
  const bead=(p,r,c,n=7,k=4)=>surface(c).ball(p,r,c,n,k);
  const slab=(x,y,z,w,h,d,c)=>surface(c).box([x,y,z],[w,h,d],c);
  const face=(x0,x1,y0,y1,z,c)=>cross([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],c);

  // Open-ended tubes lower the triangle count on attached lines. Parallel
  // frames let the loops of a stowed hawser turn through a full circle.
  function cord(a,b,r=.029,c=rope) {
    const axis=unit(sub(b,a));
    const u=unit(perpendicular(axis,Math.abs(axis[1])<.94?[0,1,0]:[1,0,0]));
    const v=perpendicular(axis,u);
    const pos=t=>scaled(add(scaled(u,cos(t)),scaled(v,sin(t))),r);
    for(let j=0;j<3;j++){
      const p=pos(j*2*pi/3),q=pos((j+1)*2*pi/3);
      cross(add(a,p),add(a,q),add(b,q),add(b,p),c);
    }
  }
  function lazyLine(a,b,sag,r=.024,c=hemp) {
    const count=detail?5:1;
    let start=a;
    for(let i=1;i<=count;i++){
      const t=i/count,p=mix(a,b,t);
      p[1]-=sag*4*t*(1-t);
      cord(start,p,r,c);
      start=p;
    }
  }
  function coil(center,r,turns,thickness,vertical=false) {
    const at=(u,a)=>{
      const w=r+thickness*1.44*u, ang=u*2*pi;
      const t=w+cos(a)*thickness;
      const p=vertical ? [t*.61*cos(ang),t*1.22*sin(ang),thickness*sin(a)] :
                         [t*cos(ang),thickness*sin(a),t*.87*sin(ang)];
      return add(center,p);
    };
    for(let i=0;i<turns*12;i++)for(let j=0;j<3;j++){
      const a=j*2*pi/3,b=(j+1)*2*pi/3;
      cross(at(i/12,a),at(i/12,b),at((i+1)/12,b),at((i+1)/12,a),hemp);
    }
  }

  // Stations follow the sheer of the deck. Each strake shares its edge with
  // the next, including the outward bulge near the gun ports.
  const hull = [
    [-10.5,.055,3.42],[-9.88,.96,3.22],[-8.90,1.84,2.99],[-7.46,2.52,2.75],
    [-5.6,3.02,2.53],[-3.4,3.23,2.43],[-1.1,3.3,2.4],[1.3,3.3,2.4],
    [3.9,3.23,2.4],[5.9,3.11,2.4],[7.6,2.98,2.43],[9,2.83,2.46],[10.2,2.62,2.5]
  ];
  const stations = detail ? hull : hull.filter((_,i) => i%2===0 || i===3);
  // Width fraction, baseline, amount of sheer, colour above this line.
  const courses = detail ? [
    [.035,-2.05,.15,bark],[.49,-1.41,.19,'#67382e'],[.783,-.61,.33,'#844230'],
    [.87,-.08,.42,'#ab5935'],[.916,.26,.5,bark],[.936,.46,.53,timber],
    [.963,.76,.59,bark],[.979,.92,.61,brass],[.985,1.015,.63,deep],
    [.999,1.33,.7,paint],[1,1.89,.83,deep],[.993,2.02,.86,gold],
    [.987,2.13,.9,bark],[.976,2.31,.94,oak],[.968,2.4,1,timber]
  ] : [[.04,-1.95,.17,bark],[.8,-.45,.35,timber],[.965,.83,.6,brass],
       [.984,1,.65,paint],[1,2,.86,gold],[.968,2.4,1,timber]];
  function strake([z,r,y],j,side) {
    const [w,h,k] = courses[j];
    // Stem and transom rake inwards towards the keel.
    const end = Math.max(0, Math.abs(z)-7);
    return [side*r*w,h+k*(y-2.4),z-Math.sign(z)*end*(2.4-h)*.092];
  }
  // Staggered plank joints, oakum seams and square treenails. The board
  // runs continue through the changes in sheer and narrow at the stem.
  function boards(a,b,c,d,n,row) {
    const palette=['#b68b64','#ac7f55','#ae835b','#9d754f','#af825d','#bc9065','#ac7d55'];
    if(!detail){
      cross(a,b,c,d,palette[1]);
      return;
    }
    const p=(u,t)=>mix(mix(a,b,u/n),mix(d,c,u/n),t);
    for(let j=0;j<n;j++){
      const block=Math.floor((row+(j*3)%4)/3);
      const col=palette[(j*5+block*2)%palette.length];
      const joint=(row+j)%3===0?.012:0;
      cross(p(j,joint),p(j+.945,joint),p(j+.945,1),p(j,1),col);
      cross(p(j+.945,0),p(j+1,0),p(j+1,1),p(j+.945,1),bark);
      if(joint){
        cross(p(j,0),p(j+.945,0),p(j+.945,joint),p(j,joint),tar);
        if(row<3)continue;
        for(const u of [.23,.71]){
          const ctr=p(j+u,.055);
          const q=(x,z)=>add(ctr,[x,.009,z]);
          cross(q(-.019,-.018),q(.019,-.018),q(.019,.018),q(-.019,.018),bark);
        }
      }
    }
  }

  for(let n=1;n<stations.length;n++){
    const a=stations[n-1], b=stations[n];
    const l=courses.length-1;
    for(const d of [-1,1]){
      for(let j=0;j<l;j++){
        const p=strake(a,j,d),q=strake(b,j,d),u=strake(b,j+1,d),v=strake(a,j+1,d);
        const pigment=courses[j][3];
        if(!detail || j<2 || j===7 || j>=10) {
          cross(p,q,u,v,pigment);
          continue;
        }
        const panels=j===9?3:j===2||j===3?2:1;
        for(let k=0;k<panels;k++){
          const s=k/panels,t=(k+1)/panels;
          const tint=tone(pigment,.96+.055*sin(j*127+Math.floor((n+k)/3)*19+k*17));
          cross(mix(p,v,s),mix(q,u,s),mix(q,u,t-.034),mix(p,v,t-.034),tint);
          cross(mix(p,v,t-.034),mix(q,u,t-.034),mix(q,u,t),mix(p,v,t),bark);
        }
      }
      if(detail){
        // The projecting wales catch the sun at grazing angles.
        for(const j of [7,11]){
          const p=strake(a,j,d),q=strake(b,j,d);
          const high=v=>[v[0]+d*.058,v[1]+.075,v[2]];
          const low=v=>[v[0]+d*.058,v[1]-.061,v[2]];
          cross(p,q,high(q),high(p),gold);
          cross(low(p),low(q),high(q),high(p),j===11?oak:bark);
          cross(low(p),low(q),q,p,bark);
          for(let i=0;i<3;i++){
            const peg=mix(high(p),high(q),.15+.335*i);
            peg[1]-=.061;
            const at=r=>add(peg,[d*.014,.025*cos(r),.026*sin(r)]);
            cross(at(0),at(pi*.5),at(pi),at(1.5*pi),brass);
          }
        }
      }
    }
    cross(strake(a,0,-1),strake(a,0,1),strake(b,0,1),strake(b,0,-1),bark);
    boards(strake(a,l,-1),strake(a,l,1),strake(b,l,1),strake(b,l,-1),24,n);
  }
  for(const row of [hull[0],hull[hull.length-1]]){
    for(let j=0;j<courses.length-1;j++){
      cross(strake(row,j,-1),strake(row,j,1),strake(row,j+1,1),strake(row,j+1,-1),courses[j][3]);
    }
  }

  // Stern gallery rises over the cabin. The upper deck remains walkable.
  const aft=stations.filter(a=>a[0]>=5.9);
  if(aft[0][0]!==5.9)aft.unshift(hull[9]);
  const upper = ([z,r],d) => [d*r*.9,4.27,z+(z-5.9)*.068];
  for(let j=1;j<aft.length;j++){
    const a=aft[j-1], b=aft[j];
    for(const d of [-1,1]){
      const wall=(p,t)=>mix(strake(p,courses.length-1,d),upper(p,d),t);
      const bands=detail?[[0,bark],[.11,brass],[.16,paint],[.78,deep],[.88,gold],[.96,bark],[1,bark]]:[[0,paint],[.84,gold],[1,bark]];
      for(let k=1;k<bands.length;k++){
        const [t,c]=bands[k-1],v=bands[k][0];
        cross(wall(a,t),wall(b,t),wall(b,v),wall(a,v),c);
      }
      if(detail) {
        let relief=.034;
        const window=(tx,ty)=>{
          const p=mix(wall(a,ty),wall(b,ty),tx);
          p[0]+=d*relief;
          return p;
        };
        for(const [s,t,u,v,c] of [[.08,.92,.22,.79,bronze],[.13,.87,.26,.75,tar],[.20,.80,.31,.70,'#ffcd71']]){
          cross(window(s,u),window(t,u),window(t,v),window(s,v),c);
          relief+=.017;
        }
        for(const t of [.33,.66])line(window(t,.24),window(t,.8),.035,bark,4);
        line(window(.08,.5),window(.92,.5),.035,bark,4);
      } else {
        const point=(u,v)=>add(mix(wall(a,v),wall(b,v),u),[d*.061,0,0]);
        for(let k=0;k<3;k++){
          const s=.065+k*.301,t=.299+k*.301;
          cross(point(s,.22),point(t,.22),point(t,.69),point(s,.69),'#ffcf70');
        }
      }
    }
    boards(upper(a,-1),upper(a,1),upper(b,1),upper(b,-1),20,j+10);
  }
  function endWall(row) {
    cross(strake(row,courses.length-1,-1),strake(row,courses.length-1,1),upper(row,1),upper(row,-1),deep);
  }
  endWall(hull[9]);endWall(hull[12]);
  const transom = (x,y,off=0)=>[x,y,10.205+(y-2.5)*.165+off];
  const panel=(x0,x1,y0,y1,off,c)=>cross(transom(x0,y0,off),transom(x1,y0,off),transom(x1,y1,off),transom(x0,y1,off),c);
  panel(-2.49,2.49,2.56,2.74,.02,gold);
  panel(-2.43,2.43,4.03,4.22,.02,gold);
  for(let j=-2;j<=2;j++){
    const x=j*.91;
    panel(x-.405,x+.405,2.85,3.89,.025,bronze);
    panel(x-.33,x+.33,2.91,3.8,.037,'#ffcf70');
    if(detail){
      panel(x-.34,x+.34,3.51,3.8,.041,'#ffaf4a');
      panel(x-.038,x+.038,2.9,3.85,.055,bark);
      for(const h of [3.2,3.52])panel(x-.36,x+.36,h-.032,h+.032,.054,bark);
      for(const d of [-1,1]){
        const base=transom(x+d*.4,3.9,.071),peak=transom(x,4.055,.082);
        line(base,peak,.046,gold,5,.035);
        line(base,transom(x+d*.4,2.79,.068),.045,oak,5);
        line(transom(x+d*.405,2.87,.081),transom(x,2.87,.081),.058,bark,4);
      }
      bead(transom(x,3.955,.086),[.077,.066,.081],gold,7,3);
    }
  }
  if(detail){
    slab(0,.16,9.99,.41,3.8,.69,bark);
    line([0,1.42,10.24],[0,-1.86,9.8],.23,timber,5);
    slab(0,2.34,10.32,5.33,.15,.31,bark);
    face(-1.91,1.91,1.43,2.18,10.22,bronze);
    face(-1.78,1.78,1.53,2.08,10.25,deep);
    for(const d of [-1,1]){
      line([0,1.76,10.29],[d*1.53,1.8,10.29],.075,gold,4,.012);
      for(const u of [.55,.96,1.32]){
        line([d*u,1.77,10.29],[d*(u+.21),1.97,10.29],.056,gold,4,.012);
      }
      for(let n=0;n<=2;n++){
        const x=(2.3-.53*n)*d;
        line([x,2.4,10.4],[x*.92,1.44,9.94],.105,brass,5,.052);
      }
    }
    // A cast compass medallion, flanked by mirrored gilded scrolls.
    const medal=(a,r,z)=>[r*sin(a),1.82+r*cos(a),z];
    for(let j=0;j<16;j++){
      const a=j*pi/8,b=a+pi/8;
      line(medal(a,.39,10.45),medal(b,.39,10.45),.035,gold,4);
      const tip=medal(a+pi/16,j%4===0?.504:.31,10.47);
      tri(medal(a,.16,10.44),medal(a+pi/16,.151,10.565),tip,bronze);
      tri(medal(b,.16,10.44),medal(a+pi/16,.151,10.565),tip,gold);
    }
    bead([0,1.83,10.36],[.34,.35,.14],gold,10,5);
    bead([0,1.82,10.48],[.15,.16,.105],paint,9,5);
    for(const d of [-1,1]){
      const scroll=t=>[d*(2.083+(.293-.17*t)*cos(t*2.55*pi)),1.858+(.315-.19*t)*sin(t*2.55*pi),10.21+.056*t];
      for(let i=0;i<11;i++)line(scroll(i/11),scroll((i+1)/11),.063-.0029*i,brass,4);
    }
    // Companionway and stairs up to the helm.
    face(-.67,.67,2.4,4.18,5.86,bark);
    face(-.52,.52,2.44,4.03,5.84,timber);
    for(let i=0;i<6;i++)slab(-.423+i*.169,3.228,5.82,.15,1.52,.038,i%2?oak:spar);
    for(const h of [2.7,3.78])slab(-.275,h,5.776,.49,.082,.055,gun);
    bead([.33,3.22,5.731],[.076,.076,.065],gold);
    for(const d of [-1,1]){
      const x=1.95*d;
      for(let j=0;j<7;j++)slab(x,2.55+j*.264,4.03+j*.294,1.04,.15,.385,j%2?oak:spar);
      for(const q of [-.45,.45])line([x+q,2.38,3.96],[x+q,4.11,5.91],.082,bark,4);
    }
  }

  // Gunwales leave open gaps between the rail stanchions.
  function rail(a,b,posts) {
    const high=p=>[p[0],p[1]+.78,p[2]];
    const lip=p=>[p[0],p[1]+.27,p[2]];
    const cap=p=>[p[0],p[1]+.65,p[2]];
    cross(a,b,lip(b),lip(a),deep);
    cross(cap(a),cap(b),high(b),high(a),brass);
    if(!detail){
      const p=mix(a,b,.1);
      cross(a,p,high(p),high(a),timber);
      return;
    }
    line(high(a),high(b),.077,oak,4);
    for(let i=0;i<posts;i++){
      const p=mix(a,b,i/posts);
      line(p,high(p),.065,timber,5,.054);
      if(a[1]>4){
        line(lip(p),mix(p,high(p),.58),.091,oak,6,.045);
        line(mix(p,high(p),.62),cap(p),.042,spar,6,.09);
        line(mix(p,high(p),.70),mix(p,high(p),.77),.068,brass,6);
      }
    }
  }
  for(const d of [-1,1]){
    for(let i=1;i<stations.length;i++){
      const a=stations[i-1],b=stations[i];
      if(a[0]>=5.9)continue;
      rail(strake(a,courses.length-1,d),strake(b,courses.length-1,d),2);
    }
    for(let i=1;i<aft.length;i++)rail(upper(aft[i-1],d),upper(aft[i],d),2);
    if(detail){
      line([d*3,2.46,5.89],upper(hull[9],d),.119,brass,5);
      line(upper(hull[9],d),[d*2.81,5.05,5.9],.1,timber,5);
    }
  }
  rail(upper(hull[12],-1),upper(hull[12],1),8);

  for(const d of [-1,1]){
    for(const [x,z] of [[3,-5.4],[3.22,-3.1],[3.29,-.8],[3.27,1.5],[3.2,3.8]]){
      const at=(u,v,w)=>[d*(x+u),v,z+w];
      const port=(r,u,c)=>cross(at(u,1.52-r,-r),at(u,1.52-r,r),at(u,1.52+r,r),at(u,1.52+r,-r),c);
      if(detail) port(.5,.037,brass);
      port(.418,.05,tar);
      if(!detail){
        line(at(-.07,1.5,0),at(.69,1.585,0),.222,gun,5,.17);
        continue;
      }
      line(at(-.07,1.5,0),at(.62,1.58,0),.212,gun,12,.172);
      line(at(.54,1.57,0),at(.69,1.585,0),.213,gun,12);
      line(at(.58,1.574,0),at(.621,1.578,0),.218,brass,12);
      line(at(.68,1.585,0),at(.699,1.587,0),.133,'#151617',12);
      // Raised gunport lids.
      cross(at(.04,1.963,-.474),at(.04,1.963,.474),at(.72,2.281,.474),at(.72,2.281,-.474),bark);
      line(at(.72,2.28,-.474),at(.72,2.28,.474),.039,brass,4);
      for(const side of [-1,1]){
        const w=.31*side;
        line(at(.04,1.966,w),at(.72,2.282,w),.033,gun,4);
        cord(at(.675,2.28,w),at(-.094,2.67,w),.019);
      }
    }
    if(detail) {
      // Port lanterns, with thin metal bars over glowing glass.
      const x=d*2.34;
      for(const [z,base] of [[10.43,5.08],[5.96,5.08]]){
        const lx=z>8?x:2.78*d;
        const at=h=>[lx,h+base,z];
        line(at(-.73),at(.27),.078,bark,5);
        line(at(.25),at(.34),.142,bronze,6,.261);
        line(at(.34),at(.84),.21,'#ffdf89',6,.26);
        line(at(.84),at(1.04),.324,bronze,6,.058);
        for(let j=0;j<6;j++){
          const c=Math.cos(j*pi/3),s=Math.sin(j*pi/3);
          line([lx+.21*c,base+.34,z+.21*s],[lx+.26*c,base+.84,z+.26*s],.021,tar,3);
        }
      }
      // Flukes on the bow.
      const top=[d*2.82,3.15,-7.12],foot=[d*2.79,1.14,-7.54];
      line(top,foot,.095,gun,6);
      line([d*2.85,2.81,-7.8],[d*2.85,2.62,-6.56],.089,brass,4);
      for(const q of [-1,1]){
        const knee=[d*2.79,1.35,-7.54+.54*q];
        line(foot,knee,.107,gun,4);
        tri([d*2.79,1.38,knee[2]-.22], [d*2.79,1.38,knee[2]+.22],[d*2.8,1.74,knee[2]+.16*q],gun);
      }
      cord(top,[d*2.3,3.48,-7.49],.054);
    }
  }

  // Bowsprit, dolphin striker and carved prow.
  const stem=[0,4,-9.4], tip=[0,6.51,-15.5];
  line([0,3.16,-7.66],tip,.232,spar,detail?8:4,.076);
  cord([0,1,-9.72],tip,.043);
  if(detail){
    line([0,.18,-9.83],[0,4.48,-10.68],.138,brass,6,.214);
    line([0,3.35,-10.54],[0,4.14,-11.62],.23,gold,6,.09);
    bead([0,4.22,-11.5],[.21,.34,.36],gold,6,4);
    for(const d of [-1,1]){
      cord([d*2.42,3,-7.53],tip,.034);
      const root=[d*.15,3.9,-11.22];
      for(const f of [0,1,2]){
        const base=[d*(.31+.09*f),3.24+.26*f,-10.54];
        const end=[d*(.48+.13*f),3.96+.4*f,-9.68];
        tri(root,base,end,f===1?bronze:gold);
      }
    }
    for(let j=0;j<6;j++){
      const u=.15*j;
      line(mix(stem,tip,u),mix(stem,tip,u+.028),.221-u*.127,bark,6);
    }
    // Turned timber and brass fittings share a profile lathe. Every profile
    // row gives the station, radius, finish colour and material of the span.
    function turned(origin,axis,u,v,profile,sides) {
      const radial=a=>add(scaled(u,cos(a)),scaled(v,sin(a)));
      const ring=(k,a)=>add(origin,add(scaled(axis,profile[k][0]),scaled(radial(a),profile[k][1])));
      for(let j=1;j<profile.length;j++){
        const [t,r,color,mat]=profile[j-1], [end,tip]=profile[j];
        finish=mat;
        const normal=a=>unit(sub(scaled(radial(a),end-t),scaled(axis,tip-r)));
        for(let k=0;k<sides;k++){
          const a=k*pi*2/sides,b=(k+1)*pi*2/sides;
          const na=normal(a),nb=normal(b);
          cross(ring(j-1,a),ring(j-1,b),ring(j,b),ring(j,a),color,[na,nb,nb,na]);
        }
      }
      finish='wood';
    }
    const axle=[0,5.29,7.54],X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
    slab(0,4.794,7.233,.218,1.073,.268,bark);
    // Rounding the felloe at the edges gives it a little worn highlight.
    turned(axle,Z,X,Y,[
      [-.052,.563,bark,'wheel'],[-.07,.586,timber,'wheel'],[-.07,.675,oak,'wheel'],
      [-.049,.693,timber,'wheel'],[.049,.693,oak,'wheel'],[.07,.675,timber,'wheel'],
      [.07,.666,bronze,'wheelBrass'],[.071,.656,timber,'wheel'],[.071,.604,bronze,'wheelBrass'],
      [.07,.595,timber,'wheel'],[.07,.586,spar,'wheel'],[.052,.563,bark,'wheel'],[-.052,.563]
    ],60);
    // Turned spokes extend into palm-sized handles with cast ferrules.
    for(let j=0;j<10;j++){
      const a=j*pi/5,axis=[cos(a),sin(a),0],tangent=[-sin(a),cos(a),0];
      turned(axle,axis,tangent,Z,[
        [.134,.041,timber,'wheel'],[.204,.038,bronze,'wheelBrass'],[.226,.043,oak,'wheel'],
        [.262,.044,spar,'wheel'],[.302,.033,spar,'wheel'],[.496,.028,timber,'wheel'],
        [.533,.042,bronze,'wheelBrass'],[.567,.046,timber,'wheel'],[.686,.047,gold,'wheelBrass'],
        [.708,.047,bronze,'wheelBrass'],[.732,.036,timber,'wheel'],[.763,.033,oak,'wheel'],
        [.799,.043,spar,'wheel'],[.865,.047,timber,'wheel'],[.885,.043,gold,'wheelBrass'],
        [.899,.036,bronze,'wheelBrass'],[.908,.004]
      ],8);
      finish='wheelBrass';
      bead(add(axle,add(scaled(axis,.63),[0,0,.072])),[.017,.017,.009],gold,6,3);
      if(j===2){
        // Leather marker on the king spoke for finding amidships at a glance.
        finish='wheel';
        for(let i=0;i<3;i++){
          const p=add(axle,scaled(axis,.805+.017*i));
          line(p,add(p,scaled(axis,.015)),.049,'#592c21',8);
        }
      }
    }
    finish='wood';
    turned(axle,Z,X,Y,[
      [-.31,.081,bark,'wood'],[-.126,.111,bronze,'brass'],[-.087,.166,timber,'wood'],
      [.076,.166,gold,'brass'],[.091,.166,bronze,'brass'],[.109,.135,deep,'wood'],
      [.109,.093,gold,'brass'],[.144,.076,bronze,'brass'],[.146,.004]
    ],25);
    for(let j=0;j<8;j++){
      const a=j*pi/4;
      bead([sin(a)*.114,5.29+cos(a)*.114,7.65],[.013,.013,.009],gold,6,3);
    }
    // Belaying pins, paired coils, a chart box, compass binnacle and capstan.
    for(const d of [-1,1]){
      slab(d*2.64,2.99,-2.31,.285,.11,1.936,oak);
      for(let j=0;j<6;j++){
        const pos=[d*2.649,2.78,-3.06+.311*j];
        line(pos,add(pos,[0,.411,0]),.041,timber,5,.057);
      }
      for(const j of [-1,1])line([d*2.65,2.4,-2.3+.747*j],[d*2.65,3,-2.3+.747*j],.073,bark,5);
      coil([d*2.43,2.49,-1.34],.146,3,.031);
      coil([d*.976,4.337,8.99],.088,3,.027);
    }
    // Ship's bell hung in an oak frame in front of the wheel.
    for(const d of [-1,1])slab(d*.288,4.82,6.13,.079,1.131,.089,timber);
    slab(0,5.389,6.13,.723,.087,.11,spar);
    const bell=h=>[0,h,6.13];
    line(bell(5.34),bell(5.052),.105,brass,10,.148);
    line(bell(5.052),bell(4.961),.145,gold,10,.238);
    bead(bell(4.943),[.078,.11,.078],bronze,6,4);
    cord(bell(4.88),[.11,4.652,6.175],.023,hemp);
    // A gimballed compass bowl with a graduated card and brass bezel.
    const compass=[1.192,5.245,7.12];
    turned(compass,Y,X,Z,[
      [-.976,.24,bronze,'brass'],[-.872,.218,timber,'wood'],[-.331,.169,bronze,'brass'],
      [-.301,.186,bronze,'brass'],[-.244,.23,gold,'brass'],[-.193,.256,bronze,'brass'],
      [-.114,.258,bronze,'brass'],[-.088,.239,timber,'wood'],[-.076,.236,gold,'brass'],
      [-.051,.254,bronze,'brass'],[.004,.254,gold,'brass'],[.022,.241,bronze,'brass'],
      [.022,.209,bronze,'brass'],[-.014,.201]
    ],30);
    const chart=(a,r,h=-.012)=>[compass[0]+sin(a)*r,compass[1]+h,compass[2]-cos(a)*r];
    finish='cloth';
    for(let i=0;i<40;i++){
      const a=i*pi/20,b=(i+1)*pi/20;
      tri(chart(0,0),chart(a,.209),chart(b,.209),'#e3d7b4');
      const w=i%5?.017:.035;
      tri(chart(a-w,.2,-.01),chart(a+w,.2,-.01),chart(a,i%5?.182:.147,-.01),deep);
    }
    for(let i=0;i<8;i++){
      const a=i*pi/4;
      tri(chart(a,.142,-.007),chart(a-pi/2,.021,-.007),chart(a,.016,-.007),deep);
    }
    finish='needle';
    for(const d of [-1,1]){
      const a=d<0?pi:0;
      tri(chart(a,.179,0),chart(a-pi/2,.029,0),chart(a+pi/2,.029,0),d<0?gun:'#c32c25');
    }
    finish='wood';
    bead(compass,[.024,.013,.024],gold,9,4);
    // Forecastle windlass, with bars set through the spindle.
    const drum=h=>[0,h,-7.17];
    for(const [h,r,c,t] of [[2.64,.465,bark,.353],[2.79,.366,spar,.311],
        [2.91,.297,hemp,.272],[3.04,.279,hemp,.284],[3.18,.291,spar,.421],[3.28,.416,brass,.399]]){
      line(drum(h),drum(h+.143),r,c,10,t);
    }
    for(let i=0;i<3;i++){
      const a=i*pi/3,dx=sin(a)*1.135,dz=cos(a)*1.135;
      line([dx,3.275,-7.17+dz],[-dx,3.275,-7.17-dz],.051,timber,5);
    }
    // Grated hatch and strapped cargo boxes.
    slab(0,2.474,-2.04,2.22,.17,2.64,bark);
    slab(0,2.55,-2.04,1.979,.026,2.39,tar);
    for(let j=0;j<12;j++){
      slab(-.945+.172*j,2.595,-2.04,.083,.058,2.54,oak);
      slab(0,2.585,-3.208+j*.212,2.18,.061,.077,spar);
    }
    function crate(x,y,z,w,h,d) {
      slab(x,y+h*.49,z,w,h,d,timber);
      for(const s of [-1,1]){
        const x0=x+s*w*.43;
        for(const r of [-1,1])slab(x0,y+h*.5,z+r*d*.45,.096,h+.016,.108,oak);
        slab(x0,y+h,z,.104,.077,d+.039,spar);
        const q=x+s*w*.26;
        cord([q,y+h+.051,z-d*.52],[q,y+h+.051,z+d*.52],.024,hemp);
        for(const t of [-1,1])cord([q,y+h+.051,z+t*d*.52],[q,y,z+t*d*.52],.024,hemp);
      }
    }
    crate(-1.76,2.419,2.785,1.071,.75,.742);
    crate(1.823,2.409,2.405,.789,.661,.808);
    crate(-1.57,4.291,8.535,.937,.549,.641);
    // Oak staves on a curved profile with two tightly fitted iron hoops.
    function barrel(x,y,z) {
      const rings=[[0,.326],[.187,.373],[.444,.409],[.736,.37],[.91,.324]];
      const stave=(i,j)=>{
        const [h,r]=rings[j];
        return [x+r*cos(i*pi/7),y+h,z+r*sin(i*pi/7)];
      };
      for(let i=0;i<14;i++){
        const c=[oak,spar,timber,spar][i%4];
        for(let j=0;j<4;j++)cross(stave(i,j),stave(i+1,j),stave(i+1,j+1),stave(i,j+1),c);
        tri([x,y+.91,z],stave(i,4),stave(i+1,4),spar);
      }
      for(const h of [.177,.659]){
        const r=h<.4?.385:.399;
        line([x,y+h,z],[x,y+h+.067,z],r,gun,14,r+(h<.4?.012:-.012));
      }
      line([x+.155,y+.896,z],[x+.155,y+.929,z],.048,bark,6);
    }
    barrel(-1.57,2.45,-4.93);
    barrel(1.67,2.49,-5.17);
    barrel(-1.5,4.27,9.41);
    barrel(1.58,4.27,9.25);
    barrel(1.736,4.27,8.39);
  }

  // A sewn compass rose. Map the facets onto the curved cloth from the
  // same sail coordinates as the gores, keeping the print off the rigging.
  function rose(point,ratio,small) {
    const radius=small?.295:.44;
    const at=(a,r,layer=0)=>{
      const p=point(Math.sin(a)*r*radius*ratio,.48-Math.cos(a)*r*radius);
      p[2]+=(detail?.078:.19)+.019*layer;
      return p;
    };
    const petals=detail?8:4;
    if(detail){
      for(let k=0;k<32;k++){
        const a=k*pi/16,b=a+pi/16;
        for(const [r,t,col] of [[.51,.69,mark],[.695,.738,bronze]]){
          cross(at(a,r),at(a,t),at(b,t),at(b,r),col);
        }
        if(k%4===2){
          tri(at(a-.069,.70),at(a,.851),at(a+.069,.70),mark);
        }
      }
    }
    for(let j=0;j<petals;j++){
      const a=j*2*pi/petals;
      const r=j%2===0||!detail?1:.664;
      const edge=pi/petals;
      const left=at(a-edge,.27,1),right=at(a+edge,.27,1),p=at(a,r,1);
      if(!detail){
        tri(at(a,0,1),left,p,mark);
        tri(at(a,0,1),p,right,mark);
        continue;
      }
      // Several radial slices keep the long tips tight against the billow.
      for(let k=0;k<5;k++){
        const u=k/5,v=(k+1)/5;
        const pt=(side,t)=>at(a+side*edge*(1-t),.27+(r-.27)*t,1);
        for(const side of [-1,1]){
          const c=side===1?mark:grade>=2||kind==='Treasure'?gold:bronze;
          if(k===4)tri(pt(side,u),pt(0,u),p,c);
          else cross(pt(side,u),pt(0,u),pt(0,v),pt(side,v),c);
          if(k===0)tri(at(a,0,1),pt(side,0),pt(0,0),c);
        }
      }
      tri(at(a,0,2),at(a,.169,2),at(a+edge*2,.169,2),mark);
      tri(at(a,0,3),at(a,.097,3),at(a+edge*2,.097,3),gold);
    }
  }

  // A square sail is hauled up to its yard by the clews, then lashed there
  // with gaskets. At reduced speed only the high canvas catches the wind.
  function square(z,top,bottom,halfTop,halfFoot,emblem,lowerYard) {
    const upper=!!lowerYard, backed=sailState<0;
    const deployed=backed ? (upper&&z<0?.78:0) :
      upper ? (sailState===0?0:sailState===1?.8:1) :
      sailState>=3?1:sailState===2?.63:0;
    const sweep=upper?.097:.121,sign=backed?-1:1;
    const height=(top-bottom)*deployed;
    const yard=u=>[u*halfTop,top+.31-.147*u*u-.081*u,
                  z+(halfTop*u*sweep-.25)*sign];
    const edge=(d)=>upper?lowerYard(d*.985):[d*(z>0?3.25:3.1),2.81,z+1.68];
    for(const d of [-1,1]){
      const axis=yard(d*1.108);
      line(yard(0),axis,upper?.133:.173,spar,detail?8:4,.079);
      cord(yard(d*1.063),[0,top+(upper?2.4:3.04),z],.029);
      if(!detail)continue;
      line(yard(d*1.047),yard(d*1.115),.094,brass,6);
      const target=[d*(upper?1.8:2.4),z>0?4.96:3.099,z+(z>0?8.63:8.8)];
      // Braces, footropes and two block purchases at the yardarms.
      lazyLine(axis,target,upper?.36:.58,.022);
      lazyLine(yard(.136*d),yard(.966*d),.784,.02,rope);
      const blockPos=mix(axis,target,.068);
      bead(blockPos,[.097,.149,.12],timber,6,4);
      line(mix(axis,target,.025),mix(axis,target,.066),.046,tar,4);
      cord(add(blockPos,[d*.069,0,0]),add(target,[d*.12,0,0]),.016,hemp);
      for(let i=0;i<5;i++){
        const v=d*(.09+.209*i);
        line(yard(v),yard(v+d*.021),.198-.076*i/4,rope,6);
      }
    }
    if(!deployed){
      const folds=detail?40:11;
      for(let i=0;i<folds;i++){
        const u=i*2/folds-1,v=(i+1)*2/folds-1;
        const bundle=(x,angle)=>{
          const w=(.84+.12*cos(x*11*pi+.55))*(1-.43*x*x);
          const p=yard(x);
          p[1]+=-.219-.16*w+cos(angle)*.377*w;
          p[2]+=.314*sin(angle)*w;
          return p;
        };
        finish='cloth';
        for(let j=0;j<6;j++){
          const a=j*pi/3,b=(j+1)*pi/3;
          cross(bundle(u,a),bundle(u,b),bundle(v,b),bundle(v,a),j<3?seam:sail);
          if(i===0)tri(bundle(u,b),bundle(u,a),add(yard(u),[0,-.29,0]),seam);
          if(i===folds-1)tri(bundle(v,b),bundle(v,a),add(yard(v),[0,-.29,0]),seam);
        }
        finish='wood';
      }
      if(detail){
        for(let i=-5;i<=5;i++){
          const p=yard((i+.5)*2/11);
          const foot=add(p,[0,-.69+.244*(i/5)**2,0]);
          for(const d of [-1,1]){
            const corner=add(p,[0,-.292,d*(.261-.095*(i/5)**2)]);
            cord(add(p,[0,.16,0]),corner,.034,hemp);
            cord(foot,corner,.034,hemp);
          }
        }
        for(const d of [-1,1])lazyLine(yard(d*.899),edge(d),.37);
      }
      return yard;
    }

    // Membrane pressure, wind twist, radial creases at both clews and
    // small scallops where individual gores are bent onto the yard.
    const U=detail?(upper?28:36):9,V=detail?(upper?12:16):5;
    const air=(upper?1.032:1.46)*(.49+.51*deployed);
    function point(u,t) {
      const arch=1-u*u, flapping=t*t, stress=Math.pow(u,4);
      const x=u*(halfTop+(halfFoot-halfTop)*t)-u*.145*sin(pi*t)+.092*arch*t;
      const wave=sin(pi*t),loose=.059*sin(14.5*u+1.67*t+.59)*flapping;
      const y=top+.151-height*t+(.598*t-.147*(1-arch))-.568*t*u*u-.081*u
              +loose-.053*(1-t)**3*sin(4*pi*u)**2;
      const clew=.098*stress*(sin(20*(1-t)/(1.4-Math.abs(u))+.78)*wave);
      const crinkle=.06*sin(23*u+.72*t)*wave*(.26+.74*t);
      const fill=air*wave*(.53+.46*arch)+.32*t+.11*t*arch;
      const curl=.145*sin(3.65*pi*u+.33)*flapping+.046*sin(29*u)*flapping;
      return [x,y,z+sign*(-.25+x*sweep-fill+clew+crinkle+curl)];
    }
    function normal(u,t){
      const du=sub(point(u+.002,t),point(u-.002,t));
      const dt=sub(point(u,t+.002),point(u,t-.002));
      return unit(perpendicular(dt,du));
    }
    finish='cloth';
    const nodes=Array.from({length:V+1},(_,j)=>Array.from({length:U+1},(_,i)=>{
      const s=i*2/U-1,t=j/V;
      return {p:point(s,t),n:normal(s,t)};
    }));
    for(let j=0;j<V;j++){
      for(let i=0;i<U;i++){
        const edge=i===0||i===U-1;
        const hem=j===V-1;
        const base=edge&&grade===3?paint:hem&&grade>=2?bronze:
          (edge||hem||j===0)&&detail?seam:sail;
        const factor=.986+.029*sin(Math.floor(i/2)*32.67)+.011*cos(.79*i-1.2*j);
        const col=tone(base,factor);
        const a=nodes[j][i],b=nodes[j][i+1],c=nodes[j+1][i+1],d=nodes[j+1][i];
        cross(a.p,b.p,c.p,d.p,col,[a.n,b.n,c.n,d.n]);
      }
    }
    if(detail){
      const stitch=(i,j,off)=>add(mix(nodes[j][i].p,nodes[j][i+1].p,off),[0,0,.012]);
      const thread=tone(seam,.928);
      for(let i=2;i<U-1;i+=2)for(let j=0;j<V;j++){
        const n=nodes[j][i].n,h=nodes[j+1][i].n;
        cross(stitch(i,j,0),stitch(i,j,.033),stitch(i,j+1,.033),stitch(i,j+1,0),thread,[n,n,h,h]);
      }
      for(const d of [-1,1]){
        // Doubled canvas beside the cringles.
        const offset=(s,t)=>add(point(d*s,t),[0,0,.045]);
        tri(offset(1,.798),offset(1,1),offset(.832,1),tone(seam,.86));
      }
    }
    if(emblem)rose(point,height/((halfTop+halfFoot)*.5),upper);
    for(let i=0;i<U;i++){
      const trim=(s,t)=>add(mix(nodes[V-1][s].p,nodes[V][s].p,t),[0,0,detail?.035:.105]);
      const a=nodes[V][i].n,b=nodes[V][i+1].n;
      cross(trim(i,.53),trim(i+1,.53),trim(i+1,.72),trim(i,.72),mark,[a,b,b,a]);
    }
    finish='wood';
    for(const d of [-1,1]){
      const clew=point(d,1);
      cord(clew,edge(d),.037);
      if(!detail)continue;
      bead(clew,[.109,.151,.132],bark,6,4);
      lazyLine(clew,yard(d*.79),.37,.021);
      for(let j=0;j<V;j++)cord(point(d,j/V),point(d,(j+1)/V),.028,hemp);
    }
    if(detail){
      for(let i=1;i<U;i+=2){
        // Short reef points tied through a reinforced band.
        const q=add(nodes[Math.floor(V*.32)][i].p,[0,0,.018]);
        const r=add(q,[.063*sin(i),-.31+.07*cos(i),.078]);
        cord(q,r,.014,hemp);
      }
    }
    return yard;
  }

  function pennant(z,h,w,c) {
    // Reinforced hoist and a split fly with a second ripple travelling
    // down each tip. Smooth normals carry the highlights across the folds.
    function point(t,v){
      const tail=Math.max(0,t-.44);
      const reach=t*(1+tail*(Math.abs(2*v-1)*.738-.469-.112*v));
      return [reach*w,h-.126-v*w*.265+.171*sin(reach*pi*1.47)
                +.092*reach*sin(9*reach+3.4*v)-.074*reach*reach,
              z+.023+.33*sin(reach*pi*3.31+v*reach*.59)+reach*.895+.08*reach*sin(9*v+4*reach)];
    }
    const n=detail?20:6,V=detail?6:2;
    finish='flag';
    const normal=(t,v)=>unit(perpendicular(sub(point(t,v+.002),point(t,v-.002)),
                                           sub(point(t+.002,v),point(t-.002,v))));
    for(let i=0;i<n;i++){
      const u=i/n,t=(i+1)/n;
      for(let j=0;j<V;j++){
        const s=j/V,b=(j+1)/V;
        cross(point(u,s),point(t,s),point(t,b),point(u,b),detail&&i===0?seam:c,
          [normal(u,s),normal(t,s),normal(t,b),normal(u,b)]);
      }
    }
    finish='wood';
  }
  function mast(z,h,nest,main) {
    line([0,2.4,z],[0,h,z],main?.297:.24,timber,detail?9:5,.091);
    if(detail){
      for(const y of [2.74,3.29,5.35,nest-.74,nest+.65,h-2,h-.21]){
        const r=(main?.316:.27)-(y-2.4)/(h-2.4)*(main?.20:.145);
        line([0,y,z],[0,y+.145,z],r,brass,8);
      }
      bead([0,h+.12,z],[.18,.205,.18],gold,6,4);
      line([0,nest-.445,z],[0,nest,z],.365,bark,10,1.031);
      line([0,nest,z],[0,nest+.117,z],1.075,brass,10);
      line([0,nest+.117,z],[0,nest+.659,z],.953,paint,10,1.04);
      line([0,nest+.659,z],[0,nest+.76,z],1.076,brass,10);
      for(let j=0;j<10;j++){
        const a=j*pi/5;
        const p=(r,t)=>[r*sin(a),nest+t,z+r*cos(a)];
        line(p(.3,-.82),p(.998,.042),.051,timber,4,.074);
        line(p(.971,.115),p(1.047,.656),.037,oak,4);
      }
    }
    for(const d of [-1,1]){
      const anchor=t=>[d*(main?3.27:3.09),2.81,z+.26+t*2.82];
      const top=t=>[d*.51,nest-.2,z+.45*(t-.35)];
      if(!detail){
        cord(anchor(0),top(0),.039);
        cord(anchor(1),top(1),.048);
        if(main)cord([d*2.22,4.97,10.38],[0,h-1.03,z],.042);
        continue;
      }
      slab(d*(main?3.17:2.995),2.46,z+1.65,.47,.148,3.11,bark);
      for(let i=0;i<4;i++){
        const t=i/3;
        const p=anchor(t),q=mix(p,top(t),.064);
        cord(q,top(t),.047);
        // Pairs of deadeyes are seized with three alternating lanyards.
        const lower=add(p,[d*.047,-.163,0]);
        line([p[0],1.8,p[2]],lower,.052,gun,5);
        line(add(lower,[-.055,0,0]),add(lower,[.055,0,0]),.145,bark,8);
        line(add(q,[-.058,0,0]),add(q,[.058,0,0]),.127,timber,8);
        for(let u=-1;u<=1;u++){
          const lowerTie=add(lower,[d*.063,.051,u*.076]);
          const upperTie=add(q,[d*.049,-.055,u*.069]);
          cord(lowerTie,upperTie,.024,hemp);
          if(u<1)cord(upperTie,add(lowerTie,[0,0,.077]),.02,hemp);
        }
        cord(mix(q,top(t),.013),mix(q,top(t),.031),.076,hemp);
      }
      const rungs=main?23:18;
      for(let j=2;j<rungs;j++){
        const u=j/rungs;
        cord(mix(anchor(0),top(0),u),mix(anchor(1),top(1),u),.021);
      }
      const topmast=[0,h-1.12,z],platform=[d*.91,nest+.634,z+.09];
      cord(platform,topmast,.033);
      cord([d*.76,nest+.634,z+.589],topmast,.027);
      for(let j=1;j<8;j++){
        const u=j/9;
        cord(mix(platform,topmast,u),mix([d*.76,nest+.634,z+.589],topmast,u),.016);
      }
      if(main) {
        cord([d*2.22,4.97,10.38],[0,h-1.03,z],.049);
        cord([d*2.52,4.45,8.18],[0,nest+.41,z],.029);
      }
      const base=[d*1.19,2.61,z+.61];
      lazyLine([d*.7,nest+.4,z],base,.22,.026);
      line(add(base,[0,-.23,0]),add(base,[0,.35,0]),.103,oak,6);
      line(add(base,[-.23,.178,0]),add(base,[.23,.178,0]),.058,bronze,5);
      coil(add(base,[0,.058,.088]),.086,2,.024,true);
    }
    pennant(z,h,main?4.32:2.87,main?flag:paint);
  }
  mast(1.4,21.5,13.02,true);
  mast(-5.34,17.67,11.04,false);
  const mainYard=square(1.4,12.89,5.84,6.15,6.88,true,null);
  square(1.4,18.35,13.82,4.31,5.43,detail&&grade>=2,mainYard);
  const foreYard=square(-5.34,10.83,5.05,5.26,5.87,false,null);
  square(-5.34,15.62,11.79,3.25,4.34,false,foreYard);
  const head=[0,16.77,-5.34],innerFoot=[0,4.19,-9.85],innerHead=[0,13.89,-5.34];
  cord(tip,head,.044);
  cord(head,[0,20.19,1.4],.052);
  if(detail){
    cord([0,11.16,-5.34],[0,13.84,1.4],.041);
    cord(innerFoot,innerHead,.044);
  }
  // Forward staysails curve between the headstay and the sheet. The inner
  // one is struck first, leaving a single light jib at reduced speed.
  function jib(a,b,c,fullness) {
    const k=detail?14:5;
    function point(i,j){
      const u=i/k,v=j/k;
      const p=a.map((x,l)=>x*(1-u-v)+b[l]*u+c[l]*v);
      p[0]-=fullness*sin(u*pi)*sin(v*pi)*1.3+.055*sin(6*pi*u)*sin(pi*v);
      p[1]+=.33*sin(u*pi)*(1-v);
      return p;
    }
    const normal=(u,v)=>unit(perpendicular(sub(point(u+.01,v),point(u-.01,v)),
                                            sub(point(u,v+.01),point(u,v-.01))));
    finish='cloth';
    for(let j=0;j<k;j++){
      for(let i=0;i<k-j;i++){
        const c0=j===0&&detail||i===0||i+j===k-1?seam:sail;
        const a=normal(i,j),b=normal(i+1,j),c=normal(i,j+1);
        tri(point(i,j),point(i+1,j),point(i,j+1),c0,[a,b,c]);
        if(i+j<k-1)tri(point(i+1,j),point(i+1,j+1),point(i,j+1),c0,[b,normal(i+1,j+1),c]);
      }
    }
    finish='wood';
    if(detail)for(let j=0;j<k;j++){
      cord(point(j,0),point(j+1,0),.026,hemp);
      cord(point(j,k-j),point(j+1,k-j-1),.022,hemp);
    }
  }
  if(sailState>0){
    jib(mix(tip,head,.035),[-1.19,5.72,-7.38],mix(tip,head,.917),sailState===1?.88:1.24);
    cord([-1.19,5.72,-7.38],[-2.49,3.42,-6.42]);
    if(sailState>1){
      jib(mix(innerFoot,innerHead,.043),[1.17,4.21,-6],mix(innerFoot,innerHead,.85),-.88);
      cord([1.17,4.21,-6],[2.91,3.28,-5.6]);
    }
  } else {
    const p=mix(stem,tip,.124),q=mix(tip,head,.026);
    finish='cloth';
    line(add(p,[0,.157,0]),q,.255,seam,8,.134);
    finish='wood';
    for(let j=0;j<=4;j++)line(mix(p,q,j*.19),mix(p,q,j*.19+.02),.36-j*.046,hemp,6);
  }
  m.material='';
}
