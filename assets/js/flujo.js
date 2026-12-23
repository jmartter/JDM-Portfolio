  (function(){
    "use strict";
    function motionEngine(){
      const {PI, sin,cos,exp,abs,sqrt,hypot,atan2,pow,max,min,floor,round}=Math, TAU=2*PI;
      const cap=(u,l=0,h=1)=>max(l,min(h,u)), mod=u=>u-floor(u), mix=(a,b,x)=>a+(b-a)*x;
      const smooth=x=>{x=cap(x); return x*x*(3-2*x)};
      const ease=(a,b,x)=>smooth((x-a)/(b-a)), bell=x=>exp(-x*x);
      let seed=127301;
      function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
      const blue='#7bbcff', frost='#b0dbff', white='#f6f8fc', cobalt='#509ff7';
      const tone=(color,alpha)=>color+Math.round(cap(alpha)*255).toString(16).padStart(2,'0');
      let g, a, phase, ptr;
      function dot(x,y,r,c,alpha=1){
        if(r<=0||alpha<=.001)return;
        g.globalAlpha=cap(alpha);g.fillStyle=c; g.beginPath(); g.arc(x,y,r,0,TAU);g.fill();g.globalAlpha=1;
      }
      function halo(x,y,r,c,alpha){
        const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,tone(c,alpha));q.addColorStop(.32,tone(c,alpha*.34));q.addColorStop(1,tone(c,0));
        g.fillStyle=q; g.fillRect(x-r,y-r,2*r,2*r);
      }
      function light(x,y,r=3.6,k=1){
        halo(x,y,r*5.5,cobalt,.34*k);dot(x,y,r*1.1,blue,.99*k);dot(x-.12*r,y-.18*r,r*.54,'#c7e6ff',k);
      }
      function stroke(col,w=1,opacity=1){
        g.globalAlpha=cap(opacity);g.strokeStyle=col;g.lineWidth=w;g.stroke();g.globalAlpha=1;
      }
      function trace(points,col,w=1,opacity=1){
        g.beginPath();
        for(let i=0;i<points.length;i++){const p=points[i];if(i)g.lineTo(p[0],p[1]);else g.moveTo(p[0],p[1])}
        stroke(col,w,opacity);
      }
      function beam(point,u,len,r,brightness=1,col=blue){
        let last=point(max(0,u-len));
        for(let j=1;j<=16;j++){
          const v=j/16,t=u-len*(1-v);
          if(t<0)continue;
          const p=point(t);g.beginPath();g.moveTo(last[0],last[1]);g.lineTo(p[0],p[1]);
          stroke(col,(.85+1.65*v)*r/3.5,(.05+.95*v*v)*brightness);
          last=p;
        }
        light(last[0],last[1],r,brightness);
      }
      function fade(x1,x2,stops){
        const q=g.createLinearGradient(x1,0,x2,0);
        for(const [u,c] of stops)q.addColorStop(u,c);return q;
      }
      function routeLine(path,c,w,alpha,n=52){
        const points=[];for(let i=0;i<=n;i++)points.push(path(i/n));
        trace(points,c,w,alpha);
      }
      function tile(x,y,w,h,r,c,opacity=1,outline=null,lw=1){
        if(opacity<.003)return;
        g.beginPath();g.roundRect(x,y,w,h,r);g.globalAlpha=cap(opacity);
        g.fillStyle=c;g.fill();if(outline){g.strokeStyle=outline;g.lineWidth=lw;g.stroke()}
        g.globalAlpha=1;
      }
      const mist=Array.from({length:320},(_,i)=>({row:i%10,shift:rng(),height:rng()-.5,size:.53+1.88*rng(),v:2+floor(3*rng()),glow:rng()}));
      const gridCell=Array.from({length:10},()=>Array.from({length:7},()=>.18+.65*rng()));
      function organize(t,clock){
        // The extra clock advances only after the single, original entrance.
        // Fade the travelling accent as the visitor takes control of a row.
        const pulseX = 52 + 180 * (clock % 7 - 1.1);
        const strength = .76 * (1 - ptr.k) ** 2;
        const cellBreath = .035 * ease(0,1.8,clock);
        const ripple = 2.1 * sin(.83 * clock);
        const focus=mix(1+2*ease(.08,.81,t),cap((ptr.y-70)/24.5,0,9),ptr.k);
        const lens=ptr.k*(ptr.x/640-.5)*19;
        const path=(j,u)=>{
          const x=18+397*u,y=70+j*24.5;
          const stage=ease(.03,.61,u),out=ease(.59,.98,u);
          const source=180+(j-4.5)*29;
          const stream=180+(j-4.5)*6.8+23*sin(5*u-a)+7*sin(2*a+j*.19+u*3)+lens + ripple * sin(7*u-.52*clock);
          const bend=ptr.k*bell((ptr.x-x)/84)*bell((ptr.y-stream)/150);
          return [x,mix(mix(source,stream+bend*(ptr.y-stream)*.24,stage),y,out)]
        };
        const fadeIn=fade(20,416,[[0,'#e8f7ff00'],[.28,'#edf5ff13'],[.59,'#fcfcffcc'],[.92,'#c7d7e8d0'],[1,'#c7d7e872']]);
        for(let j=0;j<10;j++){
          const z=bell((j-focus)/.7);
          const end=.23+.77*ease(.02,.60,t);
          routeLine(u=>path(j,u*end),fadeIn,1.18,.82,90);
          if(z>.01)routeLine(u=>path(j,u*end),blue,1.98,z*.92,90);
        }
        for(let p of mist){
          const u=mod(phase*p.v+p.shift+ptr.k*.023);
          const [x,y]=path(p.row,u);
          const loose=1-ease(.07,.694,u);
          const height=p.height*(105+19*sin(a*2+9*p.glow))+10*cos(10*u+13*p.glow-a);
          const yy=y+loose*height;
          const glow=bell((p.row-focus)/.75);
          const op=ease(.0,.14,u)*(1-ease(.50,1,u))*cap((180-abs(180-yy))/37);
          const lit=p.glow>.917||glow>.47;
          dot(x,yy,p.size*(lit?1.26:1)*(.72+loose*.34),lit?blue:white,(.46+p.glow*.49)*op);
        }
        for(let j=0;j<10;j++){
          const z=bell((j-focus)/.67),cy=70+24.5*j;
          const stage=cap((t-.05-.017*j)/.55);
          if(stage>0&&stage<1)beam(u=>path(j,.12+.88*u),stage,.19,2.64+z*1.72,.87*ease(0,.15,stage)*(1-ease(.93,1,stage)));
          if(ptr.k>.02&&z>.06)light(...path(j,cap((ptr.x-18)/397,.09,.994)),3.45,z*ptr.k);
          if(j===3 && pulseX>52 && pulseX<438 && strength>.001){
            const u=cap((pulseX-18)/397);
            const luminosity=ease(52,101,pulseX)*(1-ease(400,438,pulseX));
            beam(v=>path(3,v),u,.176,3.55,strength*luminosity,frost);
          }
          const scan=(t-.55-j*.018)*4;
          if(z>.05)halo(490,cy,81,cobalt,z*.115);
          for(let k=0;k<7;k++){
            let x=427+k*24.9,val=gridCell[j][k],pulse=bell((scan-k*.134)/.15);
            const arrived=ease(.50+j*.016+k*.028,.68+j*.016+k*.028,t);
            const crest=j===3 ? strength * bell((pulseX-x-9.15)/34) : 0;
            const variation=cellBreath*sin(clock*(.83+val*.72)+val*TAU+k*2.7+j*.17);
            const opacity=val*(.13+.74*arrived)+.25*pulse+variation;
            tile(x,cy-7.25,18.3,14.5,2.4,'#c1cbd9',opacity);
            tile(x,cy-7.25,18.3,14.5,2.4,blue,arrived*(z*(.52+.47*val)+.25*pulse));
            if(crest>.003){
              halo(x+9.15,cy,34,blue,.22*crest);
              tile(x,cy-7.25,18.3,14.5,2.4,frost,.63*crest);
            }
            if(pulse>.08 || z>.08)tile(x+2,cy-6.2,14.3,1.3,1,frost,arrived*(.6*z+.53*pulse));
          }
        }
      }
      return function draw(ctx,t,p,clock=0){
        g=ctx;ptr=p;
        const entrance=.015+.168*(1-(1-t)**1.68);
        // Keep the baseline curvature and let each particle recycle off-canvas.
        phase=entrance+.016*clock;
        a=entrance*TAU+(.125*sin(.61*clock)+.055*sin(1.05*clock));
        g.save();g.fillStyle='#020203';g.fillRect(0,0,640,360);
        g.lineCap='round';g.lineJoin='round';organize(t,clock);g.restore()
      };
    }
    const scene=document.getElementById('flujo');
    const ctx=scene.getContext('2d',{alpha:false});
    const draw=motionEngine();
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const p={x:415,y:143.5,k:0},target={...p};
    const ambient=()=>!reduce.matches;
    let visible=typeof IntersectionObserver==='undefined';
    let handle=0, previous=null, lastTap;
    let entrance=reduce.matches ? 2500 : 0;
    let clock=0;

    function size(){
      const width=scene.clientWidth,height=scene.clientHeight;
      if(width<1||height<1)return false;
      const ratio=Math.max(1.7,Math.min(3,window.devicePixelRatio||1));
      const w=Math.round(width*ratio),h=Math.round(height*ratio);
      if(w!==scene.width||h!==scene.height){scene.width=w;scene.height=h}
      ctx.setTransform(w/640,0,0,h/360,0,0);return true;
    }
    function request(){
      if(visible && !document.hidden && !handle)handle=requestAnimationFrame(frame);
    }
    function syncVisibility(){
      previous=null;
      if(!visible || document.hidden){
        if(handle)cancelAnimationFrame(handle);
        handle=0;
      }else request();
    }
    function frame(ms){
      handle=0;
      if(!visible || document.hidden || !size()){previous=null;return}
      const dt=previous===null ? 0 : Math.min(60,Math.max(0,ms-previous));
      previous=ms;
      if(entrance<2500)entrance=Math.min(2500,entrance+dt);
      else if(ambient()){
        clock+=dt*.001;
      }
      let dirty=false;
      for(const key of ['x','y','k']){
        const delta=target[key]-p[key];
        if(reduce.matches||Math.abs(delta)<(key==='k'?.002:.08)){p[key]=target[key]}
        else{p[key]+=delta*(1-Math.exp(-(dt||16)/(key==='k'?85:53))); dirty=true}
      }
      draw(ctx,entrance/2500,p,clock);
      if(entrance<2500 || dirty || ambient())request();
      else previous=null;
    }
    function restart(){
      previous=null;
      clock=0;
      entrance=reduce.matches?2500:0;
      clearTimeout(lastTap);
      p.k=target.k=0;
      request();
    }
    function point(e){
      const box=scene.getBoundingClientRect();
      if(!box.width||!box.height)return;
      target.x=(e.clientX-box.left)*640/box.width;
      target.y=(e.clientY-box.top)*360/box.height;
      if(p.k<.02){p.x=target.x;p.y=target.y}
      target.k=1;clearTimeout(lastTap);request();
    }
    function end(){target.k=0;request()}
    scene.addEventListener('pointermove',point);
    scene.addEventListener('pointerdown',point);
    scene.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')end()});
    scene.addEventListener('pointercancel',end);
    scene.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')lastTap=setTimeout(end,850)});
    document.addEventListener('visibilitychange',syncVisibility);
    if(reduce.addEventListener)reduce.addEventListener('change',()=>reduce.matches?restart():request());
    if(!document.hidden && size())draw(ctx,entrance===2500?1:0,p);
    if(typeof IntersectionObserver!=='undefined'){
      const io=new IntersectionObserver(entries=>{
        visible=entries[entries.length-1].isIntersecting;
        syncVisibility();
      },{threshold:0});
      io.observe(scene);
    }else request();
    if(typeof ResizeObserver!=='undefined')new ResizeObserver(request).observe(scene);
    else window.addEventListener('resize',request);
  })();
