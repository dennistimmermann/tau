const H=2.231,TAU=Math.PI*2
const {sin,cos,exp,sqrt,abs,min,max,floor,ceil,round,hypot,atan2,PI,sign,log}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>(t=clamp(t))*t*(3-2*t),out=t=>1-(1-clamp(t))**3
// The same seed gives the same picture, so a page looks as before when one comes back.
const dice=s=>{s=Math.imul(s^0x9e3779b9,0x85ebca6b)>>>0;return()=>{s=s+0x6d2b79f5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// One WebGL canvas serves all screens.
const glc=document.createElement('canvas'),gl=glc.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:true})
const HEAD='#version 300 es\nprecision highp float;precision highp int;\n',QUAD='in vec2 at;void main(){gl_Position=vec4(at*2.-1.,0,1);}'
const buffer=data=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return b}
const quad=gl&&buffer(new Float32Array([0,0,1,0,0,1,1,1]))
function program(fs,vs=QUAD,keep){
  const p=gl.createProgram()
  for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,'uniform vec2 res;out vec4 o;\n'+fs]]){
    const h=gl.createShader(t);gl.shaderSource(h,HEAD+s);gl.compileShader(h)
    if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
  gl.bindAttribLocation(p,0,'at');gl.bindAttribLocation(p,1,'go');if(keep)gl.transformFeedbackVaryings(p,keep,gl.INTERLEAVED_ATTRIBS);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  p.u={}
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const a=gl.getActiveUniform(p,i);p.u[a.name.replace('[0]','')]=[gl.getUniformLocation(p,a.name),a.type]}
  return p
}
function put(p,u){
  for(const k in u){const [l,t]=p.u[k]??[];if(!l)continue;const v=u[k]
    if(t==gl.INT)gl.uniform1i(l,v)
    else gl['uniform'+({[gl.FLOAT]:1,[gl.FLOAT_VEC2]:2,[gl.FLOAT_VEC3]:3,[gl.FLOAT_VEC4]:4})[t]+'fv'](l,v.length?v:[v])}
}
function begin(p,w,h,u){
  if(glc.width!=w||glc.height!=h){glc.width=w;glc.height=h}
  gl.viewport(0,0,w,h);gl.useProgram(p);gl.disable(gl.BLEND);gl.colorMask(true,true,true,true);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);put(p,{res:[w,h],...u})
}
const attribute=(b,n)=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,n,gl.FLOAT,false,0,0)}
function shade(g,p,w,h,u){begin(p,w,h,u);attribute(quad,2);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);g.drawImage(glc,0,0)}
const flat=(a,n)=>{const f=new Float32Array(n);a.slice(0,n).forEach((v,i)=>f[i]=v);return f}
const AT='vec2 at=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/res.x;'

// A wallpaper: p is the launcher's position in pages, whole at rest. All of them depend on it alone, so they follow the finger both ways.
class Wall{
  constructor(v){this.v=v;this.p=0;this.epoch=1;this.t=99;this.taps=[];this.build()}
  dice(page=0){return dice(this.epoch*7919+page*104729+this.constructor.name.length*31+page)}
  build(){}
  get page(){return floor(this.p+1e-6)}
  get g(){return max(0,this.p-this.page)}
  unlock(){this.epoch++;this.taps=[];this.t=0;this.build()}
  tap(x,y){this.taps.push({x,y,t:0});if(this.taps.length>6)this.taps.shift()}
  scroll(d){this.p+=d}
  // True while something still moves.
  step(dt){this.t+=dt;for(const a of this.taps)a.t+=dt;return this.t<this.long||this.taps.some(a=>a.t<this.tapped)}
  finish(){this.t=99;for(const a of this.taps)a.t=99}
  long=2.5;tapped=1.2
}

