"use strict";
/* The glass orb of your AI. One file, no libraries, nothing loaded from the internet.

   const orb = Orb.create(box, { name: "Ada", accent: "#35b6ff", theme: "dark", level: 3 });

   orb.set("thinking")      idle, listening, thinking, speaking, error (returns to idle by itself), off
   orb.loudness(0.4)        0 to 1: how loud the voice is right now; listening and speaking follow it
   orb.look({ ... })        change name, accent, theme, level, motion or detail (1 = as sharp as the screen), without a reload
   orb.battery(true)        one level calmer while on battery
   orb.stats()              what it draws and what that costs
   orb.picture(1600)        a PNG (Blob) of this orb, for an icon or to share
   orb.destroy()

   The glass is cut from the name. The same name always gives the same shards; another name gives other ones.

   Levels: 1 calm (a still picture, redrawn only when the state changes), 2 normal, 3 lively.
   motion: "auto" follows the computer's reduce-motion setting, "on" always moves, "off" never moves. */
const Orb = (() => {
  // ---------- small maths ----------
  const { min, max, abs, sqrt, sin, cos, exp, PI, hypot } = Math;
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const seedOf = text => {
    let h = 2166136261;
    for (const c of String(text).trim().toLowerCase()) h = Math.imul(h ^ c.codePointAt(0), 16777619);
    return h >>> 0;
  };
  const randomFrom = seed => () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };

  // ---------- colour: everything is worked out from the one accent ----------
  const toLinear = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const toScreen = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
  const hexToLinear = hex => [1, 3, 5].map(i => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
  function toLch([r, g, b]) {
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
    const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
    const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, hypot(A, B), Math.atan2(B, A) * 180 / PI];
  }
  function fromLch([L, C, h]) {
    for (;;) {
      const A = C * cos(h * PI / 180), B = C * sin(h * PI / 180);
      const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3;
      const s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
      const rgb = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
        -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
      if (C < .002 || rgb.every(v => v > -.002 && v < 1.002)) return rgb.map(v => clamp(v));
      C *= .94;                                            // outside what a screen can show: a little less colour
    }
  }
  const towards = (h, goals, most) => {                    // turn a hue towards the nearest goal, a little
    const turns = goals.map(g => ((g - h + 540) % 360) - 180);
    const t = turns.reduce((a, b) => abs(b) < abs(a) ? b : a);
    return h + Math.sign(t) * min(abs(t), most);
  };
  function palette(accent, day) {
    let [L, C, h] = toLch(hexToLinear(accent));
    L = day ? clamp(L, .5, .76) : clamp(L, .62, .86);     // a black or white accent still gives a visible orb
    return {
      hot: fromLch([.975, min(C, .03), h]),
      glass: fromLch([max(L, .84), C * .62, towards(h, [105, 205], 26)]),
      accent: fromLch([L, C, h]),
      deep: fromLch([L * (day ? .74 : .66), min(C * 1.25, .26), towards(h, [264, 30], 34)]),
      warm: fromLch([.8, .17, 66]), ash: fromLch([.5, .15, 48]),
    };
  }

  // ---------- the cut: a name becomes shards ----------
  function clip(poly, c, x, y) {                           // keep the side where c + x*u + y*v >= 0
    const out = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length], a = c + x * p[0] + y * p[1], b = c + x * q[0] + y * q[1];
      if (a >= 0) out.push(p);
      if (a >= 0 !== b >= 0) { const t = a / (a - b); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    });
    return out;
  }
  const middle = poly => {                                 // centre of area
    let s = 0, x = 0, y = 0;
    poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], w = p[0] * q[1] - q[0] * p[1]; s += w; x += (p[0] + q[0]) * w; y += (p[1] + q[1]) * w; });
    return [x / (3 * s), y / (3 * s)];
  };
  function inset(poly, d) {                                // the same outline, d further in
    const n = poly.length, edge = poly.map((p, i) => { const q = poly[(i + 1) % n], l = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; });
    return poly.map((p, i) => {
      const a = edge[(i + n - 1) % n], b = edge[i], k = d / max(.45, 1 + a[0] * b[0] + a[1] * b[1]);
      return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
    });
  }
  function cells(points) {
    return points.map((p, i) => {
      const a = unit(cross(abs(p[1]) > .9 ? [1, 0, 0] : [0, 1, 0], p)), b = cross(p, a);
      let poly = [[-3, -3], [3, -3], [3, 3], [-3, 3]];
      const near = points.map((q, j) => [dot(p, q), j]).filter(x => x[1] !== i).sort((x, y) => y[0] - x[0]).slice(0, 24);
      for (const [, j] of near) { const w = add(p, points[j], -1); poly = clip(poly, dot(p, w), dot(a, w), dot(b, w)); }
      return { p, a, b, poly };
    });
  }
  const heart = corners => unit(corners.reduce((m, c) => add(m, c), [0, 0, 0]));
  function smaller(corners) {                              // a piece that spans too much of the ball would stick out: break it again
    const p = heart(corners), far = corners.reduce((a, c) => dot(c, p) < dot(a, p) ? c : a);
    if (dot(far, p) > .935) return [corners];
    const a = unit(add(far, p, -dot(far, p))), b = cross(p, a), flat = corners.map(c => [dot(c, a) / dot(c, p), dot(c, b) / dot(c, p)]);
    const m = middle(flat), back = poly => poly.map(v => unit(add(add(p, a, v[0]), b, v[1])));
    return [1, -1].map(k => clip(flat, -m[0] * k - m[1] * k * .35, k, k * .35)).filter(h => h.length > 2).flatMap(h => smaller(back(h)));
  }
  function shard(corners, rnd) {                           // corners on the sphere, in order: one flat piece of glass
    const p = heart(corners), a = unit(cross(abs(p[1]) > .9 ? [1, 0, 0] : [0, 1, 0], p)), b = cross(p, a), sit = (1 + min(...corners.map(c => dot(c, p)))) / 2;
    let poly = corners.map(c => { const k = sit / max(.2, dot(c, p)); return [dot(c, a) * k, dot(c, b) * k]; });
    poly = poly.filter((v, i) => { const q = poly[(i + 1) % poly.length]; return hypot(v[0] - q[0], v[1] - q[1]) > .012; });
    if (poly.length < 3) return null;
    const m = middle(poly), room = min(...poly.map((v, i) => { const q = poly[(i + 1) % poly.length]; return abs((q[0] - v[0]) * (v[1] - m[1]) - (v[0] - m[0]) * (q[1] - v[1])) / hypot(q[0] - v[0], q[1] - v[1]); }));
    return { normal: p, a, b, sit, poly, middle: m, room, centre: add(add(p.map(v => v * sit), a, m[0]), b, m[1]), chance: rnd() };
  }
  function cut(name, count) {
    const rnd = randomFrom(seedOf(name || "ai")), way = () => unit([rnd() - .5, rnd() - .5, rnd() - .5]);
    const focus = unit(add([.3, .25, .9], way(), .7)), pieces = [];
    const grain = rnd(), sharp = .1 + rnd() * .8, struck = !count && rnd() < .5;      // big or small pieces, square or pointed, broken from one point or all over
    if (struck) {                                          // struck in one point: cracks run out from it and all the way round
      const e = unit(cross([.1, 1, 0], focus)), f = cross(focus, e), at = (t, w) => add(add(focus.map(v => v * cos(t)), e, sin(t) * cos(w)), f, sin(t) * sin(w));
      const n = 8 + Math.floor(rnd() * 4); let ways = Array.from({ length: n }, (_, i) => (i + (rnd() - .5) * .6) * 2 * PI / n);
      let inner = ways.map(() => 0), wide = .13 + grain * .11, reach = 0;
      for (let ring = 0; ring < 14; ring++) {
        reach += wide * (.85 + rnd() * .3); const end = reach > PI - wide * .9;
        const outer = ways.map(() => end ? PI : min(PI - .02, reach + (rnd() - .5) * wide * .7));
        ways.forEach((w, i) => {
          const j = (i + 1) % ways.length, v = ways[j] + (j ? 0 : 2 * PI), c = [at(inner[i], w), at(outer[i], w), at(outer[j], v), at(inner[j], v)], luck = rnd();
          if (ring && luck < sharp / 2) pieces.push([c[0], c[1], c[2]], [c[0], c[2], c[3]]); else if (ring && luck < sharp) pieces.push([c[0], c[1], c[3]], [c[1], c[2], c[3]]); else pieces.push(c);
        });
        if (end) break;
        const arc = 2 * PI * sin(reach) / ways.length;
        if (arc > wide * 1.75) {                           // room for more cracks: start new ones halfway
          const w2 = [], r2 = [];
          ways.forEach((w, i) => { const j = (i + 1) % ways.length, v = ways[j] + (j ? 0 : 2 * PI), m = unit(add(at(outer[i], w), at(outer[j], v))); w2.push(w, (w + v) / 2); r2.push(outer[i], Math.acos(clamp(dot(m, focus), -1))); });
          ways = w2; inner = r2;
        } else if (arc < wide * .62 && ways.length > 8 && ways.length % 2 === 0) { inner = outer.filter((_, i) => i % 2 === 0); ways = ways.filter((_, i) => i % 2 === 0); }
        else inner = outer;
        wide = min(.24 + grain * .16, wide * (1.06 + rnd() * .1));
      }
    } else {                                               // or broken all over, a little finer around one point
      const n = count || Math.round(78 - grain * 44), wild = count ? .3 : .2 + rnd() * .9, pull = .1 + rnd() * .5, step = sqrt(4 * PI / n);
      const points = Array.from({ length: n }, (_, i) => {
        const y = 1 - 2 * (i + .5) / n, r = sqrt(1 - y * y), t = i * 2.399963, p = unit(add([cos(t) * r, y, sin(t) * r], way(), wild * step * .75));
        const polar = Math.acos(clamp(dot(p, focus), -1)), side = add(p, focus, -dot(p, focus)), to = polar * (1 - pull * (1 - polar / PI));
        return unit(add(focus.map(v => v * cos(to)), side, sin(to) / (hypot(...side) || 1)));
      });
      const round = ({ p, a, b, poly }) => poly.map(v => unit(add(add(p, a, v[0]), b, v[1])));
      for (const c of cells(points)) {
        const split = (poly, deep) => {
          if (count || deep > 2 || rnd() < 1 - sharp * (1 - deep * .3)) return pieces.push(round({ ...c, poly }));
          const t = rnd() * PI, x = cos(t), y = sin(t), q = middle(poly), k = -(q[0] * x + q[1] * y) + (rnd() - .5) * step * .16;
          for (const side of [1, -1]) { const half = clip(poly, k * side, x * side, y * side); if (half.length > 2) split(half, deep + 1); }
        };
        split(c.poly, 0);
      }
    }
    const shards = (count ? pieces : pieces.flatMap(smaller)).map(c => shard(c, rnd)).filter(s => s && s.room > .014);
    return { shards, lean: (rnd() - .5) * .7, struck };
  }
  function mesh(shards) {                                  // every shard: two faces and a bevel all round
    const out = [];
    shards.forEach((s, i) => {
      const gap = min(.011, s.room * .12), bevel = min(.034, s.room * .3), thick = min(.026, bevel * .8);
      const rim = inset(s.poly, gap), face = inset(rim, bevel), n = rim.length;
      const at = (v, h) => add(add(s.normal.map(x => x * (s.sit + h)), s.a, v[0]), s.b, v[1]);
      const round = (v, side) => unit(add(s.normal.map(x => x * side), add(at(v, 0), s.centre, -1), .85));
      const put = (v, h, normal, edge) => out.push(...at(v, h), ...normal, i, edge);
      for (const side of [1, -1]) {
        for (let k = 0; k < n; k++) {
          const j = (k + 1) % n, d = [rim[j][1] - rim[k][1], rim[k][0] - rim[j][0]], l = hypot(...d) || 1;
          const slope = unit(add(add(s.normal.map(x => x * bevel * side), s.a, d[0] / l * thick * 1.5), s.b, d[1] / l * thick * 1.5));
          const quad = [[rim[k], 0, 0], [rim[j], 0, 0], [face[j], thick * side, .9], [face[k], thick * side, .9]];
          for (const q of side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) put(quad[q][0], quad[q][1], slope, quad[q][2]);
          if (k && k < n - 1) for (const q of side > 0 ? [0, k, k + 1] : [0, k + 1, k]) put(face[q], thick * side, round(face[q], side), 1);
        }
      }
    });
    return new Float32Array(out);
  }

  // ---------- what the graphics chip draws ----------
  const LIGHT = `#version 300 es
precision highp float;
uniform vec3 uHot, uGlass, uAccent, uDeep; uniform float uLight, uSwirl, uDay, uSplit; uniform vec2 uKey; uniform mat3 uTurn;
// the living light in the middle, seen along a ray that starts at p and runs along d
vec3 core(vec3 p, vec3 d) {
  vec3 q = p + d * max(0., -dot(p, d)); float r2 = dot(q, q);
  vec3 w = q * uTurn; float a = uSwirl + 2.2 * exp(-r2 * 3.), c = cos(a), s = sin(a); w = vec3(w.x * c - w.z * s, w.y, w.x * s + w.z * c);
  float n = sin(w.x * 5.1 + sin(w.y * 4.3 + uSwirl * .7) * 1.6) + sin(w.y * 6.3 + sin(w.z * 5.2 - uSwirl) * 1.4) + sin(w.z * 5.7 + sin(w.x * 6.1 + uSwirl * .5) * 1.5);
  float veil = pow(1. - abs(n) / 3., 9.);
  return (uHot * exp(-r2 * 150.) * 3.4 + uGlass * exp(-r2 * 30.) * (.3 + 2.4 * veil) + uAccent * exp(-r2 * 8.) * (.07 + 2.1 * veil) + uDeep * exp(-r2 * 2.8) * (.035 + 1.1 * veil * smoothstep(1., .45, r2))) * uLight;
}
float panel(vec3 d, vec3 c, vec3 u, vec2 h, float s) {      // a soft light panel in the studio
  float z = dot(d, c); vec2 q = abs(vec2(dot(d, u), dot(d, cross(c, u)))) / max(z, .001) - h;
  return z > 0. ? smoothstep(s, -s, q.x) * smoothstep(s, -s, q.y) : 0.;
}
vec3 studio(vec3 d) {
  d = normalize(d + vec3(uKey * .3, 0.));
  return mix(uGlass, vec3(1.), .45) * panel(d, normalize(vec3(-.12, .93, .34)), vec3(1, 0, 0), vec2(.95, .17), .12) * 1.5
    + uGlass * panel(d, normalize(vec3(-.93, .12, .34)), vec3(0, 1, 0), vec2(1., .09), .08) * 1.7
    + uAccent * panel(d, normalize(vec3(.9, .05, -.42)), vec3(0, 1, 0), vec2(1.1, .16), .1) * 2.2
    + uDeep * panel(d, normalize(vec3(.1, -.94, -.2)), vec3(1, 0, 0), vec2(1.2, .2), .16) * 2.6
    + uDeep * .03 * (1. + d.y);
}`;
  const SHARD_V = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos; layout(location = 1) in vec3 aNormal; layout(location = 2) in vec2 aShard;
