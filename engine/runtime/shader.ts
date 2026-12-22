// WebGL backdrops: one full-screen fragment shader per preset, drawn at a reduced resolution
// (they are soft by nature) and only while on screen. Colours come from the canvas's
// data-colors, darkest first. They follow the pointer and the scroll a little.

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const COMMON = `precision highp float;
uniform vec2 uRes;uniform float uTime;uniform vec2 uMouse;uniform float uScroll;
uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*noise(p);p=m*p;a*=.5;}return v;}
`;

const PRESETS: Record<string, string> = {
  // Flowing folds of light, like silk in a dark room.
  silk: `void main(){vec2 uv=gl_FragCoord.xy/uRes;vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;
float t=uTime*.08;p+= (uMouse-.5)*.12;
vec2 q=vec2(fbm(p*1.2+t),fbm(p*1.2-t+3.1));
float n=fbm(p*1.6+q*1.8+vec2(t*.6,-t*.3));
float folds=sin((p.x*1.4+p.y*2.2+n*3.2)*3.1+uTime*.25);
float sheen=pow(smoothstep(.55,1.,folds*.5+.5),3.);
vec3 col=mix(uC0,uC1,smoothstep(.2,.9,n));
col+=uC2*sheen*(.55+.45*n)*.85;
col+=uC2*pow(n,3.)*.25;
float v=smoothstep(1.25,.25,length((uv-vec2(.5,.45))*vec2(1.,1.2)));
col*=mix(.35,1.,v);
col+= (hash(gl_FragCoord.xy+uTime)-.5)*.03;
gl_FragColor=vec4(col,1.);}`,
  // Curtains of light hanging over a night sky.
  aurora: `void main(){vec2 uv=gl_FragCoord.xy/uRes;vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;
float t=uTime*.12;vec3 col=uC0;
for(int i=0;i<3;i++){float fi=float(i);
float x=p.x*(1.2+fi*.35)+t*(.6+fi*.2)+fi*1.7;
float y=.18-fi*.12+.18*sin(x)+.12*fbm(vec2(x*.8,t+fi));
float d=p.y-y+uScroll*.15;
float band=exp(-abs(d)*(5.+fi*2.))*smoothstep(-.6,.25,d);
float rays=.6+.4*fbm(vec2(p.x*6.+fi,t*2.));
vec3 c=mix(uC2,uC1*1.6+.1,fi/2.);
col+=c*band*rays*.55;}
col+=uC2*.08*smoothstep(.9,-.6,p.y);
vec2 m=uMouse-.5;col+=uC2*.12*exp(-length(p-m*vec2(1.6,.9))*3.);
float stars=step(.9975,hash(floor(gl_FragCoord.xy*.5)))*smoothstep(-.1,.5,p.y);
col+=stars*.6;
col+=(hash(gl_FragCoord.xy+uTime)-.5)*.025;
gl_FragColor=vec4(col,1.);}`,
  // Soft moving fields of colour, for light pages.
  mesh: `void main(){vec2 uv=gl_FragCoord.xy/uRes;vec2 p=uv*vec2(uRes.x/uRes.y,1.);
float t=uTime*.07;
vec2 a=vec2(.3+.2*sin(t*1.3),.35+.2*cos(t*.9))*vec2(uRes.x/uRes.y,1.);
vec2 b=vec2(.75+.2*cos(t*1.1),.65+.15*sin(t*1.7))*vec2(uRes.x/uRes.y,1.);
vec2 c=(uMouse*vec2(uRes.x/uRes.y,1.));
float w=fbm(p*2.+t)*.25;
vec3 col=uC0;
col=mix(col,uC1,smoothstep(.75,0.,length(p-a)+w));
col=mix(col,uC2,smoothstep(.6,0.,length(p-b)+w)*.75);
col=mix(col,mix(uC1,uC2,.5),smoothstep(.45,0.,length(p-c))*.25);
col+=(hash(gl_FragCoord.xy+uTime)-.5)*.035;
gl_FragColor=vec4(col,1.);}`,
  // Light pouring down through haze.
  rays: `void main(){vec2 uv=gl_FragCoord.xy/uRes;vec2 p=(gl_FragCoord.xy-vec2(.5*uRes.x+ (uMouse.x-.5)*uRes.x*.3,uRes.y*1.1))/uRes.y;
float t=uTime*.1;float a=atan(p.x,-p.y);float r=length(p);
float rays=fbm(vec2(a*7.,t))*fbm(vec2(a*13.-t*.5,t*.7));
rays=pow(rays*1.6,2.2)*smoothstep(2.2,.1,r);
float haze=fbm(uv*3.+vec2(t,-t*.4));
vec3 col=mix(uC0,uC1,haze*.8);
col+=uC2*rays*1.3;
col+=uC2*.15*smoothstep(1.4,0.,r);
col+=(hash(gl_FragCoord.xy+uTime)-.5)*.04;
gl_FragColor=vec4(col,1.);}`,
  // A horizon of glowing grid lines running toward the viewer, for nights and games.
  grid: `void main(){vec2 uv=gl_FragCoord.xy/uRes;vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;
p.x+=(uMouse.x-.5)*.15;float hz=-.02+uScroll*.1;vec3 col=mix(uC0,uC1,smoothstep(.6,hz,p.y)*.9);
float sun=smoothstep(.26,.24,length(p-vec2(0.,hz+.3)))*.6;float bands=step(.5,fract((p.y-hz)*28.-uTime*.15))+step(hz+.3,p.y);
col=mix(col,uC2,sun*min(1.,bands)*smoothstep(hz,hz+.02,p.y));
col+=uC2*.25*exp(-abs(p.y-hz)*14.);
if(p.y<hz){float d=hz-p.y;vec2 g=vec2(p.x/d,1./d+uTime*.9);vec2 f=abs(fract(g)-.5);
float line=smoothstep(.06*d*8.,0.,min(f.x,f.y)*d*8.)*smoothstep(0.,.25,d);col+=uC2*line*.9;}
col+=(hash(gl_FragCoord.xy+uTime)-.5)*.04;gl_FragColor=vec4(col,1.);}`,
  // Slow liquid metal: bright folds over a deep base, for luxury and products.
  liquid: `void main(){vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;float t=uTime*.06;p+=(uMouse-.5)*.1;
vec2 q=p*1.4;for(int i=0;i<3;i++){q+=.35*vec2(sin(q.y*2.1+t*3.+float(i)),cos(q.x*1.7-t*2.+float(i)*1.3));}
float n=.5+.5*sin(q.x*2.+q.y*1.5);float spec=pow(n,14.);
vec3 col=mix(uC0,uC1,smoothstep(.1,.9,n));col+=uC2*spec*.9+vec3(1.)*pow(n,40.)*.25;
float v=smoothstep(1.3,.2,length(p*vec2(.9,1.1)));col*=mix(.45,1.,v);
col+=(hash(gl_FragCoord.xy+uTime)-.5)*.03;gl_FragColor=vec4(col,1.);}`,
  // Layered ridges of sand or hills under a soft sun, for travel and quiet places.
  dunes: `void main(){vec2 uv=gl_FragCoord.xy/uRes;vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;float t=uTime*.03;
vec3 col=mix(uC1,uC0,smoothstep(-.4,.6,p.y));col+=uC2*.35*exp(-length(p-vec2(.35+(uMouse.x-.5)*.1,.22))*4.);
for(int i=0;i<4;i++){float fi=float(i);float x=p.x*(1.1+fi*.5)+t*(1.+fi)+fi*2.3;
float y=-.05-fi*.13+.07*sin(x*1.3)+.05*fbm(vec2(x*.9,fi))-uScroll*.05*fi;
float m=smoothstep(.004,-.004,p.y-y);vec3 c=mix(uC1,uC2,.25+fi*.12)*(1.-fi*.12);
float shade=.85+.15*sin(x*1.3+.8);col=mix(col,c*shade,m);}
col+=(hash(gl_FragCoord.xy+uTime)-.5)*.035;gl_FragColor=vec4(col,1.);}`,
  // Contour lines drifting like a map of a quiet landscape, for calm, exact brands.
  topo: `void main(){vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;float t=uTime*.04;p+=(uMouse-.5)*.08;
float h=fbm(p*1.8+vec2(t,-t*.6))+.3*fbm(p*4.-t);float f=fract(h*14.);
float line=smoothstep(.08,0.,min(f,1.-f));float major=smoothstep(.06,0.,abs(fract(h*14./5.)-.5)-.45);
vec3 col=mix(uC0,uC1,smoothstep(.2,.9,h)*.6);col=mix(col,uC2,line*(.22+.33*major));
col+=(hash(gl_FragCoord.xy+uTime)-.5)*.03;gl_FragColor=vec4(col,1.);}`,
  // Out-of-focus lights drifting past, ringed like a lens sees them.
  bokeh: `void main(){vec2 uv=gl_FragCoord.xy/uRes;vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;float t=uTime*.05;
vec3 col=mix(uC0,uC1,smoothstep(-.7,.9,p.y+.15*sin(t)));
for(int i=0;i<14;i++){float fi=float(i);
vec2 c=vec2(sin(fi*12.9+t*(.3+.05*fi))*.95,cos(fi*7.3+t*(.25+.04*fi))*.5);
c+=(uMouse-.5)*.08*(1.+fi*.1);
float r=.05+.13*fract(fi*.618);
float d=length(p-c);
float disk=smoothstep(r,r-.015-.03*fract(fi*.37),d);
float ring=smoothstep(r,r-.007,d)-smoothstep(r-.007,r-.03,d);
vec3 cc=mix(uC2,uC1*1.5+.1,fract(fi*.41));
col+=cc*(disk*.16+ring*.1)*(.65+.35*sin(t*3.+fi));}
float v=smoothstep(1.3,.2,length((uv-.5)*vec2(1.,1.2)));col*=mix(.55,1.,v);
col+=(hash(gl_FragCoord.xy+uTime)-.5)*.03;gl_FragColor=vec4(col,1.);}`,
  // Ribbons of colour folding across the frame, each with a bright crest.
  ribbons: `void main(){vec2 uv=gl_FragCoord.xy/uRes;vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;float t=uTime*.1;
p+=(uMouse-.5)*.1;vec3 col=uC0;
for(int i=0;i<4;i++){float fi=float(i);
float y=.22*sin(p.x*(1.3+fi*.4)+t*(1.+fi*.3)+fi*1.7)+.08*sin(p.x*3.1-t*1.3+fi)+(fi-1.5)*.17+uScroll*.1;
float w=.06+.035*sin(p.x*2.+t+fi);
float d=abs(p.y-y);
float band=smoothstep(w,0.,d);
vec3 c=mix(uC1*1.4+.05,uC2,fi/3.);
col=mix(col,c,band*.6);
col+=uC2*pow(max(0.,1.-d/(w*.35)),6.)*.22;}
float v=smoothstep(1.3,.2,length((uv-.5)*vec2(1.,1.2)));col*=mix(.6,1.,v);
col+=(hash(gl_FragCoord.xy+uTime)-.5)*.03;gl_FragColor=vec4(col,1.);}`,
  // A printer's dot screen: dots swell where a slow cloud of colour passes.
  halftone: `void main(){vec2 uv=gl_FragCoord.xy/uRes;vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;float t=uTime*.08;
vec2 g=p*26.;vec2 id=floor(g);vec2 f=fract(g)-.5;
float n=fbm(id/26.*1.4+vec2(t,-t*.6)+(uMouse-.5)*.4);
float r=.06+.42*smoothstep(.3,.8,n);
float dt=smoothstep(r,r-.07,length(f));
vec3 base=mix(uC0,uC1,.3);
vec3 col=mix(base,mix(uC1*1.6+.08,uC2,smoothstep(.5,.85,n)),dt);
float v=smoothstep(1.3,.2,length((uv-.5)*vec2(1.,1.2)));col*=mix(.6,1.,v);
gl_FragColor=vec4(col,1.);}`,
  // Colour seen through fluted glass: soft fields broken into ribs, a highlight on each.
  glass: `void main(){vec2 uv=gl_FragCoord.xy/uRes;vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;float t=uTime*.06;
float fx=fract(uv.x*uRes.x/uRes.y*14.);
vec2 q=p+vec2((fx-.5)*.12,0.)+(uMouse-.5)*.1;
vec2 a=vec2(.35*sin(t*1.3),.2*cos(t*.9));vec2 b=vec2(-.4*cos(t*1.1),-.15*sin(t*1.6));
float w=fbm(q*1.5+t)*.3;
vec3 col=uC0;
col=mix(col,uC1*1.5+.05,smoothstep(.7,0.,length(q-a)+w));
col=mix(col,uC2,smoothstep(.55,0.,length(q-b)+w)*.85);
col*=.8+.24*pow(sin(fx*3.14159),.6);
col+=vec3(.07)*pow(max(0.,1.-abs(fx-.28)*4.),6.);
col+=(hash(gl_FragCoord.xy+uTime)-.5)*.025;gl_FragColor=vec4(col,1.);}`,
};

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.trim().replace("#", "").slice(0, 6), 16) || 0;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export interface Backdrop {
  frame(time: number, mouse: [number, number], scroll: number): void;
  visible: boolean;
}

export function backdrop(canvas: HTMLCanvasElement, scale: number): Backdrop | null {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power", preserveDrawingBuffer: false });
  if (!gl) return null;
  const preset = PRESETS[canvas.dataset.backdrop ?? "silk"] ?? PRESETS.silk;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, COMMON + preset));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const uRes = u("uRes"), uTime = u("uTime"), uMouse = u("uMouse"), uScroll = u("uScroll");
  const cols = (canvas.dataset.colors ?? "#000000,#222222,#ffffff").split(",");
  ["uC0", "uC1", "uC2"].forEach((n, i) => gl.uniform3fv(u(n), rgb(cols[i] ?? cols[cols.length - 1])));
  const seed = Math.random() * 100;
  const size = () => {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(2, Math.round(r.width * scale)), h = Math.max(2, Math.round(r.height * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform2f(uRes, w, h);
  };
  size();
  new ResizeObserver(size).observe(canvas);
  const b: Backdrop = {
    visible: true,
    frame(time, mouse, scroll) {
      gl.uniform1f(uTime, time / 1000 + seed);
      gl.uniform2f(uMouse, mouse[0], 1 - mouse[1]);
      gl.uniform1f(uScroll, scroll);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  return b;
}