// Everything below is lit surfaces: 3D noise whose third axis is time, so forms change in place instead of sliding along.
const NOISE=`uniform float z;uniform vec4 touch[6];
vec3 h3(ivec3 i){uvec3 v=uvec3(i+ivec3(9999))*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return vec3(v)/2147483647.5-1.;}
float n3(vec3 p){vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);ivec3 k=ivec3(i);vec2 e=vec2(0,1);
#define G(o) dot(h3(k+ivec3(o)),f-o)
return mix(mix(mix(G(e.xxx),G(e.yxx),u.x),mix(G(e.xyx),G(e.yyx),u.x),u.y),mix(mix(G(e.xxy),G(e.yxy),u.x),mix(G(e.xyy),G(e.yyy),u.x),u.y),u.z);}
float swell(vec2 p,float size){float s=0.;for(int i=0;i<6;i++){vec2 d=p-touch[i].xy;s+=touch[i].z*exp(-dot(d,d)/(size*size));}return s;}
float speck(){return fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;}
vec3 hex(int c){return pow(vec3(c>>16&255,c>>8&255,c&255)/255.,vec3(2.2));}
void show(vec3 c,float grain){c=c/(1.+c*.18);o=vec4(pow(max(c,0.),vec3(1./2.2))+speck()*grain,1);}
`
const surface=fs=>gl&&program(NOISE+fs)
// All lengths in screen widths. Sand this high casts the longest shadow; a heap never grows past `TOP`.
const MOST=120000,MAP=[224,500],TOP=.045,EDGE=.05,SPAN=1+2*EDGE
const HEX='vec3 hex(int c){return pow(vec3(c>>16&255,c>>8&255,c&255)/255.,vec3(2.2));}\n'
const LIGHT=`uniform sampler2D pile;uniform int look;const vec3 sun=normalize(vec3(-.76,-.50,.40));
float high(vec2 p){float h=textureLod(pile,vec2(p.x,1.-p.y/2.231),0.).r;return ${TOP}*(1.-exp(-h/${TOP}));}
float shade(vec2 p,float h,int n){float s=1.;for(int i=1;i<=n;i++){float t=.13*float(i)/float(n);s=min(s,1.-smoothstep(-.001,.004+t*.05,high(p+normalize(sun.xy)*t)-h-t*.44));}return s;}
float lamp(vec2 p){return .20+.95*exp(-pow(length((p-vec2(.25,.70))*vec2(.95,.62)),2.));}
vec3 stone(vec2 p,float M,float K){
 if(look==0)return M<.70?mix(hex(0xd08a50),hex(0xeec08a),K):M<.93?hex(0xb8683c):hex(0xffeccf);
 if(look==1)return M<.82?mix(hex(0x9c9ba3),hex(0xe9e2d8),K):M<.96?hex(0x5d6880):hex(0xd89a5c);
 float t=clamp(p.y/2.231*1.15-.06+.45*(p.x-.5)+(M-.5)*.22,0.,1.);
 return (t<.52?mix(hex(0xffb673),hex(0xea3f5c),smoothstep(.05,.52,t)):mix(hex(0xea3f5c),hex(0x3a3fd8),smoothstep(.52,.86,t)))*(.82+.36*K);}
vec3 sky(){return look==0?vec3(.20,.14,.22):look==1?vec3(.12,.16,.26):vec3(.26,.18,.36);}
`
// 1. Every grain adds its volume to a height map. 2. The plate, shaded by it. 3. The grains, lit by its slopes.
const mound=gl&&program('uniform float volume;void main(){vec2 d=gl_PointCoord*2.-1.;float r=dot(d,d);if(r>1.)discard;o=vec4(volume*(1.-r)*(1.-r),0,0,1);}',
 'in vec4 at;uniform float wide;void main(){gl_Position=vec4(at.x*2.-1.,1.-at.y*2./2.231,0,1);gl_PointSize=at.z>.006?0.:wide;}')
const plate=surface(LIGHT+`void main(){${AT}float h=high(at),e=.005,s=shade(at,h,28),fine=n3(vec3(at*vec2(300.,260.),1.)),soft=n3(vec3(at*5.,2.));
 vec3 n=normalize(vec3(high(at-vec2(e,0))-high(at+vec2(e,0)),high(at-vec2(0,e))-high(at+vec2(0,e)),e*1.5));
 vec3 bare=look==0?hex(0x6b3a2a):look==1?hex(0x1b2432):hex(0x25143a),c=mix(bare*(1.+.14*fine+.18*soft),stone(at,.5,.5)*.62,smoothstep(.002,.012,h));
 show(c*(sky()*(.45+.55*n.z)+vec3(1.32,1.10,.86)*1.5*max(0.,dot(n,sun))*s*lamp(at)),.012);}`)