uniform sampler2D uShards; uniform mat3 uTurn; uniform float uSide, uEye, uFocus;
out vec3 vP, vN; out float vEdge, vGlow;
void main() {
  int i = int(aShard.x + .5);
  vec4 home = texelFetch(uShards, ivec2(i, 0), 0), pose = texelFetch(uShards, ivec2(i, 1), 0), face = texelFetch(uShards, ivec2(i, 2), 0);
  vec3 p = aPos - home.xyz, n = aNormal, f = face.xyz; float a = length(pose.xyz);
  if (a > .0001) {
    vec3 k = pose.xyz / a; float c = cos(a), s = sin(a);
    p = p * c + cross(k, p) * s + k * dot(k, p) * (1. - c); n = n * c + cross(k, n) * s + k * dot(k, n) * (1. - c); f = f * c + cross(k, f) * s + k * dot(k, f) * (1. - c);
  }
  p += home.xyz + face.xyz * home.w;
  vP = uTurn * p; vN = uTurn * n; vEdge = aShard.y; vGlow = pose.w;
  float seen = dot(uTurn * f, vec3(0., 0., uEye) - uTurn * (home.xyz + face.xyz * home.w)), w = uEye - vP.z;
  gl_Position = seen * uSide < 0. ? vec4(2., 2., 2., 1.) : vec4(vP.xy * uFocus, (w - uEye) * w * .5, w);
}`;
  const SHARD_F = LIGHT + `
