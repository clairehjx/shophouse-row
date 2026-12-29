// The finishing passes that make it HD-2D: sharp pixels in the middle distance, soft light and blur around them.
// The scene goes to a hidden picture first. Then: blurred copies, depth of field, bloom, colour grading, vignette, tone mapping.
import * as THREE from 'three';

const VERT = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
// One bad pixel (not a number) would spread over the whole picture in the blurs, so the first read throws those away
const SAFE = 'vec3 safe(vec3 c){return any(isnan(c))||any(isinf(c))?vec3(0.):clamp(c,0.,24.);}';

export function createPost(renderer, scene, camera) {
  const target = (samples = 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: samples > 0 });
  const sharp = target(4); sharp.depthTexture = new THREE.DepthTexture(4, 4);
  const half = [target(), target()], quarter = [target(), target()], glow = [target(), target()];
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying vec2 u;${fragmentShader}`, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const val = (value) => ({ value });
  const blur = pass(`uniform sampler2D map;uniform vec2 dir;${SAFE}
    void main(){vec3 c=safe(texture2D(map,u).rgb)*.227;
    c+=(safe(texture2D(map,u+dir*1.385).rgb)+safe(texture2D(map,u-dir*1.385).rgb))*.3162;c+=(safe(texture2D(map,u+dir*3.231).rgb)+safe(texture2D(map,u-dir*3.231).rgb))*.0703;gl_FragColor=vec4(c,1.);}`,
  { map: val(null), dir: val(new THREE.Vector2()) });
  const bright = pass('uniform sampler2D map;void main(){vec3 c=texture2D(map,u).rgb;gl_FragColor=vec4(c*smoothstep(.85,1.7,max(c.r,max(c.g,c.b))),1.);}', { map: val(null) });
  const final = pass(`uniform sampler2D map,halfMap,quarterMap,glowMap,depthMap;uniform float near,far,focus,sharp,soft,bloom,night;${SAFE}
    // Khronos neutral: rolls off very bright light but leaves the pastel paint alone (ACES would dull it)
    vec3 tone(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float d=.24,n=1.-d*d/(p+d-.76);c*=n/p;return mix(c,vec3(n),1.-1./(.15*(p-n)+1.));}
    void main(){
      float d=texture2D(depthMap,u).r,far01=near*far/(far-(far-near)*d);
      float b=smoothstep(sharp,soft,abs(far01-focus));
      vec3 c=safe(texture2D(map,u).rgb);
      c=mix(c,texture2D(halfMap,u).rgb,smoothstep(0.,.45,b));c=mix(c,texture2D(quarterMap,u).rgb,smoothstep(.4,1.,b));
      c+=texture2D(glowMap,u).rgb*bloom;
      float l=dot(c,vec3(.2126,.7152,.0722)),t=smoothstep(0.,.85,l);
      c*=mix(mix(vec3(.93,.99,1.12),vec3(.84,.96,1.24),night),vec3(1.05,1.,.93),t);
      c=max(mix(vec3(l),c,1.08),0.);
      vec2 v=u-.5;c*=1.-dot(v,v)*.5;
      c=tone(c);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
      c=mix(c,c*c*(3.-2.*c),.12);gl_FragColor=vec4(c,1.);}`,
  { map: val(sharp.texture), halfMap: val(half[0].texture), quarterMap: val(quarter[0].texture), glowMap: val(glow[0].texture), depthMap: val(sharp.depthTexture),
    near: val(1), far: val(10), focus: val(10), sharp: val(2), soft: val(8), bloom: val(0.6), night: val(0) });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur), flat = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; flat.add(quad);
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(flat, cam); };
  function soften(from, pair, k = 1) {
    const { width: w, height: h } = pair[0];
    blur.uniforms.map.value = from.texture; blur.uniforms.dir.value.set(k / w, 0); draw(blur, pair[1]);
    blur.uniforms.map.value = pair[1].texture; blur.uniforms.dir.value.set(0, k / h); draw(blur, pair[0]);
  }
  return {
    // focus: how far away things are sharp; sharp and soft: how much nearer or further the blur starts and is complete
    set(o) { for (const k in o) final.uniforms[k].value = o[k]; },
    setSize(w, h) {
      sharp.setSize(w, h); const by = (pair, n) => pair.forEach((t) => t.setSize(Math.max(2, Math.ceil(w / n)), Math.max(2, Math.ceil(h / n)))); by(half, 2); by(quarter, 4); by(glow, 4);
    },
    render() {
      final.uniforms.near.value = camera.near; final.uniforms.far.value = camera.far;
      renderer.setRenderTarget(sharp); renderer.render(scene, camera);
      soften(sharp, half); soften(half[0], quarter, 1.3);
      bright.uniforms.map.value = quarter[0].texture; draw(bright, glow[0]); soften(glow[0], glow, 2); soften(glow[0], glow, 3.5);
      draw(final, null);
    },
    dispose() { for (const t of [sharp, ...half, ...quarter, ...glow]) t.dispose(); for (const m of [blur, bright, final]) m.dispose(); quad.geometry.dispose(); },
  };
}
