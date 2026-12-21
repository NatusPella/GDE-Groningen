import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { postSampleCount, postNeedsRebuild } from './postsamples.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { getSettings } from './settings.js';
import { effectsFor, flitsenUit } from './a11ylogic.js';
import { drunkVisual } from './drunk.js';
import { noteGfxEvent } from './blackframe.js';
import { FLAGS, perfOff } from './devflags.js';

// Post chain per quality preset: 'laag' renders straight to the screen
// (through an MSAA target + output pass when the canvas has no native AA),
// 'middel' adds grading + vignette, 'hoog' adds bloom. Bloom runs on the
// linear HDR buffer; the final pass does ACES tone mapping + sRGB output
// (what OutputPass would do) and then grades the display-referred colour,
// saving a full-screen pass.

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    tBloom: { value: null },
    uBloomOn: { value: 1 },
    uSat: { value: 1 },
    uContrast: { value: 1 },
    uLift: { value: 0 },
    uShadowTint: { value: new THREE.Color(1, 1, 1) },
    uHighTint: { value: new THREE.Color(1, 1, 1) },
    uVignette: { value: 0.2 },
    uAspect: { value: 1 },
    uBright: { value: 1 },
    uLook: { value: 0 },
    uDrunk: { value: 0 },
    uStreak: { value: 0 },
    uTime: { value: 0 },
    uFxSat: { value: 1 },
    uFxCon: { value: 1 },
    uFlash: { value: 0 },
    uRaster: { value: 0 },
    uKorrel: { value: 0 },
    toneMappingExposure: { value: 1 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D tBloom;
    uniform float uBloomOn;
    uniform float uSat, uContrast, uLift, uVignette, uAspect, uBright, uLook, uDrunk, uStreak, uTime, uFxSat, uFxCon, uFlash, uRaster, uKorrel;
    uniform vec3 uShadowTint, uHighTint;
    varying vec2 vUv;
    #include <tonemapping_pars_fragment>
    vec3 softLight(vec3 b, vec3 s) {
      vec3 d = mix(((16.0 * b - 12.0) * b + 4.0) * b, sqrt(b), step(0.25, b));
      return mix(b - (1.0 - 2.0 * s) * b * (1.0 - b), b + (2.0 * s - 1.0) * (d - b), step(0.5, s));
    }
    // the trailer look (trailer.js): a teal-to-amber soft-light wash along
    // the diagonal plus a touch more saturation and contrast
    vec3 trailerLook(vec3 c) {
      c = clamp((c - 0.5) * 1.06 + 0.5, 0.0, 1.0);
      c = clamp(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.14), 0.0, 1.0);
      vec2 p = vec2((vUv.x - 0.5) * uAspect, 0.5 - vUv.y);
      float t = dot(p, vec2(0.342, 0.940)) / (uAspect * 0.342 + 0.940) + 0.5;
      c = mix(c, softLight(c, vec3(0.0, 0.588, 0.667)), 0.18 * (1.0 - smoothstep(0.0, 0.45, t)));
      return mix(c, softLight(c, vec3(1.0, 0.502, 0.157)), 0.18 * smoothstep(0.45, 1.0, t));
    }
    const float STREAK_TAP_MAX = 1.5; // see the speed streaks below
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      // drunk.js: a drifting double image, slightly smeared
      if (uDrunk > 0.0) {
        vec2 o = vec2(sin(uTime * 0.9), cos(uTime * 0.7)) * uDrunk * 0.011;
        vec3 g = texture2D(tDiffuse, vUv + o).rgb + texture2D(tDiffuse, vUv + o * 0.5 + vec2(0.0, 0.002 * uDrunk)).rgb;
        c = mix(c, g * 0.5, 0.42 * uDrunk);
      }
      // speed streaks (landfeel.js streakAmount): a short radial smear toward the screen centre that only touches the edge,
      // so the road ahead and the car stay sharp; 3 extra taps and only while driving fast
      if (uStreak > 0.0) {
        vec2 dir = (vec2(0.5) - vUv) * vec2(uAspect, 1.0);
        float edge = smoothstep(0.28, 0.9, length(dir));
        vec2 stp = (vec2(0.5) - vUv) * (0.035 * uStreak * edge);
        vec3 cap = vec3(STREAK_TAP_MAX);
        vec3 sm = min(texture2D(tDiffuse, vUv + stp).rgb, cap) + min(texture2D(tDiffuse, vUv + stp * 2.0).rgb, cap) + min(texture2D(tDiffuse, vUv + stp * 3.0).rgb, cap);
        float w = 0.85 * min(1.0, edge * 1.2);
        vec3 cc = min(c, cap), over = c - cc;
        c = mix(cc, (cc + sm) * 0.25, w) + over * (1.0 - 0.75 * w);
      }
      #ifdef USE_BLOOM
      // what UnrealBloomPass's additive (SRC_ALPHA, ONE) blend pass would add
      vec4 b = texture2D(tBloom, vUv);
      c += b.rgb * b.a * uBloomOn;
      #endif
      c = ACESFilmicToneMapping(c);
      c = sRGBTransferOETF(vec4(c, 1.0)).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c = (c - 0.5) * uContrast + 0.5;
      c *= mix(uShadowTint, uHighTint, smoothstep(0.05, 0.75, l));
      c = uLift + c * (1.0 - uLift);
      // player brightness (Instellingen > Weergave): a gamma curve, so dark
      // scenes open up without blowing out the highlights
      c = pow(max(c, vec3(0.0)), vec3(1.0 / uBright));
      vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
      c *= 1.0 - uVignette * smoothstep(0.35, 1.05, length(q));
      // wereldkleur (worldgrade.js, alleen Hoog en Ultra): een rasterhint in de schaduw en een lichte papierkorrel; beide staan op 0 bij Uit,
      // Rustig drukwerk en kleurenblind. Statisch in schermpixels (niets beweegt). Gelijk aan halftonePattern en gradeNoise in worldgrade.js.
      if (uRaster > 0.0 || uKorrel > 0.0) {
        float lw = dot(c, vec3(0.2126, 0.7152, 0.0722));
        vec2 hp = vec2(gl_FragCoord.x + gl_FragCoord.y, gl_FragCoord.x - gl_FragCoord.y) * 0.70710678 * 1.5707963;
        float dots = 0.5 + 0.5 * sin(hp.x) * sin(hp.y);
        c *= 1.0 - uRaster * (1.0 - smoothstep(0.05, 0.30, lw)) * dots;
        float gn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        c += (gn - 0.5) * uKorrel * (1.0 - 0.5 * lw);
      }
      if (uLook > 0.0) c = mix(c, trailerLook(clamp(c, 0.0, 1.0)), uLook);
      c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uFxSat);
      c = (c - 0.5) * uFxCon + 0.5;
      c = mix(c, vec3(1.0, 0.965, 0.9), uFlash);
      float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      c += (n - 0.5) / 255.0;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

const SanitizeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
void main() {
  vec4 c = texture2D(tDiffuse, vUv);
  if (any(isnan(c)) || any(isinf(c))) {
    c = vec4(0.0, 0.0, 0.0, 1.0);
#ifdef PIXEL_DEBUG
    c = vec4(1.0, 0.0, 1.0, 1.0);
#endif
  }
#ifdef PIXEL_DEBUG
  if (any(lessThan(c.rgb, vec3(0.0)))) c = vec4(0.0, 1.0, 1.0, 1.0);
#endif
  gl_FragColor = vec4(clamp(c.rgb, 0.0, 64.0), c.a);
}`,
};

// Tone mapping + sRGB only: 'laag' on a canvas without native antialiasing.
const OutputShader = {
  uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: 1 }, uBright: { value: 1 }, uFxSat: { value: 1 }, uFxCon: { value: 1 }, uFlash: { value: 0 } },
  vertexShader: SanitizeShader.vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uBright, uFxSat, uFxCon, uFlash; varying vec2 vUv;
#include <tonemapping_pars_fragment>
void main() {
  vec4 s = texture2D(tDiffuse, vUv);
  // same guard as SanitizeShader: a NaN/Inf/negative channel in the HDR
  // buffer would tone-map into one odd-coloured pixel
  if (any(isnan(s)) || any(isinf(s))) s = vec4(0.0, 0.0, 0.0, 1.0);
#ifdef PIXEL_DEBUG
  if (any(lessThan(s.rgb, vec3(0.0)))) s = vec4(0.0, 1.0, 1.0, 1.0);
#endif
  vec3 c = ACESFilmicToneMapping(clamp(s.rgb, 0.0, 64.0));
  c = pow(max(sRGBTransferOETF(vec4(c, 1.0)).rgb, vec3(0.0)), vec3(1.0 / uBright));
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uFxSat);
  c = (c - 0.5) * uFxCon + 0.5;
  c = mix(c, vec3(1.0, 0.965, 0.9), uFlash);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`,
};