const grain=gl&&program(NOISE+`in vec3 tint;in float glint;void main(){vec2 d=gl_PointCoord*2.-1.;float r=dot(d,d);vec3 n=vec3(d,sqrt(max(0.,1.-r)));
 vec3 c=tint*(.74+.40*dot(n,vec3(-.6,-.45,.66)))+glint*pow(max(0.,dot(n,normalize(vec3(-.4,-.3,1.)))),20.);c=c/(1.+c*.18);o=vec4(pow(max(c,0.),vec3(1./2.2)),smoothstep(1.,.55,r));}`,
 'in vec4 at;uniform float wide;out vec3 tint;out float glint;'+HEX+LIGHT+`
void main(){float L=at.w,M=fract(L*37.31),K=fract(L*91.7);vec2 p=at.xy;float e=.005,h=high(p);vec3 n=normalize(vec3(high(p-vec2(e,0))-high(p+vec2(e,0)),high(p-vec2(0,e))-high(p+vec2(0,e)),e*1.5));
 float s=mix(shade(p,h+.001,12),1.,smoothstep(0.,.02,at.z));
 tint=stone(p,M,K)*(sky()*(.45+.55*n.z)+vec3(1.32,1.10,.86)*1.75*max(0.,dot(n,sun))*s*lamp(p))*(.78+.40*fract(L*311.));glint=(K>.95?.8:.0)*s*lamp(p);
 gl_Position=vec4(p.x*2.-1.,1.-(p.y-at.z*.5)*2./2.231,0,1);gl_PointSize=wide*(.7+.65*fract(L*17.7))*(1.+at.z*5.);}`)
// The physics of one grain. at: place, height, luck. go: its speed after a tap.
const shaker=gl&&program('void main(){o=vec4(0);}',`in vec4 at;in vec4 go;out vec4 to;out vec4 on;
uniform float dt,power,wind,push,k,turn,friction,tapped;uniform vec2 finger;uniform int kind,arms,frame,live;
uint seed;float dice(){seed=seed*747796405u+2891336453u;uint w=((seed>>((seed>>28u)+4u))^seed)*277803737u;return float((w>>22u)^w)/4294967295.;}
float f(vec2 p){float u=0.;
 if(kind==0){for(int i=0;i<arms;i++){float a=turn+float(i)*3.14159/float(arms);u+=cos(k*dot(p,vec2(cos(a),sin(a))));}return u;}
 if(kind==1)return 1.3*(cos(k*.8*p.x)*cos(k*.35*p.y)-cos(k*.35*p.x)*cos(k*.8*p.y));
 if(kind==2){vec2 q=vec2(dot(p,vec2(cos(turn),sin(turn))),dot(p,vec2(-sin(turn),cos(turn))));return 1.7*cos(k*1.15*(q.y+.10*sin(q.x*3.1+turn*5.)+.05*sin(q.x*6.3-q.y*2.)));}
 float r=length(p);return 1.3*(cos(k*r)+.8*cos(float(arms*2)*atan(p.y,p.x)+turn)*smoothstep(.05,.55,r));}
float round_(float x,float s){return x-s*${SPAN}*floor((x/s+${EDGE})/${SPAN});}
void main(){seed=uint(gl_VertexID)*1973u+uint(frame)*9277u+7u;dice();vec2 p=at.xy;float z=at.z,L=at.w;vec3 v=go.xyz;
 p.x-=push*.09*(.4+1.2*L);
 if(tapped>0.){float q=length(p-finger),w=exp(-pow(q/.15,1.5))*(.3+.7*dice());if(w>.02){float a=dice()*6.2832;v=vec3(vec2(cos(a),sin(a))*w*.17,w*.42);}}
 if(v.z!=0.||z>0.&&live==0){v.z-=dt*2.2;p+=v.xy*dt;z+=v.z*dt;v.xy*=exp(-dt*2.);if(z<=0.){z=0.;v=vec3(0);}}
 else if(live>0){
  float e=.004,u=f(p-vec2(.5,1.1155)),r=min(1.5,dt*60.);vec2 g=vec2(f(p-vec2(.5-e,1.1155))-u,f(p-vec2(.5,1.1155-e))-u)/e;
  // Friction holds a grain that lies close enough to a still line; a few stray far.
  float stray=fract(L*7.3),q=(u-(fract(L*53.7)+fract(L*171.9)-1.)*friction)/(dot(g,g)+9.),far=length(g)*abs(q)+1e-6;if(stray>.975)q*=.04;
  float kick=power*min(1.,abs(u))*sqrt(r);
  p-=g*q*min(.014,far*.07)/far*r;p+=(vec2(dice(),dice())-.5)*2.*kick;p.x+=wind*(.6+.8*L);z=kick*2.2*dice();}
 to=vec4(round_(p.x,1.),round_(p.y,2.231),z,L);on=vec4(v,0);gl_Position=vec4(2,2,0,1);gl_PointSize=1.;}`,['to','on'])
