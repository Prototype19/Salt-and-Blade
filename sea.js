"use strict";

// Geometry is batched once per model. Positions, normals and sRGB colours share a VBO.
const Ocean = (() => {
  const {sin,cos,hypot,PI}=Math;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(v,k)=>v.map(x=>x*k), dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
  const unit=v=>mul(v,1/(hypot(...v)||1));
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const colorCache=new Map();
  function rgb(hex){
    if(typeof hex!=='string')return hex;
    if(!colorCache.has(hex)){
      const c=parseInt(hex.slice(1),16);
      colorCache.set(hex,[(c>>16)/255,((c>>8)&255)/255,(c&255)/255]);
    }
    return colorCache.get(hex);
  }
  const materials=['','wood','metal','brass','cloth','flag','rope','glass','skin','scale',
    'rock','leaf','trunk','sand','stucco','thatch','lava','smoke','foam','grass','wheel','wheelBrass','needle'];
  class Mesh {
    constructor(){this.data=[];this.material='';}
    tri(a,b,c,col,normals){
      const tint=rgb(col),mat=Math.max(0,materials.indexOf(this.material));
      const normal=normals?null:unit(cross(sub(b,a),sub(c,a)));
      for(let k=0;k<3;k++){
        const v=k===0?a:k===1?b:c,n=normals?normals[k]:normal;
        this.data.push(v[0],v[1],v[2],n[0],n[1],n[2],tint[0],tint[1],tint[2],mat);
      }
    }
    quad(a,b,c,d,col,n){
      this.tri(a,b,c,col,n&&[n[0],n[1],n[2]]);
      this.tri(a,c,d,col,n&&[n[0],n[2],n[3]]);
    }
    box(p,size,col,yaw=0){
      const [w,h,d]=size.map(x=>x/2);
      const v=(x,y,z)=>add(p,[x*cos(yaw)-z*sin(yaw),y,x*sin(yaw)+z*cos(yaw)]);
      const a=[v(-w,-h,-d),v(w,-h,-d),v(w,-h,d),v(-w,-h,d)];
      const b=a.map(q=>add(q,[0,2*h,0]));
      this.quad(...a,col);this.quad(...b,col);
      for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(a[i],a[j],b[j],b[i],col);}
    }
    beam(a,b,r,col,sides=6,tip=r){
      const dir=unit(sub(b,a)), x=unit(cross(dir,Math.abs(dir[1])<.92?[0,1,0]:[1,0,0])),z=cross(dir,x);
      const edge=(k,t,i)=>add(k,add(mul(x,t*cos(i*2*PI/sides)),mul(z,t*sin(i*2*PI/sides))));
      for(let i=0;i<sides;i++){
        const p=edge(a,r,i),q=edge(a,r,i+1),u=edge(b,tip,i),v=edge(b,tip,i+1);
        this.quad(p,q,v,u,col);this.tri(a,p,q,col);this.tri(b,v,u,col);
      }
    }
    ball(p,r,col,sides=8,rings=5){
      const pt=(i,j)=>{
        const a=2*PI*i/sides,b=PI*(j/rings-.5);
        return add(p,[r[0]*cos(a)*cos(b),r[1]*sin(b),r[2]*sin(a)*cos(b)]);
      };
      for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){
        const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1);
        const normal=q=>unit(sub(q,p).map((v,k)=>v/(r[k]*r[k]||1)));
        if(j>0)this.tri(a,b,c,col,[a,b,c].map(normal));
        if(j<rings-1)this.tri(a,c,d,col,[a,c,d].map(normal));
      }
    }
  }
  function axes(yaw,pitch,roll) {
    const right=[cos(yaw),0,sin(yaw)],back=[-sin(yaw),0,cos(yaw)],vertical=[0,1,0];
    const up=add(mul(vertical,cos(pitch)),mul(back,sin(pitch)));
    return [add(mul(right,cos(roll)),mul(up,sin(roll))),
            sub(mul(up,cos(roll)),mul(right,sin(roll))),
            sub(mul(back,cos(pitch)),mul(vertical,sin(pitch)))];
  }
  function camera(eye,look,aspect,fov){
    const f=unit(sub(look,eye)),r=unit(cross(f,[0,1,0])),u=cross(r,f);
    const scale=Math.tan(fov*PI/360);
    return {eye,f,r,u,aspect,scale,project(p){
      const v=sub(p,eye),z=dot(v,f);
      if(z<.2)return null;
      return [.5+.5*dot(v,this.r)/(z*scale*aspect),.5-.5*dot(v,this.u)/(z*scale),z];
    }};
  }
  function rings(){
    const data=[],segments=208,rows=148;
    const pt=(i,j)=>{
      const a=i/segments*PI*2,d=.44*j+.000004*j**4;
      return [sin(a)*d,cos(a)*d];
    };
    for(let j=0;j<rows;j++)for(let i=0;i<segments;i++){
      const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1);
      data.push(...a,...b,...c,...c,...d,...a);
    }
    return data;
  }
  function makeProgram(gl,vs,fs){
    const p=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const sh=gl.createShader(type);
      gl.shaderSource(sh,src);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(p,sh);gl.deleteShader(sh);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const locations={};
    return {
      use(){gl.useProgram(p);},
      set(name,v){
        if(!(name in locations))locations[name]=gl.getUniformLocation(p,name);
        const loc=locations[name];
        if(loc===null)return;
        if(name==='depthAtlas'||name==='reflectionTex')gl.uniform1i(loc,v);
        else if(typeof v==='number')gl.uniform1f(loc,v);
        else if(v.length===9)gl.uniformMatrix3fv(loc,false,v);
        else if(v.length===4||v.length===32)gl.uniform4fv(loc,v);
        else gl.uniform3fv(loc,v);
      }
    };
  }

  function create(canvas){
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
    if(!gl)throw Error('WebGL 2 is unavailable. Enable hardware acceleration and refresh.');
    const {skyV,skyF,waterV,waterF,objectV,objectF,depthF}=Lighting;
    const particles=makeProgram(gl,Lighting.particleV,Lighting.particleF);
    const depth=makeProgram(gl,objectV,depthF);
    const sky=makeProgram(gl,skyV,skyF),water=makeProgram(gl,waterV,waterF),obj=makeProgram(gl,objectV,objectF);
    const assets=new Map();
    function upload(data,components=10){
      const vao=gl.createVertexArray(),buf=gl.createBuffer();
      gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
      for(let i=0;i<(components===2?1:4);i++){
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,components===2?2:i===3?1:3,gl.FLOAT,false,components*4,12*i);
      }
      gl.bindVertexArray(null);
      return {vao,n:data.length/components};
    }
    const ocean=upload(rings(),2);
    function model(name,build) {
      if(assets.has(name))return assets.get(name);
      const mesh=new Mesh();build(mesh);
      const geo=upload(mesh.data);
      assets.set(name,geo);return geo;
    }
    const shadowSize=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE)>>1);
    const mirrorWidth=1024,mirrorHeight=576;
    function target(width,height,isDepth){
      const fb=gl.createFramebuffer(),tex=gl.createTexture();
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texStorage2D(gl.TEXTURE_2D,1,isDepth?gl.DEPTH_COMPONENT24:gl.RGBA8,width,height);
      for(const kind of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,kind,gl.LINEAR);
      for(const kind of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,kind,gl.CLAMP_TO_EDGE);
      if(isDepth){
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
        gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
      }else{
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
        const rb=gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,width,height);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
      }
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Could not allocate render target');
      gl.bindTexture(gl.TEXTURE_2D,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      return {fb,tex};
    }
    const atlas=target(shadowSize*2,shadowSize,true),mirror=target(mirrorWidth,mirrorHeight,false);
    const queue=[];
    function draw(geo,pos,yaw=0,pitch=0,roll=0,scale=1,flutter=0){
      queue.push({geo,pos,basis:axes(yaw,pitch,roll).flat(),
        stretch:typeof scale==='number'?[scale,scale,scale]:scale,flutter});
    }
    function submit(program,limit=Infinity){
      for(const item of queue){
        if(item.distance>limit)continue;
        program.set('origin',item.pos);program.set('basis',item.basis);
        program.set('stretch',item.stretch);program.set('flutter',item.flutter);
        gl.bindVertexArray(item.geo.vao);gl.drawArrays(gl.TRIANGLES,0,item.geo.n);
      }
    }
    const stone=(color)=>model(color,m=>m.ball([0,0,0],[1,1,1],color,7,4));
    const circle=(color)=>model('ring'+color,m=>{
      for(let i=0;i<68;i++){
        const pt=(j,r)=>[r*sin(j*PI/34),0,r*cos(j*PI/34)];
        m.quad(pt(i,.93),pt(i+1,.93),pt(i+1,1),pt(i,1),color);
      }
    });
    const crate=model('flotsam',m=>{
      m.box([0,0,0],[2.4,2.35,2.4],'#b06b2d');
      for(const y of [-.82,.82])m.box([0,y,0],[2.48,.19,2.48],'#463430');
      m.beam([0,1,0],[0,4.4,0],.07,'#834c2a');
      m.tri([0,4.4,0],[0,3.3,0],[1.6,3.9,0],'#ffc034');
    });
    const gull=model('bird',m=>{
      for(const k of [-1,1]){
        m.tri([0,0,.4],[0,0,-.28],[k,.3,0],'#fff4d9');
        m.tri([.28*k,.07,.26],[k,.3,0],[1.6*k,.05,.37],'#e8f2e9');
        m.tri([.91*k,.20,.22],[1.6*k,.05,.37],[1.82*k,-.08,.42],'#233447');
      }
    });
    let motes=[],clouds=[],smoke=[];
    function puff(pos,rad,col,opacity,seed,hot=0){
      clouds.push({pos,plume:[rad,opacity,seed,hot],col:rgb(col)});
    }
    function fx(signal){
      const spec={
        splash:['#d1fffb',11,7],impact:['#ffad34',8,6],damage:['#fd9b31',7,5],
        blast:['#ff7722',16,10],gun:['#ffdb85',6,4],song:['#96fff4',6,7]
      }[signal.type];
      if(!spec||signal.x===undefined)return;
      if(['gun','blast','splash','impact'].includes(signal.type)){
        const water=signal.type==='splash';
        smoke.push({x:signal.x,z:signal.z,age:0,water,seed:Math.random(),
          life:water?1.35:3.7,scale:signal.type==='blast'?3:1});
      }
      for(let i=0;i<spec[1];i++){
        const a=Math.random()*PI*2,l=spec[2]*Math.random();
        motes.push({x:signal.x,z:signal.z,y:2,age:0,life:.6+Math.random()*.8,
          tint:spec[0],vx:sin(a)*l,vz:cos(a)*l,vy:l+3});
      }
      if(motes.length>165)motes=motes.slice(-165);
    }
    function pose(b,t){
      const sample=(a,l)=>{const q=Isles.offset(b,a,l);return Isles.wave(q.x,q.z,t);};
      const bow=sample(b.yaw,7),stern=sample(b.yaw,-7);
      const right=sample(b.yaw+PI*.5,3),left=sample(b.yaw-PI*.5,3);
      const pitch=(bow-stern)/14,roll=(right-left)/7+.017*sin(t*1.6)+(b.heel||0);
      const heave=(bow+stern+right+left)*.25-(b.bilge||0)*.009;
      return {heave,pitch,roll};
    }
    function cameraFor(s,view,aspect,t){
      const p=s.p;
      if(view.title){
        const angle=.70+sin(t*.096)*.10;
        const size=Math.max(1,1.36/aspect);
        const eye=[sin(angle)*40*size,13.8+sin(t*.39)*.5,cos(angle)*40*size];
        const r=[cos(angle),0,-sin(angle)];
        return camera(eye,add([0,9,0],mul(r,-Math.min(13,8.1*aspect))),aspect,43);
      }
      const yaw=p.yaw+view.orbit, w=Isles.wave(p.x,p.z,t);
      if(view.helm&&!view.glass){
        const {heave,pitch,roll}=pose(p,t);
        const [right,up,aft]=axes(p.yaw,pitch,roll);
        const eye=add([p.x,heave,p.z],add(mul(right,.78),add(mul(up,6.29),mul(aft,9.26))));
        const look=add(eye,[sin(yaw),-view.pitch-.108+pitch*.43,-cos(yaw)]);
        const result=camera(eye,look,aspect,72);
        const tilt=roll*.38;
        const [r,u]=[result.r,result.u];
        result.r=add(mul(r,cos(tilt)),mul(u,sin(tilt)));
        result.u=sub(mul(u,cos(tilt)),mul(r,sin(tilt)));
        return result;
      }
      if(view.bow||view.glass){
        const nose=Isles.offset(p,p.yaw,15.9);
        const eye=[nose.x,6.9+Isles.wave(nose.x,nose.z,t)*.8,nose.z];
        return camera(eye,add(eye,[sin(yaw),-view.pitch*.55-.034,-cos(yaw)]),aspect,view.glass?19:66);
      }
      const far=view.distance||40;
      const height=far*(.49+view.pitch);
      const q=Isles.offset(p,yaw,-far);
      const eye=[q.x,height+w*.32,q.z];
      return camera(eye,[p.x,8+w*.38,p.z],aspect,Math.min(76,53+Math.max(0,1.37-aspect)*22));
    }
    function drawShip(b,t,player,grade,detail,sail=3){
      const kind=player?'Player':b.kind;
      const geo=model(kind+grade+detail+sail,m=>buildShip(m,kind,grade,detail,sail));
      const {heave,pitch,roll}=pose(b,t);
      draw(geo,[b.x,heave,b.z],b.yaw,pitch,roll,1,1);
    }
    function render(s,view,dt){
      const t=view.title?view.clock:s.time, p=s.p;
      const cam=cameraFor(s,view,canvas.width/canvas.height,t);
      const {eye,f,r,u,aspect,scale}=cam;
      const angle=(t/510)*PI*2+.43;
      const day=view.title?1:Isles.clamp(sin(angle)*2.7+.58,0,1);
      const sun=view.title?unit([.76,.74,.83]):unit([cos(angle),Math.max(.13,sin(angle)),.53]);
      const quality=view.quality??2;
      const weather=view.title?{storm:0,swell:Isles.weather(t).swell,lightning:0}:Isles.weather(t);
      const shadowOrigin=[p.x,6,p.z];
      const common={rudder:p.helm,heading:p.yaw,aspect,lens:scale,clock:t,day,sun,quality,...weather,windAngle:Isles.wind(t),shadowOrigin,
        screen:[canvas.width,canvas.height,shadowSize,0]};
      function bind(program,reflection=false){
        const reflect=a=>reflection?[a[0],-a[1],a[2]]:a;
        program.use();
        for(const [key,value] of Object.entries(common))program.set(key,value);
        program.set('eye',reflect(eye));program.set('forward',reflect(f));
        program.set('rightAxis',reflect(r));program.set('upAxis',reflect(u));
        program.set('reflected',reflection?1:0);
        program.set('depthAtlas',0);program.set('reflectionTex',1);
      }
      function background(reflection){
        gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);
        bind(sky,reflection);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST);
      }
      function finish(){
        gl.enable(gl.DEPTH_TEST);
        for(const item of queue)item.distance=hypot(item.pos[0]-p.x,item.pos[2]-p.z);
        if(quality){
          gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
          gl.bindFramebuffer(gl.FRAMEBUFFER,atlas.fb);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          bind(depth);
          gl.viewport(0,0,shadowSize,shadowSize);
          depth.set('shadowExtent',39);submit(depth,208);
          gl.viewport(shadowSize,0,shadowSize,shadowSize);
          depth.set('shadowExtent',370);submit(depth,646);
          gl.bindFramebuffer(gl.FRAMEBUFFER,mirror.fb);
          gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);
          gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,atlas.tex);
          gl.viewport(0,0,mirrorWidth,mirrorHeight);gl.clear(gl.DEPTH_BUFFER_BIT);
          background(true);bind(obj,true);submit(obj,695);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,atlas.tex);
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,mirror.tex);
        gl.activeTexture(gl.TEXTURE0);
        gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.DEPTH_BUFFER_BIT);
        background(false);
        bind(water);
        const traffic=s.ships.slice().sort((a,b)=>Isles.dist(p,a)-Isles.dist(p,b)).slice(0,8)
          .flatMap(b=>[b.x,b.z,b.yaw,b.speed]);
        while(traffic.length<32)traffic.push(9000,9000,0,0);
        water.set('traffic[0]',traffic);
        water.set('vessel',[p.x,p.z,p.yaw,hypot(p.vx,p.vz)]);
        water.set('holes',s.creatures.filter(h=>h.kind==='Whirlpool').flatMap(h=>[h.x,h.z]));
        water.set('shore[0]',Isles.islands.flatMap(i=>[i.x,i.z,i.r]));
        gl.bindVertexArray(ocean.vao);gl.drawArrays(gl.TRIANGLES,0,ocean.n);
        bind(obj);submit(obj);
        gl.bindVertexArray(null);
        if(clouds.length){
          gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
          bind(particles);
          clouds.sort((a,b)=>dot(sub(b.pos,a.pos),f));
          for(const c of clouds){
            particles.set('center',c.pos);particles.set('plume',c.plume);particles.set('pigment',c.col);
            gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
          }
          gl.depthMask(true);gl.disable(gl.BLEND);
        }
      }
      queue.length=0;clouds.length=0;
      function visible(b,radius=32){
        const delta=[b.x-eye[0],0,b.z-eye[2]];
        return hypot(...delta)<1280+radius&&dot(f,delta)>-radius;
      }
      for(const i of Isles.islands){
        if(!visible(i,i.r+70))continue;
        const near=Isles.dist(i,p)<440;
        draw(model('island'+i.id+near,m=>buildIsland(m,i,near)),[i.x,0,i.z]);
        if(i.volcano){
          const eruption=s.eruptions.find(e=>e.id===i.id).left>0;
          const count=eruption?32:17;
          for(let k=0;k<count;k++){
            const a=(t*(eruption?.119:.068)+k/count)%1;
            const pos=[i.x+sin(k*1.6)*5+a*a*94,i.r*1.05+a*(eruption?137:83),i.z+cos(k*2)*6];
            const l=(1-a)*a*72+13+a*18;
            const hot=eruption&&a<.2;
            puff(pos,l*(eruption?1.24:.82),hot?'#ce5014':eruption?'#35343a':'#91969a',
              (1-a*a)*(eruption?.86:.42),k,hot?.93:0);
          }
        }
        if(Isles.dist(i,p)<380){
          for(let k=0;k<9;k++){
            const a=t*.18+k*2.399,x=i.x+sin(a)*(i.r+25+k*2),z=i.z+cos(a)*(i.r+25+k*2);
            draw(gull,[x,16+k*2+sin(a*3)*5,z],a+PI/2,.08*sin(t*3+k),.25*sin(t+k));
          }
        }
      }
      const grade=Math.max(...p.levels);
      drawShip(p,t,true,grade,true,view.title?3:p.sail);
      for(const b of s.ships)if(visible(b)){
        drawShip(b,t,false,0,Isles.dist(p,b)<160,b.rig<.48?1:b.rig<.8?2:3);
        if(b.hp<b.max*.5)for(let k=0;k<6;k++){
          const a=(t*.5+k/6)%1;
          puff([b.x+a*6,3+a*12,b.z+3],2+a*3,a<.2?'#ff7520':'#383638',1-a,k,a<.2?1:0);
        }
      }
      for(const h of s.creatures){
        if(h.hp<=0||!visible(h,50)||Isles.dist(p,h)>650)continue;
        const geo=model(h.kind,m=>buildBeast(m,h.kind));
        const y=Isles.wave(h.x,h.z,t)+sin(t*1.5)*.42;
        const yaw=h.kind==='Megalodon'?h.yaw||0:Isles.bearing(h,p)+PI;
        draw(geo,[h.x,y,h.z],yaw,h.kind==='Megalodon'?.11*sin(t*3):0,.024*cos(t*2),1,h.kind==='Megalodon'?2:0);
        if(h.kind==='Kraken'){
          const arm=model('arm',m=>buildBeast(m,'Tentacle'));
          for(let k=0;k<8;k++){
            const a=k*PI/4+t*.052;
            const q=Isles.offset(h,a,18+3*cos(k*4));
            draw(arm,[q.x,y-2+3*sin(t*2+k),q.z],a+PI,.38*sin(t*1.78+k),.27*cos(t*1.4+k),1+.2*cos(k));
          }
        }
        if(h.kind==='Sirens'){
          for(let k=0;k<3;k++)draw(circle('#74fff1'),[h.x,1.2,h.z],0,0,0,6+((t*.3+k/3)%1)*42);
        }
      }
      for(const b of s.drops)if(visible(b))draw(crate,[b.x,Isles.wave(b.x,b.z,t)+.61,b.z],t*.44,.13,.11);
      for(const b of s.shots){
        draw(stone('#1c1510'),[b.x,b.y,b.z],b.angle,0,0,[.38,.38,.62]);
        draw(stone('#ffb339'),[b.x-b.vx*.008,b.y-b.vy*.008,b.z-b.vz*.008],b.angle,0,0,[.2,.2,.83]);
      }
      for(const f of s.fires){
        const i=Isles.islands[f.id],a=f.life/3;
        draw(stone('#ff671d'),[i.x*a+f.x*(1-a),a*i.r*1.05+sin(PI*a)*98,i.z*a+f.z*(1-a)],t,t,0,3.7);
        draw(circle('#ff7222'),[f.x,1,f.z],0,0,0,17+sin(t*6));
      }
      for(const m of smoke){
        m.age+=dt;
        const f=m.age/m.life;
        const dx=m.age*(m.water?.7:2.4);
        if(!m.water&&f<.07)puff([m.x,2.5,m.z],m.scale*3.3,'#ffac30',1-f*12,m.seed,1);
        for(let i=0;i<4;i++){
          puff([m.x+dx+sin(i*6.51)*f*3,2+(m.water?sin(f*PI)*8:m.age*1.9)+.37*i,m.z+cos(i*1.7)*f*4],
            m.scale*(1.15+f*5),m.water?'#e3fffc':'#b0aa9e',.75*(1-f),m.seed+i);
        }
      }
      smoke=smoke.filter(m=>m.age<m.life);
      for(const m of motes){
        m.age+=dt;
        draw(stone(m.tint),[m.x+m.vx*m.age,m.y+m.vy*m.age-7*m.age**2,m.z+m.vz*m.age],
          t,0,t,Math.max(.01,.31*(1-m.age/m.life)));
      }
      motes=motes.filter(m=>m.age<m.life);
      finish();
      return cam;
    }
    return {render,fx};
  }
  return {create,Mesh,camera};
})();