// Screen-wide colour effects (cutscene tints, slow motion, camera flashes)
// run in the last pass: a CSS filter or blend mode on the canvas costs a
// full-screen compositing pass every frame, worst on the lowest preset.
// Only 'laag' on a natively antialiased canvas has no pass; body gets
// 'gpu-screenfx' whenever there is one, and the CSS fallbacks key off it.
const FX_TINTS = { '': [1, 1, 1], slowmo: [0.6, 1.06, 1], death: [0.15, 1.1, 1], bust: [0, 1, 0.85] };
export const screenFx = { tint: '', slowmo: false };
const fxNow = [1, 1, 1];
let fxLast = 0, flashAt = -1e9, flashBig = false;

// The trailer's cut flash; false when there is no pass (the caller then
// uses its DOM overlay). "Flitsen beperken" (#592) also covers this one: it
// is a screen-wide white flash like the DOM ones, so without the setting the
// callers either fall back to the (hidden) DOM flash or flash nothing.
// Speed streaks (0..1): scene3d.js sets them every frame from the speed feel; 0 is off (no extra taps).
let speedStreak = 0;
export function setSpeedStreak(v) { speedStreak = v > 0 ? v : 0; }

export function flashScreen(big = false) {
  if (!document.body.classList.contains('gpu-screenfx')) return false;
  if (!effectsFor({ reduceFlash: flitsenUit(getSettings(), document.documentElement.classList.contains('reduce-motion')) }).screenFlash) return false;
  flashAt = performance.now();
  flashBig = big;
  return true;
}

function flashLevel(now) {
  const t = (now - flashAt) / 1000;
  if (flashBig) {
    if (t < 0 || t > 0.5) return 0;
    if (t < 0.15) return 1 - (t / 0.15) * 0.75;
    if (t < 0.225) return 0.25 + ((t - 0.15) / 0.075) * 0.65;
    return 0.9 * (1 - (t - 0.225) / 0.275);
  }
  return t < 0 || t > 0.28 ? 0 : 0.8 * (1 - t / 0.28) ** 1.6;
}

function stepScreenFx(u) {
  const now = performance.now();
  const dt = Math.min(0.1, (now - fxLast) / 1000);
  fxLast = now;
  const want = FX_TINTS[screenFx.tint] || (screenFx.slowmo ? FX_TINTS.slowmo : FX_TINTS['']);
  const k = Math.min(1, dt * 8);
  for (let i = 0; i < 3; i++) fxNow[i] += (want[i] - fxNow[i]) * k;
  u.uFxSat.value = fxNow[0];
  u.uFxCon.value = fxNow[1];
  u.uFlash.value = flashLevel(now);
  return fxNow[2];
}