in vec3 vP, vN; in float vEdge, vGlow; uniform float uSide, uEye, uBright; out vec4 o;
void main() {
  vec3 V = normalize(vec3(0., 0., uEye) - vP), N = normalize(vN); float nv = clamp(dot(N, V), 0., 1.), F = .045 + .955 * pow(1. - nv, 5.);
  vec3 R = reflect(-V, N); float w = fwidth(vEdge), bevel = 1. - step(.95, vEdge);
  float line = smoothstep(max(w * 1.6, .07), 0., vEdge) + .45 * bevel * smoothstep(.9 - max(w * 1.4, .06), .9, vEdge);
  if (uSide < 0.) {                                          // the far shards, seen from inside
    vec3 c = core(vP, R) * .55 + studio(R) * (.1 + F) * .5 + uDeep * .035 * uBright + mix(uDeep, uAccent, .5) * line * (.2 + vGlow * .4) * uBright;
    o = uDay > .5 ? vec4(c + uDeep * (.42 + .3 * F) + uAccent * .1, 1.) : vec4(c, .35);
    return;
  }
  vec3 inside;
  if (uSplit > 0.) inside = vec3(core(vP, refract(-V, N, .70 + uSplit)).r, core(vP, refract(-V, N, .70)).g, core(vP, refract(-V, N, .70 - uSplit)).b);
  else inside = core(vP, refract(-V, N, .70));
  vec3 shine = studio(R) * mix(uGlass * uGlass, vec3(1.), bevel * .8 + .2 * F) * (F * 1.2 + .035 + .16 * bevel) * (1. + bevel) * uBright;
  float edge = line * (.34 + .9 * vGlow) * (.55 + .45 * nv);
  vec3 c = inside * (1. - F) * .9 + shine + mix(uAccent, uGlass, .55 + .45 * vGlow) * edge * uBright + mix(uDeep, uAccent, vGlow) * (.012 + .3 * vGlow * vGlow) * uBright;
  if (uDay > .5) c = c * 1.15 + mix(uAccent, uDeep, .15 + .85 * pow(1. - nv, 1.6)) * (.34 + .34 * nv) * (.6 + .4 * uBright) + mix(uAccent, vec3(1.), .6) * bevel * .12;
  o = vec4(c, uDay > .5 ? .8 : .46 + .4 * F);
}`;
  const QUAD_V = `#version 300 es