const map=gl&&(()=>{gl.getExtension('EXT_color_buffer_float');gl.getExtension('EXT_color_buffer_half_float')
  const t=gl.createTexture(),f=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,...MAP)
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR)
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
  gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);return f})()
const strewn=(()=>{const r=dice(5),a=new Float32Array(MOST*8);for(let i=0;i<MOST;i++){a[i*8]=r()*SPAN-EDGE;a[i*8+1]=(r()*SPAN-EDGE)*H;a[i*8+3]=r()}return a})()
const both=b=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);for(const i of [0,1]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16)}}

class Sand extends Wall{
  look=0
  get many(){return round(MOST*(.3+.7*this.v.sand))}
  build(){this.now=round(this.p);this.time=0;this.gust=0;this.push=0;this.frames??=0;this.air=0;this.shaking=true;this.a??=buffer(strewn);this.b??=buffer(strewn)}
  unlock(){this.epoch++;this.build()}
  scroll(d){
    this.p+=d
    if(round(this.p)!=this.now){const way=sign(round(this.p)-this.now);this.now=round(this.p);this.gust=-way*1.5;this.time=0;this.shaking=true}
    else if(!this.shaking)this.push+=d}
  tap(x,y){this.finger=[x,y];this.air=.8}
  // Sends every grain one step on, from one buffer to the other.
  move(dt,power,wind,live){
    const r=this.dice(this.now),kind=floor(r()*4),k=8+11*this.v.tone+3*r(),turn=r()*PI,arms=3+floor(r()*3)
    gl.useProgram(shaker);put(shaker,{dt,power,wind,live,push:this.push,kind,k,turn,arms,frame:++this.frames,friction:.25+1.05*this.v.spread,tapped:this.finger?1:0,finger:this.finger??[0,0]});this.push=0;this.finger=null
    both(this.a);gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,this.b)
    gl.enable(gl.RASTERIZER_DISCARD);gl.beginTransformFeedback(gl.POINTS);gl.drawArrays(gl.POINTS,0,MOST);gl.endTransformFeedback();gl.disable(gl.RASTERIZER_DISCARD)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);gl.disableVertexAttribArray(1);[this.a,this.b]=[this.b,this.a]}
  step(dt){
    if(!this.shaking&&this.air<=0&&!this.push)return false
    this.time+=dt;this.air-=dt;const t=this.time;if(this.shaking&&t>2.4)this.shaking=false
    // Strong at first, or the sand would stay in clumps; then ever softer.
    const power=t<.5?.036:.018*clamp(1-(t-1)/1.2)
    this.move(dt,power,this.gust*exp(-t/.28)*dt,+this.shaking);return this.shaking||this.air>0}
  // The still picture: spread evenly, then only the pull onto the lines.
  finish(){gl.bindBuffer(gl.ARRAY_BUFFER,this.a);gl.bufferData(gl.ARRAY_BUFFER,strewn,gl.DYNAMIC_COPY);this.push=0;this.finger=null;for(let i=0;i<50;i++)this.move(1/40,0,0,1);this.shaking=false;this.air=0}
  draw(g,w,h){
    const n=this.many,look=this.look
    begin(mound,w,h,{volume:.75*2.6e-4,wide:MAP[0]*.052});both(this.a);gl.disableVertexAttribArray(1)
    gl.bindFramebuffer(gl.FRAMEBUFFER,map);gl.viewport(0,0,...MAP);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.drawArrays(gl.POINTS,0,n)
    gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    begin(plate,w,h,{look});attribute(quad,2);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    gl.useProgram(grain);put(grain,{look,wide:w*.0042});both(this.a);gl.disableVertexAttribArray(1);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.drawArrays(gl.POINTS,0,n);gl.disable(gl.BLEND)
    g.drawImage(glc,0,0)}
}
// The other two share a surface that the shader draws whole.
class Surface extends Wall{
  long=3.4;tapped=2.6
  build(){this.seed??=this.dice()()*40;this.a??=this.seed;this.b??=this.seed}
  unlock(){this.a=this.b;this.b+=1.15;super.unlock()}
  get turn(){return.35*sin(this.p*1.2)}
  touches(){return flat(this.taps.flatMap(a=>[a.x,a.y,smooth(a.t/.35)*(1-smooth((a.t-.2)/2.4)),a.t]),24)}
  look(){return this.v}
  draw(g,w,h){shade(g,this.kind,w,h,{z:mix(this.a,this.b,out(this.t/3.4))+this.p*.62,touch:this.touches(),turn:this.turn,page:this.p,...this.look()})}
}

