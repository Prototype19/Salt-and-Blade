"use strict";

/**
 * A boarding encounter, viewed from the player's eyes. Coordinates are in a
 * 720-unit-high frame with the centreline at x=0. Only the simulation owns
 * combat timing. The renderer never advances the duel or samples random state.
 */
function drawDuel(ctx, w, h, s, clock) {
  const d = s.duel;
  if (!d || !(w > 0 && h > 0)) return;
  let c = ctx;
  const {sin,cos,PI} = Math;
  const tau = PI * 2;
  const clamp = (f,a=0,b=1) => Math.min(b,Math.max(a,f));
  const mix = (a,b,f) => a + (b-a)*f;
  const ink = "#100f0fa6", sun = "#fff0cc", gold = "#d2ac68", bronze = "#815537";
  const t = clock;
  // Navigation time is suspended in combat. Keep the weather at boarding
  // conditions while the waves and showers use the live animation clock.
  const storm=typeof Isles!=="undefined" && Isles.weather && Number.isFinite(s.time)
    ? Isles.weather(s.time).storm : 0;
  const flash=storm*clamp((cos(t*.87)-.976)*40)*(.38+.62*sqPulse(t));
  function sqPulse(time){return cos(time*15)**4;}
  const half = 360 * w / h;
  const edge = Math.max(half * 1.3 + 90, 840);
  const paths = drawDuel.paths || (drawDuel.paths = new Map());
  const path = (str,fill,stroke,width=2.8) => {
    let p=paths.get(str);
    if (!p) { p=new Path2D(str); paths.set(str,p); }
    if (fill) { c.fillStyle=fill; c.fill(p); }
    if (stroke) { c.lineWidth=width*.34; c.strokeStyle=stroke; c.stroke(p); }
  };
  function paint(fill,stroke,width=2.8) {
    if (fill) { c.fillStyle=fill; c.fill(); }
    if (stroke) { c.lineWidth=width*.34; c.strokeStyle=stroke; c.stroke(); }
  }
  function poly(points,fill,stroke,width) {
    c.beginPath(); c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    if (fill)c.closePath();
    paint(fill,stroke,width);
  }
  function line(x,y,u,v,color,width=2) {
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function oval(x,y,rx,ry,fill,stroke,width,rot=0) {
    c.beginPath();c.ellipse(x,y,rx,ry,rot,0,tau);paint(fill,stroke,width);
  }
  function rect(x,y,dx,dy,fill) {
    c.fillStyle=fill;c.fillRect(x,y,dx,dy);
  }
  function grad(x,y,u,v,...stops) {
    const g=c.createLinearGradient(x,y,u,v);
    stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));return g;
  }
  function glow(x,y,r,color,end) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,end);oval(x,y,r,r,g);
  }
  function at(x,y,a=0,sx=1,sy=sx) {
    c.save();c.translate(x,y);if(a)c.rotate(a);c.scale(sx,sy);
  }
  const back=()=>c.restore();
  const bob=(sin(t*1.24)*4.8+sin(t*2.16)*1.8)*(1+storm);
  const roll=(.012*sin(t*1.28)+.007*cos(t*1.93))*(1+storm*1.64);
  const hit=clamp(d.hit),hurt=clamp(d.hurt),swing=clamp(d.swing);
  const sway=sin(t*2.8);
  const side=clamp(d.side,-1,1);
  const near=clamp((8-d.range)/6.6);
  const shudder=sin(t*86)*hurt*8;
  const reaction=d.phase==="strike" ? 1 : d.phase==="tell" ? .5 : 0;


  const {nx,material}=duelSurfaces;
  const noise=(x,y)=>nx(x,y)*.65+nx(2*x,2*y)*.35;
  function soft(x,y,rx,ry,color,end,mid) {
    at(x,y,0,rx,ry);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);if(mid)g.addColorStop(.52,mid);g.addColorStop(1,end);
    rect(-1,-1,2,2,g);back();
  }
  function clip(str) {
    let p=paths.get(str);
    if(!p){p=new Path2D(str);paths.set(str,p);}
    c.save();c.clip(p);
  }
  function sky(){
    at(-side*23,276+bob*.44,-roll);
    rect(-edge,-430,edge*2,442,grad(0,-300,0,7,"#24475a","#879491","#e8c192"));
    const air=material("sky");
    if(air)c.drawImage(air,-1035,-395,2070,395);
    else {soft(267,-87,203,164,"#ffe4bb","#eb9b5700");oval(267,-87,25,25,"#fff2d5");}
    if(storm>.005){
      c.save();c.globalAlpha=storm;
      const overcast=material("squall");
      if(overcast)c.drawImage(overcast,-1035+sin(t*.19)*21,-395,2070,395);
      else rect(-edge,-427,edge*2,427,grad(0,-330,0,0,"#131c24","#67747a"));
      if(flash>.005){
        c.globalAlpha=flash*.72;
        soft(-202,-167,328,240,"#e6f6ff","#a1d9fc00");
      }
      back();
    }
    // Distant headlands soften into the salt haze on the eastern horizon.
    for(let i=0;i<3;i++){
      const pts=[];
      for(let j=0;j<=200;j++) {
        const x=300+j*2.9+i*37;
        const y=(noise(j/39,630+i*5)+nx(j/8,i+5)*.105-.2)*110
          +Math.max(0,80-Math.abs(j-88)*1.97);
        pts.push(x,-y*clamp(j*.022)*(1-i*.18));
      }
      pts.push(936,4,302,4);
      poly(pts,["#70696676","#5556558a","#444f53af"][i]);
    }
    soft(321,-7,265,42,"#ffc77b6b","#e6bb7200");
    for(let i=0;i<5;i++) {
      const x=-208+sin(t*.042+i*15)*117+i*87;
      const y=-116-sin(i*41)*20+sin(t*1.42+i)*4;
      at(x,y,.1*sin(i+t),.41+.22*cos(i));
      const wing=4+8*sin(t*3+i*2);
      poly([-18,-wing,-6,-5,0,0,6,-5,18,-wing,7,-1,0,3,-8,-1],"#384049");
      back();
    }
    rect(-edge,0,edge*2,186,grad(0,0,0,143,"#79817a","#204554","#1d3743"));
    const water=material("strait");
    if(water)c.drawImage(water,-1035,0,2070,171);
    c.save();c.globalAlpha=1-storm*.94;
    for(let j=0;j<56;j++){
      const u=1+sin(t*1.44+j*34);
      const y=3+j*1.46+sin(t*2+j)*1.24,x=267+cos(j*31+t*.28)*(23+2*y);
      line(x-2,y,x+u*(2+y*.13),y,"#ffdfabc2",.39+u*.44);
    }
    back();
    if(storm>.005){
      c.save();c.globalAlpha=storm*.81;
      rect(-edge,0,edge*2,164,grad(0,0,0,172,"#5c6e79","#244059","#152536"));
      soft(-202,0,331,26,"#bbd7ec87","#d8f6ff00");back();
    }
    for(let i=0;i<40;i++){
      const a=i*198.4;
      const x=edge*sin(a)+cos(t*.65+a)*14,y=4+cos(a*3)**2*98+sin(t*1.4+a)*1.9;
      const len=27+19*cos(a*5)+y*.1;
      line(x-len,y,x+len*.6,y-.45,"#d6e7dd4d",.5+sin(a+t)*.28);
    }
    tender();
    if(storm>.005){
      c.save();c.globalAlpha=storm*.71;
      rect(-edge,-123,edge*2,189,grad(0,-123,0,65,"#55657700","#677b8b62","#9aafc1a4"));back();
    }
    back();
  }
  function tender(){
    at(-249+sin(t*.043)*22,18+sin(t*1.2)*1.5,.025*cos(t),.72);
    c.globalAlpha=.88;
    path("M-96 -19 Q-66 -7 72 -15 L86 -21 73 -1 47 5 -49 4 -72 -3Z",
         grad(0,-18,0,4,"#796a53","#363b3d","#232b31"));
    path("M-81 -13 Q-22 -5 82 -18 L57 -12 Q-6 -5 -67 -10Z","#aa8862");
    for(let i=0;i<12;i++)rect(-54+i*10,-8,4,2.3,"#273139");
    const rope="#3d4141cb";
    line(-16,-136,-16,-8,rope,3);line(36,-102,36,-10,rope,2.1);
    path("M-120 -29 L-16 -126 58 -12 M-16 -94 L36 -101 85 -21 M-16 -133 L36 -65 M-89 -15 L-16 -95 M-58 -11 L-16 -116 M-12 -130 L53 -17",null,rope,2.4);
    path("M-16 -134 Q-31 -140 -51 -133 L-39 -132 -49 -127 -16 -129Z","#744039");
    const sail=(x,y,w,h)=>{
      at(x,y,0,w,h);
      path("M-.46 0 L.45 0 Q.32 .51 .57 1 Q.03 .85 -.54 1 Q-.4 .42 -.46 0Z",
           grad(-.48,0,.56,0,"#8d7c6b","#c3af95","#b09373","#eed1a2"));
      line(-.55,0,.54,0,rope,.036);
      for(let j=-2;j<=2;j++)line(j*.16,.06,j*.17,.88,"#705e5542",.011);
      back();
    };
    sail(-16,-113,24,23);sail(-16,-88,44,27);sail(-16,-57,58,39);
    sail(37,-86,25,25);sail(37,-58,39,40);
    path("M-21 -99 L-107 -24 -54 -21 Q-65 -45 -21 -99Z",
         grad(-76,-44,-25,-57,"#99866f","#dfc19b","#94836c"));
    line(-118,-29,-59,-8,"#524e47",2.5);
    soft(-8,3,133,5,"#b8c3bca9","#87959b00");
    back();
  }

  // Rasterize the hundreds of static timbers, shrouds and fittings once per
  // viewport. Camera bob and strafing still move the deck against the sky.
  function deck() {
    at(-side*45,0);
    if(typeof document==="undefined" || !ctx.drawImage || !ctx.getTransform) {
      deckGeometry();
    } else {
      const tr=ctx.getTransform();
      const width=2*half+174, height=828;
      const density=Math.min(3200/width,1800/height,Math.hypot(tr.a,tr.b));
      const pw=Math.round(width*density), ph=Math.round(height*density);
      let layer=drawDuel.deck;
      if(!layer || layer.width!==pw || layer.height!==ph) {
        layer=document.createElement("canvas");
        layer.width=pw;layer.height=ph;
        const brush=layer.getContext("2d");
        if (brush) {
          c=brush;
          c.scale(pw/width,ph/height);
          c.translate(width/2,54);
          c.lineCap=c.lineJoin="round";
          deckGeometry();
          c=ctx;
          drawDuel.deck=layer;
        } else layer=null;
      }
      if(layer)c.drawImage(layer,-width/2,-54,width,height);
      else deckGeometry();
    }
    back();
  }


  function deckGeometry() {
    const deck=material("oak");
    rect(-edge,377,edge*2,446,grad(0,377,0,807,"#937054","#785442","#49352c"));
    if(deck)c.drawImage(deck,-1140,377,2280,434);
    for(let i=-36;i<=36;i++){
      const x=(y,k=0)=>(i+k)*(y-278)*.168;
      if(!deck)line(x(377),377,x(795),795,"#241b1c",1.9);
      const offset=.47*nx(i*17,2)+i*.376;
      for(let j=1;j<=5;j++){
        const a=278+472/(j-offset+Math.floor(offset));
        if(a<377||a>792||Math.abs(x(a))>half+89)continue;
        const z=(a-278)/258;
        if(!deck)line(x(a),a,x(a,1),a,"#3a2723",1.3*z);
        for(let m=0;m<2;m++) {
          const y=a+8*z*z,u=x(y,.2+.61*m);
          oval(u,y,1.93*z,1.56*z,"#30251fa3");
          line(u-1.1*z,y+z,u+1.35*z,y+z,"#ecbd8979",.72*z);
        }
      }
    }
    // Cast shadows of mainsail, shrouds, mast and starboard ratlines.
    rect(-edge,375,edge*2,129,grad(0,377,0,463,"#1c151db0","#352d311f","#473b4400"));
    poly([-edge,420,edge,545,edge,615,-edge,454],"#1b1d2b50");
    poly([-edge,376,-296,400,-113,818,-edge,833],"#191c2a42");
    poly([410,395,391,383,-336,816,-578,816],"#14192473");
    for(let j=0;j<8;j++){
      const x=-558+17*j;
      line(x,399,x+419+j*27,824,"#14152254",j%3===0?4:2);
      line(496+j*11,394,-189+j*47,833,"#17192562",j%4===0?4:2);
    }
    for(let i=0;i<6;i++)line(-524+i*60,419+i*59,-378+i*92,428+i*59,"#1718254a",2);
    // An old stern rail. The water behind it remains visible between balusters.
    rect(-edge,352,edge*2,30,grad(0,352,0,383,"#7a5235","#2e211b","#634231","#231c1a"));
    rect(-edge,351,edge*2,2,"#a67b54");rect(-edge,383,edge*2,6,"#211a1b67");
    for(let j=-Math.ceil(edge/49);j<=edge/49;j++) {
      const x=j*49;
      const w=j%5?6:10;
      at(x,0,0,w/6,1);
      const oak=grad(-7,0,7,0,"#262126","#462e23","#745039","#432e26","#91633f");
      path("M-7 312 H7 V325 H5 Q2 337 6 348 L5 352 8 356 V360 H-8 V355 L-5 351 Q-3 337 -6 325 L-7 324 Z",oak);
      rect(-7,325,14,2.4,"#241b19");rect(-7,349,15,1.4,"#b68b5b");
      rect(-8,356,16,5,"#39261e");rect(-8,357,16,1,"#95643d");
      back();
    }
    rect(-edge,301,edge*2,18,grad(0,301,0,319,"#d5a675","#765037","#32241d","#46291d","#261e19"));
    rect(-edge,302,edge*2,1.2,"#f7cea1");
    for(let i=-195;i<195;i++) {
      const x=i*5.8;
      line(x,302+nx(i,4)*12,x+nx(i,88)*24,301+nx(i,4)*12,"#180d0e63",.58);
    }
    for(const k of [-1,1]){
      at(0,0,0,k,1);
      poly([312,303,edge+90,567,edge+91,710,312,381],
          grad(388,366,324,473,"#65452b","#39251c","#27211f"));
      for(let j=0;j<5;j++)line(313,311+j*16,edge+95,580+31*j,"#160e105a",2);
      line(310,305,edge+90,564,"#221717",17);
      line(310,301,edge+90,560,"#805632",9);
      line(310,297,edge+90,556,"#e8b978",2);
      for(let i=0;i<6;i++){
        const x=323+31*i+.91*i*i,y=308+(x-312)*.35;
        line(x,y,x,(y+79)+.2*i*i,"#2a201c",13);
        line(x+3,y,x+3,y+77,"#60422d",2);
        oval(x,y+7,3,3,"#191b1b");oval(x+1,y+6,1,1,"#bb9460");
      }
      back();
    }
    rigging(-1,41);
    rigging(1,0);
    // A mast with iron hoops sits to starboard.
    at(451,379,.041,1.08);
    soft(-19,16,112,26,"#100d0ede","#0f101100");
    const wood=grad(-34,-14,33,-14,"#130f11","#493124","#7c5031","#583422","#2a1d18");
    path("M-36 8 L-28 -493 H27 L36 8Z",wood);
    for(let i=-25;i<=26;i++){
      const x=i+nx(i,104)*2;
      line(x,5,x*.86,-480,i%3?"#20191459":"#b17d4c38",.41+nx(i*7,8));
    }
    for(const y of [-21,-89,-259,-413]){
      rect(-35,y,71,14,grad(-35,y,35,y,"#111013","#594432","#897453","#26201e","#1b1717"));
      line(-32,y,34,y,"#af8860",1.2);
      line(-35,y+14,35,y+14,"#100c0ed9",1.7);
      for(let j=-1;j<=1;j++)oval(j*20,y+6,2.6,2.6,"#1b1814","#8c734f",1);
    }
    for(let j=0;j<8;j++)rope(-38,-46-j*5,38,-44-j*5,5);
    back();
    at(-404,408,-.025,1.22);barrel();back();
    at(-486,386,.023,.93);barrel();back();
    at(373,387,.02,.88);barrel();back();
    at(-515,511,.026,-1.34,1.34);cannon();back();
    at(484,471,-.024,1.08);cannon();back();
  }

  function rope(x,y,u,v,w) {
    line(x,y,u,v,"#1d1917",w+1.1);
    line(x+.27*w,y,u+.27*w,v,"#705139",w*.46);
    if(w<3.5)return;
    const len=Math.hypot(u-x,v-y);
    at(x,y,Math.atan2(v-y,u-x)-PI/2);
    for(let j=2;j<len;j+=w*.89) {
      line(-w*.41,j-w*.25,w*.36,j+w*.18,"#120f0fbb",w*.32);
      line(-w*.41,j-.15*w,w*.1,j+.31*w,"#d1aa694b",.72);
    }
    back();
  }
  function rigging(k,bias) {
    at(0,0,0,k,1);
    // Curved canvas under tension with narrow seams, patches and reef points.
    const cloth="M68 -140 Q179 28 440 57 Q596 92 1139 163 L1106 -178Z";
    path(cloth,grad(266,-46,233,109,"#634c35","#bc9361","#f4d696","#8c653f"));
    clip(cloth);
    for(let j=0;j<33;j++){
      at(129+j*35,-141,-.35);
      rect(0,0,35,340,grad(1,0,35,4,"#6d422949","#f5d37b28","#60432445"));
      line(1,0,1,347,"#452b255c",1.6);
      line(3,0,3,341,"#fdd19466",1);
      back();
    }
    for(let j=0;j<155;j++) {
      const x=nx(j,4)*900+135,y=nx(j,89)*152;
      line(x,y,x+1,y+nx(j,13)*8,"#58382550",.72);
    }
    back();
    path("M74 -137 Q182 27 440 55 Q596 90 1139 161",null,"#3f2a1d",14);
    path("M74 -145 Q182 18 440 46 Q596 81 1139 152",null,"#5a3824bd",6);
    // Ratlines hang from shrouds. Deadeyes carry the tension at the rail.
    const base=342+bias;
    for(let j=0;j<6;j++){
      const x=base+32*j;
      rope(x,319,63+bias+j*12,-148,j===0?5:3);
      at(x-12,299,-.53);
      oval(0,0,10,14,grad(-10,0,9,0,"#150f0f","#865437","#271b19"),"#1b1514",6);
      for(let z=0;z<3;z++)oval((z-1)*4.4,z===1?6:-2,1.63,2.1,"#0e0e13");
      line(-4,9,-3,50,"#362419",2);line(1,10,2,48,"#543724",2);
      back();
    }
    for(let j=0;j<15;j++){
      const f=j/16,x=mix(base,63+bias,f),y=mix(319,-148,f);
      const span=32-20*f;
      for(let i=0;i<5;i++) {
        const x0=x+i*span;
        poly([x0,y,x0+.48*span,y+1.7,x0+span,y],null,"#241a18",3.7);
        oval(x0,y,2.6,1.5,"#231912");
      }
    }
    rope(632,350,510,-109,8);
    rope(619,350,502,-110,3.6);
    rope(366+bias,331,729,-85,3.8);
    rope(382+bias,357,732,-60,1.8);
    back();
  }
  function barrel(){
    soft(1,-3,73,13,"#0f0b0bed","#21120c00");
    const cast="M-32 -86 Q2 -92 33 -86 Q44 -39 32 -2 Q7 5 -32 0 Q-43 -39 -32 -86Z";
    path(cast,grad(-39,-57,40,-49,"#1e1719","#614328","#93613b","#473124","#2d201d"));
    clip(cast);
    for(let j=-4;j<=4;j++) {
      at(j*8,-82,0,j<=0?1:-1,1);
      path("M0 0 Q-5 45 1 85",null,"#211615a6",3.7);
      path("M1 0 Q-4 49 2 86",null,"#ffe39a42",2.1);
      back();
    }
    for(let j=0;j<65;j++){
      const x=nx(j,76)*76-38,y=-89*nx(j,131);
      line(x,y,x+.13,y+nx(j,55)*31,"#12080542",.65);
    }
    for(const y of [-81,-65,-27,-12]) {
      at(0,y);
      path("M-41 -3 Q-1 2 41 -3 V4 Q5 10 -41 4Z",
           grad(-39,0,39,0,"#100e10","#464442","#786348","#292629","#181516"));
      path("M-39 -3 Q3 2 39 -3",null,"#c6a778",1.9);
      oval(-13,2,1.35,1.35,"#110f0f");oval(16,2,1.3,1.3,"#211817");
      back();
    }
    back();
    oval(0,-86,32,4,"#896345","#241715",4);
    line(-27,-86,27,-86,"#573724",1.15);
  }
  function cannon() {
    soft(11,9,179,29,"#140d0fe6","#17100f00");
    path("M-111 -65 L68 -82 130 -21 42 9 -115 -6Z",
         grad(0,-79,0,13,"#906249","#5d3022","#261c19"));
    path("M-97 -65 L60 -79 96 -63 -88 -49Z","#855339");
    const barrel=grad(-6,-147,13,-63,"#191a1b","#313a42","#695c4c","#2c3034","#181616","#0f1114");
    path("M-89 -122 L179 -203 190 -156 -65 -58Z",barrel,ink,3);
    line(-62,-112,161,-184,"#a6a59b70",2.4);
    for(let m=0;m<180;m++){
      const x=nx(m,4)*243-78;
      const y=-111-(x+63)*.295+nx(m,11)*37;
      line(x,y,x+1.1,y-.13,"#d1c39c33",.82);
    }
    for(const x of [-64,-57,3,98,109,155]){
      const y=-94-(x+66)*.307;
      const shaft=grad(x,y-29,x+16,y+27,"#181519","#968c77","#394043","#1b1c1d","#0b0c0e");
      line(x,y-29,x+16,y+27,"#161616",9);
      line(x-1,y-29,x+15,y+27,shaft,6.9);
    }
    const end=c.createRadialGradient(-94,-108,2,-74,-94,44);
    end.addColorStop(0,"#59594e");end.addColorStop(.6,"#28292a");end.addColorStop(1,"#111214");
    oval(-77,-91,28,34,end,"#19191a",6,-.29);
    oval(-88,-88,14,17,"#18191a","#3a3934",3);
    oval(-96,-85,11.5,13.5,"#242522","#100f10",4);
    path("M-111 -65 L-81 -69 -67 -39 -21 -47 -14 -68 41 -71 57 -44 105 -35 106 -6 -109 -6Z",
         grad(-25,-67,-15,-4,"#744036","#5c281d","#441e19","#301d18"));
    path("M-107 -64 L-82 -68 -70 -39 -21 -47 -15 -67 38 -70 55 -44 101 -35",
         null,"#c18755a6",4);
    for(let j=-3;j<=3;j++)line(-89,-20+j*3,92,-22+j*3,"#150b0c57",.68);
    for(const x of [-77,-11,65])oval(x,-35,4,4,"#24201a","#926e46",2);
    oval(19,-62,14,14,"#16171b","#604e3c",6);
    oval(19,-66,11,5,"#545347");
    for(const x of [-76,71]){
      oval(x,-5,27,30,"#22191a");
      oval(x-4,-7,24,27,grad(x-26,0,x+18,0,"#301b16","#65402d","#351f19"),"#1b1616",7);
      oval(x-7,-7,10,11,"#191819","#4d4238",3);
      oval(x-8,-10,5,4,"#676052");
    }
  }



  const [coat,trim,shade,sash] = ({
    Merchant:["#41483e","#77795a","#151c1c","#743624"],
    Corsair:["#642b24","#974b33","#241518","#83402b"],
    Escort:["#263342","#4f5861","#10151d","#652b27"],
    Treasure:["#483330","#81513b","#1b1518","#9e5531"]
  })[d.kind] || ["#4a2c24","#956441","#1c1417","#632817"];

  // Brass buttons and eyelets catch a pin of sunlight from the starboard side.
  function rivet(x,y,r) {
    oval(x,y+r*.19,r*1.16,r*1.12,"#0a0a0cc5");
    const g=c.createRadialGradient(x+.27*r,y-.48*r,0,x,y,r);
    g.addColorStop(0,"#fff0ba");g.addColorStop(.3,"#bf9659");
    g.addColorStop(.64,"#84643e");g.addColorStop(1,"#463526");
    oval(x,y,r,r,g);
  }

  function leg(front,step) {
    const k=front?-1:1;
    at(k*21,185,k*(front?-.048:.055)+step*.09,k,front?1:.912);
    // Linen breeches, tucked into high leather boots.
    const trousers="M-20 -1 Q7 -12 21 5 C37 17 38 39 53 59 Q60 68 54 84 L47 98 16 94 Q16 83 9 74 C-9 58 -21 30 -20 -1Z";
    path(trousers,grad(-7,65,49,28,"#202126","#343135","#6c5b49","#877055","#41372e"),"#191719",2);
    clip(trousers);
    soft(3,12,45,45,"#100f14f0","#11111800");
    path("M-29 27 Q-5 40 21 45 Q4 43 -20 43 M28 35 Q4 37 -8 56 Q9 37 28 35 M12 79 Q21 62 52 59 Q20 65 19 75 M20 81 Q34 70 46 71 L29 82Z","#1d1e21ad");
    path("M13 49 Q36 55 49 42 M21 66 Q43 56 54 59 M21 73 Q37 65 53 63 M1 34 L24 39",null,"#dabd897d",3.5);
    for(let i=0;i<22;i++)line(-14+3*i,1,1+3*i,91,"#d8bb8126",.32);
    back();
    at(33,83,front?.06:-.116);
    const boot="M-18 -10 Q1 -13 21 -9 L19 9 C21 27 10 45 15 58 Q21 71 36 75 L50 80 Q60 86 52 92 Q42 97 24 95 L3 90 -8 93 -20 91 Q-19 76 -14 64 L-11 53 Q-18 30 -16 13Z";
    path(boot,grad(-15,11,23,14,"#0e1013","#352320","#493027","#231c19","#704331"),"#141417",2);
    clip(boot);
    soft(22,22,29,63,"#af755374","#754b3400");
    path("M-17 12 Q3 23 20 5 Q4 25 17 35 Q5 24 -15 27 M18 32 Q6 34 -9 47 Q-12 44 -14 41 M-14 55 Q6 63 14 56 Q-5 66 -20 65 M-17 73 L10 62 23 63 4 84 -21 84Z","#0d0d10a6");
    path("M-14 8 Q1 17 14 9 M-8 26 Q3 23 14 32 M-13 52 Q-3 57 9 54 M-13 66 Q7 57 18 64 M19 71 Q30 80 46 81",
         null,"#a56e4b91",3.2);
    path("M-25 81 L-7 83 Q21 91 63 89 L53 106 -24 102Z","#101012");
    path("M-25 80 L-9 82 Q36 95 56 87",null,"#7f5136",2.8);
    path("M-24 64 Q-6 58 16 58 L18 66 Q-10 65 -19 73Z","#2a1b17");
    back();
    path("M-22 -14 Q2 -9 24 -14 L21 3 Q10 9 -17 11Z",
         grad(-21,-4,25,-9,"#181718","#392420","#6f4934","#3f2920","#875635"));
    path("M-21 -13 Q5 -9 23 -14 M-18 10 Q6 9 20 3",null,"#bf865987",3.6);
    path("M-1 60 L10 59 11 67 0 68Z","#291f1a","#b89058",4.1);
    line(0,64,6,63,"#95734c",1.1);
    back();back();
  }

  function coatBody() {
    // Falling coat tails and a narrow curved scabbard.
    path("M-38 161 C-49 183 -68 211 -78 231 Q-69 245 -72 254 Q-48 266 -29 238 L-5 202 17 219 43 252 66 260 82 249 Q58 222 42 166Z",
         grad(-68,181,71,213,"#151318",shade,"#100e11","#21191b",shade));
    path("M-37 160 Q-78 177 -133 263 Q-86 215 -31 189Z",
         grad(-93,216,-86,225,"#9f7953","#352721","#0f1011"));
    path("M-126 253 L-118 257 -135 265Z M-54 171 L-41 186 -48 190 -58 177Z",
         grad(-95,213,-89,219,bronze,gold,"#503927"));
    // Wool coat, worn open over a lighter vest.
    const cut="M-18 67 Q-32 72 -47 73 L-58 81 -45 111 C-35 127 -36 146 -40 166 Q-43 197 -70 232 L-48 241 -31 237 -2 186 29 231 60 242 73 235 Q51 201 37 163 L36 139 Q36 118 51 105 L55 78 Q36 70 18 68Z";
    path(cut,grad(-55,92,52,111,"#171518",coat,shade,coat,trim,"#42201a"));
    clip(cut);
    soft(-32,124,26,48,"#0d0f12c4","#0d101100");
    soft(34,115,35,59,"#cb815742","#b17b3a00");
    path("M-46 109 Q-28 122 -14 158 L-26 139 -38 137 -12 164 -42 149 M42 104 Q31 109 28 132 L18 142 21 161 48 152 26 146 46 121Z",shade);
    path("M-31 176 Q-28 196 -53 231 Q-35 219 -33 190 L-38 216 -33 234 -12 200 M14 188 Q36 204 45 239 L48 223 58 231 45 205Z",shade);
    path("M-36 215 Q-32 185 -29 181 M-44 121 L-30 125  -14 145 M39 117 L23 139 M34 175 Q33 209 62 232",null,trim,3);
    for(let j=0;j<42;j++){
      const x=-49+nx(j,1)*91,y=80+nx(j,2)*151;
      line(x,y,x+nx(j,3)*4-2,y+7*nx(j,23),"#ddd5b72b",.3);
    }
    back();
    path("M-56 229 L-35 232 -19 205 M36 225 L61 235 70 231 M45 204 L59 217",null,"#8c603a",3.1);
    path("M34 72 Q51 75 54 79 L42 113 M37 166 Q56 213 72 233",null,"#f6b0698c",3.7);
    const vest="M-20 71 Q-13 99 -15 157 L-24 190 -10 201 0 187 13 200 26 190 Q13 135 21 81Z";
    path(vest,grad(-18,125,23,124,"#1d1817","#473525","#624532","#332620","#805940"));
    for(let j=0;j<6;j++){
      rivet(3,117+j*8,1.45);
      line(-5,117+j*8,1,117+j*8,"#1a1513",.62);
    }
    line(-1,113,-1,158,"#171512",.76);
    path("M-19 67 L-14 43 H16 L20 69 0 87Z",
         grad(-15,53,17,65,"#431e17","#82422f","#b3774e","#f1b977"));
    // Cravat folded around the neck with soft overlaid pleats.
    path("M-21 64 Q-4 75 20 61 L23 74 -1 85 -21 77Z",
         grad(0,65,0,81,"#655041","#b1a082","#907759","#47382b"));
    path("M-10 76 L5 73 14 82 Q3 87 10 95 L5 106 7 112 -6 117 -4 105 -12 100 -8 92 -16 84Z",
         grad(-12,86,10,96,"#6f6250","#c1b299","#7d664b","#e1c797"));
    path("M-12 84 L7 80 -3 85 9 84 -9 91 5 89 1 95 8 97 -5 100 1 93 -11 94Z","#4a382c83");
    path("M-16 67 L-9 70 -6 83 -14 79Z M-10 97 L0 99 -6 102Z M5 109 L9 108 7 114 2 114Z","#fbdfa29e");
    // Tarnished embroidery along the notched collar and facings.
    path("M-25 59 L-14 80 -8 119 -40 93 -31 87 -43 79Z M19 61 L11 86 6 135 35 95 29 89 42 78Z",
         grad(-32,100,34,92,shade,coat,"#161217",shade,coat),ink,3.6);
    path("M-24 61 L-40 78 -29 87 -37 93 -12 114 M21 63 L39 78 27 89 33 94 10 126",
         null,"#986e3c",3.5);
    path("M-22 62 L-13 83 -8 116 M20 62 L10 90 6 130",null,"#daa468c7",2.2);
    for(let i=0;i<5;i++) {
      const y=107+i*10.9;
      for(const k of [-1,1]) {
        const x=(32-i*2.35)*k;
        line(x,y,x-k*7.5,y+1.3,"#111115",2);
        line(x,y-.7,x-k*7.5,y+.6,"#a77c496f",.75);
        rivet(x,y,1.95);
      }
    }
    // Crossbelt over the left shoulder.
    const band="M-47 74 Q-39 70 -31 69 Q-2 110 38 151 L25 162 Q-19 123 -47 74Z";
    path(band,grad(-18,124,2,108,"#140f10","#60311c","#815037","#38201a","#201714"));
    path("M-43 75 Q-4 133 28 155 M-33 72 Q-6 110 34 151",null,"#d9b78375",2.2);
    at(-12,111,-.683);
    path("M-9 -8 L10 -8 10 7 -9 7Z","#563624","#bd9256",6.2);
    line(1,-1,3,7,gold,1.5);line(-8,-6,8,-6,"#ead3a6",.57);
    back();
    // Sash, flintlock grip, leather waist belt and rectangular cast buckle.
    at(-36,168,.18+.16*sin(t*2.9));
    path("M-3 -19 Q-36 23 -27 85 L-21 68 -11 80 Q-17 21 5 13Z",
         grad(-25,27,6,36,"#311517",sash,"#3a1b1c","#9c4731"));
    path("M-16 9 Q-28 29 -23 58 L-15 25Z","#170f145c");
    back();
    path("M-39 143 Q-10 157 38 141 L42 167 -42 168Z",sash);
    path("M-41 147 Q6 158 36 144 Q-6 161 -30 151 L-8 157 -40 154Z","#2c171891");
    path("M-37 147 Q-17 154 14 150 M15 148 L34 144",null,"#f18b5a73",2.2);
    path("M21 163 L28 139 35 134 48 123 54 127 49 136 39 140 33 164Z",
         grad(29,146,39,152,"#23171a","#96704a","#3e271d","#251615"),ink,3);
    path("M31 141 L26 132 30 129 34 137 43 134 38 141 27 149Z",
         grad(28,138,38,143,"#4d5251","#b6ac95","#3d3837"),ink,3);
    path("M47 123 L54 125 54 131 49 129Z","#c99a59");
    path("M-42 153 Q-5 166 41 151 L43 169 Q-2 180 -43 169Z",
         grad(-36,160,41,154,"#1b1515","#60402b","#291d1b","#6e4934","#241615"),"#100d0f",3);
    path("M-40 155 Q3 167 40 153 M-40 167 Q9 178 40 166",null,"#a678527d",2);
    path("M-19 155 L6 157 5 175 -20 173Z",
         grad(-9,154,-9,174,"#76552f",gold,"#503326","#ba8342"),"#161415",2.7);
    path("M-16 159 L3 160 2 172 -17 170Z","#2c1c17");
    line(-18,165,-8,166,gold,1.6);
    for(let j=0;j<12;j++)line(8+2.4*j,172-j*.26,9+2.4*j,172-j*.26,"#d29d68",.46);
    for(let i=0;i<4;i++)oval(11+i*5,165-i*.4,.75,.71,"#120e0c");
    path("M-39 153 L-28 156 -28 176 -40 174Z","#2e201a","#5c412e",2);
    rivet(-34,159,1.6);
    soft(-8,76,29,23,"#0a0c11ad","#15161800");
  }

  function face() {
    // The portrait is drawn at four times the body scale for small details.
    at(0,1,0,.266);
    const hair=grad(-105,92,94,117,"#141318","#392725","#1e1615","#553623","#211918");
    path("M-70 41 C-115 87 -78 115 -92 152 Q-94 182 -107 191 Q-94 191 -83 178 Q-85 204 -104 218 Q-78 218 -65 194 L-66 231 -21 243 62 243 Q90 225 113 217 Q86 201 88 175 L101 200 Q107 209 124 210 Q89 182 98 147 Q103 120 88 86 L67 46Z",hair);
    for(let i=0;i<30;i++){
      const k=i%2?-1:1;
      at((75+nx(i,19)*17)*k,98+nx(i,4)*22,.12*sin(i*53),k,.76+nx(i,91)*.47);
      path("M0 0 C21 48 -22 78 18 109",null,i%5?"#130f11a5":"#ae795193",2+3*nx(i,7));
      back();
    }
    // Knot behind the ear and the loose end of a faded silk head scarf.
    at(-79,119,-.05);
    path("M2 -17 Q-48 8 -35 89 L-48 131 -24 122 -19 135 Q-6 103 -11 37 L15 0Z",
         grad(-45,21,-9,24,"#411b17","#86432c","#622519","#27191b"));
    path("M-14 4 Q-41 43 -27 89",null,"#a95c3e",5);
    back();
    for(const k of [-1,1]) {
      at(k*73,133,0,k,1);
      oval(0,13,15,30,grad(-9,12,14,15,"#4d201a","#955036","#d8834c"));
      path("M-6 2 Q6 -18 10 0 Q-5 -4 5 20 L0 27 -6 18Z","#431d1c");
      path("M1 -6 Q14 -16 12 5",null,"#e4a669",5);
      back();
    }
    oval(80,180,8.5,15.5,null,"#462b1b",12);
    oval(80,180,8.5,15.5,null,gold,7.5);
    oval(84,190,2.1,3.2,sun);
    const visage="M-74 57 Q-61 13 6 18 Q67 20 76 65 L72 121 68 157 Q62 199 41 217 L22 230 -17 229 -43 214 Q-70 191 -75 153 L-78 121Z";
    path(visage,grad(-74,112,71,123,"#422421","#75442f","#bc704c","#c28259","#d99c65","#b26643"));
    clip(visage);
    soft(-50,108,98,121,"#311d1ab5","#321e1400");
    soft(32,154,64,39,"#f4b573a9","#d76e3100");
    soft(-7,177,41,25,"#5d251fb4","#65312700");
    soft(23,134,25,19,"#461d16d9","#3a120d00");
    soft(-38,138,31,25,"#451a12dd","#3e190f00");
    soft(72,141,14,29,"#ffe2a0a3","#fabc6400");
    path("M48 140 L63 131 48 154 32 165 Q37 150 48 140Z","#df9e69b0");
    path("M-72 143 Q-49 154 -33 143 Q-39 158 -64 160Z","#cc784440");
    path("M62 153 Q24 149 20 176 Q35 189 47 176Z","#9646298c");
    // Sun-damaged skin and forehead lines caught below the brim.
    for(let j=0;j<112;j++){
      const x=nx(j,77)*136-68,y=95+nx(j,43)*98;
      oval(x,y,.4+nx(j,63),.6,j%3?"#3a1f152d":"#ffcc8763");
    }
    path("M-52 91 Q-21 85 30 88 L57 86 M-29 99 Q-9 94 15 98 M-11 94 L-6 107 M-3 111 Q-1 95 11 94",
         null,"#431f1b9e",6);
    path("M-11 101 L-9 109 M6 99 L1 112 M14 99 L46 96",null,"#ffd59582",4);
    // Deep sockets, upper eyelids, irises, catch lights and crow's feet.
    for(const k of [-1,1]){
      at(-5+k*31,121,-.08*k,k,1);
      soft(1,4,37,31,"#2e1613ee","#55221400");
      path("M-18 8 Q-7 -1 14 1 L22 7 Q2 17 -18 8Z",
           grad(0,2,0,12,"#54372c","#c2ab89","#92664d"));
      oval(-2,6,6.6,6.7,"#3b4137");
      oval(-2,6,3.5,4.1,"#171514");
      oval(-.5,4.5,1.5,1.5,"#f1dcac");
      path("M-19 9 Q-7 -2 16 1 L25 6 Q12 4 0 5Z","#231515");
      path("M-14 12 Q5 16 21 7 M-12 17 Q2 24 18 15 M19 5 L30 2 M21 9 L31 10 M22 11 L29 16",null,"#431d16b4",4.8);
      path("M-7 15 Q5 19 17 12 M-18 1 Q-2 -11 18 -6",null,"#f8c18b6d",3.2);
      path("M-24 -2 Q-4 -12 19 -15 L31 -9 Q13 -12 -7 -1 L-20 3Z","#271817");
      path("M-18 -6 L-11 1 -15 -6 -6 -2 Q11 -15 26 -11 L5 -17 -11 -12Z","#422723");
      back();
    }
    // Broken nose, old cheek scar and nasolabial folds.
    path("M-13 115 Q-9 135 -20 154 L-24 164 -12 170 3 168 14 164 11 152 Q1 149 4 117Z",
         grad(-21,135,10,143,"#55291f","#a3563d","#eeb77d","#bf7049"));
    path("M-12 119 Q-11 135 -21 154 L-25 162 Q-22 156 -13 158 L-9 145Z","#4f211cad");
    path("M-22 164 Q-16 157 -11 164 L-5 165 Q3 158 11 161 L14 166 4 164 -6 171 -17 167Z","#3d1b18");
    soft(-1,155,11,7,"#ffcf95","#e4a46c00");
    path("M24 104 L36 154 43 165 M13 162 Q21 168 27 185 M-29 161 Q-41 170 -38 188",
         null,"#642e24ad",4);
    path("M26 104 L38 153 44 163 M15 162 L27 175",null,"#fac28d91",3.8);
    // Shadow of the leather brim and backlit temple.
    rect(-86,34,176,113,grad(0,65,1,142,"#0b0d12cb","#170f1099","#24171500"));
    path("M71 109 Q67 145 55 166 L61 155 Q71 142 74 104Z","#ffe8aa9e");
    back();

    const beard="M-75 124 Q-64 157 -52 161 L-38 176 -15 183 10 183 Q46 168 57 147 L73 129 C71 174 69 198 49 224 L43 218 26 238 22 231 Q-1 246 -24 241 L-45 225 -42 230 Q-77 196 -75 124Z";
    path(beard,grad(-63,168,58,224,"#211716","#3e2821","#231a19","#32231e","#4e392a"));
    clip(beard);
    for(let i=0;i<165;i++){
      const x=nx(i,39)*150-74,y=148+nx(i,32)*88;
      line(x,y,x*.92+nx(i,47)*5-3,y+nx(i,9)*24+3,
           ["#a27c5955","#c5ae8796","#110f1099","#772e1a59","#171010b8"][i%5],.65+nx(i,2));
    }
    soft(-5,211,34,11,"#160f109b","#17111100");back();
    path("M-34 187 Q-11 178 20 186 L14 198 Q-1 206 -22 199Z","#71382a");
    path("M-35 190 Q-13 183 26 190 Q4 187 -11 191Z","#261515");
    line(-17,194,3,194,"#d78b6598",1.9);
    path("M-7 168 Q-32 163 -47 189 L-57 194 Q-43 200 -17 185 L-5 178 Q22 199 46 195 L35 187 Q25 167 -7 168Z",
         grad(-21,167,-18,194,"#513328","#2c1c19","#1d1715"));
    for(let j=0;j<24;j++){
      const k=j%2?1:-1,x=-6+k*nx(j,39)*19,y=169+nx(j,32)*11;
      line(x,y,x+k*18,y+nx(j,52)*14+4,j%3?"#b6906c73":"#110e1093",.86);
    }

    // Weathered felt tricorn. Soft ridges and embroidered braid replace an outline.
    path("M-78 41 L79 46 87 91 Q-7 70 -84 99Z",grad(-76,52,73,88,"#301413","#6b291d","#8c4932","#3c1c16"));
    path("M-68 84 Q4 73 72 87 M31 73 L74 81",null,"#df865784",5);
    path("M-97 54 Q-84 17 -51 3 Q-19 -8 29 -7 Q75 -6 87 21 L108 55Z",
         grad(-93,6,97,56,"#131517","#43372f","#211c1b","#563d2c","#231b17"));
    const brim="M-157 13 C-125 16 -94 41 -66 44 Q-31 8 9 5 Q51 20 73 36 Q106 34 152 4 C163 30 140 75 87 91 Q50 77 -11 83 Q-81 85 -108 91 C-141 79 -161 41 -157 13Z";
    path(brim,grad(-143,53,138,51,"#171819","#322b27","#171719","#382c22","#191a1b","#514335"));
    clip(brim);
    soft(33,16,65,64,"#9e76503f","#36211100");
    soft(-34,97,108,53,"#0a0d11cf","#0b0d1000");
    for(let j=0;j<75;j++){
      const x=nx(j,9)*300-150,y=nx(j,47)*70+11;
      line(x,y,x+nx(j,1)*14,y+nx(j,13)*6-3,"#f3ce8d21",.88);
    }
    path("M-155 17 Q-88 44 -66 50 Q-22 11 9 10 Q43 19 72 41 Q110 40 156 8 M-138 74 Q-100 80 -63 77 Q42 71 99 82",
         null,"#765335",11);
    path("M-153 16 Q-88 42 -66 48 Q-22 9 9 8 Q43 17 72 39 Q110 38 156 6 M-112 79 L-58 78",
         null,"#dda86a",4);
    back();
    path("M150 3 Q168 53 87 91 Q122 71 135 54Z","#ddad68a6");
    // Folded cockade and pin.
    at(75,48,-.25);
    for(let i=0;i<11;i++)oval(sin(i*.57)*11,cos(i*.57)*12,5.5,8.5,i%2?"#231a1a":"#643724",null,0,-i*.57);
    rivet(0,0,8.4);back();
    back();
  }

  function portrait() {
    if(typeof document==="undefined" || !ctx.drawImage || !ctx.canvas){
      face();return;
    }
    if(!drawDuel.portrait){
      const target=document.createElement("canvas");
      target.width=400;target.height=322;
      const portraitCtx=target.getContext("2d");
      if(!portraitCtx){face();return;}
      c=portraitCtx;
      c.scale(4,4);c.translate(50,8);c.lineCap=c.lineJoin="round";
      face();
      c=ctx;
      drawDuel.portrait=target;
    }
    c.drawImage(drawDuel.portrait,-50,-8,100,80.5);
  }

  function arm(ax,ay,bx,by,cx,cy) {
    function cloth(x,y,u,v,r,upper) {
      const length=Math.hypot(u-x,v-y);
      if(length<.2)return;
      at(x,y,Math.atan2(y-v,x-u)+PI/2);
      const shape=upper?
        "M-14 1 Q-17 -13 -7 -15 Q7 -17 14 -10 Q18 -5 16 5 L14 11 Q18 16 13 19 Q15 29 13 40 Q17 43 13 49 Q13 63 3 67 Q-6 69 -12 62 L-15 54 -12 46 Q-16 42 -13 38 L-13 31 Q-17 25 -14 22 L-16 15Z":
        "M-11 3 Q-10 -11 2 -11 Q13 -7 12 2 L13 8 Q16 12 12 18 L13 25 Q10 29 12 33 L9 59 H-9 L-12 33 Q-15 31 -12 26 Q-16 19 -11 15 L-14 8Z";
      const depth=upper?60:56;
      at(0,0,0,1,length/depth);
      const g=grad(-r,0,r,0,shade,coat,trim,coat,shade);
      path(shape,g,"#1d1011ac",1.8);
      clip(shape);
      soft(-7,19,17,49,"#0e0d138f","#15121600");
      soft(6,38,10,32,"#e3a97336","#edc18f00");
      path("M-17 9 Q-12 12 -4 19 Q-13 15 -18 18 M-20 22 Q-6 22 10 30 Q-14 23 -17 32 M19 17 Q6 22 -2 31 Q2 23 19 12 M15 34 Q14 39 -8 40 Q7 42 17 38 M-9 58 Q-4 47 18 45 Q4 49 -9 58",
           "#120f1485");
      path("M-13 22 Q-5 20 6 27 M-1 24 Q7 17 13 16 M13 34 Q8 38 -3 38 M-15 44 Q-9 42 -1 44 M-3 49 Q0 45 15 43",
           null,"#ecc08a87",1.8);
      for(let i=0;i<12;i++){
        const xx=nx(i,6)*22-11,yy=nx(i,2)*47;
        line(xx,yy,xx+2,yy+7,"#efc38a3f",.34);
      }
      path("M11 -10 Q17 -6 14 7 L13 18 M12 22 L11 36 M13 51 L11 59",null,"#d49a5a99",2.8);
      back();back();
      if(upper && (d.kind==="Treasure"||d.kind==="Escort")){
        path("M-14 -2 Q-8 -10 14 -4 L15 5 -14 6Z",grad(-14,0,15,0,"#30251e","#946437","#dab47d","#51311e"));
        for(let j=-5;j<=5;j++)line(j*2.5,4,j*2.7,10+nx(j,93)*5,j%2?"#bd864c":"#684125",1.1);
      }
      back();
    }
    cloth(ax,ay,bx,by,15,true);
    cloth(bx,by,cx,cy,12.6,false);
    at(cx,cy,Math.atan2(by-cy,bx-cx)-PI/2);
    path("M-10 0 L-14 26 Q-7 23 13 26 L10 0Z",
         grad(-13,8,14,4,"#100f11","#342025",shade,coat,"#1c1316"));
    path("M-11 6 L11 6 M-13 21 Q0 19 12 21 M-13 24 Q1 22 13 24",null,"#bb8c51",2.2);
    path("M-10 0 L-10 5 10 6 9 1Z",
         grad(-10,0,10,0,"#39281f","#bba285","#826958","#533b2e"));
    rivet(-6,13,1.67);
    back();
  }
  function fist(open=false) {
    const leather=grad(-13,4,11,-9,"#251711","#633221","#915740","#5c311f");
    if(open){
      path("M-11 -3 Q-21 1 -19 8 L-12 16 3 10 11 -2 5 -14 -4 -11Z",leather);
      const fingers=[[-2,-5,-18,-14],[-4,-3,-22,-7],[-5,1,-22,-1],[-7,4,-18,7],[0,-6,-1,-19]];
      for(const [x,y,u,v] of fingers) {
        line(x,y,u,v,"#40241d",5.1);
        line(x,y-.6,u,v-.7,"#9c603e",3.35);line(x,y-1.65,u,v-1.6,"#e8a962",.73);
        line(u,v,u-1,v+4,"#9f6544",3.8);
      }
    }else{
      path("M-12 -4 Q-11 -12 -3 -9 L6 -8 12 -2 9 11 2 15 -9 9Z",leather);
      for(let i=0;i<4;i++){
        const y=-7+i*4.7,x=1-.36*i;
        oval(x,y,8.7-i*.52,2.83,grad(x-7,y-1,x+6,y+1,"#381d16","#8c5637","#c38050","#39201a"),"#1c1513",1.2);
        line(x-2,y+1,x+3,y+.6,"#2b1c1c9a",.7);
      }
      path("M-12 5 Q-17 -11 -4 -10 L3 -6 -1 -3 -6 -2 -7 5Z",
           grad(-14,-9,0,2,"#4b2c1c","#bd7850","#452417"));
    }
  }

  function enemySword() {
    const charging=d.phase==="tell",striking=d.phase==="strike";
    if (striking) {
      c.save();c.globalAlpha=clamp(d.timer*3.7);
      path("M5 -27 Q-117 -47 -131 14 Q-135 -107 16 -166Z",
           grad(15,-146,-89,-14,"#ffe8bd96","#cfb89723","#c1b29500"));
      path("M14 -166 Q-104 -121 -127 -37",null,"#ffebc994",2.8);back();
    }
    const curve="M-4 -11 Q-14 -124 15 -167 Q4 -131 5 -60 L6 -11Z";
    path(curve,grad(1,-171,11,-8,"#fff6d8","#a99982","#515557","#899cab","#4e5b66","#797773","#393739"),"#222327",2.1);
    clip(curve);
    path("M-2 -14 Q-10 -121 13 -160 Q-2 -114 1 -15Z",grad(0,-165,0,-18,"#fff7d4","#62676e","#202832","#929999"));
    const shimmer=-98+sin(t*1.74)*50;
    rect(-12,shimmer-16,30,26,grad(0,shimmer-16,0,shimmer+10,"#fff6d500","#ffe3b4aa","#fff6d500"));
    back();
    path("M-4 -12 Q-14 -124 15 -167",null,charging?"#ffd489":"#eff8f9",3.2);
    path("M5 -16 Q3 -119 12 -154",null,"#383b3a",1.6);
    line(0,-15,0,18,"#241917",6);
    path("M-18 -18 Q-9 -12 17 -16 L19 -13 6 -9 Q19 5 0 19 L-3 17 Q14 6 0 -9 L-16 -12Z",
         grad(-18,-16,15,-14,"#432a1e","#dba757","#665130","#edd59b","#522d15"),"#322519",2.8);
    rivet(0,17,5);
    fist();
    if(charging){
      const r=1+sin(t*10)*.23;
      soft(13,-163,22,22,"#ffce76a5","#ff902200");
      at(13,-163,1.09,r);
      soft(0,0,19,1.85,"#ffebb4","#fef8bf00");
      soft(0,0,1.75,12,"#fff7dd","#fff4d100");
      back();
    }
  }

  function pirate() {
    const dazed=d.phase==="stun",striking=d.phase==="strike";
    const stride=sin(t*7),foot=d.phase==="approach"?stride:0;
    const thrust=striking?sin(PI*clamp(d.timer/.28)):0;
    const scale=.63+.83*near+thrust*.087-hit*.021;
    const x=-side*clamp(half*.31,55,148)+sway*5+hit*sin(t*49)*5;
    const y=277-66*scale+bob*.38-Math.abs(foot)*5;
    const lean=(dazed?-.14:thrust*.098)+sin(t*2.91)*.026+hit*.109-.042;
    const ys=366*scale+y;
    at(x,y,0,scale);
    // Sunward ground shadow and close contact beneath each boot.
    at(-102,394,-.21);
    soft(0,0,262,34,"#100e13b5","#12101200","#0e0e13a2");back();
    soft(-73,362,66,13,"#100e11e5","#15121800");
    soft(61,341,67,13,"#101014cc","#100f1200");
    leg(false,-foot);
    leg(true,foot);
    at(0,181,lean);c.translate(0,-181+1.9*sway);
    const balanceX=-105+6*sway-reaction*8;
    const balanceY=129+sin(t*3)*4-reaction*43;
    arm(-46,83,-67,148+sin(t*4)*4,balanceX,balanceY);
    at(balanceX,balanceY,.13+sway*.08,.88);fist(true);back();
    coatBody();
    at(-8+(dazed?-9:0),3.5+sin(t*3)*1.7+hit*6,dazed?-.15:sin(t*2)*.038-hit*.11-.044);
    portrait();
    const blink=clamp((.078-Math.abs((t+1)%5.13-.546))*14);
    if(blink>0){
      c.save();c.globalAlpha=blink;
      oval(-9.59,34,4.63,.981,"#613324");
      oval(6.98,34,4.63,.981,"#8f5434");
      back();
    }
    back();
    const chamber=[
      [71,21,-.96,104,56], [131,62,1.3,94,112],
      [49,179,2.04,86,124], [-39,92,-1.38,31,144]
    ];
    const finish=[
      [5,135,2.75,61,132],[-45,94,-1.51,31,145],
      [17,59,-.54,79,109],[112,91,1.53,92,122]
    ];
    const idle=[91+5*sway,113-sway*5,.32+.064*sway,69,137];
    const pose=dazed ? [114,149,2,89,125] :d.phase==="tell"?chamber[d.dir]:striking?finish[d.dir]:idle;
    const windup=d.kind==="Treasure"?.82:1.13;
    const amount=d.phase==="tell"?clamp((windup-d.timer)*3.4):
      striking?1-clamp(d.timer/.28)**3:d.phase==="recover"?clamp((.69-d.timer)*2.7):1;
    const from=striking?chamber[d.dir]:d.phase==="recover"?finish[d.dir]:idle;
    const [wx,wy,a,elbowX,elbowY]=from.map((v,i)=>mix(v,pose[i],amount));
    arm(46,83,elbowX,elbowY,wx,wy);
    at(wx,wy,a,1+thrust*.21);enemySword();back();
    back();
    if(d.burn>0) {
      soft(1,157,91,126,"#d264199f","#70120200");
      for(let j=0;j<20;j++) {
        const f=(t*1.5+j*.41)%1;
        const dx=47*sin(j*73)+sin(j+t*5)*10,dy=215-108*f+35*cos(j*4);
        at(dx,dy,sin(j+t*4)*.32,(1-f)*.79);
        soft(0,-14,15,38,"#e5891bcc","#ec6f1900");
        path("M0 0 Q-15 -1 -8 -32 Q2 -14 -6 -57 C16 -40 -6 -14 14 -28 Q14 -10 9 -4Z",
             grad(0,-50,0,0,"#b23a0b00","#e97218ae","#ffdea3"));
        soft(0,-7,5,17,"#fffeba","#f5bc5700");
        back();
      }
    }
    if(hit>0){
      c.save();c.globalAlpha=hit*.61;
      const rot=[.13,-1.1,2.7,1.32][d.guard];
      at(0,126,rot);
      soft(-2,1,6,126,"#fff7c7c7","#de956000");
      path("M4 -90 Q14 -6 29 56",null,"#c68c56",1.3);
      back();back();
    }
    back();
    if(d.bomb>0 && (s.p.weapon!==8 || d.bomb<=.56)){
      at(x-93*scale,ys-12*scale,-.3,scale);
      oval(0,0,12,12,grad(-8,-9,7,9,"#4f4e49","#252427","#110f11"));
      line(5,-9,10,-17,bronze,2);glow(10,-17,15,"#ffdc52","#ffae1200");
      oval(10,-17,1.5,1.5,sun);back();
    }
  }


  // The hands pivot around their grips. The forearms always reach back
  // toward the player's shoulders, including on cross-body parries.
  const hide=(x,y,u,v)=>grad(x,y,u,v,"#170f0e","#39211b","#794a32","#553422","#9a5d3f","#2b201d");
  const brass=(x,y,u,v)=>grad(x,y,u,v,"#2c221c","#987244","#f7dda2","#9d7040","#553b23","#e1bd7e","#433326");
  const blued=(x,y,u,v)=>grad(x,y,u,v,"#0d1114","#353a3f","#75736a","#434849","#1d2226","#968369","#1c1e1e");
  function sleeve(x,y,right=true) {
    const ex=(right?1:-1)*Math.min(half*.96,530),ey=849;
    const a=Math.atan2(y-ey,x-ex)+PI/2;
    const len=Math.hypot(x-ex,y-ey);
    at(x,y,a,right?1:-1,1);
    poly([-28,14,25,14,93,len,-77,len],grad(-63,120,66,100,"#0e1116","#1b2328","#344340","#1d292a","#162224","#3f473e"));
    for(let j=0;j<8;j++) {
      const v=146+nx(j,17)*184;
      const span=29+46*clamp(v/(len+149));
      line(-span,v,span,v+nx(j,17)*38-17,"#06080a9e",1.4);
      line(-span,v-1,span,v+nx(j,17)*38-18,"#b1a38145",.72);
    }
    path("M-41 59 L37 49 57 149 Q37 161 20 170 L-56 151Z",hide(-50,83,46,71),ink,2);
    path("M-25 61 L19 55 35 154 23 165 -26 151Z",
         grad(-31,116,40,118,"#1b1717","#6b4935","#493328","#241b16"));
    path("M-28 71 L-34 142 17 155 38 147 M-23 79 L-27 140 15 149 34 143",null,"#b3825878",3);
    soft(-34,92,21,47,"#0a0a0bae","#1b120d00");
    for(let j=0;j<29;j++){
      const xx=nx(j,4)*69-32,yy=nx(j,131)*61+71;
      line(xx,yy,xx+nx(j,6)*5,yy+nx(j,88)*3,j%2?"#d2ad772c":"#110d0d42",.55);
    }
    for(let j=0;j<2;j++){
      at(j?-1:-2,j?126:71,j?.045:-.123,j?1:.87,1);
      path("M-53 -10 Q0 -2 50 -13 L52 5 Q3 19 -53 8Z",hide(-49,-7,57,11),ink,4);
      path("M-51 -8 Q0 0 49 -10 M-50 6 Q11 14 50 3",null,"#ac795182",2);
      path("M-12 -10 L13 -11 14 10 -11 11Z",brass(-13,-4,11,12),"#241613",3.5);
      path("M-9 -7 H10 V7 H-8Z","#372117");
      line(-9,1,2,1,"#bd9058",2);
      for(let n=0;n<4;n++)oval(-19-7*n,-1,1.7,1.4,"#1b1412");
      rivet(24,-2,2.5);back();
    }
    path("M-30 11 L24 5 34 45 34 58 Q5 64 -35 60 L-41 49Z",hide(-39,33,31,18),ink,3);
    path("M-38 40 L29 18 32 26 -39 51Z",grad(-43,35,32,17,"#513322","#ad8557","#463121","#6a3f23"));
    path("M-35 56 Q-9 60 34 53 M-32 10 L29 22",null,"#c1956882",3.4);
    back();
  }
  function fingers() {
    path("M-36 3 Q-34 -29 -15 -31 Q32 -36 33 -14 L35 11 21 43 Q10 54 -21 48 L-39 21Z",
         hide(-32,34,15,-21),ink,3);
    for(let j=0;j<4;j++){
      at(3-j*1.7,-24+j*15,-.07-j*.014,1-j*.05,1);
      path("M-13 -3 Q-11 -9 -5 -9 L11 -9 Q24 -10 29 -2 Q32 7 24 10 L8 11 -5 9 Q-19 9 -13 -3Z",
           grad(0,-9,1,11,"#241614","#80533a","#72432c","#4c2c21","#1a1413"),ink,3);
      path("M-9 -3 C-5 -9 10 -8 17 -6 Q24 -4 24 1 Q17 -5 8 -3 L-1 0Z","#c8996d72");
      path("M8 -7 Q2 -4 7 6 M12 -6 Q8 -2 11 3 M20 -6 Q18 -1 19 4",null,"#321c17a8",2.6);
      oval(1,-2,6.1,3.9,"#d0986d37");
      back();
    }
    path("M-35 27 Q-51 6 -31 -11 Q-22 -20 -6 -21 L5 -21 Q13 -19 8 -9 L-5 3 Q-14 12 -11 30Z",
         grad(-28,-19,-15,20,"#392119","#85573c","#aa6f44","#543328","#301f1b"),ink,3.8);
    path("M-36 1 Q-26 -16 -6 -18 M-30 -1 Q-25 -6 -21 -6 M-22 -9 Q-23 -4 -17 2 M-19 -11 L-15 -3",null,"#d09d68ac",2.9);
    path("M-8 -18 Q3 -23 9 -17 Q9 -12 2 -9 L-6 -6 -12 -9Z",
         grad(-5,-19,4,-7,"#7c4936","#c4805a","#74412e"),"#391d19",1.8);
    line(-6,-16,3,-18,"#f3c68999",1.2);
    for(let j=0;j<9;j++)line(-31+j*1.3,15+2.8*j,-29+j*1.2,15.9+2.8*j,"#b08763",.8);
  }
  function openHand(x,y,scale) {
    sleeve(x,y,false);
    at(x,y,.31+sin(t*2)*.045,scale);
    // Open left hand. Each finger bends independently at the proximal joint.
    const palm="M-36 46 Q-63 19 -57 -18 L-53 -30 -31 -40 3 -44 38 -26 37 -3 Q26 33 8 53Z";
    path(palm,hide(-59,21,42,-31),ink,3);
    const shape=[[-48,-16,-.24,46,8],[-29,-28,-.12,64,9.8],[-8,-37,.04,74,10],[16,-31,.27,66,10]];
    for(let i=0;i<4;i++){
      const [x,y,a,h,r]=shape[i];
      at(x,y,a+sin(t*2.19+i)*.05);
      const half=h*.52;
      line(1,5,0,-half,"#341f16",r*2.1);
      line(0,2,0,-half,grad(-r,0,r,0,"#261814","#88583b","#67412c","#39251a"),r*1.98);
      oval(0,-half,r,r*.97,grad(-r,-half,r,-half,"#271711","#805039","#ad764d","#332016"));
      at(0,-half,.22+.08*sin(t*2.1+i));
      const tip=h-half;
      line(0,-3,0,-tip,"#582e20",r*1.77);
      line(0,-3,0,-tip,grad(-r,-3,r,-2,"#3b211d","#945639","#c98c5b","#763f28"),r*1.61);
      oval(1,-tip,6.3,7.5,grad(-6,-tip,7,-tip,"#78422d","#d59864","#c08755","#69422b"));
      line(-4,-tip+4,1,-tip+3,"#642e23",.66);
      line(-6,-tip+7,2,-tip+6,"#723a24",.58);
      line(-3,-tip-4,4,-tip-5,"#e2b17f",.74);
      back();
      line(-5,-half+1,6,-half+3,"#221515",1.4);
      line(-5,-half,4,-half+1,"#ddab707d",1.1);
      line(-5,-2,-6,-half+9,"#deac774a",.81);
      back();
    }
    path("M-7 30 Q1 -3 21 -7 Q39 -10 52 -25 Q63 -38 74 -32 Q79 -20 62 -8 Q52 -2 46 16 L17 44 7 51Z",
         grad(15,12,72,-21,"#45251a","#8a563b","#543022","#b67248","#d89a68"));
    path("M36 -14 Q44 -7 48 0 M33 -12 L39 2 M59 -26 Q66 -30 73 -28 M-41 11 Q-22 20 -20 31 M-48 -4 Q-13 6 7 -9 M-28 -20 L-18 7",
         null,"#231919a3",3.3);
    path("M-59 6 L9 43 22 38 15 50 -31 54 -50 42Z M-53 35 L-15 4 3 10 -33 48Z",
         hide(-46,20,5,41),ink,3);
    path("M-56 13 L9 48 M-43 37 L-15 12",null,"#b1794682",2.8);
    rivet(-37,32,4.3);
    back();
  }

  function blade(id) {
    const cutlass="M-17 -48 C-26 -186 -26 -312 25 -417 Q3 -315 13 -188 L17 -47Z";
    const rapier="M-7 -59 L1 -452 8 -61Z";
    const broad="M-25 -54 L-18 -351 1 -431 18 -350 27 -54Z";
    const outline=[cutlass,rapier,broad][id];
    const glint=-286+sin(t*1.53)*53+71*swing;
    path(outline,grad(1,-425,6,-55,"#fceaca","#6c726e","#a3a69f","#37444d","#83847a","#273844","#55595a","#181d20"),"#111516",3);
    clip(outline);
    if(id===0) {
      path("M-15 -47 Q-26 -294 23 -409 Q-8 -269 -6 -51Z",
           grad(0,-406,0,-58,"#cdbd9c","#fff2be","#e9d9c2","#7c94a0","#c9d0c7","#726e6b","#a6b1bd"));
      path("M-6 -54 Q-14 -277 18 -382 Q-10 -255 -2 -49Z",
           grad(0,-401,0,-49,"#acafa6","#373e3e","#627180","#171c20","#687078"));
      path("M7 -64 Q-1 -235 17 -346 Q3 -253 13 -59Z","#19222696");
    } else if(id===1) {
      path("M-8 -48 L0 -452 1 -47Z",grad(0,-423,0,-54,"#e5cfa4","#f7e4bf","#879190","#bccdcf"));
      line(1,-62,1,-342,"#334147",1.38);
    } else {
      path("M-26 -48 L-19 -340 1 -430 -9 -341 -14 -48Z",
           grad(-4,-415,1,-53,"#d7b785","#fff3d3","#afbac3","#6d828c","#ceccc4"));
      path("M-7 -57 L-4 -334 0 -375 6 -327 9 -53Z",
           grad(0,-367,1,-43,"#6d7477","#3d454a","#1f2325","#636d70","#1c2123"));
      path("M24 -55 L12 -333 1 -407 18 -335 26 -53Z","#263844bd");
      line(-6,-65,-2,-320,"#a5a9a994",2.1);
    }
    for(let i=0;i<110;i++){
      const x=nx(i,83)*51-26,y=-46-nx(i,43)*398;
      line(x,y,x+nx(i,12)*5,y-1,i%3?"#f6dea645":"#150e0fb3",.24+nx(i,3)*.42);
    }
    for(let i=0;i<17;i++){
      const x=nx(i,9)*30-17,y=-41-nx(i,7)*142;
      oval(x,y,nx(i,4)*.9+.2,nx(i,36)*1.47,"#703c2575");
    }
    rect(-29,glint-75,64,140,grad(0,glint-57,14,glint+69,
         "#c7a37300","#ffe1924b","#fff1beac","#e1e5da38","#bbc4b700"));
    rect(-30,glint-7,69,22,grad(0,glint-6,13,glint+12,"#ffefbd00","#fff3daba","#c2c9c600"));
    back();
    path(["M-17 -51 Q-28 -304 25 -416","M-7 -68 L1 -450","M-25 -58 L-18 -349 1 -430"][id],
         null,"#fff1c9",2.9);
    const high=id===0?-10:(id===1?-3:-20);
    at(high,glint,-.45);
    soft(0,0,42,38,"#ffd79a60","#f6ce6d00");
    soft(0,0,28,1.3,"#fff3c7e3","#fff1b300");
    soft(0,0,2,12,"#ffedbed9","#f4ddac00");
    back();

    // Leather-wrapped grip and cast brass hand guard.
    line(0,-63,0,75,hide(-14,-48,14,-47),27);
    for(let i=0;i<15;i++)line(-13,-53+i*8,13,-48+i*8,"#120e0f",1.21);
    if (id===0) {
      const basket="M-56 -56 C-93 17 -51 88 4 76 L9 63 C-46 57 -65 6 -36 -50Z";
      path(basket,brass(-75,-25,-41,-30),"#2d1c19",3.4);
      path("M-57 -53 Q-99 53 -3 75 M-42 -47 Q-75 22 -15 57",null,"#edad6295",3.3);
      path("M-49 -54 C-105 -22 -103 44 -27 61 M-36 -53 Q-83 13 -25 62",null,"#36251a",22);
      path("M-49 -54 C-105 -22 -103 44 -27 61 M-36 -53 Q-83 13 -25 62",null,brass(-81,-45,-65,42),15);
    }else if(id===1){
      const loops="M-46 -50 Q-75 -112 -16 -105 Q4 -59 36 -106 Q80 -91 23 -38 M-50 -60 C-132 -40 -51 76 -3 71";
      path(loops,null,"#160e0f",20);
      path(loops,null,blued(0,-102,4,31),13);
      path(loops,null,"#f0d69d",2.1);
      path("M-44 -54 Q-45 -94 0 -91 Q47 -91 48 -53Z",blued(-42,-61,42,-62),ink,3);
    }
    const metal=id===1?blued:brass;
    const hiltShape=id===2?
      "M-91 -78 Q-82 -52 -50 -58 L0 -65 47 -59 Q78 -52 91 -74 Q96 -50 64 -44 L25 -46 0 -36 -18 -43 -67 -44 Q-87 -49 -91 -78Z":
      "M-67 -68 Q-25 -50 26 -60 Q58 -66 63 -80 L70 -78 Q59 -44 16 -43 L-39 -40 -60 -51Z";
    path(hiltShape,metal(-17,-73,-10,-36),"#291f18",3.8);
    if(id===0)path("M-58 -63 Q39 -40 63 -75",null,"#fcdea3",3.2);
    if(id===2)path("M-87 -69 Q-71 -44 -51 -52 L0 -57 52 -51 Q82 -45 90 -66",null,"#e4b56f",3);
    oval(0,-54,17,14,metal(-17,-53,16,-56),"#352313",3.4);
    oval(0,-54,11,10,"#352d22",gold,2.2);
    path("M0 -64 L2 -56 9 -54 2 -52 0 -45 -2 -52 -9 -54 -2 -56Z",gold);
    for(let i=0;i<5;i++)rivet(-21-i*6,-49-i,1.15);
    oval(0,71,18,14,metal(-17,66,19,74),"#191415",4);
    oval(0,80,12,5,metal(-11,79,8,81));
    fingers();
  }

  function gun(id) {
    const y=id===3?-255:id===4?-294:-368;
    const stock=grad(-33,-80,30,-75,"#24191a","#532818","#8e522e","#4d271b","#754026","#2d1612");
    const grip=id===3?
      "M-28 -91 L-24 -24 C-18 3 -7 42 24 70 L48 89 Q69 93 75 70 C45 36 31 22 29 -24 L27 -114Z":
      "M-22 -96 L-19 -12 Q-26 64 -31 103 L-59 392 66 392 31 54 26 -99Z";
    path(grip,stock,ink,3);
    clip(grip);
    for(let i=0;i<46;i++){
      at(-42+86*nx(i,9),nx(i,51)*113-34,0,.6+nx(i,41),nx(i,112));
      path("M-1 0 Q-2 51 68 95",null,i%4?"#1e0e0e8a":"#d8ab7779",1.84);
      back();
    }
    path("M25 14 Q37 49 72 68 M17 21 Q23 54 59 74",null,"#d0aa7573",3.3);
    if(id===3){
      path("M20 65 Q59 91 71 61 L83 83 57 99 32 91Z",brass(29,63,72,68));
      rivet(58,76,3);
    }
    back();
    const trigger="M-23 -51 C-64 -44 -57 8 -23 4 Q-12 4 -4 -5 M-24 -42 Q-44 -34 -34 -15";
    path(trigger,null,"#231616",22);path(trigger,null,brass(-51,-30,-27,-34),15);
    poly([-30,-35,-22,y+13,22,y+12,30,-46,13,-21],stock,ink,4);
    poly([-22,-64,-15,y,15,y,21,-62],blued(-17,-169,18,-169),"#1a191a",3.2);
    poly([-9,-78,-7,y+4,6,y+4,11,-76],
         grad(1,y,2,-73,"#99917a","#4a5358","#596065","#23282c","#4f5555"));
    line(-9,-90,-7,y+5,"#f4dcb685",1.2);
    line(10,-76,6,y+8,"#1b1c1e",1.12);
    line(-14,-94,-11,y+25,"#e0d5b26b",.77);
    const ring=(r,v,b=8)=>{
      poly([-r,v-b/2,r,v-b/2,r+1,v+b/2,-r-1,v+b/2],brass(-r,v,r,v),ink,3.6);
      line(-r+1,v-b/2,r-1,v-b/2,"#f8d89a99",.86);
      line(-r+1,v+b/2,r-1,v+b/2,"#140f10",1.26);
    };
    if(id===4){
      const bell="M-20 -194 Q-27 -263 -51 -294 L53 -294 Q28 -261 20 -194Z";
      path(bell,brass(-44,-283,52,-283),ink,3);
      clip(bell);
      soft(-14,-202,18,95,"#f1cd80a3","#db8c4100");
      soft(-23,-267,21,54,"#985c34aa","#ad8e4900");
      for(let i=0;i<95;i++){
        const x=nx(i,76)*84-42,v=-294+nx(i,77)*95;
        line(x,v,x*.96,v+nx(i,11)*6,i%3?"#361d126f":"#ffd5979b",.48);
      }
      back();
      oval(.8,-294,53,9.1,brass(-50,-301,52,-296),"#181314",3);
      oval(1,-294,47,6.9,"#160e0f");oval(-1,-292,44,4.4,"#3c2b1e");
      ring(46,-282,5);ring(42,-275,3.5);ring(23,-196,6);
    }else{
      ring(17,y+10,4);ring(20,y+34,6);
      ring(22,id===5?-201:-171,8);
      if(id===5){
        ring(20,y+115,8);
        line(19,-130,15,-364,"#24160e",4.4);
        line(18,-128,14,-363,"#ac7a3d",1.3);
        oval(15,-361,3.2,9,brass(12,-359,19,-359));
      }
      path("M-3 -209 L0 -222 3 -209Z","#110f12");
      oval(0,y+2,2.6,5,"#231b17","#ac7a40",2.4);
    }
    for(let i=0;i<76;i++){
      const x=nx(i,19)*28-14,v=-98+nx(i,44)*(y+113);
      line(x,v,x+nx(i,97)*2,v-.7,i%2?"#ffe4bc6b":"#0f0f105c",.36+nx(i,31)*.66);
    }
    ring(25,-95,6);ring(23,-86,3.5);
    path("M-23 -83 L22 -84 Q32 -54 17 -43 Q10 -33 -11 -38 L-24 -56Z",
         blued(-25,-81,18,-77),"#1b1917",4);
    path("M-6 -67 L-4 -77 3 -77 6 -67Z","#15181c");
    line(-5,-68,4,-68,"#d6b073",1.4);
    path("M-15 -64 Q-8 -69 1 -59 L13 -68 M-8 -62 L1 -55 9 -61",null,"#b7956687",2.2);
    // Flash pan, cock, jaws and chipped flint sit off the top plane of the barrel.
    path("M13 -83 L36 -107 50 -74 35 -46 13 -45Z",blued(12,-70,51,-74),ink,4.4);
    path("M19 -76 Q53 -98 39 -127 L33 -133 41 -146 Q50 -137 55 -119 Q69 -86 39 -64 L42 -54 16 -63Z",
         blued(21,-121,58,-104),"#181719",4);
    path("M43 -126 Q64 -100 37 -75 M23 -69 L33 -66",null,"#e8d1a18a",3.9);
    oval(48,-107,4.4,10,"#171719","#987b4f",2.4);
    path("M21 -145 L55 -153 56 -147 22 -138Z M24 -129 L50 -136 53 -129 24 -121Z",
         blued(27,-151,42,-128),"#151415",3);
    path("M15 -136 L22 -142 39 -144 38 -132 26 -129Z",grad(26,-141,31,-130,"#d0b991","#77604b","#3c332b"));
    line(36,-149,34,-160,"#382a24",4.5);rivet(34,-160,5);
    rivet(25,-62,8);line(21,-66,28,-60,"#2e1e15",1.4);
    path("M14 -111 Q19 -119 27 -122 L29 -101 42 -101 35 -94 18 -96Z",
         blued(15,-120,38,-94),ink,3.1);
    fingers();
    // Smoke hangs for part of the reload cycle even after the kick fades.
    const age=[2.6,3.8,4.4][id-3]-(d.reload||0);
    if(swing>.04 || (age>=0 && age<1.18)){
      const f=swing>0?(1-swing)*.32:age;
      const life=clamp(1-f/1.18);
      for(let i=0;i<15;i++){
        const x=sin(i*7)*f*122+f*39,v=y-7-f*162-27*cos(i*8);
        c.save();c.globalAlpha=life*.59;
        soft(x,v,32+79*f,22+66*f,"#f2e4cfae","#bcb6ae00","#d4c2aa5f");back();
      }
      if(swing>.45){
        const strength=clamp((swing-.45)*3.4);
        c.save();c.globalAlpha=strength;
        glow(0,y,179,"#ffe6aadf","#f4901300");
        soft(0,y-40,79,99,"#fffdeb","#ff971800","#ffd691c9");
        for(let i=0;i<14;i++){
          const x=sin(i*3.5)*nx(i,4)*127;
          line(x*.6,y-nx(i,9)*87,x,y-nx(i,9)*107,"#fffbd9e0",.3+nx(i,2)*1.42);
        }
        soft(0,y-21,34,65,"#fffde1","#ffe3a100");
        soft(25,-111,35,35,"#ffd798","#ec810600");
        back();
      }
    }
  }
  function thrown(id) {
    if(id===6) {
      path("M-11 -37 L-16 -136 3 -221 15 -133 13 -38Z",
           grad(-6,-205,15,-57,"#948a72","#afc3c3","#485256","#777870","#454445"),ink,3);
      path("M1 -42 L3 -201 13 -124 8 -38Z","#354048");
      path("M-10 -48 L-15 -138 3 -218 -7 -132 -5 -46Z",
           grad(-4,-206,1,-51,"#f1d299","#dce2d7","#a3b0b1","#eee5cf"));
      soft(-9,-161,23,1.9,"#fff0bd","#ffcd7500");
      path("M-25 -49 L19 -52 27 -44 -25 -38Z",brass(-27,-51,28,-44),ink,5);
      line(0,-39,0,43,hide(-9,-37,9,-36),18);
      oval(0,47,11,13,null,brass(-10,40,10,53),4.5);
      return;
    }
    const y=id===7?-207:-116;
    if(id===7) {
      const flask="M-38 22 Q-42 -39 -40 -78 Q-41 -98 -17 -113 L-16 -169 H14 L17 -113 Q39 -102 40 -86 L41 19Z";
      path(flask,grad(-40,-84,39,-84,"#0b1815","#32503a","#67512c","#38321f","#4c5038","#151914"),ink,4);
      clip(flask);
      path("M-39 -79 Q-8 -69 48 -85 L45 40 -40 40Z",
           grad(-38,-37,38,-36,"#1b1915","#502319","#613320","#352011","#261f13"));
      line(-35,-78,35,-82,"#a1562583",1.3);
      soft(-20,-103,18,16,"#ffdf915d","#ffba5e00");
      path("M-32 8 Q-29 -66 -33 -81 L-24 -91 L-25 18Z M-5 -157 L-2 -126 -4 -116 -10 -122 -10 -157Z","#f2e7b151");
      path("M31 -96 Q43 -73 36 -44 L34 -78Z M-30 -89 L-28 -41 -26 -55Z","#fff1b182");
      back();
      for(let i=0;i<4;i++)rope(-40,-60+i*5,41,-68+i*8,4);
      path("M-19 -167 L17 -168 19 -156 -20 -155Z",hide(-17,-166,17,-157),ink,3);
      path("M-11 -166 Q-35 -197 -3 -205 L17 -202 13 -194 Q-18 -198 5 -164Z",
           grad(-13,-191,-2,-181,"#342019","#b58255","#7a4835","#bfa074"),ink,2.5);
      line(-16,-182,-4,-169,"#c9a675",1.5);
    } else {
      const g=c.createRadialGradient(19,-71,1,6,-49,68);
      g.addColorStop(0,"#858071");g.addColorStop(.24,"#47443e");g.addColorStop(.59,"#242628");
      g.addColorStop(.9,"#101214");g.addColorStop(1,"#292726");
      oval(0,-37,53,53,g,"#161212",4);
      for(let j=0;j<150;j++){
        const r=50*Math.sqrt(nx(j,6));
        oval(r*cos(3.38*j),-37+r*sin(3.38*j),.42+.76*nx(j,4),.7,j%3?"#0c0b0b7d":"#f1d2ab51");
      }
      path("M-14 -88 L-13 -102 13 -102 16 -87Z",blued(-14,-95,16,-94),ink,3);
      rope(1,-103,11,-118,5);
      path("M-52 -53 Q-15 -35 52 -50 M-51 -51 Q-12 -34 51 -47",null,"#151616",4);
      path("M-51 -51 Q-17 -33 50 -47",null,"#8e7d61",1.5);
    }
    const flicker=sin(t*32);
    at(9,y,.12*sin(t*15),1,1+flicker*.19);
    glow(0,-8,67,"#ffb030ba","#ff8e1a00");
    if(id===7) {
      soft(1,-21,13,32,"#ffab38","#e85a0000");
      path("M-7 4 C-11 -4 -15 -12 -5 -28 L-5 -20 Q8 -30 -2 -45 Q19 -33 10 -7 L19 -20 Q19 6 -7 4Z",
           grad(4,-42,0,4,"#e1551100","#ff7e1597","#ffbd41","#ffedb5"));
      soft(-1,-6,7,16,"#fffed1","#fffed100");
    }else{
      soft(1,-4,8,8,"#ffed8b","#fb7d0f00");
      for(let j=0;j<7;j++){
        const a=t*13+j*.922;
        line(12*cos(a),12*sin(a),21*cos(a),21*sin(a),"#f6c06e",.88);
      }
    }
    back();
  }

  function player() {
    const id=s.p.weapon;
    const x=clamp(half*.52,143,310);
    const y=586+bob*1.4;
    const reach=clamp(half/420,.67,1);
    const beat=sin(PI*swing);
    let px=x+7*sway,py=y+6*cos(t*2.7),a=-.23;
    const openX=-clamp(half*.61,135,363);
    const openY=614+6*cos(t*2.2);
    if(d.block && id>=3) {
      // The leather vambrace lets the crew guard even with a pistol in hand.
      const [bx,by,angle]=[
        [60,189,1.3],[x*.59,409,.34],[-55,551,.87],[-x*.72,465,-.18]
      ][d.guard];
      sleeve(bx,by,false);
      at(bx,by,angle,-reach,reach);
      fingers();
      back();
      px+=22;py+=24;
      sleeve(px,py);
      at(px,py,-.15,reach);
      if(id<6)gun(id);
      else {thrown(id);fingers();}
      back();
      return;
    }
    if(id<3){
      const pose=d.block?[
        [x*.68,184,-1.46], [x*.78,552,-.07], [x*.72,593,-1.36], [-x*.62,521,.04]
      ][d.guard]:[
        [px,py,-.23], [px*1.19,py-33,.39], [px*.76,py+38,-.73], [px*.75,py+13,-.87]
      ][d.guard];
      [px,py,a]=pose;
      if(swing>0) {
        // A single attack sweeps across the chosen axis and returns to guard.
        const kick=sin((1-swing)*tau)*beat;
        const [tx,ty,angle]=[
          [143,380,-1.08],[-92,535,-1.82],[119,352,-.36],[307,465,.43]
        ][d.guard];
        px=mix(px,tx*reach,beat);py=mix(py,ty,beat);
        a=mix(a,angle,beat)+kick*.63;
        at(0,369,[0,1.24,PI,4.71][d.guard]);
        c.globalAlpha=beat*.31;
        path("M-67 -249 Q-134 -2 21 222 Q-80 -16 -67 -249Z","#cbd9dd88");
        path("M-148 -207 Q-129 -41 -42 119",null,"#eed8ac",3.3);
        back();
      }
      if (!d.block || d.guard!==3)openHand(openX,openY,.83*reach);
      sleeve(px,py);
      at(px,py,a+.015*sway,reach);
      blade(id);
      back();
    } else if (id<6) {
      const kick=sin(swing*PI*.65);
      px-=44;py+=kick*50;
      const targetX=-side*clamp(half*.31,55,148);
      a=Math.atan2(targetX-px,py-302)+kick*.18;
      if(id===3)openHand(openX,openY,.83*reach);
      else {
        const u=px+sin(a)*reach*127, v=py-cos(a)*reach*127;
        sleeve(u-18,v,false);
        at(u-19,v,a,-reach,reach);fingers();back();
      }
      sleeve(px,py);
      at(px,py,a,reach);gun(id);back();
    } else {
      openHand(openX,openY,.83*reach);
      px-=99*beat;py-=76*beat;
      a+=.06*sway-.54*beat;
      sleeve(px,py);
      at(px,py,a,reach);
      if(swing<=.03 || swing>.82)thrown(id);
      fingers();back();
      if(swing>.03 && swing<=.82){
        const f=1-swing/.82;
        const tx=-side*clamp(half*.31,55,148);
        at(mix(px,tx,f),mix(py,431,f)-sin(f*PI)*143,f*6.3,reach*(1-f*.79));
        thrown(id);
        back();
      }
    }
  }



  function powderMist() {
    // Smoke and floating embers drift across the far rail on the trade wind.
    for (let j=0;j<12;j++) {
      const k=j%2?1:-1, f=(t*.053+j*.119)%1;
      const x=k*(376+nx(j,8)*221)-79*f;
      const y=325-94*f+25*sin(j*34+t*.2);
      const r=61+f*117;
      c.save();c.globalAlpha=sin(f*PI)*.74;
      soft(x,y,r,r*.44,"#e5c08941","#ae988100","#d8b9922b");back();
    }
    c.save();c.globalAlpha=1-storm;
    soft(248,201,266,228,"#ffdda438","#ffd48000");
    soft(257,193,162,32,"#ffe3b02c","#efb77b00");
    for(let i=0;i<27;i++) {
      const f=(t*(.025+nx(i,2)*.044)+nx(i,99))%1;
      const x=half-2*half*f+24*sin(i+f*7);
      const y=187+nx(i,71)*343-f*65+12*sin(i*5+t*.9);
      const r=.46+nx(i,97)*.41;
      if(i%3)oval(x,y,r,.62*r,"#ffe49e7d");
      else line(x,y,x+2,y-1.6,"#ffe5b677",.73);
    }
    back();
    if(storm<.005)return;
    c.save();c.globalAlpha=storm*.66;
    rect(-half-83,-39,half*2+166,830,grad(0,-30,0,806,"#13203484","#1b344657","#1a2332b4"));
    soft(-109,511,393,112,"#7293a63a","#7399b200");
    // Puddles break the reflected light across the boards.
    for(let i=0;i<93;i++){
      const v=nx(i,11),x=(nx(i,22)-.5)*half*2.12,y=386+v*v*341;
      const r=2+16*nx(i,18);
      oval(x,y,r*(.56+v),.18+v*nx(i,14),"#bce2f14b");
      if(i%2){
        const f=(t*3.4+i*.137)%1;
        c.globalAlpha=(1-f)*storm*.64;
        oval(x,y,(f+.1)*r*.7,f*(1.8+v*2.8),null,"#c9eafb",.7);
      }
    }
    back();
  }
  function rain(){
    if(storm<.005)return;
    c.save();
    c.globalAlpha=storm;
    rect(-half,0,half*2,720,"#10263e33");
    if(flash>.01){
      c.globalAlpha=flash*.28;
      rect(-half,0,half*2,720,"#bedfff");
    }
    const gust=.31+.08*sin(t*1.31);
    for(let i=0;i<254*storm;i++){
      const depth=nx(i,27);
      const y=((t*(.85+1.37*depth)+nx(i,39))%1)*816-66;
      const x=nx(i,18)*(half*2+348)-half-32-gust*y;
      const len=9+depth*depth*40;
      c.globalAlpha=storm*(.14+.13*depth);
      line(x,y,x-len*gust,y+len,"#e4f5fa",.4+depth*.76);
    }
    back();
  }
  function effects() {
    const parry=d.phase==="stun" && d.reply>.72;
    if(hit>0 || parry){
      const energy=parry?clamp((d.reply-.72)*2.1):hit;
      const tx=-side*clamp(half*.31,55,148);
      at(tx+(parry?55:0),360);
      c.globalAlpha=energy;
      soft(0,0,100,83,parry?"#fff7dca3":"#ffa6505f","#f7a53500");
      const f=1-energy;
      for(let i=0;i<(parry?51:18);i++){
        const angle=i*2.485;
        const r=12+f*(46+155*nx(i,1));
        const vx=sin(angle),vy=-cos(angle);
        const x=vx*r,y=vy*r+f*f*147;
        const len=1+energy*(3+nx(i,2)*16);
        line(x,y,x+vx*len,y+(vy+f)*len,i%2?"#fff0bd":"#ffb246",.48+nx(i,92)*1.02);
        if(i%4===0)soft(x,y,5,5,"#ffad445a","#f0821b00");
      }
      back();
    }
    rain();
    // Atmospheric falloff and subtle fine grain tie the player, deck and sky together.
    const corners=c.createRadialGradient(0,328,111,0,338,Math.hypot(half,376));
    corners.addColorStop(0,"#0c101100");corners.addColorStop(.62,"#1111160e");corners.addColorStop(1,"#0b0d12a6");
    rect(-half,0,2*half,720,corners);
    rect(-half,0,2*half,155,grad(0,0,0,155,"#0a101ebf","#15182440","#06132d00"));
    rect(-half,560,2*half,160,grad(0,558,0,720,"#07122700","#11151c3a","#081118e4"));
    if(hurt>0){
      c.save();c.globalAlpha=hurt*.9;
      const shade=c.createRadialGradient(0,360,73,0,360,Math.hypot(half,360));
      shade.addColorStop(0,"#e0351d00");shade.addColorStop(.66,"#ae38145c");shade.addColorStop(1,"#7b170efb");
      rect(-half,0,2*half,720,shade);back();
    }
    const grain=material("grain");
    if(grain)c.drawImage(grain,-half,0,2*half,720);
  }

  at(w/2,0,0,h/720);
  c.lineCap=c.lineJoin="round";
  at(shudder,shudder*.75);
  sky();
  at(0,bob*.35,roll*.28);
  deck();
  powderMist();
  pirate();
  back();
  player();
  back();
  effects();
  back();
}