// Renders the scene into its own multisampled HDR target and resolves it
// into the chain through `shader`. Only this target is multisampled: every
// pass writing into a multisampled target pays a full-screen resolve blit.
class SceneMSAAPass extends Pass {
  constructor(scene, cam, samples, shader = SanitizeShader) {
    super();
    this.scene = scene;
    this.cam = cam;
    // stencilBuffer: de portieropening van een voertuig (vehicledoors3d.js) tekent met een stencil (#389); DEPTH24_STENCIL8 kost
    // evenveel geheugen als de 24-bit diepte van voorheen
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples, stencilBuffer: true });
    this.material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(shader.uniforms),
      vertexShader: shader.vertexShader,
      fragmentShader: shader.fragmentShader,
      defines: FLAGS.pixeldebug ? { PIXEL_DEBUG: '' } : {},
    });
    this.material.toneMapped = false;
    this.uniforms = this.material.uniforms;
    this.fsQuad = new FullScreenQuad(this.material);
  }

  setSize(w, h) {
    this.target.setSize(w, h);
  }

  render(renderer, writeBuffer) {
    renderer.setRenderTarget(this.target);
    // three (r160) resolves the multisampled depth and stencil together with the colour, and nothing reads this target's depth after the scene
    // pass: on D3D11 (ANGLE) that depth/stencil resolve is a slow path (several ms a frame at 1080p). __ignoreDepthValues is the flag three
    // keeps for WebXR layers: it leaves DEPTH and STENCIL out of the blit mask and invalidates them. ?perfoff=resolvediepte brings the old resolve back.
    renderer.properties.get(this.target).__ignoreDepthValues = !perfOff('resolvediepte');
    renderer.render(this.scene, this.cam);
    this.material.uniforms.tDiffuse.value = this.target.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }

  dispose() {
    this.target.dispose();
    this.material.dispose();
    this.fsQuad.dispose();
  }
}