// Evening sun through a window, past the leaves outside, onto a plaster wall. The further off a leaf, the softer its shadow.
const shadow=surface(`uniform float hour,blur,slant,sunlight;uniform vec4 win[2];uniform vec4 leaf[84];uniform vec4 stem[84];uniform int n;
float vesica(vec2 p,float l,float w){p=abs(p);float d=(l*l-w*w)/(2.*w),r=d+w;return (p.y-l)*d>p.x*l?length(p-vec2(0,l)):length(p-vec2(-d,0))-r;}
float pane(vec2 p,vec2 b,float w){vec2 q=smoothstep(b+w,b-w,abs(p));return q.x*q.y;}
void main(){${AT}
 float low=hour;float bounce=0.,far=9.;
 float soft=.006+blur*.03,light=0.;
 vec2 b=vec2(.165,.265);for(int i=0;i<2;i++){if(win[i].z<=0.)continue;vec2 p=at-win[i].xy;p.y+=p.x*slant;p.x+=p.y*.10*sign(slant)*min(1.,abs(slant)*3.);bounce+=exp(-dot(p,p)*2.2);far=min(far,length(p));
 light+=pane(p-vec2(-.185,-.285),b,soft)+pane(p-vec2(.185,-.285),b,soft)+pane(p-vec2(-.185,.285),b,soft)+pane(p-vec2(.185,.285),b,soft);}
 float through=1.;
 for(int i=0;i<n;i++){vec4 a=leaf[i],s=stem[i];vec2 q=at-a.xy;if(dot(q,q)>.09)continue;float x=cos(a.z),y=sin(a.z);q=vec2(q.x*x+q.y*y,-q.x*y+q.y*x);
  float w=.0035+s.x*(.008+blur*.045);through*=1.-(.93-.25*s.x)*smoothstep(w,-w,vesica(q,a.w,a.w*s.y)+w*.25);}
 light*=through;
 float grain=n3(vec3(at*46.,1.))*.5+n3(vec3(at*120.,2.))*.35+n3(vec3(at*9.,3.))*.8;
 vec3 wall=hex(0xcbb6a4)*(1.+.055*grain),sun=mix(vec3(1.45,1.18,.86),vec3(1.75,.62,.24),low),sky=mix(vec3(.075,.08,.115),vec3(.050,.036,.075),low);
 light*=sunlight;bounce*=sunlight;vec3 col=wall*(sky*(1.15-.35*at.y/${H})+sun*light*(.80-.12*min(far,1.5))+sun*bounce*.055);
 show(col,.014);}`)
