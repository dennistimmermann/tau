const $=(q,e=document)=>e.querySelector(q),calm=matchMedia('(prefers-reduced-motion:reduce)'),slim=matchMedia('(max-width:699px)')

// A phone's screen: drags, taps and page changes go to the wallpaper; frames come only while something moves.
class Screen{
  constructor(c,wall,still){
    this.c=c;this.g=c.getContext('2d');this.wall=wall;this.goal=null
    let down=null
    c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);down={x:e.clientX,at:e.timeStamp,v:0,moved:false}}
    c.onpointermove=e=>{if(!down||still||!down.moved&&abs(e.clientX-down.x)<8)return
      if(!down.moved){down.moved=true;down.last=e.clientX;down.home=round(this.wall.p)}
      const d=(down.last-e.clientX)/c.clientWidth,dt=max(4,e.timeStamp-down.at)/1000
      down.v=mix(down.v,d/dt,.35);down.last=e.clientX;down.at=e.timeStamp;this.goal=null
      this.wall.scroll(clamp(this.wall.p+d,down.home-1,down.home+1)-this.wall.p);this.wake()}
    c.onpointerup=e=>{if(!down)return;const q=down;down=null
      if(q.moved)this.goal=clamp(round(this.wall.p+q.v*.22),q.home-1,q.home+1)
      else{const b=c.getBoundingClientRect();this.wall.tap((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.width)}
      this.wake()}
    c.onpointercancel=()=>{if(down?.moved)this.goal=round(this.wall.p);down=null;this.wake()}
  }
  swipe(){this.goal=round(this.goal??this.wall.p)+1;if(calm.matches){this.wall.scroll(this.goal-this.wall.p);this.goal=null;this.wall.finish()}this.wake()}
  unlock(){this.wall.unlock();if(calm.matches)this.wall.finish();this.wake()}
  wake(){if(this.on)return;this.on=true;this.last=0;requestAnimationFrame(n=>this.frame(n))}
  step(dt){
    if(this.goal!=null){const left=this.goal-this.wall.p,d=abs(left)<.0015?left:left*(1-exp(-dt*7));this.wall.scroll(d);if(d==left)this.goal=null}
    return this.wall.step(dt)||this.goal!=null
  }
  frame(now){
    const more=this.step(this.last?clamp((now-this.last)/1000,.001,.04):.016);this.last=now;this.draw()
    if(more)requestAnimationFrame(n=>this.frame(n));else this.on=false
  }
  draw(){
    const w=min(1300,round(this.c.clientWidth*min(2,devicePixelRatio)));if(!w)return
    if(w!=this.c.width||round(w*H)!=this.c.height){this.c.width=w;this.c.height=round(w*H)}
    this.wall.draw(this.g,w,this.c.height)
  }
}
const begun=(wall,epoch,p=0)=>{wall.epoch=epoch;wall.p=p;wall.build();wall.finish();return wall}

const sand=(look,tone,sand,spread)=>()=>Object.assign(new Sand({tone,sand,spread}),{look}),shadow=(Kind,hour,blur,leaves)=>()=>new Kind({hour,blur,leaves}),pane=(Kind,ribs,bend,far)=>()=>new Kind({ribs,bend,far})
// The collection: each wallpaper with its variants. A new wallpaper is one more entry here.
const COLLECTION={
Sand:[[sand(2,.4,.75,.4),5],[sand(0,.95,.7,.25),4],[sand(1,.05,1,.7),11],[sand(1,.4,.75,.4),3]],
Shade:[[shadow(Walk,.55,.4,.75),4],[shadow(Cloud,.95,.35,.45),5],[shadow(Walk,.12,.15,1),8],[shadow(Walk,.7,.95,.9),12]],
Glass:[[pane(Turn,0,.8,.1),2],[pane(Pass,.6,.5,.9),9],[pane(Pane,1,.9,.3),13],[pane(Pane,.4,.55,.35),6]]}
// _ is a picture, *a word* is the button that unlocks.
const TEXT={t1:['Tau is a _','collection of _','_ live wallpapers','for Android _'],t2:['A new variant _','every time _','_ your phone','*unlocks* _']}
const SLIM={t1:['Tau is a _','collection','_ of live','wallpapers','for _','Android _'],t2:['A new _','variant','every _','_ time your','phone _','*unlocks* _']}

const names=Object.keys(COLLECTION),screens=[];let turn=0
// Deals the wallpapers in turn, so each appears equally often.
const deal=()=>{const n=turn++;return[names[n%names.length],floor(n/names.length)]}
const sizes=new ResizeObserver(all=>all.forEach(e=>e.target.screen.draw()))
const seen=new IntersectionObserver(all=>all.filter(e=>e.isIntersecting).forEach((e,i)=>{seen.unobserve(e.target);if(!calm.matches)setTimeout(()=>$('canvas',e.target)?.screen.swipe(),900+i*350)}),{threshold:.4})
const part=new IntersectionObserver(all=>all.filter(e=>e.isIntersecting).forEach((e,i)=>{part.unobserve(e.target);setTimeout(()=>e.target.classList.add('open'),120+i*70)}),{rootMargin:'0px 0px -8% 0px'})
function hang(box,[name,k]){
  const all=COLLECTION[name],[make,epoch]=all[k%all.length],c=document.createElement('canvas');c.setAttribute('role','img');c.setAttribute('aria-label',name+' wallpaper');box.append(c)
  if(!gl)return
  c.screen=new Screen(c,begun(make(),epoch));screens.push(c.screen);sizes.observe(c);seen.observe(box)
}

function write(){
  for(const s of screens.splice(0)){sizes.unobserve(s.c);s.c.remove()}
  turn=0
  for(const [id,lines] of Object.entries(slim.matches?SLIM:TEXT)){
    const box=$('#'+id)
    box.innerHTML=lines.map(l=>`<div class="line">${l.split(/ (?=_)|(?<=_) /).map(w=>w=='_'?'<span class="slot"></span>':`<span>${w.replace(/\*(.+)\*/,'<button>$1</button>')} </span>`).join('')}</div>`).join('')
    for(const s of box.querySelectorAll('.slot'))hang(s,deal())
  }
  $('#whole').replaceChildren(...names.map((n,i)=>{const box=document.createElement('div');hang(box,[n,i&1]);return box}))
  $('#t2 button').onclick=()=>screens.forEach(s=>{const r=s.c.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight)s.unlock()})
  for(const line of document.querySelectorAll('.line'))part.observe(line)
  measure()
}
// A picture keeps the width it will have once open, so it is uncovered and never squeezed.
function measure(){
  for(const line of document.querySelectorAll('.line')){
    const slot=$('.slot',line);if(!slot)continue
    const em=parseFloat(getComputedStyle(line).fontSize),words=[...line.children].filter(e=>e!=slot).reduce((n,e)=>n+e.getBoundingClientRect().width,0)
    slot.style.setProperty('--full',max(8,line.clientWidth-words-em*.2*(line.children.length-1))+'px')
  }
}
document.fonts.load('400 100px "Funnel Display"').then(()=>document.fonts.ready).then(write)
slim.onchange=write;addEventListener('resize',measure)
