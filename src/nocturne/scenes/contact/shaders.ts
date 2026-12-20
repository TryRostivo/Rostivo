// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The contact block"

/** The most planes a stone may have (unused ones are put far away). */
export const MAX_PLANES = 22;

export const STONE_VERT = /* glsl */ `
varying vec3 vP, vN, vW; varying float vZ;
void main(){ vP=position; vN=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 m=viewMatrix*w; vZ=-m.z; gl_Position=projectionMatrix*m; }`;

/** The stone: the light traced through it (four bounces between its own planes), then cut into flat ink tones. */
export const STONE_FRAG = /* glsl */ `
precision highp float;
varying vec3 vP, vN, vW;
uniform vec4 planes[${MAX_PLANES}]; uniform mat4 inv; uniform mat3 turn; uniform vec3 eye; uniform float glow;
const vec3 INK=vec3(.02,.019,.017), AMB=vec3(.2,.135,.02), GOLD=vec3(.8,.585,.1), SIG=vec3(1.,.761,.102), CREAM=vec3(1.,.945,.78);
/* what the stone sees: a dark room with three long lamps */
float room(vec3 d){
  float a=atan(d.z,d.x), v=d.y; float l=.1+.16*smoothstep(-.6,.9,v);
  l+=.95*smoothstep(.3,.42,sin(a*2.+v*2.1+.6))*smoothstep(-.75,-.2,v);
  l+=.7*smoothstep(.72,.8,sin(a*3.-v*3.4+2.));
  l-=.35*smoothstep(.5,.62,sin(a*5.+v*1.7));
  return l;
}
void main(){
  vec3 ro=vP, e=(inv*vec4(eye,1.)).xyz, n=normalize(vN), d=normalize(vP-e); float face=clamp(dot(-d,n),0.,1.);
  vec3 r=refract(d,n,1./1.62); float sum=0., w=1.;
  for(int b=0;b<4;b++){
    float best=1e5; vec3 bn=n;
    for(int i=0;i<${MAX_PLANES};i++){ float k=dot(planes[i].xyz,r); if(k>1e-4){ float x=(planes[i].w-dot(planes[i].xyz,ro))/k; if(x<best&&x>1e-3){best=x;bn=planes[i].xyz;} } }
    ro+=r*best; vec3 o=refract(r,-bn,1.62); float leaves=dot(o,o)>.01?1.:0.; vec3 q=turn*(leaves>.5?o:reflect(r,-bn));
    sum+=w*room(q)*(leaves>.5?.8:.3); w*=leaves>.5?.36:.82; r=reflect(r,-bn);
  }
  vec3 wn=turn*n; float sky=room(turn*reflect(d,n)), fr=pow(1.-face,3.);
  float l=sum*.74+mix(.1,.95,fr)*sky+max(dot(wn,normalize(vec3(-.5,.7,.55))),0.)*.2; l=l*mix(.82,1.2,glow)+glow*.16+.03;
  float aa=max(fwidth(l)*.8,.004); vec3 c=mix(INK,AMB,smoothstep(.2-aa,.2+aa,l));
  /* the half tone between amber and gold is engraved, not mixed */
  vec3 g=abs(n); vec2 uv=g.y>.6?vP.xz:(g.x>g.z?vP.zy:vP.xy); float s=uv.y*21.+uv.x*7., hw=clamp((l-.3)/.3,0.,1.), ln=abs(fract(s)-.5)*2., fa=fwidth(s)*2.;
  float cut=smoothstep(1.-hw-fa,1.-hw+fa,ln)*step(.02,hw);
  c=mix(c,GOLD,cut); c=mix(c,SIG,smoothstep(.72-aa,.72+aa,l)); c=mix(c,CREAM,smoothstep(.94-aa,.94+aa,l));
  gl_FragColor=vec4(c,1.);
}`;

/** Normals and depth, for the pen lines. */
export const LINES_FRAG = /* glsl */ `
precision highp float; varying vec3 vN, vW; varying float vZ; uniform mat3 turn; uniform float id;
void main(){ gl_FragColor=vec4(normalize(turn*vN)*.5+.5,vZ*.05+id); }`;