// The arrangement of twigs belongs to a page, so it is the same when one comes back.
class Shade extends Surface{
  kind=shadow
  build(){super.build();this.kept={}}
  twigs(page){
    return this.kept[page]??=(()=>{const r=this.dice(page),n=6+round(this.v.leaves*36),all=[]
      while(all.length<n){const x=.10+.7*r(),y=.42+.8*r(),a=.3+r()*1.2,far=r()*r(),long=9+floor(r()*6);let px=x,py=y
        all.push({x:x+cos(a)*.034*long/2,y:y+sin(a)*.034*long/2,a:a-PI/2,size:.034*long/2+.02,far,w:.012,s:r()*TAU,stem:1})
        for(let i=0;i<long&&all.length<n;i++){px+=cos(a)*.034;py+=sin(a)*.034;const s=i%2?1:-1,size=(.042+.02*r())*(1-.5*i/long),t=a+s*(.75+.3*r())-PI/2
          all.push({x:px-sin(t)*size,y:py+cos(t)*size,a:t,size,far:clamp(far+.2*(r()-.5)),w:.24+.13*r(),s:r()*TAU})}}
      return all})()}
  high(page){return .98+.24*(this.dice(page+500)()-.5)}
  // Leaves at their places: each group is a page's twigs and how far they are shifted.
  place(groups,wind=0){
    const e=1-out(this.t/3.4),T=this.touches(),all=groups.flatMap(([page,shift])=>this.twigs(page).map(l=>{
      const [dx,dy]=shift(l);let x=l.x+dx,y=l.y+dy,k=0;for(let i=0;i<6;i++)k+=T[i*4+2]*exp(-((x-T[i*4])**2+(y-T[i*4+1])**2)/.05)
      const sway=l.stem?0:e*(.5+.5*sin(l.s))*1.1+k*.6*sin(l.s*3)+wind*(.55+.45*sin(l.s))
      return[x+sway*.05,y+sway*.03+.05*k,l.a+sway,l.size,l.far,l.w]}))
    return{n:all.length,leaf:flat(all.flatMap(a=>a.slice(0,4)),336),stem:flat(all.flatMap(a=>[a[4],a[5],0,0]),336)}}
  look(){const {hour,blur}=this.v;return{hour,blur,slant:mix(.25,.85,hour),sunlight:1,...this.pose()}}
}
// Walking along the wall: this window leaves with the page, the next one arrives.
class Walk extends Shade{
  pose(){const at=[this.page,this.page+1],step=1.42
    return{win:at.flatMap(k=>[.53+(k-this.p)*step,this.high(k),1,0]),...this.place(at.map(k=>[k,l=>[(k-this.p)*step*(1.12-.3*l.far),this.high(k)-.98]]),.5*sin(PI*this.g))}}
}
// The sun crosses the sky: every page is another time of day.
class Sun extends Shade{
  pose(){const day=[[.62,.60],[.10,.10],[.48,-.48],[.95,-.85],[.48,-.48],[.10,.10]],k=(this.page%6+6)%6,e=smooth(this.g),[a,b]=[day[k],day[(k+1)%6]],hour=mix(a[0],b[0],e),slant=mix(a[1],b[1],e),off=.60-slant
    return{hour,slant,win:[.50+.10*slant,.98-.05*abs(slant),1,0,0,0,0,0],...this.place([[0,l=>[-off*(.05+.42*l.far),-off*(l.x-.5)*-1*.9]]],.35*sin(PI*this.g))}}
}
// A cloud passes. While the wall is dull, the wind rearranges the branches.
class Cloud extends Shade{
  pose(){const k=this.g<.5?this.page:this.page+1,dull=smooth(1-abs(this.g-.5)*2.15),y=this.high(k),x=.53+.14*(this.dice(k+900)()-.5)
    return{sunlight:1-.985*dull,blur:this.v.blur+dull*.9,win:[x,y,1,0,0,0,0,0],...this.place([[k,()=>[x-.53,y-.98]]],1.3*smooth(1-abs(this.g-.5)*2)*(this.g<.5?1:-1))}}
}

