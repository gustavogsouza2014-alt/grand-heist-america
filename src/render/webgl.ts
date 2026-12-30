import { AdditiveBlending, HalfFloatType, Mesh, NoToneMapping, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer as Renderer } from 'three';
export { PMREMGenerator, WebGLCubeRenderTarget, WebGLRenderer } from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
/** Brilho nas luzes, vinheta e granulação leve. Só nos níveis Equilibrado e Cinema. */
export function buildPost(r: Renderer): { setSize(w: number, h: number): void; render(s: Scene, c: PerspectiveCamera): void; compile(s: Scene, c: PerspectiveCamera): Promise<unknown>; dispose(): void } {
  const size = r.getDrawingBufferSize(new Vector2()), main = new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, samples: 4 }), LV = 5, mips: WebGLRenderTarget[] = []; for (let i = 0; i < LV; i++) mips.push(new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false }));
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new Scene(), quad = new Mesh(new PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
  const down = new ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, p: { value: new Vector2() }, first: { value: 0 } }, vertexShader: VS, fragmentShader: `uniform sampler2D t; uniform vec2 p; uniform float first; varying vec2 vUv;
    vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*p).rgb,vec3(24.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.95,2.6,l)/(1.+l*.12); } return c; }
    void main(){ vec3 c=s(vec2(0.))*.25; c+=(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125; c+=(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625; gl_FragColor=vec4(c,1.); }` });
  const up = new ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: AdditiveBlending, uniforms: { t: { value: null }, p: { value: new Vector2() }, k: { value: 0.75 } }, vertexShader: VS, fragmentShader: `uniform sampler2D t; uniform vec2 p; uniform float k; varying vec2 vUv; vec3 s(float x,float y){return texture2D(t,vUv+vec2(x,y)*p).rgb;}
    void main(){ vec3 c=(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.0625+(s(0.,-1.)+s(0.,1.)+s(-1.,0.)+s(1.,0.))*.125+s(0.,0.)*.25; gl_FragColor=vec4(c*k,1.); }` });
  const out = new ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: main.texture }, b: { value: mips[0]!.texture }, time: { value: 0 }, asp: { value: 1 } }, vertexShader: VS, fragmentShader: `uniform sampler2D t,b; uniform float time,asp; varying vec2 vUv;
    float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    void main(){ vec3 c=texture2D(t,vUv).rgb+texture2D(b,vUv).rgb*.16; vec2 d=(vUv-.5)*vec2(min(asp,1.8)/1.8,1.); c*=1.-dot(d,d)*.62; gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    float l=dot(gl_FragColor.rgb,vec3(.3,.6,.1)); gl_FragColor.rgb+=(h(gl_FragCoord.xy+time)-.5)*.026*(1.-l*.6); }` });
  const pass = (m: ShaderMaterial, to: WebGLRenderTarget | null, clear = true): void => { quad.material = m; r.setRenderTarget(to); const a = r.autoClear; r.autoClear = clear; r.render(sc, cam); r.autoClear = a; };
  const setSize = (w: number, h: number): void => { main.setSize(w, h); let a = w, c = h; for (const m of mips) { a = Math.max(2, a >> 1); c = Math.max(2, c >> 1); m.setSize(a, c); } out.uniforms.asp!.value = w / h; }; setSize(size.x, size.y); let f = 0;
  return {
    setSize,
    compile(s, c) { const tm = r.toneMapping; r.toneMapping = NoToneMapping; r.setRenderTarget(main); const done = r.compileAsync(s, c); r.setRenderTarget(null); r.toneMapping = tm; return done; },
    render(s, c) {
      const tm = r.toneMapping, sh = r.shadowMap.autoUpdate; r.toneMapping = NoToneMapping; r.setRenderTarget(main); r.render(s, c); r.shadowMap.autoUpdate = false;
      let src = main; mips.forEach((m, i) => { down.uniforms.t!.value = src.texture; (down.uniforms.p!.value as Vector2).set(1 / src.width, 1 / src.height); down.uniforms.first!.value = i ? 0 : 1; pass(down, m); src = m; });
      for (let i = LV - 1; i > 0; i--) { const m = mips[i]!; up.uniforms.t!.value = m.texture; (up.uniforms.p!.value as Vector2).set(1 / m.width, 1 / m.height); pass(up, mips[i - 1]!, false); }
      r.toneMapping = tm; out.uniforms.time!.value = (f = (f + 1) % 97) * 7.13; pass(out, null); r.shadowMap.autoUpdate = sh;
    },
    dispose() { main.dispose(); mips.forEach((m) => m.dispose()); down.dispose(); up.dispose(); out.dispose(); quad.geometry.dispose(); },
  };
}