export const FLAT_VERT = /* glsl */ `varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }`;

const NOISE = /* glsl */ `
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}`;

/** The faint strokes on the page's black (#050505, --raw-color-ink-950), slanted and flowing: under the contact
 *  block's crystals and on the footer's dark (scenes/footer/strokes.ts). `strokes(p, k, time, thin)`: 1 on a
 *  stroke at `p` (CSS px), `k` the field's scale, `thin` 0 … 1 how far they thin out (round a light). */
export const STROKES = /* glsl */ `
${NOISE}
const vec3 PAGE=vec3(.012,.067,.086), STROKE=vec3(.052,.128,.147), STROKE_LIT=vec3(.24,.175,.045);
float strokes(vec2 p, float k, float time, float thin){
  float a=-.66; vec2 d=vec2(cos(a),sin(a)), w=vec2(dot(p,d),dot(p,vec2(-d.y,d.x)))/k; w.y+=(n2(w*vec2(.006,.02))-.5)*5.;
  w.y+=time*11.; /* the strokes flow: the whole field down its slope, each one also along itself at its own pace */
  float row=floor(w.y/8.), len=170.+260.*h(vec2(row,3.)), sh=h(vec2(row,7.))*300.-time*(26.+44.*h(vec2(row,1.))), seg=fract((w.x+sh)/len), gap=pow(clamp(sin(3.14159*seg)*1.6,0.,1.),.8), y=abs(fract(w.y/8.)-.5)*2.;
  float dark=smoothstep(.1,.95,1.-thin)*.62; return smoothstep(1.-dark*gap,1.-dark*gap+.2,y);
}`;

/** The ground: the page's black under its faint strokes, thinning out round the stone's light and warming a
 *  little in it (no paper, no frame: the crystals stand on the page itself). */
export const GROUND_FRAG = /* glsl */ `
precision highp float; varying vec2 u; uniform vec2 res, mid; uniform float dpr, glow, time, strokesIn;
${STROKES}
void main(){
  vec2 p=gl_FragCoord.xy/dpr, v=res/dpr, q=(p-mid*v)/min(v.x,v.y*1.8); float k=clamp(v.x/1440.,.6,1.3), r=length(q*vec2(1.,1.25));
  float light=(.5+.5*glow)*exp(-r*r*4.)*(.86+.28*n2(q*3.+5.));
  vec3 ink=mix(STROKE,STROKE_LIT,smoothstep(.15,.9,light));
  /* the strokes come in under the stones (strokesIn 0 → 1): one slanted pass across the whole strip, its edge ragged */
  float w=(p.x/v.x)*.82+(1.-p.y/v.y)*.18+(n2(p*.02)-.5)*.08;
  float on=smoothstep(w-.12,w,strokesIn*1.24-.06);
  gl_FragColor=vec4(mix(PAGE,ink,strokes(p,k,time,light*1.25)*on),1.);
}`;

/** Pen lines along the facets and round the stones, a little unsteady. */
export const PEN_FRAG = /* glsl */ `
precision highp float; uniform sampler2D col, nd; uniform vec2 res; uniform float dpr; varying vec2 u;
${NOISE}
void main(){
  vec2 px=1./res, q=u*res/(34.*dpr), p=u+(vec2(n2(q),n2(q+17.3))-.5)*1.5*dpr*px; vec4 c=texture2D(nd,p); float e=0.;
  for(int i=0;i<8;i++){ float a=float(i)*.7854; vec4 s=texture2D(nd,p+vec2(cos(a),sin(a))*1.15*dpr*px); e=max(e,smoothstep(.04,.12,distance(s.rgb,c.rgb))); e=max(e,smoothstep(.12,.3,abs(s.a-c.a))); }
  gl_FragColor=vec4(mix(texture2D(col,p).rgb,vec3(.02),e*.95),1.);
}`;