out vec2 vUv; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  const CORE_F = LIGHT + `
in vec2 vUv; uniform float uEye, uFocus; out vec4 o;
void main() {
  vec3 d = normalize(vec3((vUv * 2. - 1.) / uFocus, -1.)), p = vec3(0., 0., uEye), c = core(p, d);
  o = vec4(c * 1.15, 0.);
}`;
  const BLUR_F = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uImage; uniform vec2 uStep; uniform float uCut; out vec4 o;
void main() {
  vec3 c = texture(uImage, vUv).rgb * .227; float k[4] = float[4](.194, .121, .054, .016);
  for (int i = 0; i < 4; i++) { vec2 s = uStep * (float(i) + 1.); c += (texture(uImage, vUv + s).rgb + texture(uImage, vUv - s).rgb) * k[i]; }
  o = vec4(uCut > 0. ? min(c * smoothstep(uCut * .5, uCut * 2., max(c.r, max(c.g, c.b))), 2.5) : c, 1.);
}`;
  const LAST_F = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uImage, uNear, uFar; uniform float uDay, uBloom; out vec4 o;
void main() {
  vec4 s = texture(uImage, vUv); vec3 c = s.rgb;
  if (uDay > .5) { vec3 v = s.a > .003 ? s.rgb / s.a : vec3(0.); v = pow(1. - exp(-(v + texture(uNear, vUv).rgb * .35) * 1.35), vec3(1. / 2.2)); o = vec4(v * s.a, s.a); return; }
  c += (texture(uNear, vUv).rgb * .5 + texture(uFar, vUv).rgb * .42) * uBloom; c = c * c / (c + .035);          // deep blacks
  c *= smoothstep(1., .8, length(vUv * 2. - 1.));                                              // nothing touches the canvas edge
  c = pow(1. - exp(-c * 1.25), vec3(1. / 2.2));
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;   // no bands in the dark
  o = vec4(max(c, 0.), max(s.a, max(c.r, max(c.g, c.b))));
}`;

  // ---------- how each state behaves ----------
  const STATES = {
    idle:      { turn: .1, swirl: .22, light: .72, bright: .8, lift: .012, glow: 0 },
    listening: { turn: .02, swirl: .3, light: 1, bright: 1.1, lift: .02, glow: .3 },
    thinking:  { turn: .42, swirl: 1.9, light: 1.15, bright: 1.1, lift: .03, glow: .1 },
    speaking:  { turn: .1, swirl: .6, light: 1.05, bright: 1, lift: .016, glow: .08 },
    error:     { turn: .03, swirl: .1, light: .95, bright: 1, lift: .05, glow: .3 },
    off:       { turn: 0, swirl: .02, light: .012, bright: .3, lift: 0, glow: 0 },
  };
  const EYE = 4.2, FOCUS = 2.62;

  function create(box, options = {}) {
    const want = { name: "", accent: "#35b6ff", theme: "dark", level: 2, motion: "auto", detail: 1, ...options };
    const canvas = document.createElement("canvas"); canvas.setAttribute("role", "img"); canvas.className = "orb"; box.append(canvas);
    const slow = matchMedia("(prefers-reduced-motion: reduce)");
    let gl, use = {}, soft = false, lost = false, gone = false, shape, colours, shardBuffer, shardTexture, count = 0, targets = null, size = 0;
    let state = "idle", since = 0, now = 0, last = 0, angle = .6, swirl = 0, warm = 0, voice = 0, key = [0, 0], keyGoal = [0, 0];
    let onBattery = false, tooSlow = 0, frames = [], slowSince = 0, settling = 0, request = 0, cutAt = -9, previous = null;
    const mood = { ...STATES.idle }, weight = { listening: 0, thinking: 0, speaking: 0 }, heard = new Float32Array(90);
    let body = null, data = null;                          // body: lift, its speed, tilt (3), its speed (3), glow

    const still = () => want.motion === "off" || (want.motion !== "on" && slow.matches);
    const level = () => clamp(want.level - (onBattery ? 1 : 0) - tooSlow, 1, 3);
    const moving = () => !!gl && level() > 1 && !still() && !soft;

    // ---------- setting up ----------
    function program(v, f) {
      const p = gl.createProgram();
      for (const [kind, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      const at = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; at[n] = gl.getUniformLocation(p, n); }
      return { p, at };
    }
    function start() {
      // low-power: on a laptop with two graphics chips the big one stays free for the AI's models
      gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: "low-power" });
      if (!gl) return false;
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      use.chip = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
      soft = /swiftshader|llvmpipe|software|basic render/i.test(use.chip);      // no graphics chip: draw still pictures only
      use.half = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
      use.shard = program(SHARD_V, SHARD_F); use.core = program(QUAD_V, CORE_F); use.blur = program(QUAD_V, BLUR_F); use.last = program(QUAD_V, LAST_F);
      use.empty = gl.createVertexArray(); targets = null; shape = null;
      return true;
    }
    function texture(w, h, inside, format, type, smooth) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, inside, w, h, 0, format, type, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    }
    function rooms(px) {                                   // the pictures it draws into, for one size
      if (targets && targets.px === px) return;
      if (targets) { targets.all.forEach(x => { gl.deleteFramebuffer(x.f); gl.deleteTexture(x.t); }); gl.deleteFramebuffer(targets.f); gl.deleteRenderbuffer(targets.c); gl.deleteRenderbuffer(targets.d); }
      const inside = use.half ? gl.RGBA16F : gl.RGBA8, type = use.half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, all = [];
      const room = w => { const t = texture(w, w, inside, gl.RGBA, type, true), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const r = { t, f, w }; all.push(r); return r; };
      const image = room(px), q = max(8, px >> 2), e = max(8, px >> 4), near = [room(q), room(q)], far = [room(e), room(e)];
      const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), n = min(4, gl.getParameter(gl.MAX_SAMPLES));
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, inside, px, px); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT16, px, px); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      targets = { px, image, near, far, f, c, d, all };
      if (use.half && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) { use.half = false; targets.px = 0; rooms(px); }   // a chip that can't do fine colours
    }
    function shapeUp() {                                   // cut the glass for this name
      const old = body; shape = cut(want.name); count = shape.shards.length;
      const list = mesh(shape.shards); shape.points = list.length / 8;
      if (shardBuffer) { gl.deleteBuffer(shardBuffer); gl.deleteTexture(shardTexture); gl.deleteVertexArray(use.vao); }
      use.vao = gl.createVertexArray(); gl.bindVertexArray(use.vao);
      shardBuffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, shardBuffer); gl.bufferData(gl.ARRAY_BUFFER, list, gl.STATIC_DRAW);
      [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, n, at]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, at); });
      gl.bindVertexArray(null);
      shardTexture = texture(count, 3, gl.RGBA32F, gl.RGBA, gl.FLOAT, false);
      body = new Float32Array(count * 9); data = new Float32Array(count * 12);
      shape.shards.forEach((s, i) => { data.set(s.centre, i * 4); data.set([...s.normal, s.chance], (count * 2 + i) * 4); });
      if (old && moving()) shape.shards.forEach((s, i) => { body[i * 9] = .25 + s.chance * .9; body[i * 9 + 2] = (s.chance - .5) * 3; body[i * 9 + 3] = s.normal[0] * 2; });   // the new pieces fly in
    }
    const sharp = () => level() > 2 ? clamp(devicePixelRatio || 1, 1.5, 2) : min(devicePixelRatio || 1, 1.5);
    function resize() {
      const css = box.clientWidth; if (!css) return false;
      const px = min(use.big > 1 ? 2048 : 960, Math.round(css * sharp() * want.detail * (use.big || 1)));
      if (px !== size) { size = px; canvas.width = canvas.height = px; }
      return true;
    }

    // ---------- one step in time: where does every shard want to be? ----------
    const breath = t => { const talk = .5 + .5 * sin(t * 1.3 + .7 * sin(t * .6)); return clamp(talk * 1.4 - .15) * (.35 + .65 * (.5 + .5 * sin(t * 11 + 2 * sin(t * 3.3))) ** 2); };
    function turnNow() {
      const c = cos(angle), s = sin(angle), t = shape.lean + .12 * sin(now * .13), a = cos(t), b = sin(t);
      return [c, b * s, -a * s, 0, a, b, s, -b * c, a * c];   // column by column: turn round, then lean
    }
    function step(dt, turn) {
      const goal = STATES[state], ease = 1 - exp(-dt * 7);   // about a 300 ms change between states
      for (const k in mood) mood[k] += (goal[k] - mood[k]) * ease;
      for (const k in weight) weight[k] += ((state === k ? 1 : 0) - weight[k]) * ease;
      warm += ((state === "error" ? 1 : 0) - warm) * (1 - exp(-dt * 9));
      const loud = state === "listening" || state === "speaking" ? (use.voiceAt && now - use.voiceAt < 1 ? voice : breath(now)) : 0;
      heard.copyWithin(1, 0); heard[0] += (loud - heard[1]) * (1 - exp(-dt * 24)); heard[0] = heard[1] + (loud - heard[1]) * (1 - exp(-dt * 24));
      key = key.map((v, i) => v + (keyGoal[i] - v) * (1 - exp(-dt * 5)));
      angle += dt * mood.turn; swirl += dt * mood.swirl * (1 + heard[0] * 1.5);
      const front = [turn[2], turn[5], turn[8]], age = now - since, crack = state === "error" ? exp(-age * 2.6) * min(1, age * 14) : 0;
      const sweep = (now * .14) % 1.6 - .3, from = unit([sin(now * .11), .8, cos(now * .17)]), hop = 1 / 60;
      shape.shards.forEach((s, i) => {
        const o = i * 9, c = s.normal, ahead = Math.acos(clamp(dot(c, front), -1)), h = s.chance * 6.283;
        const agile = .055 / (.035 + s.room); let lift = mood.lift * (1 + .6 * sin(now * .8 + h)), glow = mood.glow * .4, tilt = [0, 0, 0];
        const pass = (1 - dot(c, from)) / 2 - sweep, band = exp(-pass * pass * 90) * (1 - weight.thinking) * (state === "off" ? 0 : 1);   // a slow glint passes over
        glow += band * .5; lift += band * .02;
        if (weight.listening > .01) {                      // your voice opens the front like an iris, ring after ring
          const v = heard[min(89, Math.round(ahead * .22 / hop))] * weight.listening, near = exp(-ahead * ahead * .9);
          lift += v * .2 * near; glow += v * .9 * near; tilt = add(tilt, cross(front, c), v * .7 * near * agile);
        }
        if (weight.speaking > .01) {                       // its own voice pushes the glass out from the middle
          const v = heard[min(89, Math.round((ahead * .12 + s.chance * .05) / hop))] * weight.speaking;
          lift += v * .13; glow += v * .75; tilt = add(tilt, s.a, v * .16 * sin(h + now * 3));
        }
        if (weight.thinking > .01) {                       // two arms of open shards run round and round
          const arm = Math.atan2(c[2], c[0]) * 2 + Math.acos(clamp(c[1], -1)) * 2.6 + now * 4.2, v = (.5 + .5 * sin(arm)) ** 4 * weight.thinking;
          lift += v * .13; glow += v * 1.25; tilt = add(tilt, cross([0, 1, 0], c), -v * .62 * agile);
        }
        if (crack) { lift += crack * (.06 + .34 * s.chance); glow += crack * .7; tilt = add(tilt, s.b, crack * (s.chance - .5) * 1.8); }
        for (let k = 0; k < 2; k++) {                      // springs: a little late, a little past, then still
          const d = dt / 2; body[o + 1] += ((lift - body[o]) * 130 - body[o + 1] * 12) * d; body[o] += body[o + 1] * d;
          for (let j = 0; j < 3; j++) { body[o + 5 + j] += ((tilt[j] - body[o + 2 + j]) * 110 - body[o + 5 + j] * 11) * d; body[o + 2 + j] += body[o + 5 + j] * d; }
        }
        body[o + 8] += (glow - body[o + 8]) * (1 - exp(-dt * 14));
      });
    }
    function settle() {                                    // no movement wanted: jump to the calm pose, keep only the light
      const goal = STATES[state]; Object.assign(mood, goal, { lift: .012, turn: 0 }); for (const k in weight) weight[k] = 0;
      warm = state === "error" ? 1 : 0; heard.fill(0);
      shape.shards.forEach((s, i) => { const o = i * 9; body.fill(0, o, o + 9); body[o] = .008 + .012 * s.chance; body[o + 8] = goal.glow * (state === "idle" ? 0 : 1.6) * s.chance + (state === "off" ? 0 : .1 * s.chance); });
    }

    // ---------- drawing ----------
    function set(p, values) {
      gl.useProgram(p.p);
      for (const k in values) {
        const at = p.at[k], v = values[k]; if (at === undefined) continue;
        if (typeof v === "number") gl.uniform1f(at, v); else if (v.length === 2) gl.uniform2fv(at, v); else if (v.length === 3) gl.uniform3fv(at, v); else gl.uniformMatrix3fv(at, false, v);
      }
    }
    const image = (p, name, t, unitAt) => { gl.activeTexture(gl.TEXTURE0 + unitAt); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.at[name], unitAt); };
    function draw(turn) {
      const day = want.theme === "light" ? 1 : 0, lively = level() > 2, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), C = colours;
      const k = warm * .92, loud = heard[0];
      for (let i = 0; i < count; i++) { data[i * 4 + 3] = body[i * 9]; data.set(body.subarray(i * 9 + 2, i * 9 + 5), (count + i) * 4); data[(count + i) * 4 + 3] = clamp(body[i * 9 + 8], 0, 1.4); }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shardTexture); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, count, 3, gl.RGBA, gl.FLOAT, data);
      const shared = {
        uHot: C.hot, uGlass: mix(C.glass, C.warm, k), uAccent: mix(C.accent, C.warm, k), uDeep: mix(C.deep, C.ash, k), uDay: day, uKey: key, uTurn: turn, uEye: EYE, uFocus: FOCUS,
        uSwirl: swirl, uLight: mood.light * (1 + loud * .7), uBright: mood.bright, uSplit: lively ? .022 : 0,
      };
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets.f); gl.viewport(0, 0, size, size); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST);
      const shards = side => { set(use.shard, { ...shared, uSide: side }); image(use.shard, "uShards", shardTexture, 0); gl.bindVertexArray(use.vao); gl.drawArrays(gl.TRIANGLES, 0, shape.points); };
      shards(-1);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); if (day) gl.blendFunc(gl.DST_ALPHA, gl.ONE); set(use.core, shared); gl.bindVertexArray(use.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT); shards(1);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, targets.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, targets.image.f); gl.blitFramebuffer(0, 0, size, size, 0, 0, size, size, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindVertexArray(use.empty);
      const blur = (from, to, x, y, cutAt = 0) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.w); set(use.blur, { uStep: [x / to.w, y / to.w], uCut: cutAt }); image(use.blur, "uImage", from.t, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      {
        const { near, far } = targets;
        blur(targets.image, near[0], 1, 0, .55); blur(near[0], near[1], 0, 1.3); blur(near[1], near[0], 1.3, 0);
        blur(near[0], far[0], 1, 0); blur(far[0], far[1], 0, 1.6); blur(far[1], far[0], 1.6, 0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, size, size); set(use.last, { uDay: day, uBloom: day ? 0 : 1 });
      image(use.last, "uImage", targets.image.t, 0); image(use.last, "uNear", targets.near[0].t, 1); image(use.last, "uFar", targets.far[0].t, 2); gl.drawArrays(gl.TRIANGLES, 0, 3);
      for (let i = 0; i < 3; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
    }
    function frame(t, dt) {                                // one picture at time t (seconds)
      now = t; if (!shape) shapeUp();
      if (!resize()) return;
      rooms(size); const turn = turnNow();
      if (moving() || use.byHand) step(dt, turn); else settle();
      draw(turnNow());
    }

    // ---------- the clock ----------
    function tick(ms) {
      request = 0; if (gone || lost) return;
      const live = moving(), gap = ms - last;
      if (!live) { last = ms; frame(now, 0); return wake(false); }                                    // one picture, then sleep
      wake();
      if (document.hidden) return;
      const rest = state === "off" || (state === "idle" && ms / 1000 - use.stateAt > 60);
      if ((rest && gap < 64) || (level() === 2 && gap < 14)) return;                                // calm hours: 15 pictures a second
      const begin = performance.now(); last = ms;
      frame(now + min(gap, 100) / 1000, min(gap, 50) / 1000);
      const cost = performance.now() - begin;
      frames.push([ms, cost, rest ? 16 : gap]); while (ms - frames[0][0] > 2000) frames.shift();
      const mean = frames.reduce((a, f) => a + f[1], 0) / frames.length, slowest = frames.filter(f => f[2] > 45).length > frames.length * .6;
      if (frames.length > 8 && (mean > 20 || slowest)) { slowSince = slowSince || ms; if (ms - slowSince > 3000 && level() > 1) { tooSlow++; slowSince = 0; frames = []; } } else slowSince = 0;
    }
    function wake(again = true) { if (again && !request && !gone && !lost) request = requestAnimationFrame(tick); }
    const refresh = () => { if (gl) wake(); else paint(); };

    // ---------- no graphics chip at all: the same cut, painted flat ----------
    function paint() {
      const css = box.clientWidth || 240, px = Math.round(css * min(devicePixelRatio || 1, 2)); canvas.width = canvas.height = px;
      paintCut(canvas.getContext("2d"), cut(want.name).shards, colours, px, .62, want.theme === "light", STATES[state].light);
    }

    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; });          // a full graphics card can throw the page out
    canvas.addEventListener("webglcontextrestored", () => { lost = false; shardBuffer = null; if (start()) refresh(); });
    const pointer = e => { const r = canvas.getBoundingClientRect(); keyGoal = [clamp((e.clientX - r.left - r.width / 2) / innerWidth * 2, -1), clamp(-(e.clientY - r.top - r.height / 2) / innerHeight * 2, -1)]; };
    addEventListener("pointermove", pointer, { passive: true });
    const seen = () => { if (!document.hidden) { last = performance.now(); refresh(); } };
    document.addEventListener("visibilitychange", seen); slow.addEventListener("change", refresh);
    const watch = new ResizeObserver(refresh); watch.observe(box);

    const orb = {
      set(name) {
        if (!STATES[name] || name === state) return;
        state = name; since = now; use.stateAt = performance.now() / 1000; clearTimeout(settling);
        canvas.setAttribute("aria-label", (want.name || "The AI") + " is " + { idle: "ready", off: "not running", error: "reporting a problem" }[name] || name);
        if (name === "error") settling = setTimeout(() => orb.set("idle"), 1600);
        refresh();
      },
      loudness(v) { voice = clamp(v); use.voiceAt = now; },
      look(change) {
        const recut = change.name !== undefined && seedOf(change.name) !== seedOf(want.name);
        Object.assign(want, change); colours = palette(want.accent, want.theme === "light");
        if (recut && gl && !lost) { if (body) shapeUp(); }
        if (change.level !== undefined) tooSlow = 0;
        refresh();
      },
      battery(on) { onBattery = !!on; refresh(); },
      stats() {
        const n = frames.length, a = n ? frames.reduce((x, f) => x + f[1], 0) / n : 0, seconds = n > 1 ? (frames[n - 1][0] - frames[0][0]) / 1000 : 1;
        return { state, level: level(), wanted: want.level, moving: moving(), reduceMotion: slow.matches, onBattery, loweredBy: tooSlow, shards: count, chip: use.chip || "none", fps: moving() ? Math.round((n - 1) / seconds) : 0, drawMs: +a.toFixed(2) };
      },
      async picture(px = 1600) {
        if (!gl) return new Promise(r => canvas.toBlob(r));
        use.big = px / (box.clientWidth * sharp()); frame(now, 0);
        const blob = await new Promise(r => canvas.toBlob(r)); use.big = 1; refresh(); return blob;
      },
      byHand(t, dt) { use.byHand = true; cancelAnimationFrame(request); request = 0; frame(t, dt); },   // for tests and films
      destroy() { gone = true; cancelAnimationFrame(request); clearTimeout(settling); removeEventListener("pointermove", pointer); document.removeEventListener("visibilitychange", seen); slow.removeEventListener("change", refresh); watch.disconnect(); gl?.getExtension("WEBGL_lose_context")?.loseContext(); canvas.remove(); },
      canvas, gl: () => gl,
    };
    colours = palette(want.accent, want.theme === "light"); use.stateAt = performance.now() / 1000;
    canvas.setAttribute("aria-label", (want.name || "The AI") + " is ready");
    let ok = false; try { ok = start(); } catch (e) { console.warn("The orb falls back to a flat picture:", e); gl = null; }
    if (!ok) gl = null;
    refresh();
    return orb;
  }

  // ---------- the flat version: the icon, and the picture without a graphics chip ----------
  const css = (c, a = 1) => `rgba(${c.map(v => Math.round(toScreen(clamp(v)) * 255)).join(",")},${a})`;
  function paintCut(g, shards, C, px, fill, day, light = 1) {
    const at = p => [px / 2 + p[0] * px / 2 * fill, px / 2 - p[1] * px / 2 * fill];
    const few = shards.length > 40 ? .4 : 1;               // many small pieces need finer lines
    g.clearRect(0, 0, px, px); g.lineJoin = "round";
    for (const s of shards.filter(s => s.normal[2] > .02).sort((a, b) => a.normal[2] - b.normal[2])) {
      const line = inset(s.poly, min(.02, s.room * .14)).map(v => at(unit(add(add(s.normal.map(x => x * s.sit), s.a, v[0]), s.b, v[1])))), n = s.normal, m = at(unit(s.centre));
      const glint = clamp(n[1] * .7 - n[0] * .35 + .15) ** 2, near = clamp(n[2]) ** 2;
      const d = g.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2 * fill);
      d.addColorStop(0, css(day ? C.accent : C.glass, .95 * light)); d.addColorStop(.3, css(C.accent, (day ? .9 : .75) * light)); d.addColorStop(1, css(C.deep, day ? .6 + .3 * near : .28 + .3 * near));
      g.beginPath(); line.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fillStyle = d; g.fill();
      if (glint > .02) { const w = g.createLinearGradient(m[0], m[1] - px * .12, m[0], m[1] + px * .1); w.addColorStop(0, `rgba(255,255,255,${glint * .75})`); w.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = w; g.fill(); }
      g.strokeStyle = css(day ? C.deep : C.glass, (.35 + .5 * near) * few); g.lineWidth = max(1, px * .008 * few); g.stroke();
    }
  }
  function mark(name, accent, px = 64, theme = "dark") {   // a small icon with a few big shards, as a canvas
    const c = document.createElement("canvas"); c.width = c.height = px;
    paintCut(c.getContext("2d"), cut(name, 15).shards, palette(accent, theme === "light"), px, .96, theme === "light"); return c;
  }
  return { create, cut, mark, palette, states: Object.keys(STATES) };
})();