// Fluted glass in front of coloured light: each rib is a lens that throws a slice of what lies behind it.
const glass=surface(`uniform float slide,wave,go,ribs,bend,far;uniform vec4 lamp[6];
// Each light comes twice: from this page and from the next.
vec3 lit(int i,vec2 p,float e){if(wave>.5)return mix(lamp[i],lamp[i+3],e).xyz;return length(p-lamp[i].xy)-lamp[i].z<length(p-lamp[i+3].xy)-lamp[i+3].z?lamp[i].xyz:lamp[i+3].xyz;}
vec3 behind(vec2 p,float w,float e){float y=p.y/${H};vec3 A=lit(0,p,e),B=lit(1,p,e),D=lit(2,p,e);
 vec3 c=mix(hex(0x0b0714),hex(0x170b26),y);
 float a=length(p-A.xy)-A.z,b=length(p-B.xy)-B.z,d=length((p-D.xy)*vec2(1.,.8))-D.z;
 c=mix(c,mix(hex(0x1b2f9e),hex(0x0b1237),smoothstep(-.35,.35,p.y-B.y)),smoothstep(w*1.4,-w*1.4,b));
 c=mix(c,mix(hex(0xffb27a),hex(0xd4204f),smoothstep(-A.z,A.z,p.y-A.y+.4*(p.x-A.x))),smoothstep(w,-w,a));
 c+=hex(0xff9a9e)*.55*smoothstep(w*1.6,-w*1.6,d)*(.3+.7*smoothstep(.3,-.3,p.y-D.y));
 return c+hex(0xc22a55)*.10*exp(-max(a,0.)*5.);}
void main(){${AT}float x=(at.x+slide)*ribs,u=fract(x)-.5,i=floor(x);float w=.012+far*.17;
 float s=u*2.,slope=s*(.75+.35*s*s),e=0.,k=bend*(.10+far*.42);
 // The turn runs through the ribs from the side the next page comes from.
 if(wave>.5){float q=clamp(go*1.8-(1.-(i+.5)/ribs)*.8,0.,1.);e=smoothstep(.25,.75,q);float t=sin(3.14159*q);k*=1.+5.*t*t;w*=1.+1.2*t;}
 vec2 p=at;for(int t=0;t<6;t++){vec2 d=at-touch[t].xy;p-=d*touch[t].z*.55*exp(-dot(d,d)/.03);}
 vec3 c;for(int q=0;q<3;q++){float m=1.+(float(q)-1.)*.05;c[q]=behind(vec2(p.x-slope*k*m,p.y+.012*s*bend),w,e)[q];}
 float line=smoothstep(1.,.80,abs(s)),shine=pow(max(0.,1.-abs(s+.52)*3.6),3.);
 c*=mix(.48,1.,line)*(1.-.16*s);c+=vec3(.75,.8,1.)*shine*(.012+.05*dot(c,vec3(.33)));
 show(c,.022);}`)
class Glass extends Surface{
  kind=glass
  lights(page,epoch){const r=dice(epoch*7919+page*104729+5);return[[.3+.4*r(),.75+.5*r(),.25+.08*r()],[.1+.8*r(),1.35+.5*r(),.36+.12*r()],[.2+.6*r(),.35+.35*r(),.10+.05*r()]]}
  // After unlocking, the lights move over from where they were.
  lamps(page){const e=smooth(out(this.t/3.4)),a=this.lights(page,this.epoch-1);return this.lights(page,this.epoch).map((l,i)=>l.map((v,k)=>mix(a[i][k],v,e)))}
  look(){const {ribs,bend,far}=this.v,n=7+round(ribs*33);return{ribs:n,bend:bend*1.5,far,slide:0,wave:0,go:this.g,...this.pose(n)}}
  pair(put){return[0,1].flatMap(k=>this.lamps(this.page+k).flatMap(([x,y,r],i)=>[...put(x,y,i,k-this.g),r,0]))}
}
// The pane slides across; the lights behind it drift to their next places.
class Pane extends Glass{
  pose(n){const e=smooth(this.g),b=this.lamps(this.page+1),l=this.lamps(this.page).flatMap((a,i)=>[...a.map((v,k)=>mix(v,b[i][k],e)),0]);return{slide:this.p*round(n*.4)/n,lamp:[...l,...l]}}
}
// The ribs turn one after the other and settle on the next lights.
class Turn extends Glass{pose(){return{wave:1,lamp:this.pair((x,y)=>[x,y])}}}
// The lights leave with the page, near ones faster than far ones.
class Pass extends Glass{pose(){return{lamp:this.pair((x,y,i,d)=>[x+d*[1.7,2.1,1.35][i],y])}}}

