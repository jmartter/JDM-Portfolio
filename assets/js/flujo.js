(()=>{
  "use strict";
  const $=q=>document.querySelector(q);
  const links=Array.from(document.querySelectorAll('.path-link'));
  const paper=$('#rays'),g=paper.getContext('2d',{alpha:true}),area=$('.landing');
  if (!g) return;
  const media=matchMedia('(prefers-reduced-motion: reduce)'),mini=matchMedia('(max-width:760px)');
  const pi=Math.PI,tau=2*pi,sin=Math.sin,cos=Math.cos,exp=Math.exp;
  const mix=(a,b,u)=>a+(b-a)*u;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  let seed;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const centered=()=>rand()*2-1;
  const gaussian=()=>(centered()+centered()+centered())*.67;
  // Diez intervalos por curva, en el mismo orden que los enlaces.
  const ref=[
    [0,11,13,-8,-60,-121,-174,-206,-249,-277,-286],
    [0,7,5,-11,-53,-85,-95,-91,-123,-136,-137],
    [0,6,6,-6,-25,-31,-14,11,20,16,12],
    [0,5,0,-13,-10,21,74,131,153,159,161],
    [0,4,0,-5,9,47,128,227,283,303,310]
  ];
  function interpolate(arr,x){
    let i=Math.min(9,Math.floor(10*x)),u=x*10-i;
    const a=arr[Math.max(0,i-1)], b=arr[i],c=arr[i+1],d=arr[Math.min(10,i+2)];
    return b+.5*u*((c-a)+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)));
  }
  let w, h, origin, targets, unit, mobile;
  let time = 0, previous = null, handle = 0, visible = true;
  let active = 0, pointer = -1, focus = -1;
  let heat = links.map((_, i) => Number(i === 0));
  let base=[],layers=[],dots=[],tint;
  const levels=[.69,.57,.84,.42,.76];
  const colors=['#c5deff','#87aeda','#acd4ff','#e1eaf4','#7795b6','#719cd3'];
  function point(index,u){
    const target=targets[index],span=target.x-origin.x;
    if(mobile){
      const offset=w*[.082,.175,.235,.284,.329][index];
      const b=1-u;
      const x=origin.x*b*b*b+3*b*b*u*(origin.x+unit*24)+3*b*u*u*(target.x-offset*2.15)+target.x*u*u*u;
      const y=origin.y+(target.y-origin.y)*u*u*(3-2*u)+sin(pi*u)*(1-u)*unit*18;
      return [x,y];
    }
    const p=smooth(u);
    return [origin.x+span*u,origin.y+(target.y-origin.y)*p+(interpolate(ref[index],u)-ref[index][10]*p)*unit];
  }
  function position(index,u){
    const a=base[index],v=clamp(u)*160,i=Math.min(159,Math.floor(v));
    return [mix(a[i][0],a[i+1][0],v-i),mix(a[i][1],a[i+1][1],v-i)];
  }
  // Solo recalculamos la geometría al cambiar las medidas de la portada.
  function layout(){
    const areaRect=area.getBoundingClientRect(),anchor=$('#seed').getBoundingClientRect();
    w=areaRect.width;h=areaRect.height;
    if(!w||!h)return;
    const dpr=Math.min(2.5,Math.max(1.7,devicePixelRatio||1));
    paper.width=Math.round(w*dpr);paper.height=Math.round(h*dpr);
    g.setTransform(paper.width/w,0,0,paper.height/h,0,0);
    origin={x:anchor.left+anchor.width*.5-areaRect.left,y:anchor.top+anchor.height*.5-areaRect.top};
    mobile=mini.matches;
    unit=mobile?Math.min(.8,w/680):w/1460;
    targets=links.map(link=>{
      const r=link.getBoundingClientRect();
      return {x:r.left-areaRect.left-(mobile?11:29*unit),y:r.top-areaRect.top+r.height/2}
    });
    base=links.map((_,j)=>Array.from({length:161},(_,i)=>point(j,i/160)));
    seed=917843;
    layers=links.map((_,j)=>Array.from({length:mobile?14:23},(_,n)=>{
      const path=new Path2D(),f=2.4+rand()*2.9,shift=tau*rand(),spread=n===0?0:gaussian()*37;
      const offset=gaussian()*14;
      for(let i=0;i<161;i++){
        const u=i/160,[x,y]=base[j][i],s=sin(pi*u);
        const delta=unit*(spread*sin(u*f+shift)+offset)*s**1.25;
        const px=x+(mobile?delta*.65:0),py=y+(mobile?delta*.32:delta);
        if(i)path.lineTo(px,py);else path.moveTo(px,py);
      }
      return {path,color:colors[n%colors.length],density:n === 0 ? .34 : .07+.21*rand(),width:n===0?1.06:.34+.51*rand()};
    }));
    dots=Array.from({length:mobile?920:2900},(_,i)=>{
      const far=rand()<.30;
      const horizontal=gaussian()*12,offset=gaussian()*(far?108:33);
      return {j:i%links.length,phase:rand(),r:.36+rand()**2*1.12,x:horizontal,y:offset,speed:.014+.02*rand(),angle:rand()*tau,lum:.15+rand()*.78,color:colors[Math.floor(rand()*colors.length)],far};
    });
    const center=base[2][83],radius=mobile?w*.4:unit*420;
    tint=g.createRadialGradient(...center,0,...center,radius);
    tint.addColorStop(0,'rgba(9,29,53,.34)');tint.addColorStop(.64,'rgba(8,21,39,.2)');tint.addColorStop(1,'rgba(5,14,25,0)');
    request();
  }
  function dot(x,y,r,color,alpha){
    g.globalAlpha=clamp(alpha);g.fillStyle=color;
    g.beginPath();g.arc(x,y,r,0,tau);g.fill();
  }
  function halo(x,y,r,power){
    const glow=g.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,'#89cdff');glow.addColorStop(.13,'#53adff99');
    glow.addColorStop(.45,'#388dff41');glow.addColorStop(1,'#197aff00');
    g.globalAlpha=power;g.fillStyle=glow;g.fillRect(x-r,y-r,2*r,2*r);
  }
  function paint(){
    if(!layers.length)return;
    g.clearRect(0,0,w,h);
    g.globalAlpha=1;g.fillStyle=tint;g.fillRect(0,0,w,h);
    const scale=mobile?Math.max(.63,unit):Math.max(.72,unit);
    for(let j=0;j<links.length;j++){
      const glow=heat[j];
      for(const line of layers[j]){
        g.lineWidth=line.width*scale;
        g.globalAlpha=line.density*(.77+.22*glow);
        g.strokeStyle=line.color;
        g.stroke(line.path);
      }
      if(glow>.01){
        g.strokeStyle='#7dc6ff';g.globalAlpha=.88*glow;g.lineWidth=1.65*scale;
        g.stroke(layers[j][0].path);
      }
    }
    for(const d of dots){
      const u=(d.phase+time*d.speed)%1;
      const [x,y]=position(d.j,u);
      const envelope=sin(pi*u)**1.1;
      let dx=unit*envelope*(d.x+3*cos(d.angle+time*.6));
      let dy=unit*envelope*(d.y+3*sin(d.angle+time*.53));
      if(mobile){const temp=dx;dx=dy*.59;dy=temp*.6+dy*.14}
      const px=x+dx,py=y+dy;
      const topFade=mobile?smooth((py-origin.y+6)/18):smooth((py-10)/44);
      const trim=mobile?smooth((targets[0].x+7-px)/12):smooth((px-origin.x-unit*160)/125/unit+ (py-origin.y)/unit/90 +1.25)*smooth((h-py)/40);
      if(!mobile && px<origin.x+unit*245 && py<origin.y-unit*25) {
        if(py<origin.y-unit*110||px<origin.x+unit*48)continue;
      }
      const twinkle=.82+.17*sin(time*.78+d.angle);
      const bright=d.lum*twinkle*(d.far ? .80 : .95)*smooth(u*11)*smooth((1-u)*8)*topFade*trim;
      if(bright>.018)dot(px,py,d.r*scale,d.color,bright);
    }
    for(let j=0;j<links.length;j++){
      const a=heat[j],u=.21+.79*((levels[j]+time*.046)%1);
      const fade=smooth((u-.21)/.1)*smooth((1-u)/.09),b=(.78+.22*a)*fade;
      const [x,y]=position(j,u);
      if(b>.001){
        for(let i=0;i<28;i++){
          const [sx,sy]=position(j,u-i*.006),[ex,ey]=position(j,u-(i+1)*.006);
          g.lineWidth=(2.0-i*.04)*scale;g.globalAlpha=b*(1-i/28)**2;g.strokeStyle='#8cc6ff';
          g.beginPath();g.moveTo(sx,sy);g.lineTo(ex,ey);g.stroke();
        }
        halo(x,y,scale*27,b*.87);halo(x,y,scale*10,b);
        dot(x,y,3.55*scale,'#83bdff',b);dot(x,y,1.9*scale,'#e4f6ff',b);
      }
      const t=targets[j];
      if(a>.005)halo(t.x,t.y,scale*(35+3*sin(time*1.4)),.87*a);
      const r=4.5*scale;
      dot(t.x,t.y,r,'#040507',1);
      g.globalAlpha=1;g.lineWidth=scale*1.6;g.strokeStyle='#81bff1';g.stroke();
      if(a>.005){
        dot(t.x,t.y,r+scale,'#76bfff',a);dot(t.x,t.y,2.4*scale,'#f1ffff',a);
      }
    }
    halo(origin.x,origin.y,unit*44,.45);
    g.globalAlpha=1;
  }
  // Limita el repintado y conserva la fase al volver a la pestaña.
  function frame(ms){
    handle=0;
    if(!visible||document.hidden)return;
    const dt=previous===null?0:Math.min(.065,(ms-previous)*.001);
    if(!media.matches && previous!==null && dt<.025){request();return}
    previous=ms;
    if(!media.matches)time+=dt;
    heat=heat.map((v,j)=>mix(v,Number(j===active),media.matches?1:1-exp(-dt*12)));
    paint();
    if(!media.matches)request();
  }
  function request(){
    if(visible&&!document.hidden&&!handle)handle=requestAnimationFrame(frame);
  }
  function resume(){previous=null;request()}
  function update(){
    active = pointer >= 0 ? pointer : focus >= 0 ? focus : 0;
    links.forEach((a,i)=>a.classList.toggle('active',i===active));request()
  }
  links.forEach((a,i)=>{
    a.addEventListener('pointerenter',()=>{pointer=i;update()});
    a.addEventListener('pointerleave',()=>{pointer=-1;update()});
    a.addEventListener('focus',()=>{focus=i;update()});
    a.addEventListener('blur',()=>{focus=-1;update()});
  });
  document.addEventListener('visibilitychange',resume);
  media.addEventListener('change',resume);
  if('IntersectionObserver' in window)new IntersectionObserver(items=>{visible=items[0].isIntersecting;resume()}).observe(area);
  const observer=new ResizeObserver(layout);
  for(const el of [area,$('.identity'),$('.branches'),$('#seed')])observer.observe(el);
  window.addEventListener('resize',layout);
  document.fonts.ready.then(layout);
  layout();
})();
