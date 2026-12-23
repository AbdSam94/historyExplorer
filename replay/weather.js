// Weather and time of day. The battle file's "sky" lists what changes when; without it the sun simply follows the clock.
{
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const AIR = { clear: { cloud: 0.05 }, cloud: { cloud: 0.85 }, haze: { cloud: 0.25, fog: 0.3 }, fog: { cloud: 0.6, fog: 0.62 }, rain: { cloud: 0.95, fog: 0.14, rain: 0.65 }, storm: { cloud: 1, fog: 0.24, rain: 1 }, snow: { cloud: 0.9, fog: 0.24, snow: 0.8 }, dust: { cloud: 0.15, fog: 0.55, dust: 1 } };
const LAND = { dry: {}, wet: { wet: 0.6 }, mud: { wet: 0.8, mud: 1 }, snow: { white: 1 }, ice: { white: 0.55, wet: 0.3, ice: 1 } };
const KEYS = ['cloud', 'fog', 'rain', 'snow', 'dust', 'wet', 'mud', 'white', 'ice'], LIGHTS = { night: [-14, 0], dawn: [4, 75], day: [48, 150], dusk: [3, 285] };
window.WEATHER = { words: { clear: 'Clear', cloud: 'Cloudy', haze: 'Haze', fog: 'Fog', rain: 'Rain', storm: 'Storm', snow: 'Snow', dust: 'Dust' } };
window.makeWeather = ({ B, mins }) => {
  const lat = B.locator.at[0] * RAD, dec = B.month ? -23.4 * RAD * Math.cos((B.month - 0.5 + 0.35) / 12 * 2 * Math.PI) : null;
  // height and compass direction of the sun, in degrees
  function sunAt(t) {
    if (B.clock === 'days') return [48, 130];
    if (dec === null) { const day = clamp((t - 285) / 875, 0, 1); return [Math.sin(day * Math.PI) * 62 + 9, lerp(65, 295, day)]; }
    const h = (t - 720) / 4 * RAD, up = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h)), az = Math.atan2(-Math.sin(h) * Math.cos(dec), Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(h));
    return [up / RAD, (az / RAD + 360) % 360];
  }
  const list = []; for (const e of B.sky || []) { const p = list[list.length - 1] || {}; list.push({ ...e, t: mins(e.at), light: e.light || p.light, weather: AIR[e.weather] ? e.weather : p.weather || 'clear', ground: LAND[e.ground] ? e.ground : p.ground || 'dry' }); }
  const flat = e => { const v = {}; for (const k of KEYS) v[k] = (e && (AIR[e.weather][k] ?? LAND[e.ground][k])) || 0; if (e?.weather === 'rain' || e?.weather === 'storm') v.wet = Math.max(v.wet, 0.45); return v; };
  const none = { cloud: 0.12, fog: 0, rain: 0, snow: 0, dust: 0, wet: 0, mud: 0, white: 0, ice: 0 }, sun = (e, t) => e?.light && LIGHTS[e.light] ? (e.light === 'day' ? (s => s[0] > 20 ? s : LIGHTS.day)(sunAt(t)) : LIGHTS[e.light]) : sunAt(t);
  const span = mins(B.phases[B.phases.length - 1].end) - mins(B.phases[0].start);
  return {
    list,
    at(t) {                              // everything at one moment, changes fading in
      if (!list.length) { const [up, az] = sunAt(t); return { ...none, up, az, entry: null }; }
      let i = list.length - 1; while (i > 0 && t < list[i].t) i--;
      const e = list[i], p = list[i - 1], soft = p ? Math.min(span * 0.05, (e.t - p.t) * 0.8) : 0, k = p && soft ? clamp((t - e.t) / soft, 0, 1) : 1, a = flat(p || e), b = flat(e), out = { entry: e }; for (const q of KEYS) out[q] = lerp(a[q], b[q], k);
      const [u0, z0] = sun(p || e, t), [u1, z1] = sun(e, t); out.up = lerp(u0, u1, k); out.az = u0 < 0 ? z1 : u1 < 0 ? z0 : lerp(z0, z1, k); return out;
    }
  };
};
// rain and snow in a box that travels with the camera
window.makeFalling = (scene, wind) => {
  const make = (N, lines) => {
    const seed = [], end = []; for (let i = 0; i < N; i++) { const s = [Math.random(), Math.random(), Math.random()]; for (let q = 0; q < (lines ? 2 : 1); q++) { seed.push(...s); end.push(q); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(seed, 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(end, 1));
    const u = { t: { value: 0 }, eye: { value: new THREE.Vector3() }, amount: { value: 0 }, blow: { value: new THREE.Vector2(wind[0], -wind[1]) }, px: { value: 1 }, tint: { value: new THREE.Color() } };
    const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
      vertexShader: `attribute float tip; uniform float t, px, amount; uniform vec3 eye; uniform vec2 blow; varying float far;
        void main(){ vec3 box = vec3(${lines ? '260., 200., 260.' : '200., 150., 200.'}); vec3 v = vec3(blow.x, ${lines ? '-230.' : '-16.'}, blow.y); vec3 p = position * box + v * t * (.8 + .4 * position.x);
        ${lines ? '' : 'p.xz += 3. * vec2(sin(t * 1.3 + position.y * 40.), cos(t + position.x * 40.));'}
        p = mod(p - eye, box) - .5 * box + eye; p -= normalize(v) * tip * 5.; vec4 q = viewMatrix * vec4(p, 1.); far = smoothstep(130., 40., -q.z) * smoothstep(4., 14., -q.z) * step(position.z, amount); gl_PointSize = clamp(px * 1.1 / -q.z, 1.5, 9.); gl_Position = projectionMatrix * q; }`,
      fragmentShader: `uniform vec3 tint; varying float far; void main(){ ${lines ? 'float a = .5;' : 'float d = length(gl_PointCoord - .5); if (d > .5) discard; float a = .85 * smoothstep(.5, .2, d);'} if (far < .01) discard; gl_FragColor = vec4(tint, a * far); }` });
    const o = lines ? new THREE.LineSegments(g, m) : new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 5; scene.add(o); return o;
  };
  const rain = make(12000, true), snow = make(5200, false);
  return (state, camera, time, height, night) => {
    for (const [o, amount, c] of [[rain, state.rain, '#dfe8ee'], [snow, state.snow, '#ffffff']]) { o.visible = amount > 0.02; if (!o.visible) continue; const u = o.material.uniforms; u.t.value = time % 1000; u.eye.value.copy(camera.position); u.amount.value = amount; u.px.value = height; u.tint.value.set(c).multiplyScalar(1 - 0.5 * night); }
  };
};
}
