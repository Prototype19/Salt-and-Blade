"use strict";

// Sculpted in ship coordinates. The shark swims toward -Z. Singers and the
// Kraken face +Z. The eight arms can each be posed from a separate origin.
function buildBeast(m, kind) {
  const pi=Math.PI, tau=2*pi, sin=Math.sin, cos=Math.cos;
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const scale=(a,u)=>[a[0]*u,a[1]*u,a[2]*u];
  const sub=(a,b)=>add(a,scale(b,-1));
  const mix=(a,b,t)=>add(scale(a,1-t),scale(b,t));
  const norm=a=>scale(a,1/Math.hypot(...a));
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const ball=(p,size,c,n=9,k=5)=>m.ball(p,size,c,n,k);
  const line=(a,b,r,c,tip=r,n=6)=>m.beam(a,b,r,c,n,tip);
  const ink='#160f20', ivory='#f1e2ba', gold='#ddb456', orange='#df702b';
  const wine='#722d46', plum='#4a2038', rose='#a44651', coral='#d9816a';
  const tint=(a,b,u)=>{
    const x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16);
    const ch=k=>Math.max(0,Math.min(255,Math.round(((x>>k)&255)*(1-u)+((y>>k)&255)*u)));
    return '#'+((1<<24)+(ch(16)<<16)+(ch(8)<<8)+ch(0)).toString(16).slice(1);
  };

  // Catmull-Rom interpolation retains anatomical landmarks while smoothing
  // the profile of a narrowing tail or a tentacle.
  function smooth(rows,n){
    const out=[];
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
      const t=j/n, p=rows[Math.max(0,i-1)],a=rows[i],b=rows[i+1],q=rows[Math.min(i+2,rows.length-1)];
      out.push(a.map((x,k)=>x+.5*t*(b[k]-p[k]+t*(2*p[k]-5*x+4*b[k]-q[k]+t*(3*x-p[k]-3*b[k]+q[k])))));
    }
    out.push(rows[rows.length-1]);
    return out;
  }

  // Sweep a tapered tube along a spine. Sucker positions and skin patterns
  // are anchored to the same cross sections as the mesh.
  function tube(spine,n,color,level=false) {
    let last=[1,0,0];
    const rings=spine.map((q,i)=>{
      const p=q.slice(0,3);
      const t=level?[0,1,0]:norm(sub(spine[Math.min(i+1,spine.length-1)],spine[Math.max(i-1,0)]));
      // Parallel transport avoids a sudden twist when a spine turns across X.
      if(Math.hypot(...cross(t,last))<.0001)last=[0,1,0];
      const v=norm(cross(t,last)),u=cross(v,t);
      last=u;
      const normal=a=>add(scale(u,sin(a)),scale(v,cos(a)));
      return {p,u,v,t,r:q[3],normal,at:(a,k=1)=>add(p,scale(normal(a),q[3]*k))};
    });
    for(let i=0;i<rings.length;i++){
      const ring=rings[i],prev=rings[Math.max(0,i-1)],next=rings[Math.min(rings.length-1,i+1)];
      ring.out=a=>norm(cross(sub(next.at(a),prev.at(a)),sub(ring.at(a+.002),ring.at(a-.002))));
    }
    for(let i=1;i<rings.length;i++){
      const a=rings[i-1], b=rings[i];
      for(let j=0;j<n;j++){
        const s=j*tau/n,t=(j+1)*tau/n;
        m.quad(a.at(s),a.at(t),b.at(t),b.at(s),typeof color==='function'?color(i,j):color,
          [a.out(s),a.out(t),b.out(t),b.out(s)]);
      }
    }
    for(const i of [0,rings.length-1]){
      const q=rings[i];
      for(let j=0;j<n;j++)m.tri(q.p,q.at(j*tau/n),q.at((j+1)*tau/n),
                                     typeof color==='function'?color(i,j):color);
    }
    return rings;
  }

  function tentacle() {
    const spine=[
      [0,-3,0,2.54],[-.21,-1,.26,2.5],[-.45,.94,.53,2.39],[-.59,2.94,.69,2.24],
      [-.56,4.98,.66,2.13],[-.28,6.9,.55,1.99],[.19,8.64,.46,1.82],
      [.65,10.34,.49,1.65],[.96,12.07,.66,1.54],[1.02,13.66,.79,1.44],
      [.92,15.33,.74,1.36],[.72,16.83,.43,1.24],[.43,18.12,-.27,1.12],
      [.14,19.19,-1.42,1.01],[-.16,19.84,-2.84,.89],[-.37,20.05,-4.36,.78],
      [-.43,19.86,-5.79,.68],[-.33,19.32,-7,.56],[-.11,18.43,-7.92,.43],
      [.17,17.43,-8.25,.325],[.42,16.57,-8.19,.207],[.5,16,-7.79,.12],[.47,15.89,-7.28,.025]
    ];
    for(const p of spine)p[1]=-3+(p[1]+3)*.93;
    const rings=tube(smooth(spine,2),16,(i,j)=>{
      const s=.5-.5*cos((j+.5)*tau/16+.09*sin(i*.48));
      return tint(coral,plum,Math.sqrt(s)*.982+.043*sin(i*.797));
    });
    for(let i=4;i<rings.length-4;i+=2){
      const q=rings[i];
      for(const d of [-1,1]){
        const a=d*.462+.031*sin(i*.48), u=q.normal(a),v=cross(u,q.t);
        const r=Math.min(q.r*(.362+.021*sin(4.13*i)),.677);
        const pos=add(q.at(a,.917),scale(q.t,d*r*.248));
        const radial=ang=>add(scale(v,sin(ang)),scale(q.t,cos(ang)));
        const at=(ang,k,h)=>add(pos,scale(add(scale(u,h),scale(radial(ang),k)),r));
        for(let j=0;j<8;j++){
          const s=tau*j/8,t=tau*(j+1)/8;
          const lip=angle=>norm(add(scale(radial(angle),.47),u));
          m.quad(at(s,.82,0),at(t,.82,0),at(t,.983,.689),at(s,.983,.689),'#b45556',
            [radial(s),radial(t),lip(t),lip(s)]);
          m.quad(at(s,.983,.689),at(t,.983,.689),at(t,.592,.724),at(s,.592,.724),'#edac84',
            [lip(s),lip(t),u,u]);
          m.tri(at(t,.592,.724),at(s,.592,.724),at(s,0,.266),plum);
        }
        if(i%4===0) {
          const p=q.at(pi+d*1.06,1.017);
          const w=.1*q.r;
          ball(p,[w,w*1.33,w],rose,5,3);
        }
      }
    }
  }

  function kraken(){
    // A ridged mantle sits behind the brow, flaring at the gills.
    const shell=[
      [0,-3,-1,7.67],[0,.31,-.72,8.14],[0,2.4,-.39,8.83],[0,4.38,-.29,9.03],
      [0,6.58,-.29,8.78],[0,8.52,-.56,7.95],[0,10.13,-.98,6.81],
      [0,11.41,-1.54,5.33],[0,12.45,-2.17,3.74],[0,13.21,-2.89,1.82],[0,13.33,-3.69,.27]
    ];
    const bands=tube(smooth(shell,3),44,(i,j)=>{
      const v=i/30;
      const wave=.082*cos((j+.5)*tau*11/44)+.052*sin(i*.945+j*.7);
      return tint(plum,rose,.29+.627*v+wave);
    },true).filter((_,i)=>i%3===0);
    // A broken, coral-bright crest sweeps back from the brow.
    for(let j=0;j<4;j++){
      const a=bands[6+j].at(pi),b=bands[7+j].at(pi);
      const tip=add(b,[0,1.04+j*.059,-.85]);
      for(const d of [-1,1]){
        const mid=bands[6+j].at(pi+d*.192);
        m.tri(a,mid,tip,d>0?rose:coral);
        m.tri(b,mid,tip,rose);
      }
    }
    for(const d of [-1,1]){
      for(let k=0;k<4;k++){
        const a=pi+d*(.26+k*.37);
        const center=bands[5].at(a),peak=add(center,[d*(1.65+k*.24),2.89-.36*k,-1.9]);
        const back=bands[4].at(a+d*.17), front=bands[6].at(a-d*.17);
        m.tri(front,back,peak,plum);
        m.tri(bands[4].at(a-d*.24),front,peak,rose);
        m.tri(bands[4].at(a-d*.24),back,peak,coral);
      }
      for(let i=4;i<9;i++){
        const a=pi+d*(.47+.47*(9-i));
        const q=bands[i].at(a,.992);
        ball(q,[.28,.24,.3],coral,6,3);
        if(i>4){
          const p=bands[i].at(pi+d*(.28+.26*(8-i)),1.003);
          ball(p,[.38,.3,.33],coral,7,4);
          ball(bands[i].at(pi+d*(.48+.26*(8-i)),1.002),[.18,.14,.19],'#ffad70',6,3);
        }
      }
      // An elliptical cuttlefish pupil sits under a translucent, radially
      // striated iris. Each eye is recessed into a fleshy fold of the mantle.
      const eye=[d*4.21,5.55,6.81];
      ball(eye,[3.06,2.468,1.789],plum,22,12);
      ball(add(eye,[-d*.132,.01,.891]),[2.437,1.727,1.376],ink,24,12);
      const lens=(a,t)=>{
        const x=cos(a), y=sin(a);
        const arch=.298*x+.066*cos(4*a)*(1-t);
        const r=.42+.58*t,h=.255+.745*t;
        return add(eye,[d*(2.06*x*r-.203),1.456*y*h+arch,2.57-.625*t*t-.19*x*r]);
      };
      const axis=(a,t)=>norm([d*cos(a)*t*.88,sin(a)*t*.94,1]);
      m.material='glass';
      for(let j=0;j<52;j++){
        const a=j*tau/52,b=(j+1)*tau/52;
        const c=tint(orange,gold,.49+.31*cos(j*2.56)+.13*sin(j*6.43));
        for(const [s,t,col] of [[0,.18,'#d7863e'],[.18,.71,c],[.71,1,'#a94823']]){
          m.quad(lens(a,s),lens(b,s),lens(b,t),lens(a,t),col,
            [axis(a,s),axis(b,s),axis(b,t),axis(a,t)]);
        }
        m.tri(add(eye,[-d*.203,0,2.669]),lens(a,0),lens(b,0),ink,
          [[0,0,1],axis(a,0),axis(b,0)]);
      }
      ball(add(eye,[-.633,.604,2.628]),[.168,.107,.063],ivory,9,4);
      ball(add(eye,[-.355,.533,2.588]),[.066,.061,.041],ivory,6,4);
      m.material='skin';
      const brow=[[d*.225,6.287,8.451,.424],[d*1.46,6.873,8.469,.836],
        [d*3.09,7.354,8.52,1.174],[d*5.25,7.94,7.776,1.295],
        [d*6.91,8.442,6.095,1.087],[d*7.76,8.835,4.624,.621],[d*8.76,9.52,3.21,.051]];
      const crest=tube(smooth(brow,3),13,(i,j)=>tint(wine,rose,.32+.42*sin(j*.48)+.22*i/18));
      for(let i=4;i<crest.length-2;i+=2){
        const q=crest[i],r=q.r*.133;
        ball(q.at(d>0?-.36:.36,1.01),[r*1.31,r,r],coral,6,3);
      }
      // Wrinkles beneath the eye echo its contour.
      for(let layer=0;layer<2;layer++){
        const crease=[];
        for(let j=0;j<=11;j++){
          const a=pi+(j+.4)*pi/12;
          const q=lens(a,1);
          crease.push([q[0],q[1]-.241-layer*.229,q[2]-.21-layer*.134,.067+.063*sin(j*pi/11)]);
        }
        tube(crease,6,layer===0?wine:rose);
      }
      // Paired feelers roll back into the water, framing the beak.
      for(let j=0;j<3;j++){
        const x=2.74+2.31*j, z=7.83-j*1.04;
        const feeler=tube(smooth([[d*x,4.58,z-.59,1.54],[d*(x+.42),3.47,z+.66,1.45],
          [d*(x+.92),2.25,z+1.15,1.19],[d*(x+1.12),.82,z+1.83,.86],
          [d*(x+1.69),.48-.284*j,z+2.634,.647],[d*(x+2.401),.677-.191*j,z+3.006,.487],
          [d*(x+3.127),.264-.214*j,z+2.408,.376],[d*(x+3.541),-1.14,z+2.29,.172]],3),12,
          (i,k)=>tint(plum,rose,.47+.45*cos(k*.524)+.022*i));
        for(let i=3;i<feeler.length-2;i+=2){
          const q=feeler[i],w=.152*q.r;
          ball(q.at(-d*.85,1.011),[w,w*1.14,w],coral,6,3);
        }
      }
      // Fan-shaped ears keep the silhouette readable in profile.
      const base=[d*6.77,5.14,.49],rim=[[8,9,-.1],[9.66,8.48,-2.27],[9.01,7.37,-2.04],
        [9.88,6.76,-3.73],[9.05,5.62,-2.66],[9.63,4.72,-3.41],[8.52,3.32,-1.2]];
      const point=i=>[d*rim[i][0],rim[i][1],rim[i][2]];
      for(let j=1;j<rim.length;j++){
        m.tri(base,point(j-1),point(j),j%2?rose:wine);
        if(j%2)line(base,point(j),.33,plum,.035);
      }
    }
    ball([0,2.47,8.29],[3.12,3.11,1.8],ink,17,9);
    ball([0,.02,9.79],[2.55,.73,.98],plum,14,7);
    // Broad upper mandible with a long, hooked keratin tip.
    m.material='scale';
    const bill=smooth([[5.92,.784,8.869,8.414],[5.584,1.837,9.73,8.298],
      [4.884,2.141,10.596,8.352],[3.874,1.827,11.021,9.037],
      [2.849,1.064,10.988,9.725],[1.967,.464,10.393,9.921],[1.44,.048,9.956,9.951]],3);
    const vertex=(j,a)=>{
      const [y,w,z,f]=bill[j];
      return [sin(a)*w,y,f+(z-f)*Math.pow(Math.max(0,cos(a)),1.31)];
    };
    for(let j=1;j<bill.length;j++)for(let k=0;k<24;k++){
      const a=k*pi/24-pi/2,b=(k+1)*pi/24-pi/2;
      const at=(j,a)=>norm(cross(sub(vertex(j,a+.002),vertex(j,a-.002)),
        sub(vertex(Math.min(j+1,bill.length-1),a),vertex(Math.max(0,j-1),a))));
      const c=tint('#643a3c','#18121d',.29+.57*Math.abs(sin(a))+.09*sin(k*.87));
      m.quad(vertex(j-1,a),vertex(j-1,b),vertex(j,b),vertex(j,a),c,
        [at(j-1,a),at(j-1,b),at(j,b),at(j,a)]);
    }
    for(const d of [-1,1])for(let i=0;i<4;i++){
      const x=d*(.645+i*.415);
      line([x,.233,9.87],[x*.878,1.27+i*.251,10.18-.013*i],.262,ivory,.012,8);
    }
  }

  function shark() {
    // Z, half-girth, dorsal height, upper lip, jawline, underside, jaw taper.
    const rows=smooth([
      [-15,.105,2.518,2.38,.116,-.111,.833],[-14.84,1.032,2.981,2.285,.164,-.381,.848],
      [-14.33,1.96,3.453,2.17,.18,-.88,.87],[-13.17,3.14,4.024,1.85,.25,-1.59,.91],
      [-11.54,3.807,4.242,1.32,.29,-2.38,.94],[-9.26,4.321,4.327,.79,.35,-2.99,.97],
      [-7.06,4.49,4.173,.43,.43,-3.38,1],[-4,4.47,3.966,.23,.23,-3.56,1],
      [-.78,4.19,3.494,.06,.06,-3.63,1],[2.81,3.53,2.733,-.16,-.16,-3.26,1],
      [5.87,2.63,1.87,-.38,-.38,-2.53,1],[8.68,1.53,1.2,-.39,-.39,-1.94,1],
      [10.55,.9,.98,.08,.08,-1.08,1],[11.68,.58,.95,.24,.24,-.55,1]
    ],3);
    const back='#354955', slate='#415866', flank='#688190', belly='#d5dbd3',shade='#18212c';
    const gums='#a35b58', throat='#341d29';
    // The first six longitudinal stations describe the curved gape.
    const jaw=18;
    function point([z,w,h,u,v,low,q],angle,top){
      const r=top?w:w*q,a=top?u:v,dz=top?0:(1-q)*5.16;
      return [sin(angle)*r,a+cos(angle)*((top?h:low)-a),z+dz];
    }
    for(let i=jaw;i<rows.length;i++){
      rows[i][4]=rows[i][3];
      rows[i][6]=1;
    }
    const slices=32;
    for(const top of [true,false]){
      const mesh=rows.map((row,n)=>{
        const prior=rows[Math.max(n-1,0)],next=rows[Math.min(n+1,rows.length-1)];
        return Array.from({length:slices+1},(_,j)=>{
          let a=pi*(j/slices-.5);
          a+=.097*sin(3*a)*sin(2*a)*cos(row[0]*2.2+a*.74);
          const t=sub(point(next,a,top),point(prior,a,top));
          const u=sub(point(row,a+.003,top),point(row,a-.003,top));
          return {p:point(row,a,top),normal:norm(cross(t,u))};
        });
      });
      for(let n=1;n<rows.length;n++){
        const z=rows[n][0];
        for(let k=0;k<slices;k++){
          const a=mesh[n-1][k],b=mesh[n-1][k+1],c=mesh[n][k+1],d=mesh[n][k];
          const u=Math.abs(2*(k+.5)/slices-1);
          const variegation=.031*sin(3.115*z+k*.81)+.014*cos(z*.6-k*.52);
          const base=tint(back,flank,u*u+variegation);
          const col=!top?belly:tint(base,belly,Math.max(0,Math.min(.96,(u-.761+variegation*.47)*4.21)));
          m.quad(a.p,b.p,c.p,d.p,col,[a.normal,b.normal,c.normal,d.normal]);
        }
      }
      for(const q of [rows[0],rows[rows.length-1]]){
        const mid=mix(point(q,-pi/2,top),point(q,pi/2,top),.5);
        for(let k=0;k<slices;k++)m.tri(mid,point(q,pi*(k/slices-.5),top),
          point(q,pi*((k+1)/slices-.5),top),top?flank:belly);
      }
    }
    // Recessed maw and two ranks of tapering enamel blades. Teeth shrink
    // toward the hinge and vary slightly in depth, cant and height.
    const rim=[];
    for(let i=-jaw;i<=jaw;i++){
      const row=rows[Math.abs(i)], side=i>0?1:-1;
      rim.push([point(row,side*pi/2,true),point(row,side*pi/2,false)]);
      if(i===0)rim.push([point(row,pi/2,true),point(row,pi/2,false)]);
    }
    for(let j=0;j<2;j++){
      const end=[0,.737,-6.43];
      const inset=(p,t)=>add(mix(p,end,t),[0,(j?1:-1)*.08,0]);
      const lip=[];
      m.material='skin';
      for(let i=1;i<rim.length;i++){
        const a=rim[i-1][j],b=rim[i][j];
        m.quad(a,b,inset(b,.061),inset(a,.061),gums);
        m.quad(inset(a,.061),inset(b,.061),inset(b,.179),inset(a,.179),'#763941');
        m.tri(inset(a,.179),inset(b,.179),end,j?throat:ink);
        if(i===1)lip.push(a);
        lip.push(b);
      }
      const lengths=[0];
      for(let i=1;i<lip.length;i++)lengths.push(lengths[i-1]+Math.hypot(...sub(lip[i],lip[i-1])));
      const total=lengths[lengths.length-1];
      const at=t=>{
        let i=1;
        while(i<lengths.length-1&&lengths[i]<t)i++;
        return mix(lip[i-1],lip[i],(t-lengths[i-1])/(lengths[i]-lengths[i-1]));
      };
      m.material='scale';
      for(let rank=0;rank<2;rank++){
        const n=rank?33:29;
        for(let k=0;k<n;k++){
          const t=(k+.5)/n,dist=t*total;
          const root=at(dist),insetDepth=rank?.129:.022;
          const r=inset(at(dist-.452*total/n),insetDepth);
          const s=inset(at(dist+.452*total/n),insetDepth);
          const axis=mix(r,s,.5),v=norm(sub(end,axis));
          const crown=add(axis,scale(v,-.101));
          const h=Math.max(.128,Math.min(1.195,(-root[2]-6.8)*.173));
          const length=(j?.76:-1)*h*(rank?.747:1)*(.965+.133*sin(2.491*k));
          const tip=add(axis,[.085*sin(k*2.18),length,.176]);
          const ridge=add(mix(crown,tip,.473),scale(v,-.061));
          const enamel=rank?'#bea98e':ivory;
          m.tri(r,crown,ridge,'#d8c79d');
          m.tri(crown,s,ridge,enamel);
          m.tri(r,ridge,tip,'#dfcaa4');
          m.tri(s,ridge,tip,enamel);
          m.tri(r,s,tip,'#b7a287');
        }
      }
    }

    // Swept fins have a thick leading edge and a thinner trailing edge.
    function fin(l,rim,c,edge) {
      const outline=smooth(rim,4);
      for(const mid of l) {
        const direction=norm(sub(mid,mid===l[0]?l[1]:l[0]));
        const normals=outline.map((p,i)=>{
          const before=outline[i?i-1:outline.length-2],after=outline[i===outline.length-1?1:i+1];
          const n=norm(cross(sub(after,before),sub(mid,p)));
          const sign=n.reduce((s,v,k)=>s+v*direction[k],0)<0?-1:1;
          return norm(add(direction,scale(n,sign)));
        });
        for(let j=1;j<outline.length;j++){
          const color=tint(c,edge,.32+.22*sin(j*tau/outline.length));
          m.tri(mid,outline[j-1],outline[j],color,[direction,normals[j-1],normals[j]]);
        }
      }
    }
    fin([[.5,4.59,.02],[-.5,4.59,.02]],[ [0,3.38,-3.68],[0,6.22,-1.73],[0,8.55,.41],
      [0,10.22,2.84],[0,8.08,2.09],[0,5.38,2.29],[0,3.35,3.63],[0,2.62,4.22],[0,3.38,-3.68]],back,slate);
    fin([[.18,1.82,7.61],[-.18,1.82,7.61]],[ [0,1.34,6.78],[0,2.84,8.49],[0,1.68,8.24],
      [0,1.17,8.96],[0,1.34,6.78]],back,slate);
    fin([[.52,.48,11.68],[-.52,.48,11.68]],[[0,.71,10.68],[0,2.78,11.83],[0,5.34,13.72],
      [0,6.11,15.05],[0,4.59,14.38],[0,4.18,14.55],[0,3.97,14.18],[0,.16,12.88],
      [0,-2.76,14.57],[0,-3.42,14.59],[0,-.96,10.57],[0,.71,10.68]],slate,back);

    for(const d of [-1,1]){
      const p=(x,y,z)=>[x*d,y,z];
      fin([p(4.34,1.02,-3.87),p(4.34,-.56,-3.71)],
        [p(3.85,.05,-6.81),p(6.46,.13,-3.61),p(8.67,.48,.46),p(9.05,.84,2.68),
         p(7.17,.41,1.14),p(5.03,.27,.08),p(3.84,.13,.15),p(3.85,.05,-6.81)],slate,flank);
      const q=p(3.273,2.61,-11.607);
      ball(q,[.443,.486,.66],shade,16,9);
      ball(add(q,p(.204,0,-.121)),[.262,.331,.387],'#9c794a',15,9);
      ball(add(q,p(.25,0,-.137)),[.256,.282,.355],'#101820',15,9);
      m.material='glass';
      ball(add(q,p(.442,.122,-.293)),[.049,.058,.061],ivory,7,4);
      m.material='scale';
      ball(p(1.75,2.749,-14.34),[.12,.071,.201],shade,9,5);
      const onSkin=(z,theta,lift=.055)=>{
        const i=rows.findIndex(r=>r[0]>z);
        const a=rows[i-1],b=rows[i],u=(z-a[0])/(b[0]-a[0]);
        const q=mix(point(a,d*theta,true),point(b,d*theta,true),u);
        return add(q,p(lift*sin(theta),lift*cos(theta),0));
      };
      const brow=Array.from({length:13},(_,j)=>{const t=j/12;
        return [...onSkin(-12.583+t*2.39,1.058-.387*t-.099*sin(t*pi),.031),.021+.109*sin(t*pi)];
      });
      tube(brow,8,slate);
      for(let j=0;j<5;j++){
        const z=-8.28+j*.647;
        const at=(u,dz=0)=>onSkin(z+.36*sin(u*pi)+dz,.53+.046*j+u*(.84-.05*j));
        for(let k=0;k<12;k++){
          const a=k/12,b=(k+1)/12;
          m.quad(at(a),at(b),at(b,.018+.154*sin(pi*b)),at(a,.018+.154*sin(pi*a)),shade);
          m.quad(at(a,-.064),at(b,-.064),at(b),at(a),'#86999d');
        }
      }
      // Dappled pale markings along the flanks and old claw scars.
      for(let k=0;k<41;k++){
        const z=-4.23+.341*k+.088*sin(k),v=.823+.286*cos(k*17.08);
        const u=.073+.036*cos(13.15*k);
        for(let j=0;j<7;j++){
          const pt=t=>onSkin(z+u*cos(t),v+.019*sin(t),.038);
          m.tri(onSkin(z,v,.04),pt(j*tau/7),pt((j+1)*tau/7),'#788991');
        }
      }
      if(d===1)continue;
      for(let j=0;j<3;j++){
        const z=-12.07+.58*j;
        for(let k=0;k<5;k++){
          const a=k/5,b=(k+1)/5;
          const at=(t,dz=0)=>onSkin(z-.71*t+dz,.18+.72*t);
          m.quad(at(a),at(b),at(b,.129),at(a,.129),'#e3cbac');
        }
      }
    }
  }

  function sirens() {
    m.material='rock';
    const rock=['#344652','#253844','#475967','#303948','#405160'];
    function basalt(x,z,h,r,k) {
      const n=11,point=(i,j)=>{
        const a=i*tau/n+k;
        const w=r*(.98+.093*sin(3*a+k)+.058*cos(a*5+2*j))*[1.27,1.06,.89,.72][j];
        const y=[-2.48,h*.34+.27*cos(4*a),h*.835+.225*cos(a*3),h+.096*sin(a*2)][j];
        return [x+sin(a)*w+.09*j,y,z+cos(a)*w];
      };
      for(let i=0;i<n;i++){
        for(let j=0;j<3;j++)m.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),
          j===2?'#556763':rock[(i+k+j)%rock.length]);
        m.tri(point(i,3),point(i+1,3),[x,h,z],'#637776');
        if(i%3===0){
          const p=mix(point(i,1),point(i,2),.47);
          ball(p,[r*.17,r*.21,r*.18],rock[i%5],6,3);
        }
      }
    }
    basalt(-.25,0,2.61,3.12,1);
    for(const d of [-1,1]){
      basalt(d*4.18,.72,1.43,2.18,3+d);
      basalt(d*2.32,-1.24,1.9,1.72,2);
      basalt(d*5.82,-.76,2.55,.94,4);
      basalt(d*1.8,2.66,1.02,1.34,5);
      basalt(d*5.89,2.09,.83,1.06,6);
      for(let j=0;j<9;j++){
        const p=[d*(.4+.73*j),.126+.114*cos(j*2),3.26+.58*cos(j)];
        ball(p,[.677,.455+.24*cos(2.73*j),.66],rock[j%5],7,4);
        // Tangled kelp clings to the sheltered sides of the basalt.
        m.material='skin';
        for(let k=0;k<6;k++){
          const a=k*2.399+j*1.387;
          const pt=(v,w)=>add(p,[.36*cos(a)+v*.44*cos(a+v)+w,v*(.72+.579*sin(a*11.1))+.091,
            .448*sin(a)+v*.19*sin(a+v)+w*.35]);
          for(let h=0;h<3;h++){
            const s=h/3,t=(h+1)/3;
            m.quad(pt(s,0),pt(t,0),pt(t,.12-.112*t),pt(s,.12-.112*s),k%2?'#376158':'#468676');
          }
        }
        m.material='rock';
      }
    }

    function singer(x,y,z,size,side) {
      const k=-side*.29;
      const pos=([u,v,w])=>[x+size*(u*cos(k)+w*sin(k)), y+size*v, z+size*(w*cos(k)-u*sin(k))];
      const orb=(center,scale3,color,n=8,rings=5)=>ball(pos(center),scale(scale3,size),color,n,rings);
      const bar=(a,b,r,c,t=r,n=6)=>line(pos(a),pos(b),size*r,c,size*t,n);
      const tri=(a,b,c,col)=>m.tri(pos(a),pos(b),pos(c),col);
      const quad=(a,b,c,d,col)=>m.quad(pos(a),pos(b),pos(c),pos(d),col);
      const ribbon=(path,rad,n,c,steps=2)=>{
        const points=path.map((p,i)=>[...pos(p),size*(Array.isArray(rad)?rad[i]:rad)]);
        return tube(smooth(points,steps),n,c);
      };
      const sea='#5ea897',jewel='#297d78',gloss='#97cfb3',pearl='#defbe6';
      const hair=side===1?'#274460':side===-1?'#244e5b':'#1d3251';
      const shadow='#182a3f', silk=side?'#234362':'#194666', hem=side?'#367085':'#217772';
      // A flowing robe with narrow, windblown pleats and a shell gorget.
      const gown=smooth([
        [-.18,1.795,1.163,-.086,-.39],[.16,1.617,1.003,-.085,-.273],[.245,1.575,.982,-.079,-.252],
        [1.19,1.099,.779,-.251,-.08],[2.05,.673,.515,-.119,.04],[2.43,.603,.44,-.01,.01],
        [2.67,.476,.347,.063,0],[2.793,.474,.349,.065,0],[3.55,.631,.424,.044,.01],
        [3.8,.719,.397,.025,0],[3.99,.5,.306,0,0],[4.12,.235,.237,0,0]
      ],2);
      const cols=40;
      const point=(i,j)=>{
        const [h,w,r,c,b]=gown[j],a=i*tau/cols;
        const f=1+(.034+.061*Math.max(0,1-h*.44))*cos(10*a+h*.71)+.023*sin(13*a-h*.74);
        return pos([c+w*f*sin(a),h+Math.max(0,.14-.07*h)*sin(3*a+.6),b+r*f*cos(a)]);
      };
      const out=(i,j)=>norm(cross(sub(point(i+1,j),point(i-1,j)),
        sub(point(i,Math.min(gown.length-1,j+1)),point(i,Math.max(0,j-1)))));
      m.material='cloth';
      for(let i=0;i<cols;i++){
        for(let j=0;j<gown.length-1;j++){
          const enamel=j===2||j===12||j===13||j===20;
          const c=enamel?gold:j<2||j===18?jewel:tint(silk,hem,.29+.253*cos(i*.63+j*.037));
          m.material=enamel?'brass':'cloth';
          m.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),c,
            [out(i,j),out(i+1,j),out(i+1,j+1),out(i,j+1)]);
        }
      }
      m.material='skin';
      bar([0,4,0],[0,4.53,0],.194,sea,.171,10);
      orb([0,4.743,-.141],[.489,.562,.501],hair,15,8);
      // The jaw, cheeks and brow form a continuous tapered facial profile.
      const face=smooth([[4.214,.096,.125,.156],[4.291,.194,.21,.128],[4.437,.298,.324,.081],
        [4.612,.365,.37,.058],[4.79,.367,.374,.055],[4.937,.352,.329,.031],
        [5.071,.283,.285,.025],[5.16,.142,.156,.026],[5.21,.031,.03,.015]],2);
      const skinPoint=(i,j)=>{
        const [h,w,r,c]=face[j],a=i*tau/20;
        return pos([w*sin(a),h,c+r*cos(a)]);
      };
      const faceOut=(i,j)=>norm(cross(sub(skinPoint(i+1,j),skinPoint(i-1,j)),
        sub(skinPoint(i,Math.min(j+1,face.length-1)),skinPoint(i,Math.max(0,j-1)))));
      for(let i=0;i<20;i++)for(let j=0;j<face.length-1;j++){
        m.quad(skinPoint(i,j),skinPoint(i+1,j),skinPoint(i+1,j+1),skinPoint(i,j+1),sea,
          [faceOut(i,j),faceOut(i+1,j),faceOut(i+1,j+1),faceOut(i,j+1)]);
      }
      orb([0,4.441,.408],[.096,.067,.024],shadow,10,6);
      orb([0,4.549,.436],[.061,.044,.055],gloss,8,5);
      tri([-.047,4.572,.437],[.047,4.572,.437],[0,4.751,.424],sea);
      for(const d of [-1,1]){
        m.material='skin';
        bar([0,4.392,.413],[d*.091,4.437,.41],.017,jewel,.009);
        m.material='glass';
        orb([d*.153,4.678,.395],[.091,.037,.037],pearl,9,4);
        m.material='skin';
        bar([d*.068,4.739,.426],[d*.221,4.791,.352],.022,shadow,.014);
        bar([d*.221,4.791,.352],[d*.29,4.749,.284],.014,shadow,.004);
        // Delicate gold filigree and shell fins flare from the temples.
        m.material='brass';
        bar([0,4.871,.433],[d*.372,4.963,.146],.034,gold,.022);
        bar([0,4.903,.417],[d*.323,5.117,.104],.017,gold,.014);
        for(let i=0;i<4;i++){
          const tip=[d*(.531+.129*i),5.373-.253*i,-.185-.067*i];
          const edge=[d*(.661+.108*i),5.102-.256*i,-.268-.057*i];
          m.material='scale';
          tri([d*.292,4.61,-.116],tip,edge,i===1?jewel:gloss);
          m.material='brass';
          bar([d*.303,4.611,-.112],tip,.033,gold,.005);
        }
        orb([d*.413,4.468,.119],[.069,.121,.061],gold,6,4);
        // Curled locks flow away from the face like streamers of kelp.
        m.material='skin';
        for(let i=0;i<4;i++){
          const h=.196*i;
          const strand=[[d*(.258-.047*i),5.106,-.121-i*.103],[d*(.466+h*.313),4.61,-.011-h],
            [d*(.603+h*1.186),4.154,-.372-h],[d*(1.04+h*1.23),3.62-h*1.41,-.68-h*.73],
            [d*(.75+h*1.71),2.89-h*2.16,-.88-h],[d*(1.19+h*1.471),2.35-h*1.89,-1.22-h*.94],
            [d*(.923+h*1.19),2.06-h*1.92,-1.146-h*.73]];
          ribbon(strand,[.158,.126,.15,.178,.111,.061,.015],6,i===0?hair:i===1?jewel:silk);
        }
        // Long split oversleeves and relaxed hands, one poised to pluck.
        const shoulder=[d*.643,3.776,.017];
        const lifted=side===d;
        const elbow=side?[d*1.359,lifted?4.188:3.22,.19]:[d*1.022,2.997,.441];
        const wrist=side?[d*1.964,lifted?4.968:3.568,.503]:d<0?[-.674,3.304,.972]:[.269,3.232,1.163];
        const hand=side?add(wrist,[d*.103,lifted?.157:.119,.035]):add(wrist,[d<0?.057:-.123,.068,.003]);
        const rim=mix(shoulder,elbow,.727);
        m.material='cloth';
        ribbon([shoulder,mix(shoulder,rim,.47),rim],[.201,.217,.178],10,silk);
        orb(shoulder,[.277,.244,.291],hem,9,5);
        m.material='brass';
        bar(mix(shoulder,elbow,.65),rim,.202,gold,.191,9);
        m.material='skin';
        ribbon([rim,elbow,mix(elbow,wrist,.343),wrist,hand],[.148,.133,.132,.071,.077],9,sea);
        orb(hand,[.098,.119,.088],sea,8,4);
        for(let i=0;i<4;i++){
          const s=i-1.5;
          const a=add(hand,[s*.042,.057,.039*sin(s)]);
          const b=add(a,[side?d*(.104-.014*s):d<0?.014:-.139,
            (side?.151:.048)+.026*cos(s*1.49),.016]);
          const c=add(b,[side?d*.046:d<0?-.029:-.048,.026,-.045]);
          bar(a,b,.026,sea,.02,5);
          bar(b,c,.022,sea,.011,5);
        }
        bar(add(hand,[d*.082,0,.049]),add(hand,[d*.152,.097,.016]),.046,sea,.026);
        m.material='brass';
        bar(mix(elbow,wrist,.862),wrist,.101,gold,.099,9);
        for(let j=0;j<2;j++)orb(mix(elbow,wrist,.903+j*.06),[.099,.094,.097],gold,7,4);
        const fall=[d*1.409,.66,-1.022];
        const tip=[d*2.041,1.066,-.763];
        const drape=(t,u)=>{
          const p=mix(mix(shoulder,rim,t),mix(fall,tip,t),u);
          p[0]+=d*(sin(pi*u)*.183+.123*sin(t*pi*3)*u);
          p[2]+=.126*u*sin(pi*t*5+.931*u);
          return p;
        };
        m.material='cloth';
        for(let i=0;i<8;i++)for(let j=0;j<6;j++){
          const a=i/8,b=(i+1)/8,c=j/6,e=(j+1)/6;
          quad(drape(a,c),drape(a,e),drape(b,e),drape(b,c),i%3===0?hem:silk);
        }
        m.material='brass';
        for(let i=0;i<6;i++)bar(drape(1,i/6),drape(1,(i+1)/6),.025,gold,.023,4);
        bar([d*.383,4.015,.265],[0,3.579,.481],.032,gold,.031);
        bar([d*.196,4.888,.369],[d*.347,5.478,-.056],.073,gold,.009,7);
      }
      m.material='glass';
      orb([0,3.583,.484],[.102,.136,.058],gloss,7,4);
      m.material='brass';
      orb([0,4.882,.428],[.089,.139,.058],gold,7,4);
      bar([0,4.982,.323],[0,5.709,.093],.121,gold,.009,9);
      if(side)return;
      // Seven strings are held by a cast bronze yoke and pearl finials.
      for(const d of [-1,1]){
        const arch=[[0,2.53,1.011],[d*.48,2.67,1.011],[d*.738,3.11,1.011],
          [d*.806,3.87,1.011],[d*.949,4.156,1.011],[d*.771,4.319,1.011],[d*.638,4.15,1.011]];
        ribbon(arch,[.119,.115,.092,.07,.091,.076,.044],10,gold,3);
        orb(arch[6],[.099,.101,.088],ivory,7,4);
      }
      bar([-.811,3.957,1.011],[.811,3.957,1.011],.062,gold);
      orb([0,2.681,1.011],[.586,.251,.168],'#bd8148',13,7);
      for(let i=-3;i<=3;i++)bar([i*.116,2.742,1.011],[i*.169,3.987,1.011],.011,ivory,.011,4);
    }
    singer(-4.21,1.441,.72,.838,-1);
    singer(4.24,1.441,.72,.838,1);
    singer(0,2.61,.16,1,0);
  }

  m.material=kind==='Megalodon'?'scale':'skin';
  if(kind==='Tentacle')tentacle();
  if(kind==='Kraken')kraken();
  if(kind==='Megalodon')shark();
  if(kind==='Sirens')sirens();
  m.material='';
}
