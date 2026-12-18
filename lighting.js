"use strict";

// WebGL 2 programs. Lighting and reflections are evaluated in scene-linear space.
const Lighting=(()=>{
  const shared=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
uniform vec3 eye,forward,rightAxis,upAxis,sun,shadowOrigin;
uniform float aspect,lens,clock,day,storm,lightning,windAngle,swell,quality;
uniform vec4 screen;
uniform sampler2DShadow depthAtlas;
uniform sampler2D reflectionTex;
const float PI=3.14159265359;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
vec4 project(vec3 p){
  vec3 v=p-eye;
  float d=dot(v,forward);
  return vec4(dot(v,rightAxis)/(aspect*lens),dot(v,upAxis)/lens,1.00012*d-.24,d);
}
float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
mat2 twist=mat2(1.71,1.12,-1.12,1.71);
float fbm(vec2 p){
  float x=.53*noise(p);p=twist*p+7.17;
  x+=.261*noise(p);p=twist*p+23.32;
  x+=.136*noise(p);p=twist*p+13.91;
  return x+.073*noise(p);
}
vec3 moonlight(){return vec3(.089,.144,.261);}
float dusk(){return (1.-smoothstep(.07,.49,sun.y))*day;}
vec3 solar(){
  return mix(moonlight(),mix(vec3(1.28,1.145,.94),vec3(1.36,.65,.28),dusk()),day)
     *(1.-storm*.9)+lightning*vec3(1.55,1.77,2.1);
}
vec3 horizon(vec3 ray){
  float aureole=pow(sat(dot(ray,sun)),7.);
  vec3 base=mix(vec3(.57,.746,.826),vec3(.895,.555,.29),dusk());
  base=mix(base,vec3(.184,.246,.276),storm);
  base=mix(vec3(.025,.042,.084),base,day);
  return base+solar()*aureole*(.38+.29*dusk())+lightning*vec3(.48,.64,.8);
}
float mist(float d){
  float density=(.00057+.00245*storm)*smoothstep(2.,170.,d);
  return 1.-exp(-density*d-.00000066*d*d);
}
vec3 grade(vec3 c){
  c=max(vec3(0.),c);
  c*=mix(1.15,1.02,day);
  vec3 filmic=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=mix(c*(1.23+.63*c)/(1.+1.03*c),filmic,.72*day);
  c=mix(vec3(dot(c,vec3(.22,.691,.089))),c,1.09);
  return pow(max(c,vec3(0.)),vec3(.469));
}
vec3 lightSpace(vec3 world){
  vec3 h=normalize(cross(vec3(0.,1.,0.),sun));
  vec3 v=cross(sun,h);
  vec3 p=world-shadowOrigin;
  return vec3(dot(p,h),dot(p,v),-dot(p,sun));
}
float shadow(vec3 world,vec3 n){
  if(quality<.5)return 1.;
  vec3 l=lightSpace(world+n*.023);
  float r=max(abs(l.x),abs(l.y));
  if(r>=369.||abs(l.z)>548.)return 1.;
  float farField=step(38.,r);
  float extent=mix(39.,370.,farField);
  float ndl=max(dot(n,sun),0.);
  float bias=mix(.026,.25,farField)*mix(1.9,.6,ndl);
  vec3 uv=vec3((l.xy/extent*.5+.5)*vec2(.5,1.)+vec2(.5*farField,0.),.5+(l.z-bias)/1100.);
  vec2 stepUV=vec2(.5,1.)/screen.z;
  float s=texture(depthAtlas,uv);
  if(quality>1.5||farField<.5){
    s+=texture(depthAtlas,uv+vec3(stepUV*vec2(-.86,.40),0.));
    s+=texture(depthAtlas,uv+vec3(stepUV*vec2(.40,.86),0.));
    s+=texture(depthAtlas,uv+vec3(stepUV*vec2(.86,-.40),0.));
    s+=texture(depthAtlas,uv+vec3(stepUV*vec2(-.40,-.86),0.));
    s*=.2;
  }
  return mix(s,1.,smoothstep(310.,370.,r));
}
`;
  const skyV=shared+`
out vec3 ray;
void main(){
  vec2 uv=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  ray=forward+(rightAxis*aspect*uv.x+upAxis*uv.y)*lens;
  gl_Position=vec4(uv,1,1);
}`;
  const skyF=shared+`
in vec3 ray;
out vec4 frag;
void main(){
  vec3 d=normalize(ray);
  float h=max(d.y,0.),beam=sat(dot(d,sun));
  float fade=1.-exp(-h*4.4);
  vec3 zenith=mix(vec3(.003,.009,.025),mix(vec3(.018,.157,.362),vec3(.039,.065,.092),storm),day);
  vec3 c=mix(horizon(d),zenith,fade);
  vec3 light=solar();
  c+=light*(.28*pow(beam,32.)+1.7*pow(beam,740.)+6.*smoothstep(.99981,.99991,beam));
  vec2 v=vec2(sin(windAngle),-cos(windAngle));
  vec2 base=d.xz/(h+.063)*1.35;
  vec2 p=base+clock*vec2(.011,.003)+v*.23;
  float n=fbm(p*.62);
  float cloudDensity=.61*n+.32*fbm(p*2.12-n*3.2)+.07*fbm(p*8.+n*3.);
  float coverage=smoothstep(.46-.27*storm,.66-.28*storm,cloudDensity);
  float shade=sat(.85+(fbm(p*.66+sun.xz*.32)-n)*2.35-cloudDensity*.47);
  float silver=(1.-coverage)*pow(beam,9.);
  vec3 top=mix(vec3(.96,.943,.89),vec3(.325,.355,.40),storm);
  vec3 bottom=mix(vec3(.232,.332,.416),vec3(.042,.064,.079),storm);
  vec3 cloud=mix(bottom,top,shade)+silver*light*.83;
  cloud*=mix(vec3(.077,.124,.22),vec3(1.),day);
  cloud+=vec3(.42,.47,.61)*lightning;
  c=mix(c,cloud,smoothstep(.014,.165,h)*coverage);
  c+=vec3(.89,.94,1.)*(1.-day)*(1.-coverage)*smoothstep(.9983,.9998,hash(floor(d.xz/(h+.3)*660.)))*sqrt(h);
  frag=vec4(grade(c),1.);
}`;
  const objectV=shared+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 colour;
layout(location=3) in float material;
uniform mat3 basis;
uniform vec3 origin,stretch;
uniform float flutter,shadowExtent,rudder,heading;
out vec3 tint,world,norm,local;
flat out int mat;
void main(){
  vec3 p=position;
  int id=int(material+.5);
  vec3 rotor=normal;
  if(id==20||id==21){
    float a=-rudder*1.92;
    mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
    p.xy=rot*(p.xy-vec2(0,5.29))+vec2(0,5.29);
    rotor.xy=rot*rotor.xy;
    id=id==20?1:3;
  }
  float wave=clock*(2.+storm*2.6)+p.y*.72+p.x;
  if(id==22){
    float a=-heading;
    mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
    p.xz=rot*(p.xz-vec2(1.192,7.12))+vec2(1.192,7.12);
    rotor.xz=rot*rotor.xz;
    id=2;
  }
  if(flutter>1.5){
    p.x+=smoothstep(-4.,15.,p.z)*sin(clock*2.6-p.z*.24)*2.1;
    p.y+=.29*sin(clock*2.-p.z*.2);
  }
  if(id==5){
    p.x+=.12*sin(wave*1.7);
    p.z+=.29*sin(wave*1.3+p.y);
  }else if(id==11){
    p.x+=.035*sin(clock*1.53+p.z*.3+p.y);
    p.z+=.065*cos(clock*1.89+p.x*.3+p.y*.6)*(1.+2.*storm);
  }
  p.z+=min(1.,flutter)*smoothstep(5.,12.,p.y)*sin(wave)*.055;
  world=origin+basis*(p*stretch);
  norm=basis*(rotor/stretch);
  tint=colour;mat=id;local=position;
  if(shadowExtent>0.){
    vec3 v=lightSpace(world);
    gl_Position=vec4(v.xy/shadowExtent,v.z/550.,1.);
  }else gl_Position=project(world);
}`;
  const depthF=`#version 300 es
precision highp float;
void main(){}
`;

  const objectF=shared+`
in vec3 tint,world,norm,local;
flat in int mat;
uniform float reflected,flutter;
out vec4 frag;
float distribution(float nh,float rough){
  float a=sq(sq(rough));
  return a/(PI*sq(nh*nh*(a-1.)+1.)+.00001);
}
void main(){
  if(reflected>.5&&world.y<-.08)discard;
  vec3 toEye=eye-world;
  float d=length(toEye);
  vec3 v=toEye/d;
  vec3 n=normalize(norm);
  if(dot(n,v)<0.)n=-n;
  vec3 axis=abs(cross(dFdx(local),dFdy(local)));
  vec2 uv=axis.y>max(axis.x,axis.z)?local.zx:axis.x>axis.z?local.zy:local.xy;
  vec3 albedo=pow(tint,vec3(2.12));
  float metallic=0.,rough=.79,detail=1.,bump=0.,emit=0.;
  float humidity=1.-smoothstep(-.2,1.5,world.y);
  float close=1.-smoothstep(72.,245.,d);
  vec2 grain=uv*vec2(2.31,32.8);
  float flecks=noise(uv*74.);
  float damp=max(.77*storm,humidity);
  if(mat==1||mat==12||mat==6){
    if(mat==12)grain=uv.yx*vec2(1.6,16.);
    grain.y+=(noise(uv*3.)-.5)*1.8;
    float rings=fbm(grain);
    float fissure=(1.-smoothstep(.09,.34,rings))*.26;
    float pitch=fract(grain.y*.079);
    detail=.66+.56*rings+.105*flecks-fissure;
    if(mat==1&&abs(n.y)>.63){
      float gap=abs(fract(uv.y*3.9)-.5);
      float seams=1.-smoothstep(.007,.036,gap);
      detail-=seams*.29;
    }
    if(mat==6)detail=.75+.23*sin(uv.x*115.+uv.y*96.);
    bump=rings*.16;rough=.69;
  }else if(mat==2||mat==3){
    metallic=.85;rough=mat==3?.31:.47;
    float wear=fbm(uv*14.);
    rough+=.16*(wear-.5);
    detail=.67+.49*wear+.11*flecks;
    if(mat==3)albedo=mix(albedo,vec3(.028,.119,.095),.46*smoothstep(.63,.79,wear));
    bump=wear*.05;
  }else if(mat==4||mat==5){
    float stain=fbm(uv*vec2(1.06,.37));
    vec2 canvas=uv*vec2(124.,119.);
    detail=.77+.35*stain+.058*flecks;
    detail+=.024*(sin(canvas.x)+sin(canvas.y))*close;
    detail-=.16*smoothstep(.78,.92,stain);
    bump=.041*stain;rough=.89;
  }else if(mat==7){
    metallic=.31;rough=.14;emit=.47+.88*(1.-day);
  }else if(mat==8||mat==9){
    rough=.29;float spots=fbm(uv*1.8);
    detail=.62+.7*spots+.086*flecks;
    bump=spots*.12;
  }else if(mat==10||mat==13||mat==19){
    vec2 q=uv+local.y*.29;
    float a=fbm(q*.47),b=fbm(q*3.53+a*2.);
    if(mat==10){
      float cracks=1.-smoothstep(.02,.068,abs(b-.52));
      detail=.51+a*.68+b*.32+.12*flecks-.21*cracks;
      bump=(a+b)*.78;
    }else if(mat==13){
      detail=.74+a*.21+b*.17+.105*flecks;
      detail+=sin(uv.y*14.+6.*a)*.037;
      damp=max(damp,1.-smoothstep(.15,1.68,world.y));
      bump=b*.09;
    }else{
      detail=.32+.77*a+.41*b+.12*flecks;
      bump=b*.44;
    }
  }else if(mat==11){
    detail=.72+.43*fbm(uv*3.7)+.095*flecks;
    rough=.54;
  }else if(mat==14||mat==15){
    float surface=fbm(mat==14?uv*2.3:uv*vec2(32.,1.6));
    detail=.66+.58*surface+.076*flecks;
    bump=.26*surface;
  }else if(mat==16)emit=2.8;
  else {
    detail=.83+.23*noise(uv*4.)+.079*flecks;
    if(tint.r>.97&&tint.b<.31&&tint.g>.22)emit=.67;
  }
  // Bump gradient in screen space, damped above the pixel footprint.
  vec3 dpdx=dFdx(world),dpdy=dFdy(world);
  vec3 x=cross(dpdy,n),y=cross(n,dpdx);
  float det=dot(dpdx,x);
  vec3 grad=sign(det)*(dFdx(bump)*x+dFdy(bump)*y)/max(.0001,abs(det));
  n=normalize(n-clamp(grad,vec3(-.4),vec3(.4))*(.23+.38*close));
  albedo*=max(.16,detail)*(1.-.28*damp);
  rough=clamp(rough*(1.-.38*damp),.19,.96);
  vec3 halfDir=normalize(sun+v);
  float nv=max(dot(n,v),.01),nl=sat(dot(n,sun));
  float nh=sat(dot(n,halfDir)),vh=sat(dot(v,halfDir));
  vec3 f0=mix(vec3(.036),albedo,metallic);
  vec3 fres=f0+(1.-f0)*pow(1.-vh,5.);
  float k=sq(rough+1.)*.125;
  float vis=.25/(mix(nv,1.,k)*mix(nl,1.,k));
  vec3 spec=fres*distribution(nh,rough)*vis;
  float shadowTerm=shadow(world,n);
  float indirect=.56+.22*n.y;
  float ao=flutter>.5?mix(.65,1.,smoothstep(.0,7.,local.y)):mix(.76,1.,smoothstep(0.,10.,world.y));
  vec3 sky=mix(vec3(.14,.28,.53),vec3(.56,.711,.86),day);
  vec3 ambient=sky*indirect*ao*(.32+.68*day)*(1.-.4*storm);
  ambient+=vec3(.033,.112,.104)*max(-n.y,0.)*day;
  vec3 lit=solar()*shadowTerm;
  vec3 c=albedo*ambient+(albedo*(1.-metallic)*.95+spec)*lit*nl;
  if(mat==4||mat==5||mat==11)c+=albedo*solar()*(.14+.32*sat(-dot(n,sun)))*(.46+.54*shadowTerm);
  if(metallic>.0)c+=albedo*sky*.39*(1.-rough)*metallic+sky*pow(sat(1.-nv),4.)*.12;
  c+=albedo*emit;
  c+=vec3(.005,.014,.018)*(1.-nl);
  frag=vec4(grade(mix(c,horizon(-v),mist(d))),1.);
}`;

  // CPU buoyancy samples the same seven deep-water waves (see world.js).
  const waterV=shared+`
layout(location=0) in vec2 offset;
uniform vec4 holes;
out vec3 pos;
out vec2 slope;
out float crest;
void addWave(vec2 p,vec2 k,float amplitude,float frequency,inout float y){
  float phi=dot(p,k)-frequency*clock;
  y+=amplitude*sin(phi);
  slope+=k*(amplitude*cos(phi));
  crest+=length(k)*amplitude*sin(phi);
}
void main(){
  vec2 p=eye.xz+offset;
  slope=vec2(0);crest=0.;
  float y=0.;
  addWave(p,vec2(.071,-.052),.61, .929,y);
  addWave(p,vec2(.121,-.139),.36,1.344,y);
  addWave(p,vec2(-.153,.041),.19,1.247,y);
  addWave(p,vec2(.244,-.106),.16,1.615,y);
  addWave(p,vec2(.42,-.23),.087,2.167,y);
  addWave(p,vec2(.13,-.74),.047,2.718,y);
  addWave(p,vec2(.927,.17),.029,3.041,y);
  y*=swell;slope*=swell;
  vec2 a=p-holes.xy,b=p-holes.zw,delta=length(a)<length(b)?a:b;
  float r=length(delta),trough=9.*exp(-r*.059);
  y-=trough;
  slope+=delta/max(.1,r)*.059*trough;
  pos=vec3(p.x,y,p.y);
  gl_Position=project(pos);
}`;
  const waterF=shared+`
in vec3 pos;
in vec2 slope;
in float crest;
uniform vec4 vessel,holes,traffic[8];
uniform vec3 shore[8];
out vec4 frag;
float wake(vec2 p,vec4 boat,float foamNoise){
  vec2 dp=p-boat.xy;
  if(dot(dp,dp)>9000.)return 0.;
  vec2 v=vec2(dot(dp,vec2(cos(boat.z),sin(boat.z))),dot(dp,vec2(-sin(boat.z),cos(boat.z))));
  float speed=smoothstep(.1,13.,boat.w);
  float scale=smoothstep(-11.,-4.,v.y)*(1.-smoothstep(10.,18.+speed*59.,v.y));
  float x=abs(v.x);
  float edge=abs(x-(1.68+.235*(v.y+8.)+foamNoise*1.3));
  float boundary=1.-smoothstep(.21,1.86+max(0.,v.y)*.041,edge);
  float body=smoothstep(2.,11.,v.y)*(1.-smoothstep(.5,6.+.13*v.y,x));
  float bow=(1.-smoothstep(.26,1.47,abs(x-3.1)))*(1.-smoothstep(1.,9.,abs(v.y)));
  return scale*(boundary*(.12+speed)+body*speed*.92+bow*(.51+.45*speed));
}
void main(){
  vec2 p=pos.xz;
  vec3 ray=pos-eye;
  float d=length(ray);
  ray/=d;
  float t=clock;
  float nearCamera=1.-smoothstep(22.,160.,d);
  vec2 q=p*.68+vec2(-.42,.24)*t;
  vec2 flow=vec2(noise(q*.49),noise(q.yx*.53+21.))-.5;
  vec2 rip=vec2(noise(q*2.1+flow+t*.21),noise(q.yx*3.72+flow-t*.51))-.5;
  vec2 fine=(vec2(noise(p*9.+flow*2.+t*.7),noise(p.yx*11.+flow-t*.8))-.5);
  vec2 capillary=cos(vec2(p.x+.2*p.y,p.x*.65-p.y)*5.12-t*3.82+flow*2.);
  vec2 small=(flow*.18+rip*.125+fine*.064*nearCamera+capillary*.02);
  vec2 s=slope+small*(.65+.45*nearCamera+.37*storm);
  vec3 n=normalize(vec3(-s.x,1.,-s.y));
  float facing=sat(dot(n,-ray));
  float fresnel=.023+.977*pow(1.-facing,4.6);
  float coast=2000.;
  for(int i=0;i<8;i++)coast=min(coast,length(p-shore[i].xy)-shore[i].z);
  float swash=fbm(p*.185+flow*.5+vec2(t*.19,t*-.12));
  float shelf=1.-smoothstep(3.,85.,coast+swash*18.);
  vec3 deep=mix(vec3(.001,.027,.059),vec3(.001,.127,.163),sat(.38+.72*crest+.16*pos.y+.27*swash));
  vec3 reef=mix(vec3(.003,.249,.264),vec3(.088,.576,.433),shelf);
  vec3 volume=mix(deep,reef,shelf);
  float lit=sat(dot(n,sun));
  float shade=shadow(pos,n);
  volume*=mix(vec3(.16,.25,.36),vec3(1.),day)*(.61+.72*lit)*(.3+.7*shade)*(1.-.47*storm);
  float thin=pow(sat(dot(sun,ray)),3.)*max(0.,crest)*2.;
  volume+=vec3(.008,.153,.115)*thin*day;
  vec3 reflection=reflect(ray,n);
  vec3 sky=mix(horizon(reflection),mix(vec3(.009,.024,.06),vec3(.054,.267,.451),day),sat(reflection.y*2.4));
  if(quality>.5){
    vec2 uv=gl_FragCoord.xy/screen.xy;
    vec2 bend=vec2(dot(vec3(s.x,0.,s.y),rightAxis),-dot(vec3(s.x,0.,s.y),forward));
    uv+=bend*vec2(.078,.17)*(.61+.64*nearCamera);
    uv.y+=pos.y*1.14/(d*lens);
    float boundary=smoothstep(.0,.054,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
    vec3 scene=pow(texture(reflectionTex,clamp(uv,.001,.999)).rgb,vec3(2.2));
    sky=mix(sky,scene,boundary);
  }
  float glint=sat(dot(reflection,sun));
  vec3 sea=mix(volume,sky,.036+fresnel*.70);
  sea+=solar()*shade*(.052*pow(glint,26.)+.5*pow(glint,262.)+3.1*pow(glint,1120.));
  float foam=0.;
  if(coast<33.){
    float ring=coast-4.+3.3*sin(t*.83+swash*4.)+slope.x*6.;
    foam=1.-smoothstep(1.5,11.,abs(ring));
    foam+=.62*(1.-smoothstep(.1,2.3,abs(ring-9.-3.3*sin(.63*t+swash*4.6))));
  }
  foam=max(foam,wake(p,vessel,swash));
  for(int i=0;i<8;i++)foam=max(foam,wake(p,traffic[i],swash));
  foam+=smoothstep(.144-.047*storm,.279-.063*storm,crest)*.85;
  vec2 a=p-holes.xy,b=p-holes.zw,delta=length(a)<length(b)?a:b;
  float r=length(delta);
  if(r<146.){
    float heading=atan(delta.y,delta.x);
    float phase=sqrt(r)*1.8+t*.75;
    float eddy=fbm(vec2(r*.092,phase*.65)+vec2(sin(heading),cos(heading))*4.);
    float whirl=.5+.5*sin(heading*5.+phase*5.+(eddy+swash*1.4)*5.);
    float ripple=.5+.5*cos(heading*9.+phase*8.9+eddy*6.);
    float strength=1.-smoothstep(5.,132.,r);
    sea=mix(sea,vec3(.001,.009,.017)+vec3(.003,.043,.05)*ripple*eddy,strength*.93);
    foam+=strength*(.23+.39*eddy+.43*whirl+.36*ripple);
    foam+=.63*(1.-smoothstep(3.,16.,r));
  }
  if(foam>.02){
    float cellular=fbm(p*2.63+flow*1.6+t*.19);
    float white=smoothstep(.53,.99,foam*.89+swash*.93+cellular*.88-.81);
    vec3 froth=mix(vec3(.29,.477,.479),vec3(.9,.967,.93),cellular)*(.39+.62*shade)*(.21+.79*day);
    sea=mix(sea,froth,white);
  }
  frag=vec4(grade(mix(sea,horizon(ray),mist(d))),1.);
}`;
  const particleV=shared+`
uniform vec3 center;
uniform vec4 plume;
out vec2 face;
out vec3 world;
void main(){
  face=vec2((gl_VertexID==1||gl_VertexID==3)?1.:-1.,gl_VertexID>1?1.:-1.);
  world=center+(rightAxis*face.x+upAxis*face.y)*plume.x;
  gl_Position=project(world);
}`;
  const particleF=shared+`
uniform vec3 pigment;
uniform vec4 plume;
in vec2 face;
in vec3 world;
out vec4 frag;
void main(){
  vec2 uv=face*1.6+plume.z*23.;
  float t=clock*.187+plume.z;
  float gas=fbm(uv+vec2(t,-t*.74));
  float fleck=fbm(uv*4.+gas*1.5+vec2(t*1.7,t*.23));
  float r=length(face)+.82*(gas-.5)+.33*(fleck-.5);
  float edge=(1.-smoothstep(.82,1.,length(face)))*(1.-smoothstep(.21,.96,r));
  float a=edge*plume.y*(.31+.87*fleck);
  float light=.81+.29*face.y+.36*gas;
  float hot=plume.w;
  vec3 col=pigment*mix(.34+.66*day,1.,hot)*light;
  col+=vec3(1.,.43,.08)*hot*(.25+1.4*pow(sat(1.-r),3.));
  vec3 v=world-eye;
  col=mix(col,grade(horizon(normalize(v))),mist(length(v))*.73);
  frag=vec4(col,sat(a));
}`;
  return {skyV,skyF,objectV,objectF,depthF,waterV,waterF,particleV,particleF};
})();
