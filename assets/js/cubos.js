// Adaptación de VoxelField (Strata) para la portada de José Daniel Martín.
(() => {
  "use strict"

  const canvas = document.getElementById("field")
  const hero = canvas.closest(".hero")
  const gridSize = 64
  // Cada grupo reserva una celda más para el fundido entre dos luces.
  const lightCounts = [6, 4]
  const lightSlots = Math.max(...lightCounts) + 1
  const cameraHeight = 8.6
  const tilt = -23
  const parallax = 0.6
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)")

  const VERT = `#version 300 es
  precision highp float;
  uniform bool uHalo;
  uniform bool uPicking;
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec3 aNormal;
  layout(location=2) in vec2 aCell;
  uniform mat4 uProj, uView;
  uniform vec2 uRes;
  uniform vec3 uCam;
  uniform vec4 safe;
  uniform vec4 uAim;
  uniform highp sampler2D uTiles;
  uniform highp sampler2D uHeights;
  uniform bool uHeightPass;
  flat out vec4 vHorizon;
  const int grid = ${gridSize};
  const float heightRange = 16.;
  uniform float uTime, uGap, uHeight, uScale, uSpeed;
  uniform vec2 uPointer; uniform float uPointerAmt;
  out vec3 vNormal; out vec3 vLocal; out vec3 vWorld; out float vLift; out float vGlowMask; flat out float vLight;

  vec3 hash3(vec2 p){ vec3 q=vec3(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)),dot(p,vec2(419.2,371.9))); return fract(sin(q)*43758.5453); }
  float noise(vec2 p){
    vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
    float a=hash3(i).x, b=hash3(i+vec2(1,0)).x, c=hash3(i+vec2(0,1)).x, d=hash3(i+vec2(1,1)).x;
    return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
  }
  float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*noise(p); p*=2.03; a*=0.5; } return s; }

  float tileHeight(ivec2 cell) {
    float depth = texelFetch(uHeights, clamp(cell, ivec2(0), ivec2(grid-1)), 0).r;
    return (depth * 2. - 1.) * heightRange;
  }

  // Repartir la subida y la bajada a lo largo de casi todo el ciclo.
  float prominence(float cycle) {
    return smoothstep(0., .45, abs(fract(cycle) - .5));
  }

  // Conservar las terrazas e interpolar el paso entre dos alturas.
  float steppedHeight(float height, float levels) {
    float scaled = height * levels;
    return (floor(scaled) + smoothstep(.1, .9, fract(scaled))) / levels;
  }

  void lights(int row, int count, float tick, inout float separation) {
    int start = int(mod(floor(tick), float(count + 1)));
    float blend = smoothstep(.04, .97, fract(tick));
    for (int j = 0; j <= count; j++) {
      ivec2 slot = ivec2((start + j) % (count + 1), row);
      vec2 tile = round(texelFetch(uTiles, slot, 0).rg * 255.) - vec2(64.);
      float d2 = dot(tile - aCell, tile - aCell);
      separation = min(separation, d2);
      float intensity = j == 0 ? 1. - blend : (j == count ? blend : 1.);
      if (d2 < .25) vLight = max(vLight, intensity);
    }
  }

  void main(){
    // Orient the lattice in view space before Strata samples its wave.
    const float angle = 0.856;
    mat2 turn = mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    vec2 cell = turn * aCell;

    // El relieve avanza al 60 % del ritmo original, sin alterar los neones.
    float t = uTime * uSpeed * .60;
    vec2 p=cell*uScale;
    float h=fbm(p+vec2(t*0.35,t*0.22));
    h=h*h*1.6;
    // slow rolling swell
    h+=0.35*sin(cell.x*0.18+t*0.9)*cos(cell.y*0.14-t*0.6);
    // pointer ripple
    float d=distance(cell,uPointer);
    // Mitad de radio, con la misma elevación en el centro.
    float ripple=exp(-d*d*0.048)*uPointerAmt;
    h+=ripple*1.4;
    h=steppedHeight(h, 6.);
    float lift=h*uHeight;
    float s=1.0-uGap;
    float aspect = uRes.x / uRes.y;
    float mobile = 1.0-smoothstep(.86,1.14,aspect);
    vec2 r=vec2(2.0*cell.x/max(1.13,aspect),cell.y);
    // Alternar las cimas reparte el volumen entre el primer plano y el fondo.
    float front = prominence(t * .28 - .19);
    float right = prominence(t * .23 - .06);
    float left = prominence(t * .32 - .26);
    vec2 m=(r-vec2(8.7,5.1))/vec2(3.55,3.8);
    vec2 b=(r-vec2(22.4,-4.7))/vec2(5.8,5.2);
    vec2 a=(r-vec2(5.2,6.1))/vec2(5.8,4.4);
    vec2 l=(r-vec2(-4.0,7.3))/vec2(3.25,2.25);
    float resting = 2.85 * front * exp(-dot(m,m)) + 5.50 * right * exp(-dot(b,b))
                  + 1.25 * (1. - .55 * front) * exp(-dot(a,a)) + .68 * left * exp(-dot(l,l));
    resting-=(2.78*(1.-smoothstep(-2.,4.,r.y))+.39)*(1.-smoothstep(3.,11.,r.x));
    vec2 low=(r-vec2(-.8,6.6))/vec2(4.6,2.1);
    vec2 foot=(r-vec2(1.05,9.65))/vec2(3.2,1.9);
    resting += .80 * (1. - left) * exp(-dot(low,low)) + .72 * left * exp(-dot(foot,foot));

    // El terreno baja detrás de las lomas para que se distinga el valle.
    if (r.y < -5.) {
      vec2 rear = (r - vec2(12.55, -10.4)) / vec2(3.7, 3.);
      vec2 ridge = (r - vec2(24.6, -11.5)) / vec2(5.4, 3.7);
      float hills = 3.95 * prominence(t * .23 + .26) * exp(-dot(rear, rear))
                  + 6.05 * (1. - right) * exp(-dot(ridge, ridge));
      resting += (hills - 1.15) * smoothstep(5., 10., -r.y);
      resting -= .55 * max(0., -r.y - 13.);
    }
    resting+=.23*(hash3(aCell).z-.5);
    resting=steppedHeight(resting, 1.95);
    // Measure the usable projected height at the back edge of each tile.
    // Placement and margins update with the actual caption and action bounds.
    vec4 origin=uProj*uView*vec4(cell.x,0.,cell.y-.704,1.);
    vec4 vertical=uProj*uView*vec4(0.,1.,0.,0.);
    float x=.5+.5*(origin.x-1.96/aspect)/max(.1,origin.w);
    float caption=1.-smoothstep(safe.x+.006,safe.x+.196,x);
    float links=1.-smoothstep(safe.z+.018,safe.z+.188,x);
    float margin=max(.419, safe.y+.095);
    float guard=mix(.415,max(.62,margin),caption);
    guard=mix(guard,max(guard,max(.69,safe.w+.073)),links);
    guard += .025 * (1. - smoothstep(.44, .54, x));
    guard-=.043*smoothstep(.81,1.,x);
    guard=mix(guard,max(.625,safe.w+.084),mobile);
    guard+=.024*smoothstep(.98,9.,abs(r.y-5.15))+.017*sin(.63*r.x-.46*r.y);
    float ndc=1.-2.*guard;
    float ceiling=(ndc*origin.w-origin.y)/(vertical.y-ndc*vertical.w);
    ceiling=min(ceiling,uCam.y-1.78);
    // Limit the rise before the eye line. Keep each top face perfectly planar.
    float peak=resting+lift*mix(.89,.71,max(caption,mobile));
    float knee=1.48+.38*caption;
    float soft=peak-ceiling+knee;
    float surface=min(peak,ceiling-knee)+knee*(1.-exp(-max(soft,0.)/knee));
    // Keep the orange inlays on top of the relief.
    mat2 inverseTurn=transpose(turn);
    float span=aspect*.5;
    vec2 crest=round(inverseTurn*vec2(8.7*span,5.1));
    vec2 center=round(inverseTurn*vec2(-.8*span,6.6));
    vec2 nearTile=round(inverseTurn*vec2(1.05*span,9.65));
    float dLight=min(distance(aCell,crest), min(distance(aCell,center),distance(aCell,nearTile)));
    float lamp=1.-step(.25,dLight);
    surface+=lamp*(min(.255,.5*max(0.,ceiling-surface)));
    vec3 local=aPos;
    local.xz=turn*local.xz;
    local.y*=5.5;
    vec3 world=vec3(cell.x,surface,cell.y)+local*vec3(s,1.,s);
    vNormal=aNormal; vLocal=aPos; vLift=h;
    float tick=uTime/.55;
    vLight=0.;
    vGlowMask=hash3(aCell).y;
    float separation=100.;
    // El segundo grupo no puede desplazar las luces del primero.
    lights(0, ${lightCounts[0]}, tick, separation);
    if (!uPicking || uAim.w > .5) lights(1, ${lightCounts[1]}, tick, separation);
    float rise=min(.18-.04*lamp,.21*max(0.,ceiling-surface));
    if(uPicking){
      vec4 clip=uProj*uView*vec4(cell.x,surface+rise,cell.y,1.);
      vec2 screen=vec2(.5)+vec2(.5,-.5)*clip.xy/max(.01,clip.w);
      vec3 delta=vec3(screen,cell.y)-uAim.xyz;
      vec3 bias=delta*vec3(8.7,8.2,.15);
      float cost=dot(bias,bias)+.02*vGlowMask;
      cost+=max(0.,2.8-separation)*mix(.027,.27,smoothstep(.42,1.1,aspect));
      bool valid=clip.w>1.0 && separation>.25 && screen.x>.038 && screen.x<.967 && screen.y<.957;
      gl_Position=vec4(0.,0.,valid?2.*cost/(1.+cost)-1.:2.,1.);
      gl_PointSize=1.;
      vLocal.xy=(aCell+vec2(64.))/255.;
      return;
    }
    // Fade a lit tile up just enough to expose its sides. Keep it under the text.
    float reveal=smoothstep(.0,.90,vLight)*rise;
    world.y+=reveal;
    // Un punto por tapa escribe la altura ya animada en el mapa de oclusión.
    ivec2 tile = ivec2(aCell) + grid / 2;
    if (uHeightPass) {
      vec2 uv = (vec2(tile) + .5) / float(grid);
      gl_Position = vec4(uv * 2. - 1., world.y / heightRange, 1.);
      gl_PointSize = 1.;
      return;
    }
    if (!uHalo) {
      // Vecinos en los ejes locales de la retícula, de atrás hacia delante.
      vHorizon = vec4(tileHeight(tile - ivec2(1,0)), tileHeight(tile - ivec2(0,1)),
                      tileHeight(tile + ivec2(1,0)), tileHeight(tile + ivec2(0,1)))
                 - (surface + reveal);
    }
    vWorld=world;
    gl_Position=uProj*uView*vec4(world,1.0);

  }`

  const FRAG = `#version 300 es
  precision highp float;
  uniform bool uHalo;
  uniform bool uPicking;
  uniform bool uHeightPass;
  flat in vec4 vHorizon;
  in vec3 vNormal; in vec3 vLocal; in vec3 vWorld; in float vLift; in float vGlowMask; flat in float vLight;
  uniform vec3 uBg, uCam;
  uniform float uTime, uLightTime, uGlow, uNeonFalloff, uSpeed, uFadeTop, uFadeBottom, uVignette;
  uniform vec2 uRes;
  out vec4 outColor;
  float lightBand(float time) {
    float phase = vWorld.x * .08 + vWorld.z * .05 - time * uSpeed * 1.4;
    return smoothstep(.965, 1., sin(phase) * .5 + .5);
  }

  void main(){
    if(uHeightPass) return;
    if(uPicking){outColor=vec4(vLocal.xy,0.,1.);return;}
    vec3 n=normalize(vNormal);
    float top=step(0.5,n.y);
    // bevelled edges: darken near the face borders
    vec2 fc = abs(n.y)>0.5 ? vLocal.xz : (abs(n.x)>0.5 ? vLocal.zy : vLocal.xy);
    vec2 xy=gl_FragCoord.xy/uRes;
    float tint=.84+.16*min(1.,vGlowMask);
    float sheen=1.-.38*(vLocal.x+vLocal.z);
    float sideLight=step(.5,n.z);
    float height=-vLocal.y*5.5;
    // Brushed, subtly reflective tops and a thin chamfer with anti-aliased edges.
    float border=mix(abs(fc.x),max(abs(fc.x),abs(fc.y)),top);
    float aa=clamp(.65*fwidth(border),.005,.09);
    float lip=smoothstep(.475-aa,.49+aa,border);
    float bevel=smoothstep(.465-aa,.485+aa,border)*(1.-smoothstep(.48,.50+aa,border));
    // Thin, anti-aliased hot glass rim around the orange light source.
    float inset=.5-border;
    float width0=clamp(fwidth(inset),.004,.16);
    float tube=1.-smoothstep(.017,.023+width0*.78,abs(inset-.036));
    float spill=exp(-inset*9.);
    // The vertical tubes follow every exposed corner down to the adjacent block.
    float face=1.-abs(n.y);
    float hAA=clamp(fwidth(height),.003,.068);
    float column=1.-smoothstep(.013,.025+.65*width0,inset);
    float upper=1.-smoothstep(.012,.024+.64*hAA,height);
    float sideTube=max(column,upper);
    float falloff=.61+.39*exp(-height*1.1);
    float sideGlow=max(exp(-inset*11.),exp(-height*6.8));
    float emitWall=mix(.032,.76,max(sideTube,sideGlow*.37))*falloff;
    float luminous=vLight*(top*mix(.085,1.,max(tube,.58*spill))+face*emitWall);
    if(uHalo){
      outColor=vec4(luminous,0.,0.,1.);
      return;
    }
    // La luz rasante llega desde detrás de la montaña, algo a la derecha.
    vec3 view = uCam - vWorld;
    float dist = length(view);
    vec3 light = normalize(vec3(.4,.22,-1.));
    vec3 reflection = reflect(-light, vec3(0.,1.,0.));
    float satin = pow(max(dot(view / dist, reflection), 0.), 14.);
    vec3 fillDir = normalize(vec3(.18,.32,1.));
    float fillSatin = pow(max(dot(view / dist, fillDir), 0.), 32.);

    // Oclusión local. Un vecino alto tapa más luz junto a la junta.
    vec4 gap = vec4(.5 + vLocal.xz, .5 - vLocal.xz);
    vec4 blocked = smoothstep(vec4(.015), vec4(.84), vHorizon);
    vec4 exposed = smoothstep(vec4(.015), vec4(.84), -vHorizon);
    float ao = 1. / (1. + dot(blocked, .17 + 1.35 * exp(-5. * gap)));
    float sky = 1. - dot(blocked.xy, vec2(.26,.35));
    float elevation = smoothstep(-1., 5., vWorld.y);
    float grazing = sky * (.32 + .68 * satin) * (.41 + .59 * elevation);
    float stone;
    if (top > .5) {
      // Grafito satinado con un filo plateado en las aristas libres.
      float ridge = dot(exposed, vec4(.25));
      float rim = dot(exposed, exp(-13. * gap));
      float glint = (1. - smoothstep(.085,.23,view.y / dist)) * sky * satin * elevation;
      float backEdge = exp(-5. * min(gap.x, gap.y));
      float finish = 1. - .36 * (vLocal.x + vLocal.z);
      stone = (.092 + grazing * (.29 + .36 * ridge) + glint * (.25 + .22 * backEdge) + .08 * uGlow * lightBand(uLightTime))
              * tint * (1. - .38 * lip);
      stone += (.06 + grazing * (.24 + .48 * rim) + .16 * glint) * bevel;
      // Una luz de relleno rasante revela los escalones del lado izquierdo.
      float shoulder = smoothstep(.25,1.9,vWorld.y);
      stone += sky * fillSatin * (.035 + .247 * shoulder) * (.8 + .5 * ridge + .16 * backEdge);
      // El contraluz del fondo incide sobre la ladera que sube hacia la derecha.
      vec3 rearKey = vec3(10.9 * uRes.x / uRes.y, 7.9, -16.);
      vec3 reflected = reflect(normalize(vWorld - rearKey), vec3(0.,1.,0.));
      float rearSatin = pow(max(dot(view / dist, reflected),0.), 28.);
      float nearField = smoothstep(1.,6.,vWorld.z);
      float highRim = smoothstep(3.2,4.9,vWorld.y) * (1. - nearField);
      stone += rearSatin * sky * elevation * (.49 + .34 * highRim + .28 * backEdge + .24 * rim) * (1. - .51 * nearField);
      stone += nearField * satin * (.12 + .085 * rim);
      // La pendiente de cada terraza deja su cara opuesta en sombra.
      vec2 slope = .5 * (vHorizon.zw - vHorizon.xy);
      float facing = dot(slope, vec2(.655,-.755));
      stone *= mix(.65, 1.12, smoothstep(-.4,.4,facing));
      stone *= mix(.88, 1., smoothstep(-12.,-5.,vWorld.x));
      stone *= finish * mix(.87, .96, smoothstep(11., 18., vWorld.x * 2. / (uRes.x/uRes.y)));
      stone = min(stone,.70) + .30 * (1. - exp(-max(stone-.70,0.)/.30));
    } else {
      // Solo un reflejo débil justo bajo la tapa.
      stone = .005 + (.012 + .045 * grazing) * (.26 + .74 * sideLight) * exp(-height * 3.6);
      stone += (.012 + .10 * grazing) * exp(-height * 45.);
    }
    stone *= ao * (1. - .99 * smoothstep(31., 56., dist));

    // El vidrio utiliza su base original para que ni el grafito ni la oclusión
    // cambien el color o la intensidad de la emisión durante el fundido.
    vec3 col = vec3(stone);
    if (vLight > 0.) {
      vec2 dl=(xy-vec2(.694,.423))*vec2(6.7,5.6);
      vec2 bounce=(xy-vec2(.465,.221))*vec2(5.6,6.45);
      float spot=exp(-dot(dl,dl));
      float fill=exp(-dot(bounce,bounce));
      float key=spot*(.76+.24*smoothstep(-.2,.9,vLift));
      float silver=(.129+.112*fill+.55*key)*sheen*tint;
      silver+=uGlow*lightBand(uTime)*(.122+.288*key)*sheen;
      vec3 cap=vec3(.94,.958,1.)*silver;
      cap*=1.-.42*lip;
      cap+=vec3(.95,.972,1.)*(.105+.88*key+.173*fill)*bevel*sheen;
      vec3 core=vec3(1.,.884,.573);
      vec3 inside=cap*.12+vec3(.025,.003,.001)+vec3(.87,.158,.005)*spill;
      vec3 glass=mix(inside,core,tube);
      vec3 panel=vec3(.77,.135,.006)*sideGlow+vec3(.085,.012,.002);
      panel+=vec3(.14,.023,.003)*sideLight*exp(-height*1.4);
      vec3 rails=mix(panel,vec3(1.0,.74,.337),sideTube)*falloff;
      vec3 neon=mix(rails,glass,top);
      float g=vLight*max(top,face);
      float f=1.-exp(-pow(dist*uNeonFalloff*.012,1.6));
      neon=mix(neon,uBg,clamp(f,0.,1.)*(1.-.95*g));
      float rear=smoothstep(-1.,6.,vWorld.z);
      float calm=mix(.025+.975*rear,1.,smoothstep(.68,.92,xy.x));
      float horizon=1.-smoothstep(.53,.81,xy.y);
      neon*=mix(horizon,1.,.8*g)*mix(calm,1.,g);
      col=mix(col,neon,g);
    }
    col*=1.-.39*(1.-smoothstep(.075,.26,xy.y))*(1.-vLight);

    // screen-space fades so content on top stays legible
    vec2 uv=gl_FragCoord.xy/uRes;
    col=mix(col,uBg,(1.0-smoothstep(0.0,uFadeBottom,uv.y))*0.92*(1.-vLight));
    col=mix(col,uBg,smoothstep(1.0-uFadeTop,1.0,uv.y)*0.9);
    float vig=smoothstep(0.35,1.05,length((uv-0.5)*vec2(1.25,1.0)));
    col=mix(col,uBg,vig*uVignette*(1.-vLight));
    outColor=vec4(col,1.0);
  }`

  function perspective(fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far)
      return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0])
  }

  function lookAt(e, c, up) {
      let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]
      let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l
      let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx
      l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx
      return new Float32Array([
          xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
          -(xx * e[0] + xy * e[1] + xz * e[2]),
          -(yx * e[0] + yy * e[1] + yz * e[2]),
          -(zx * e[0] + zy * e[1] + zz * e[2]), 1,
      ])
  }

  function cubeGeometry() {
      // position (centered, y from -0.5..0.5 then shifted down so tops sit at lift) + normal
      const faces = [
          [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
          [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
          [[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
          [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
          [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
          [[0, 0, -1], [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]]],
      ]
      const out = []
      for (const [n, q] of faces) {
          for (const i of [0, 1, 2, 0, 2, 3]) {
              const v = q[i]
              out.push(v[0] * 0.5, v[1] * 0.5 - 0.5, v[2] * 0.5, n[0], n[1], n[2])
          }
      }
      return new Float32Array(out)
  }

  function createRenderer(gl) {
    const compile = (type, source) => {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
      return shader
    }
    const program = (vertex, fragment) => {
      const shader = gl.createProgram()
      gl.attachShader(shader, vertex)
      gl.attachShader(shader, compile(gl.FRAGMENT_SHADER, fragment))
      gl.linkProgram(shader)
      if (!gl.getProgramParameter(shader, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(shader))
      gl.useProgram(shader)
      return shader
    }
    const prog = program(compile(gl.VERTEX_SHADER, VERT), FRAG)
    const U = name => gl.getUniformLocation(prog, name)
    const u = {
      proj: U("uProj"), view: U("uView"), time: U("uTime"),
      pointer: U("uPointer"), pointerAmt: U("uPointerAmt"),
      cam: U("uCam"), res: U("uRes"), bounds: U("safe"),
    }
    // El reflejo de las crestas se mantiene fijo al avanzar la animación.
    gl.uniform1f(U("uLightTime"), 6.7)
    gl.uniform1f(U("uGap"), 0.024)
    gl.uniform1f(U("uHeight"), 3.2)
    gl.uniform1f(U("uScale"), 0.07)
    gl.uniform1f(U("uSpeed"), 0.35)
    gl.uniform1f(U("uGlow"), 0.85)
    gl.uniform1f(U("uNeonFalloff"), 1.5)
    gl.uniform1f(U("uFadeTop"), 0.14)
    gl.uniform1f(U("uFadeBottom"), 0.13)
    gl.uniform1f(U("uVignette"), 0.55)
    gl.uniform3f(U("uBg"), 0, 0, 0)
    gl.clearColor(0, 0, 0, 1)

    const halo = U("uHalo")
    // A 1-pixel depth test chooses the best projected tile for each area.
    // Keep the winners on the GPU so lit cells follow the terrain until they fade.
    const selection = gl.createTexture()
    const scratch = gl.createFramebuffer()
    const color = gl.createRenderbuffer(), depthPick = gl.createRenderbuffer()
    const pickingLoc = U('uPicking'), aimLoc = U('uAim')
    gl.activeTexture(gl.TEXTURE4)
    gl.bindTexture(gl.TEXTURE_2D, selection)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, lightSlots, lightCounts.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.uniform1i(U('uTiles'), 4)
    gl.bindFramebuffer(gl.FRAMEBUFFER, scratch)
    gl.bindRenderbuffer(gl.RENDERBUFFER, color)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, 1, 1)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color)
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthPick)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, 1, 1)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthPick)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Missing tile selector')
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.activeTexture(gl.TEXTURE0)
    const aims = [
      [.24, .786, 7.7], [.926, .415, -4.7], [.56, .915, 11.45], [.754, .49, 5.1], [.49, .74, 6.6], [.817, .83, 9.1],
      [.362, .76, 7], [.867, .469, -1.7], [.207, .903, 10.3], [.682, .6, 6.8], [.542, .705, 6.6], [.714, .915, 10.75],
      [.16, .803, 7.75], [.946, .389, -5.7], [.431, .927, 11.65], [.805, .52, 5.7], [.638, .695, 7.8], [.908, .803, 8.4],
      [.294, .771, 7.25], [.896, .426, -3], [.615, .896, 10.7], [.726, .565, 6], [.45, .738, 6.6], [.355, .916, 11.]
    ]
    // Posición en pantalla y profundidad de las dos crestas y los flancos.
    const extraAims = [
      [.71, .39, -10.6], [.093, .735, 5.2], [.89, .33, -10.8], [.947, .67, 5.3],
      [.67, .42, -9.5], [.35, .687, 4.1], [.95, .34, -9.2], [.54, .613, .5],
      [.735, .37, -11.2], [.12, .87, 9.5], [.845, .39, -11.8], [.912, .585, 1.9],
    ]
    const groups = [aims, extraAims]
    const emptyTiles = new Uint8Array(lightSlots * groups.length * 4)
    let lastIndex = -1, previousWidth = 0, previousHeight = 0
    function selectTiles(t, w, h, count) {
      const index = Math.floor(Math.fround(t)/Math.fround(.55))
      const reset = w!==previousWidth || h!==previousHeight || lastIndex<0 || index < lastIndex || index-lastIndex>lightCounts[1]
      if (!reset && lastIndex===index) return
      previousWidth = w;previousHeight = h
      gl.activeTexture(gl.TEXTURE4)
      if (reset) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, lightSlots, groups.length, gl.RGBA, gl.UNSIGNED_BYTE, emptyTiles)
      gl.bindFramebuffer(gl.FRAMEBUFFER, scratch)
      gl.viewport(0, 0, 1, 1)
      gl.uniform1i(pickingLoc, 1)
      const mobile = w / h < .91
      for (let row = 0; row < groups.length; row++) {
        const targets = groups[row]
        const slots = lightCounts[row] + 1
        for (let i = reset ? index : lastIndex + slots; i < index + slots; i++) {
          const [sx, sy, z] = targets[i % targets.length]
          const depth = mobile && row === 0 ? Math.max(z, 4) : z
          gl.uniform4f(aimLoc, mobile ? .5 + (sx - .5) * .8 : sx, mobile ? Math.max(.66, sy) : sy, depth, row)
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
          gl.drawArraysInstanced(gl.POINTS, 0, 1, count)
          gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, i % slots, row, 0, 0, 1, 1)
        }
      }
      gl.uniform1i(pickingLoc, 0)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, w, h)
      lastIndex = index
    }

    // Un texel de profundidad por cubo. El muestreo se hace en la GPU, sin
    // repetir el cálculo del relieve para cada vecino ni leer datos en JS.
    const heightPass = U('uHeightPass'), heightSampler = U('uHeights')
    const heightBuffer = gl.createFramebuffer(), heights = gl.createTexture()
    gl.activeTexture(gl.TEXTURE5)
    gl.bindTexture(gl.TEXTURE_2D, heights)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, gridSize, gridSize)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, heightBuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, heights, 0)
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Missing height buffer')
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.uniform1i(heightSampler, 5)
    gl.activeTexture(gl.TEXTURE0)

    function updateHeights(w, h, count) {
      // Durante la escritura, el sampler no puede apuntar a la misma textura.
      gl.uniform1i(heightSampler, 4)
      gl.bindFramebuffer(gl.FRAMEBUFFER, heightBuffer)
      gl.viewport(0, 0, gridSize, gridSize)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.uniform1i(heightPass, 1)
      gl.drawArraysInstanced(gl.POINTS, 0, 1, count)
      gl.uniform1i(heightPass, 0)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, w, h)
      gl.uniform1i(heightSampler, 5)
    }

    // The depth-tested emissive mask only contains the visible portions of lit tiles.
    const screenVAO = gl.createVertexArray()
    const fullscreen = compile(gl.VERTEX_SHADER, `#version 300 es
    precision highp float;
    out vec2 uv;
    void main() {
      uv = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2));
      gl_Position = vec4(uv*2.-1., 0., 1.);
    }`)
    const screenPass = (body) => {
      const shader = program(fullscreen, `#version 300 es
      precision highp float;
      in vec2 uv;
      out vec4 result;
      uniform sampler2D tex0, tex1, tex2, tex3;
      uniform vec2 texel;
      ` + body)
      for (let i = 0;i<4;i++)gl.uniform1i(gl.getUniformLocation(shader, 'tex'+i), i)
      return shader
    }
    const down = screenPass(`
      void main() {
      float g = texture(tex0, uv).r*0.25;
      for (int j = 0;j<4;j++) {
       vec2 v = vec2(j<2?-1.:1., (j%2)==0?-1.:1.)*texel;
       g+=texture(tex0, uv+v*1.35).r*.125;
       g+=texture(tex0, uv+vec2(v.x*2.35, 0.)).r*.03125;
       g+=texture(tex0, uv+vec2(0., v.y*2.35)).r*.03125;
      }
      result = vec4(g, 0., 0., 1.);
      }`)
    const dx = gl.getUniformLocation(down, 'texel')
    const composite = screenPass(`
      float soft(sampler2D source) {
      vec2 d=.68/vec2(textureSize(source, 0));
      return .25*(texture(source, uv+d).r+texture(source, uv-d).r+
        texture(source, uv+vec2(d.x, -d.y)).r+texture(source, uv+vec2(-d.x, d.y)).r);
      }
      void main() {
      float tight = soft(tex0);
      float local = soft(tex1);
      float wide = soft(tex2);
      float mist = soft(tex3);
      vec3 col = vec3(1., .275, .035)*(.4*tight+.48*local)
          +vec3(1., .19, .018)*(.74*wide+.96*mist);
      result = vec4(col, 0.);
      }`)
    gl.useProgram(prog)
    const levels = Array.from({length:5}, ()=>({tex:gl.createTexture(), fbo:gl.createFramebuffer(), w:0, h:0}))
    const depth = gl.createRenderbuffer()
    const prepare = (w, h) => {
      gl.activeTexture(gl.TEXTURE0)
      for (const l of levels) {
        w = Math.max(1, Math.ceil(w/2))
        h = Math.max(1, Math.ceil(h/2))
        if (l.w===w && l.h===h) continue
        l.w = w;l.h = h
        gl.bindTexture(gl.TEXTURE_2D, l.tex)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.bindFramebuffer(gl.FRAMEBUFFER, l.fbo)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, l.tex, 0)
        if (l===levels[0]) {
          gl.bindRenderbuffer(gl.RENDERBUFFER, depth)
          gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h)
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth)
        }
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Missing glow buffer')
      }
    }
    function bloom(w, h, count) {
      prepare(w, h)
      const buffer = levels[0]
      gl.viewport(0, 0, buffer.w, buffer.h)
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer.fbo)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniform1i(halo, 1)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, count)
      gl.uniform1i(halo, 0)
      gl.disable(gl.DEPTH_TEST)
      gl.bindVertexArray(screenVAO)
      gl.useProgram(down)
      for (let i = 1;i<levels.length;i++) {
        const src = levels[i-1], dest = levels[i]
        gl.bindFramebuffer(gl.FRAMEBUFFER, dest.fbo)
        gl.viewport(0, 0, dest.w, dest.h)
        gl.bindTexture(gl.TEXTURE_2D, src.tex)
        gl.uniform2f(dx, 1/src.w, 1/src.h)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, w, h)
      gl.useProgram(composite)
      for (let i = 0;i<4;i++) {
        gl.activeTexture(gl.TEXTURE0+i)
        gl.bindTexture(gl.TEXTURE_2D, levels[i+1].tex)
      }
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.disable(gl.BLEND)
      gl.enable(gl.DEPTH_TEST)
      gl.useProgram(prog)
      gl.bindVertexArray(vao)
    }
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    const geo = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, geo)
    gl.bufferData(gl.ARRAY_BUFFER, cubeGeometry(), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12)

    const inst = gl.createBuffer()
    const count = gridSize * gridSize
    const cells = new Float32Array(count * 2)
    let k = 0
    for (let z = 0; z < gridSize; z++) {
      for (let x = 0; x < gridSize; x++) {
        cells[k++] = x - gridSize / 2
        cells[k++] = z - gridSize / 2
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, inst)
    gl.bufferData(gl.ARRAY_BUFFER, cells, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(2)
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 8, 0)
    gl.vertexAttribDivisor(2, 1)
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.CULL_FACE)

    return function draw(t, pointer, bounds) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr))
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      const n = gridSize
      const eye = [pointer.x * parallax * 4, cameraHeight - pointer.y * parallax * 2, n * 0.42]
      const target = [0, 0, -n * 0.12 + tilt]
      gl.viewport(0, 0, w, h)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniformMatrix4fv(u.proj, false, perspective(40 * Math.PI / 180, w / h, 0.1, 400))
      gl.uniformMatrix4fv(u.view, false, lookAt(eye, target, [0, 1, 0]))
      gl.uniform3fv(u.cam, eye)
      gl.uniform1f(u.time, t)
      gl.uniform2f(u.res, w, h)
      gl.uniform2f(u.pointer, pointer.x * n * 0.35, n * 0.05 + pointer.y * n * 0.2)
      gl.uniform1f(u.pointerAmt, pointer.amt)
      gl.uniform4fv(u.bounds, bounds)
      gl.bindVertexArray(vao)
      selectTiles(t, w, h, count)
      updateHeights(w, h, count)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, count)
      bloom(w, h, count)
    }
  }

  const caption = hero.querySelector(".degree")
  const links = hero.querySelector(".actions")
  const social = links.lastElementChild
  const bounds = new Float32Array(4)
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, amt: 0, tamt: 0 }
  let draw
  let raf = 0
  let visible = true
  let elapsed = 0
  let lastFrame = null

  function measure() {
    // Limit the terrain against the actual text and buttons, including after font loading.
    const frame = canvas.getBoundingClientRect()
    const degree = caption.getBoundingClientRect()
    const pctX = x => Math.min(1, (x - frame.left) / frame.width)
    const pctY = y => Math.min(1, (y - frame.top) / frame.height)
    bounds.set([pctX(degree.right), pctY(degree.bottom),
      pctX(social.getBoundingClientRect().right), pctY(links.getBoundingClientRect().bottom)])
    request()
  }

  function request() {
    if (draw && !raf && visible && !document.hidden) raf = requestAnimationFrame(frame)
  }

  function frame(now) {
    raf = 0
    if (!draw || !visible || document.hidden) return
    // Omitir el tiempo en segundo plano y evitar saltos tras un fotograma lento.
    if (lastFrame !== null) elapsed += Math.min(now - lastFrame, 50) / 1000
    lastFrame = now
    if (motion.matches) {
      lastFrame = null
      elapsed = 8
      pointer.x = pointer.y = pointer.amt = 0
    } else {
      pointer.x += (pointer.tx - pointer.x) * 0.06
      pointer.y += (pointer.ty - pointer.y) * 0.06
      pointer.amt += (pointer.tamt - pointer.amt) * 0.04
    }
    try {
      draw(elapsed, pointer, bounds)
      if (!motion.matches) request()
    } catch (error) {
      stop()
      console.warn("No se pudo dibujar la portada en WebGL.", error)
    }
  }

  function stop() {
    cancelAnimationFrame(raf)
    raf = 0
    lastFrame = null
    draw = null
    canvas.style.visibility = "hidden"
  }

  function init() {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" })
    if (!gl) return
    try {
      draw = createRenderer(gl)
      canvas.style.visibility = "visible"
      measure()
    } catch (error) {
      stop()
      console.warn("No se pudo iniciar WebGL.", error)
    }
  }

  hero.addEventListener("pointermove", e => {
    if (motion.matches) return
    const r = canvas.getBoundingClientRect()
    pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1
    pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1
    pointer.tamt = 1
  })
  const leave = () => { pointer.tamt = 0 }
  hero.addEventListener("pointerleave", leave)
  hero.addEventListener("pointercancel", leave)
  hero.addEventListener("pointerup", e => { if (e.pointerType === "touch") leave() })
  const sizes = new ResizeObserver(measure)
  for (const item of [canvas, hero.querySelector(".intro"), caption, links]) sizes.observe(item)
  document.fonts.ready.then(measure)
  // Mantener el último fotograma mientras se desliza la portada. El borde
  // del canvas puede seguir en contacto con la pantalla al leer Sobre mí.
  new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1]
    visible = entry.intersectionRatio >= .95 || (entry.isIntersecting && entry.boundingClientRect.top >= -1)
    if (!visible) {
      lastFrame = null
      leave()
    }
    request()
  }, { threshold: [.95, 1] }).observe(canvas)
  motion.addEventListener("change", () => { leave(); request() })
  document.addEventListener("visibilitychange", () => {
    lastFrame = null
    request()
  })
  canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); stop() })
  canvas.addEventListener("webglcontextrestored", init)
  init()
})()