/** Materials are generated locally and lazily. Preloading is optional. */
const duelSurfaces=(()=>{
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const mix=(a,b,f)=>a+(b-a)*f;
  const nx = (() => {
    // Fixed noise table for the grain of timber, rolling clouds and salt haze.
    const a = new Float32Array(256*256);
    let seed=1788;
    for(let i=0;i<a.length;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;a[i]=seed/4294967296;
    }
    return (x,y)=>{
      const i=Math.floor(x),j=Math.floor(y);
      let fx=x-i,fy=y-j;
      fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
      const p=(j&255)*256,q=((j+1)&255)*256,u=i&255,v=(i+1)&255;
      const A=a[p+u]+fx*(a[p+v]-a[p+u]),B=a[q+u]+fx*(a[q+v]-a[q+u]);
      return A+fy*(B-A);
    };
  })();
  const noise=(x,y)=>.48*nx(x,y)+.26*nx(x*2.03,y*2.12)+.15*nx(x*4.35,y*4.51)
    +.075*nx(x*9.11,y*9.32)+.035*nx(x*19.2,y*18.71);
  const sq=x=>x*x;
  const textures = Object.create(null);
  function raster(id,width,height,fn) {
    if(textures[id])return textures[id];
    let target;
    if(typeof OffscreenCanvas!=="undefined")target=new OffscreenCanvas(width,height);
    else if(typeof document!=="undefined" && typeof document.createElement==="function"){
      target=document.createElement("canvas");target.width=width;target.height=height;
    }else return null;
    const b=target.getContext("2d");
    if(!b || !b.createImageData)return null;
    const img=b.createImageData(width,height);
    fn(img.data,width,height);
    b.putImageData(img,0,0);
    return textures[id]=target;
  }

  function skyPixels(a,w,h) {
    const mist=nx;
    for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
      const x=(i/w-.5)*2070,y=j/h*395-395;
      const up=Math.pow(-y/395,.63),sx=x-267,sy=y+87;
      const sunD=sx*sx+sy*sy;
      const aura=1/(1+sunD*.000045);
      const n=noise(x/225+10,y/99+2);
      const f=noise(x/128+n*2+66,y/65+n*1.9);
      const fine=mist(x/7,y/4);
      const cloud=clamp((f*.67+n*.4+.05*fine-.53)*6.1)*clamp(-y*.023);
      const edgeLit=(1-cloud)*cloud*4;
      const dark=1-up*.57;
      const light=(.33+aura*.44)*dark;
      let r=204-181*up,g=178-126*up,b=139-72*up;
      r+=aura*92;g+=aura*44;b+=aura*4;
      const shadow=clamp((n-.38)*3);
      const soft=(1-shadow*.67)*57;
      r=mix(r,45+soft+145*light,cloud);
      g=mix(g,52+soft*.81+96*light,cloud);
      b=mix(b,59+soft*.6+57*light,cloud);
      const rim=edgeLit*light;
      const flare=1/(1+sunD*.00064);
      const sunSpot=clamp((28-Math.sqrt(sunD))*.92)*(1-cloud*.85);
      const grain=(mist(i,j)-.5)*5;
      a[k]=r+rim*49+flare*121+sunSpot*202+grain;
      a[k+1]=g+rim*33+flare*92+sunSpot*148+grain;
      a[k+2]=b+rim*13+flare*45+sunSpot*91+grain;
      a[k+3]=255;
    }
  }
  function seaPixels(a,w,h) {
    for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
      const x=(i/w-.5)*2070,y=j/h*171;
      const f=y/171,px=x/(4+27*f),py=77*Math.log(3+y);
      const n=noise(px*.53+2,py*.63);
      const rip=nx(px*.48+n*1.4,py*.26+1);
      const n2=nx(px*2.21,py*.47);
      const wave=(n*.54+rip*.33+n2*.13-.49);
      const flash=clamp((wave-.12)*7)*clamp(1-Math.abs(x-267)/(74+2*y));
      const sunlit=1/(1+sq((x-267)/(115+y)));
      const haze=1/(1+y*.12);
      const foam=clamp((rip-.83)*5)*clamp((n-.56)*5);
      const lum=(wave*100+foam*73)*clamp(y*.3);
      const spec=sunlit*(44+wave*97)+224*flash;
      a[k]=21+lum*.62+spec+haze*142;
      a[k+1]=58-26*f+lum*.92+spec*.78+haze*94;
      a[k+2]=70-31*f+lum+spec*.5+haze*54;
      a[k+3]=255;
    }
  }

  function plankPixels(a,w,h) {
    // Local coordinates on a horizontal timber deck. Perspective increases
    // apparent plank width and the distance between butt joints toward camera.
    for(let j=0,k=0;j<h;j++){
      const y=377+434*j/h;
      const z=472/(y-278);
      const scale=(y-278)*.168;
      for(let i=0;i<w;i++,k+=4) {
        const x=(i/w-.5)*2280;
        const board=x/scale;
        const b=Math.floor(board);
        const u=board-b;
        const v=z+.47*nx(b*17,2)+b*.376;
        const f=v-Math.floor(v);
        const grain=nx(u*3+b*24,v*3);
        const swell=nx(u*8+b*42,v*1.92);
        const knot=Math.exp(-sq((u-.18-nx(b*17,93)*.64)*7)-sq((f-.47)*32));
        const warp=u+.011*grain+.008*swell+.04*knot;
        const bands=nx(warp*23,v*3.52)+.42*nx(warp*61,v*6.83);
        const crack=nx(warp*124,v*1.59);
        const scratch=nx(warp*11,v*84);
        const salt=nx(i,j);
        const caulk=clamp((.023-Math.min(u,1-u))*76);
        const seam=clamp((.0048-Math.min(f,1-f))*271);
        const reflection=clamp((.027-Math.abs(u-.038))*51)+clamp((.004-Math.abs(f-.009))*174);
        const polished=1/(1+sq((x-263+grain*50)/(91+y*.25)));
        const shade=clamp((y-365)/513);
        const dirt=nx(b*9,Math.floor(v)*7);
        const oil=(bands-.65)*38+(grain-.5)*25+(salt-.5)*22+(scratch-.5)*9+(crack-.5)*25;
        const weathered=(dirt-.5)*35+oil-41*knot;
        const lit=(1-caulk*.72)*(1-seam*.66);
        const lux=reflection*(21+33*dirt)+polished*(44+oil*.56);
        const chalk=(.4*scratch+.6*grain)*21;
        a[k]=((132+weathered)-53*shade+lux)*lit+4;
        a[k+1]=((87+weathered*.8)-39*shade+lux*.78)*lit+10;
        a[k+2]=((50+chalk+weathered*.48)-24*shade+lux*.49)*lit+13;
        a[k+3]=255;
      }
    }
  }


  function cloudBank(a,w,h) {
    for(let j=0,i=0;j<h;j++)for(let x=0;x<w;x++,i+=4){
      const f=j/h;
      const k=noise(x*.014,j*.055);
      const g=noise(x*.008+1.7*k,j*.019+1.2*k);
      const light=14+57*f+71*(k-.5)+46*(g-.53)+38*(f**7);
      a[i]=light*.84;a[i+1]=light+6;a[i+2]=light+15;a[i+3]=255;
    }
  }
  function filmGrain(a) {
    let seed=80145;
    for(let i=0;i<a.length;i+=4){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const b=seed>>>31?247:10;
      a[i]=b;a[i+1]=b;a[i+2]=b;
      a[i+3]=(seed>>>24)&15;
    }
  }
  const recipe={
    sky:[1672,351,skyPixels],
    strait:[1812,196,seaPixels],
    oak:[2120,512,plankPixels],
    grain:[1376,774,filmGrain],
    squall:[932,183,cloudBank]
  };
  const material=id=>raster(id,...recipe[id]);
  const preload=()=>Object.keys(recipe).forEach(material);
  return {nx,material,preload};
})();
drawDuel.preload=duelSurfaces.preload;
