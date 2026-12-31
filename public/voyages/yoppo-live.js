// The moving Yoppo. No library, no video: one 88 KB sheet of parts cut from the approved poses
// (tools/yoppo-live), moved by springs. Two places use it: the Montevideo postcard, at the end of this file, and
// the welcome questions (components/yo/onboarding/YoppoStage.tsx). A still picture always stays in the page:
// everyone sees it with reduced motion, data saving, no WebGL, or if anything here fails.
(() => {
  "use strict";
  const SHEET = new URL("postcards/yoppo-live.webp", document.currentScript.src).href;
  // Printed by tools/yoppo-live/cut-poses.mjs. x,y,w,h: place in the 1254 px pose. ax,ay,sw,sh: place in the sheet.
  const PIECES = {
    "head": { x: 302, y: 90, w: 678, h: 613, ax: 2, ay: 2, sw: 407, sh: 368 },
    "body": { x: 367, y: 550, w: 673, h: 599, ax: 2, ay: 373, sw: 404, sh: 360 },
    "right-ear": { x: 717, y: 490, w: 286, h: 313, ax: 412, ay: 2, sw: 172, sh: 188 },
    "right-idle": { x: 728, y: 703, w: 158, h: 298, ax: 587, ay: 2, sw: 95, sh: 179 },
    "left-idle": { x: 272, y: 707, w: 157, h: 272, ax: 685, ay: 2, sw: 95, sh: 164 },
    "left-wave": { x: 162, y: 508, w: 280, h: 252, ax: 409, ay: 373, sw: 168, sh: 152 },
    "left-thumb": { x: 220, y: 569, w: 223, h: 241, ax: 580, ay: 373, sw: 134, sh: 145 },
    "eye-r": { x: 656, y: 423, w: 130, h: 141, ax: 412, ay: 193, sw: 78, sh: 85 },
    "eye-l": { x: 403, y: 400, w: 119, h: 137, ax: 717, ay: 373, sw: 72, sh: 83 },
    "mouth": { x: 501, y: 544, w: 143, h: 98, ax: 493, ay: 193, sw: 86, sh: 59 },
    "smile": { x: 488, y: 540, w: 174, h: 70, ax: 409, ay: 528, sw: 105, sh: 42 },
    "brow-r": { x: 694, y: 361, w: 76, h: 54, ax: 587, ay: 184, sw: 46, sh: 33 },
    "brow-l": { x: 447, y: 339, w: 75, h: 48, ax: 636, ay: 184, sw: 45, sh: 29 },
    "shut-r": { x: 664, y: 496, w: 116, h: 38, ax: 685, ay: 169, sw: 70, sh: 23 },
    "shut-l": { x: 410, y: 473, w: 108, h: 36, ax: 580, ay: 521, sw: 65, sh: 22 },
  };
  const SHEET_W = 794, SHEET_H = 736;
  // The square of pose space shown on the canvas: left, top, size. On the postcard, Yoppo keeps the size and
  // place he has in carte.webp.
  const VIEW = [-27, -11, 1275];
  const FLOOR = 1138, CENTRE = 590, NECK = [628, 676], RAD = Math.PI / 180;

  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const turn = (x, y, cx, cy, a) => {
    const c = Math.cos(a), s = Math.sin(a), dx = x - cx, dy = y - cy;
    return [cx + dx * c - dy * s, cy + dx * s + dy * c];
  };

  function createYoppo(canvas, image, view) {
    const options = { alpha: true, premultipliedAlpha: true, antialias: true };
    const gl = canvas.getContext("webgl2", options) || canvas.getContext("webgl", options);
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, "attribute vec2 p,u;varying vec2 v;uniform vec3 c;void main(){v=u;gl_Position=vec4((p.x-c.x)*c.z-1.,1.-(p.y-c.y)*c.z,0.,1.);}"],
      [gl.FRAGMENT_SHADER, "precision mediump float;varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}"],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    gl.uniform3f(gl.getUniformLocation(program, "c"), view[0], view[1], 2 / view[2]);
    const P = gl.getAttribLocation(program, "p"), U = gl.getAttribLocation(program, "u");
    gl.enableVertexAttribArray(P);
    gl.enableVertexAttribArray(U);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    let filter = gl.LINEAR;
    if (gl.TEXTURE_MAX_LEVEL) {
      // One half-size level keeps the outlines smooth on small cards. A second one would mix neighbouring parts.
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 1);
      gl.generateMipmap(gl.TEXTURE_2D);
      filter = gl.LINEAR_MIPMAP_LINEAR;
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    // Each part is a small grid, so that it can bend.
    const buffer = (target, data) => {
      const b = gl.createBuffer();
      gl.bindBuffer(target, b);
      if (data) gl.bufferData(target, data, gl.STATIC_DRAW);
      return b;
    };
    const mesh = {};
    for (const [name, m] of Object.entries(PIECES)) {
      const step = /^(left|right)-/.test(name) ? 15 : 34;
      const nx = Math.max(2, Math.ceil(m.w / step)), ny = Math.max(2, Math.ceil(m.h / step));
      const points = [], uv = [], index = [];
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        points.push(m.x + m.w * i / nx, m.y + m.h * j / ny);
        uv.push((m.ax + m.sw * i / nx) / SHEET_W, (m.ay + m.sh * j / ny) / SHEET_H);
      }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
        index.push(a, b, c, b, d, c);
      }
      mesh[name] = {
        points, moved: new Float32Array(points.length), count: index.length, positions: buffer(gl.ARRAY_BUFFER),
        uv: buffer(gl.ARRAY_BUFFER, new Float32Array(uv)), index: buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index)),
      };
    }

    // Every value is a spring: it overshoots a little, then settles, like a real body.
    const spring = (stiffness, damping) => ({ x: 0, v: 0, to: 0, stiffness, damping });
    const s = {
      left: spring(210, .62), right: spring(190, .70), hand: spring(200, .35),
      tilt: spring(120, .55), nod: spring(230, .52), lean: spring(90, .6), squash: spring(420, .42),
      tuft: spring(150, .24), ears: spring(260, .22), brows: spring(260, .7), mouth: spring(520, .75), bag: spring(130, .3), hop: spring(1400, .8),
    };
    let t = 0, mood = "idle", since = 0, limit = Infinity, done = {}, raised = "left-wave";
    let blinkAt = 1.6, blinkStart = -9, lid = 0;

    const relax = () => { for (const k of ["left", "right", "tilt", "nod", "lean", "squash", "brows", "mouth", "hop"]) s[k].to = 0; };
    function play(next, seconds = Infinity) {
      mood = next; since = t; limit = seconds; done = {};
      canvas.dataset.mood = next;
      if (next === "idle") relax();
      // The drawing of the raised hand never changes while it is in the air.
      if (s.left.x < .25) {
        if (next === "greeting" || next === "celebrate") raised = "left-wave";
        if (next === "encourage") raised = "left-thumb";
      }
    }
    // Back to rest at once, for a new screen.
    function reset() {
      play("idle");
      for (const k of Object.values(s)) k.x = k.v = k.to = 0;
    }
    function act() {
      const e = t - since;
      const wave = (from, to) => Math.sin((e - from) * Math.PI * 2 * 2.35) * 17 * ease((e - from) / .12) * ease((to - e) / .2);
      const at = (key, when, run) => { if (e >= when && !done[key]) { done[key] = true; run(); } };
      s.hand.to = s.hop.to = 0;
      if (mood === "idle") {
        s.tilt.to = Math.sin(t * .83) * 1.1 + Math.sin(t * .37 + 1) * .9;
        s.lean.to = Math.sin(t * .52) * 4;
      } else if (mood === "greeting") {
        if (e < .11) { s.squash.to = -.045; s.right.to = 0; }
        at("up", .09, () => {
          s.squash.to = .02; s.squash.v += .25; s.left.to = s.brows.to = s.mouth.to = 1; s.tilt.to = 4.2; s.lean.to = 9;
        });
        at("land", .34, () => { s.squash.to = 0; });
        if (e > .30 && e < 1.42) {
          s.hand.to = wave(.30, 1.46);
          s.tilt.to = 4.2 + Math.sin((e - .36) * Math.PI * 2 * 1.17) * 1.6;
        }
        at("down", 1.48, () => { s.left.to = s.mouth.to = s.tilt.to = s.lean.to = 0; });
        at("end", 1.95, () => play("idle"));
      } else if (mood === "encourage") {
        if (e < .10) { s.squash.to = -.04; s.right.to = 0; }
        at("up", .08, () => {
          s.squash.to = 0; s.squash.v += .2; s.left.to = 1; s.brows.to = .8; s.tilt.to = -2; s.lean.to = 4;
        });
        at("nod1", .34, () => { s.nod.to = 17; s.brows.to = .3; });
        at("nod2", .50, () => { s.nod.to = -3; s.brows.to = .9; });
        at("nod3", .70, () => { s.nod.to = 13; });
        at("nod4", .86, () => { s.nod.to = 0; });
        at("down", 1.30, () => { s.left.to = s.tilt.to = s.lean.to = 0; });
        at("end", 1.75, () => play("idle"));
      } else if (mood === "celebrate") {
        const hop = (from, to, height) => e > from && e < to ? 4 * height * (e - from) * (to - e) / (to - from) ** 2 : 0;
        if (e < .14) { s.squash.to = -.06; s.right.to = 0; }
        at("up", .13, () => {
          s.squash.to = .02; s.squash.v += .3; s.left.to = s.brows.to = s.mouth.to = 1; s.tilt.to = 4; s.lean.to = 6;
        });
        s.hop.to = hop(.15, .55, 52) + hop(.67, .97, 30);
        at("land1", .55, () => { s.squash.to = -.05; });
        at("up2", .66, () => { s.squash.to = .012; s.tilt.to = -2; });
        at("land2", .97, () => { s.squash.to = -.03; });
        at("stand", 1.08, () => { s.squash.to = 0; s.tilt.to = 3; });
        if (e > .4 && e < 1.8) s.hand.to = wave(.4, 1.84);
        at("down", 1.88, () => { s.left.to = s.mouth.to = s.tilt.to = s.lean.to = 0; });
        at("end", 2.35, () => play("idle"));
      } else if (mood === "listening") {
        if (e < .09) s.squash.to = -.025;
        at("up", .07, () => {
          s.squash.to = s.left.to = s.mouth.to = 0; s.right.to = 1; s.brows.to = .7; s.lean.to = 10;
        });
        if (e > .07) s.tilt.to = 5.2 + Math.sin(e * 1.5) * .8;
        const beat = e % 2.3; // Small nods: he follows what he hears.
        s.nod.to = e > .9 && beat > 1.2 && beat < 1.36 ? 11 : 0;
        if (e > limit) play("idle");
      } else if (mood === "speaking") {
        // A simple mouth rhythm. It does not pretend to shape each sound.
        const syllable = Math.abs(Math.sin(e * 9.2)) * (.55 + .45 * Math.sin(e * 3.1 + 1) ** 2), pause = e % 1.7 > 1.38;
        s.left.to = s.right.to = s.squash.to = 0;
        s.mouth.to = pause ? 0 : clamp(syllable, .12, .95);
        s.brows.to = .35 + .4 * Math.sin(e * 2.1);
        s.tilt.to = Math.sin(e * 2.4) * 2.6;
        s.nod.to = pause ? 4 : 0;
        s.lean.to = Math.sin(e * 1.2) * 6;
        if (e > limit) play("idle");
      }
    }
    function step(dt) {
      t += dt;
      act();
      const tilt = s.tilt.v, nod = s.nod.v, squash = s.squash.v;
      s.tuft.to = -tilt * .055 + nod * .02;
      s.ears.to = -tilt * .05 - nod * .02;
      s.bag.to = -s.lean.v * .05 - squash * 9;
      for (const k of Object.values(s)) {
        k.v += (k.stiffness * (k.to - k.x) - 2 * k.damping * Math.sqrt(k.stiffness) * k.v) * dt;
        k.x += k.v * dt;
      }
      if (t > blinkAt) { blinkStart = t; blinkAt = t + 2.2 + Math.abs(Math.sin(t * 12.9898) * 43758.5453 % 1) * 2.6; }
      const b = t - blinkStart;
      lid = b < .05 ? b / .05 : b < .10 ? 1 : b < .19 ? 1 - (b - .10) / .09 : 0;
    }

    const breath = () => Math.sin(t * 1.75);
    const body = (x, y) => {
      const height = FLOOR - y, stretch = 1 + s.squash.x, air = breath(), belly = Math.exp(-(((y - 850) / 150) ** 2));
      if (x > 800) y -= s.bag.x * .8 * ease((x - 800) / 140);
      x += (x - 545) * .011 * air * belly * (x < 800 ? 1 : .55);
      y = FLOOR - height * stretch - air * 4.2 * ease((1050 - y) / 330) - (x > 800 ? s.bag.x * .8 * ease((x - 800) / 140) : 0);
      x = CENTRE + (x - CENTRE) * (1 - s.squash.x * .75 * ease(height / 260));
      x += s.lean.x * Math.pow(clamp((1090 - y) / 420), 1.5);
      return [x, y - s.hop.x];
    };
    const head = (x, y) => {
      const top = Math.pow(clamp((335 - y) / 240), 1.25);
      if (top > 0) [x, y] = turn(x, y, 640, 335, s.tuft.x * 1.15 * top * RAD);
      const edge = ease((Math.abs(x - 625) - 215) / 80) * ease((520 - y) / 60) * (1 - top);
      if (edge > 0) y += s.ears.x * .9 * edge * (x < 625 ? -1 : 1);
      const j = -s.squash.x * .5 + Math.max(0, s.nod.x) * .0011;
      x = NECK[0] + (x - NECK[0]) * (1 + j);
      y = NECK[1] + (y - NECK[1]) * (1 - j);
      [x, y] = turn(x, y, NECK[0], NECK[1], s.tilt.x * RAD);
      const n = body(NECK[0], NECK[1]);
      return [x + n[0] - NECK[0] + s.tilt.x * .6, y + n[1] - NECK[1] + s.nod.x * .8];
    };
    // The root of an arm, a segment along the strap, stays attached. The rotation grows away from it.
    const arm = ([ax, ay, bx, by], soft, px, py, length, angle, bend, follow = 0, base = 0) => {
      const ux = bx - ax, uy = by - ay, l2 = ux * ux + uy * uy, n = body(px, py);
      return (x, y) => {
        const c = body(x, y), k = clamp(((x - ax) * ux + (y - ay) * uy) / l2);
        const w = base + (1 - base) * ease(Math.hypot(x - ax - ux * k, y - ay - uy * k) / soft);
        const d = clamp(Math.hypot(x - px, y - py) / length, 0, 1.15), m = Math.max(follow, 1 - w);
        const [tx, ty] = turn(x, y, px, py, (angle * w + bend * d * d) * RAD);
        return [tx + (n[0] - px) * (1 - m) + (c[0] - x) * m, ty + (n[1] - py) * (1 - m) + (c[1] - y) * m];
      };
    };
    function piece(name, place) {
      const m = mesh[name], o = m.moved;
      for (let i = 0; i < o.length; i += 2) {
        const q = place(m.points[i], m.points[i + 1]);
        o[i] = q[0];
        o[i + 1] = q[1];
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, m.positions);
      gl.bufferData(gl.ARRAY_BUFFER, o, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(P, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.uv);
      gl.vertexAttribPointer(U, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.index);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    }
    function draw() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const air = breath(), l = s.left.x, r = s.right.x, lv = s.left.v, rv = s.right.v;
      // The drawing of an arm changes in the middle of the gesture, when it moves fastest.
      if (l < .46) piece("left-idle", arm([392, 718, 389, 852], 62, 404, 752, 200, air * 1.3 + l * 118, -lv * 2.4 + air * .8 - s.bag.x * .5, 0, .2));
      else if (raised === "left-wave") piece(raised, arm([412, 668, 373, 757], 70, 398, 716, 215, (l - 1) * 88 + air, -lv * 2.2 + s.hand.x, 0, .55));
      else piece(raised, arm([411, 671, 378, 803], 60, 398, 738, 175, (l - 1) * 84 + air, -lv * 2.2, 0, .5));
      piece("body", body);
      if (r < .47) piece("right-idle", arm([741, 800, 788, 716], 105, 783, 752, 240, (1 - air) * .7 - r * 128, rv * 2.2 - air * .5, clamp(1 - r * 6)));
      piece("head", head);
      const brow = (x, y) => head(x, y - s.brows.x * 11), open = 1 - lid;
      piece("brow-l", brow);
      piece("brow-r", brow);
      const eye = cy => (x, y) => head(x, cy + (y - cy) * open);
      if (open > .42) { piece("eye-l", eye(492)); piece("eye-r", eye(517)); }
      else { piece("shut-l", head); piece("shut-r", head); }
      const m = s.mouth.x;
      if (m < .13) piece("smile", head);
      else piece("mouth", (x, y) => head(573 + (x - 573) * (.80 + .20 * clamp(m, 0, 1.1)), 556 + (y - 556) * clamp(m, .16, 1.12)));
      if (r >= .47) piece("right-ear", arm([727, 745, 757, 796], 95, 772, 752, 260, (1 - r) * 78 - air * .6, rv * 1.8 + s.nod.x * .12));
    }
    return {
      play, reset, draw,
      advance(seconds) {
        const n = Math.max(1, Math.round(seconds * 240));
        for (let i = 0; i < n; i++) step(seconds / n);
      },
      get mood() { return mood; },
      get eyesOpen() { return lid === 0; },
    };
  }
  // One Yoppo on one canvas: size, clock, visibility and rest. `hold` freezes him while something covers him.
  function createStage(canvas, image, { view = VIEW, hold = () => false } = {}) {
    const yoppo = createYoppo(canvas, image, view);
    if (!yoppo) return null;
    let next = null, visible = false, paused = false, frame = 0, last = 0, touched = 0;
    function fit() {
      const side = Math.min(canvas.clientWidth, canvas.clientHeight);
      const pixels = Math.round(side * clamp(window.devicePixelRatio || 1, 2, 2.5));
      if (pixels && pixels !== canvas.width) canvas.width = canvas.height = pixels;
      yoppo.draw();
    }
    function tick(now) {
      frame = requestAnimationFrame(tick);
      const seconds = clamp((now - last) / 1000, 0, .05);
      last = now;
      if (hold()) { touched = now; return; }
      if (next) { yoppo.play(next.mood, next.seconds); next = null; }
      yoppo.advance(seconds);
      yoppo.draw();
      // Nobody has touched the page for a while: hold the pose and spare the battery.
      if (now - touched > 30000 && yoppo.mood === "idle" && yoppo.eyesOpen) halt();
    }
    function halt() {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    function run() {
      if (frame || paused || !visible || !canvas.isConnected) return;
      last = touched = performance.now();
      frame = requestAnimationFrame(tick);
    }
    const wake = () => { touched = performance.now(); run(); };
    const touches = ["pointerdown", "keydown", "scroll"];
    for (const type of touches) window.addEventListener(type, wake, { passive: true });
    const seen = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) run(); else halt();
    });
    seen.observe(canvas);
    const sized = new ResizeObserver(() => { if (canvas.isConnected) fit(); });
    sized.observe(canvas);
    return {
      play(mood, seconds) { next = { mood, seconds }; run(); },
      // For a new screen: back to rest at once, then this mood if there is one.
      reset(mood) {
        yoppo.reset();
        next = mood ? { mood } : null;
        fit();
        run();
      },
      pause(value) { paused = value; if (paused) halt(); else run(); },
      get mood() { return next ? next.mood : yoppo.mood; },
      get onStage() { return canvas.isConnected && visible && !paused && !hold(); },
      halt,
      destroy() {
        halt();
        seen.disconnect();
        sized.disconnect();
        for (const type of touches) window.removeEventListener(type, wake);
      },
    };
  }
  // The sheet waits for the page itself, and is not fetched at all when the visitor saves data.
  let sheet;
  function load() {
    sheet ??= (async () => {
      if (navigator.connection?.saveData) throw Error("Data saving");
      if (document.readyState !== "complete") await new Promise(done => window.addEventListener("load", done, { once: true }));
      const image = new Image();
      image.src = SHEET;
      await image.decode();
      return image;
    })().catch(error => { sheet = undefined; throw error; });
    return sheet;
  }
  if (!window.IntersectionObserver || !window.ResizeObserver) return;
  window.yoYoppo = { createYoppo, createStage, load };

  // The postcard. Its pages are rebuilt with innerHTML, so one canvas moves from card to card.
  const app = document.getElementById("app"), audio = document.querySelector("audio");
  if (!app || !audio) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2;
  canvas.className = "guide";
  canvas.setAttribute("aria-hidden", "true");
  let stage, card, image, days, fade, asked = false, unable = false, welcomed = false, danced = false, hearing = false;

  const covered = () => !!document.querySelector("body > dialog[open]") ||
    !!document.querySelector("yo-departure")?.shadowRoot?.querySelector("dialog")?.open;
  // Still pictures only: the stamped card keeps its approved joyful drawing.
  function still() {
    stage?.halt();
    fade?.cancel();
    card?.classList.remove("live");
    canvas.remove();
  }
  function dance(picture) {
    if (danced || covered() || reduced.matches || !picture?.animate) return;
    danced = true;
    picture.style.transformOrigin = "50% 92%";
    picture.animate([
      { transform: "none" }, { transform: "scale(1.05,.93)", offset: .12 }, { transform: "translateY(-9%) scale(.97,1.04)", offset: .3 },
      { transform: "scale(1.04,.95)", offset: .47 }, { transform: "translateY(-5%) scale(.98,1.02)", offset: .63 },
      { transform: "scale(1.02,.98)", offset: .8 }, { transform: "none" },
    ], { duration: 1300, easing: "ease-in-out" });
  }
  function place() {
    const next = app.querySelector(".postcard"), picture = next?.querySelector("img.guide");
    if (next !== card) still();
    card = next;
    if (!picture || reduced.matches) return still();
    const home = !!card.closest(".trip-map"), count = Number(card.dataset.days);
    if ("joy" in card.dataset) {
      still();
      if (home) days = count;
      return dance(picture);
    }
    if (!image) {
      if (!asked) {
        asked = true;
        load().then(loaded => { image = loaded; place(); }, () => { asked = false; });
      }
      return;
    }
    if (canvas.isConnected || unable) return;
    // He greets once per visit, then only a newly finished session makes him react.
    let mood;
    if (home) {
      if (!welcomed) mood = "greeting";
      else if (count > days) mood = "encourage";
      welcomed = true;
      days = count;
    }
    const first = !stage;
    picture.after(canvas);
    try { stage ??= createStage(canvas, image, { hold: covered }); } catch { stage = null; }
    if (!stage) { unable = true; return still(); } // No WebGL here: do not try again.
    card.classList.add("live");
    if (first) fade = picture.animate?.([{ opacity: 1 }, { opacity: 0 }], 220);
    hearing = false;
    stage.reset(mood);
  }

  new MutationObserver(place).observe(app, { childList: true });
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    still();
    stage?.destroy();
    stage = null;
  });
  canvas.addEventListener("webglcontextrestored", place);
  reduced.addEventListener?.("change", place);

  // On the map he says the phrase of the day. In a lesson he listens to the traveller with the learner.
  audio.addEventListener("playing", () => {
    if (!stage?.onStage || stage.mood === "encourage") return;
    hearing = true;
    stage.play(card.closest(".trip-map") ? "speaking" : "listening");
  });
  for (const type of ["pause", "ended", "error", "emptied"]) audio.addEventListener(type, () => {
    if (hearing) stage?.play("idle");
    hearing = false;
  });
  // Right: thumb up. Wrong: he cups his ear, as if to say "let's hear it again". Never sad, never in the way.
  window.yoYoppo.answer = right => {
    if (!stage?.onStage) return;
    hearing = false;
    if (right) stage.play("encourage"); else stage.play("listening", 2.4);
  };
  place();
})();