export function createPostFX(renderer, scene, cam) {
  let level = 'laag';
  let composer = null, bloom = null, grade = null;
  let width = 1, height = 1;
  // The canvas is only multisampled when the game started on 'laag' (see
  // init3D): every other level renders the scene into its own MSAA target.
  const nativeAA = renderer.getContext().getContextAttributes().antialias;

  function dispose() {
    if (!composer) return;
    composer.renderTarget1.dispose();
    composer.renderTarget2.dispose();
    composer.passes[0].dispose();
    if (bloom) bloom.dispose();
    // #658: de grade-pass lekte bij elke rebuild (alleen de scene-pass werd disposed)
    if (grade) { try { grade.material.dispose(); grade.dispose(); } catch (e) { /* al weg */ } }
    composer = bloom = grade = null;
  }

  // #658: de keuze hangt aan het niveau (en dus niet meer aan de pixelratio)
  const samplesFor = () => postSampleCount(level);

  function build() {
    noteGfxEvent(`postfx ${level} opnieuw`);
    dispose();
    document.body.classList.toggle('gpu-screenfx', !(level === 'laag' && nativeAA));
    if (level === 'laag' && nativeAA) return;
    const pr = renderer.getPixelRatio();
    const rt = new THREE.WebGLRenderTarget(Math.max(1, width * pr), Math.max(1, height * pr), { type: THREE.HalfFloatType });
    composer = new EffectComposer(renderer, rt);
    if (level === 'laag') {
      composer.addPass(new SceneMSAAPass(scene, cam, 4, OutputShader));
      composer.setSize(width, height);
      timePasses();
      return;
    }
    // One NaN/Inf pixel from any shader would otherwise be smeared by the
    // bloom blur into large black blocks over the whole screen: the scene
    // pass resolves through SanitizeShader.
    composer.addPass(new SceneMSAAPass(scene, cam, samplesFor()));
    if (level === 'hoog') {
      bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.2, 0.35, 2.5);
      // Bloom at CSS-pixel resolution regardless of devicePixelRatio: it is
      // blurred anyway and this keeps retina cost flat.
      const setBloomSize = bloom.setSize.bind(bloom);
      bloom.setSize = (w, h) => { const k = Math.max(1, renderer.getPixelRatio()); setBloomSize(w / k, h / k); };
      // the grade pass adds the bloom itself instead of the pass blending
      // it over the full-resolution buffer (one full-screen pass less)
      const quad = bloom.fsQuad, draw = quad.render.bind(quad);
      quad.render = (r) => { if (quad.material !== bloom.blendMaterial) draw(r); };
      composer.addPass(bloom);
    }
    grade = new ShaderPass(GradeShader);
    grade.material.toneMapped = false;
    if (bloom) {
      grade.material.defines.USE_BLOOM = '';
      grade.uniforms.tBloom.value = bloom.renderTargetsHorizontal[0].texture;
    }
    composer.addPass(grade);
    composer.setSize(width, height);
    timePasses();
  }

  // #1460 (render-stall): the time of each pass of the last frame (scene, bloom, grade), so a slow hoofdpas names the pass that blocked (scene3d.js hitch note)
  const passMs = [];
  function timePasses() {
    if (!composer) return;
    composer.passes.forEach((pass, i) => {
      if (pass.__timed) return;
      pass.__timed = true;
      const orig = pass.render.bind(pass);
      pass.render = (...a) => { const t = performance.now(); orig(...a); passMs[i] = performance.now() - t; };
    });
  }

  return {
    get passMs() { return passMs; },
    get level() { return level; },
    // where the scene itself is rendered (null: straight to the canvas)
    get sceneTarget() { return composer ? composer.passes[0].target : null; },
    // can the scene draw with a stencil? (the MSAA target has one; straight to the canvas it depends on the context)
    get hasStencil() {
      if (composer) return !!composer.passes[0].target.stencilBuffer;
      try { const at = renderer.getContext().getContextAttributes(); return !!(at && at.stencil); } catch { return false; }
    },
    setLevel(next) {
      if (next === level && (composer || (next === 'laag' && nativeAA))) return;
      level = next;
      build();
    },
    // the quality governor's last emergency step (gfxprofile.js bloomOn): without bloom the ~12 mip passes (renders per frame) go away; no rebuild
    setBloom(on) {
      if (!bloom || !grade) return;
      bloom.enabled = !!on;
      grade.uniforms.uBloomOn.value = on ? 1 : 0;
    },
    // after the renderer's drawing buffer changed (scene3d.js applyRenderSize)
    setSize(w, h, pr = renderer.getPixelRatio()) {
      width = w; height = h;
      if (!composer) return;
      if (postNeedsRebuild(composer.passes[0].target.samples, level)) { build(); return; }
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
    },
    // 0..1: the trailer's colour look in the grade pass (no pass on 'laag')
    look: 0,
    get hasGrade() { return !!grade; },
    apply(L, storm = 0) {
      if (!composer) return;
      const bright = brightness();
      if (!grade) {
        const u0 = composer.passes[0].uniforms;
        u0.toneMappingExposure.value = renderer.toneMappingExposure;
        u0.uBright.value = bright * stepScreenFx(u0);
        return;
      }
      const u = grade.uniforms;
      u.uBright.value = bright * stepScreenFx(u);
      u.uSat.value = L.sat * (1 - storm * 0.22);
      u.uContrast.value = L.con;
      u.uLift.value = L.lift;
      u.uShadowTint.value.copy(L.shadowTint).convertLinearToSRGB().lerp(_grey, storm * 0.5);
      u.uHighTint.value.copy(L.hiTint).convertLinearToSRGB().lerp(_grey, storm * 0.5);
      u.uVignette.value = L.vig + storm * 0.06;
      u.uRaster.value = L.gradeRaster || 0;
      u.uKorrel.value = L.gradeKorrel || 0;
      u.uAspect.value = width / Math.max(1, height);
      u.uLook.value = this.look;
      u.uDrunk.value = drunkVisual();
      u.uStreak.value = speedStreak;
      u.uTime.value = performance.now() / 1000;
      u.toneMappingExposure.value = renderer.toneMappingExposure;
      if (bloom) {
        bloom.strength = L.bloomStr;
        bloom.threshold = L.bloomThr;
      }
    },
    render() {
      if (composer) { composer.render(); return; }
      // no post chain: brightness can only go through the exposure
      const e = renderer.toneMappingExposure;
      renderer.toneMappingExposure = e * brightness();
      renderer.render(scene, cam);
      renderer.toneMappingExposure = e;
    },
  };
}

const _grey = new THREE.Color(0.97, 0.98, 1.0);

function brightness() {
  const b = getSettings().brightness;
  return Number.isFinite(b) ? Math.min(1.6, Math.max(0.6, b)) : 1;
}
