// motion.js calls this once per page. Only the background needs a continuous clock.
function startField(settings, playback) {
  const { cell: CELL, dot: DOT, shape, color } = settings;
  const { ranks } = playback;
  const mode = document.querySelector("[data-field]")?.dataset.field || settings.mode;
  const alpha = Math.round(settings.alpha * 255);
  const thresholds = ranks.map(rank => (rank + 0.5) / ranks.length);
  const TAU = Math.PI * 2;
  const canvas = document.createElement("canvas");
  canvas.className = "field";
  canvas.setAttribute("aria-hidden", "true");
  document.body.insertBefore(canvas, document.body.firstChild);
  const ctx = canvas.getContext("2d");
  const dots = document.createElement("canvas");
  const dotContext = dots.getContext("2d");
  if (!ctx || !dotContext) return;

  // Keep the same buffers between frames. Only a window resize changes the grid.
  const samples = 640;
  const stretch = 1.2;
  const px = new Float32Array(samples);
  const py = new Float32Array(samples);
  const bins = 720;
  const radius = new Float32Array(bins);
  const expanded = new Float32Array(bins);
  let w, h, dpr, cols, rows, tone, image;

  function resize() {
    w = window.innerWidth; h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    cols = Math.ceil(w / CELL) + 2; rows = Math.ceil(h / CELL) + 2;
    tone = new Float32Array(cols * rows);
    dots.width = Math.ceil(w / DOT); dots.height = Math.ceil(h / DOT);
    image = dotContext.createImageData(dots.width, dots.height);
  }

  function direction(x, y) {
    return Math.floor(((Math.atan2(y, x) / TAU + 1) % 1) * bins);
  }

  // Trace the Lissajous curve. Its 3:2 frequencies make it look like it's turning.
  function traceCurve(cx, cy, scale, phase) {
    for (let i = 0; i < samples; i++) {
      const a = TAU * (i / samples);
      px[i] = stretch * Math.sin(shape.x * a + phase);
      py[i] = Math.sin(shape.y * a);
    }
    const mx = (Math.min(...px) + Math.max(...px)) / 2;
    const my = (Math.min(...py) + Math.max(...py)) / 2;
    for (let i = 0; i < samples; i++) {
      px[i] = (cx + scale * (px[i] - mx)) / CELL;
      py[i] = (cy + scale * (py[i] - my)) / CELL;
    }
  }

  // Keep the farthest point in each direction. Expand and blur the outline
  // to close the gaps between lobes, so the figure reads as one solid shape.
  function outline(cx, cy, t) {
    radius.fill(0);
    for (let i = 0; i < samples; i++) {
      const a = TAU * (i / samples);
      const wobble = shape.wobble * (0.6 * Math.sin(7 * a - t * 0.5) + 0.4 * Math.sin(4 * a + t * 0.3));
      const prev = (i + samples - 1) % samples;
      const next = (i + 1) % samples;
      const tx = px[next] - px[prev], ty = py[next] - py[prev];
      const length = Math.sqrt(tx * tx + ty * ty) || 1;
      const dx = Math.fround(px[i] - (ty / length) * wobble) - cx;
      const dy = Math.fround(py[i] + (tx / length) * wobble) - cy;
      const bin = direction(dx, dy);
      radius[bin] = Math.max(radius[bin], Math.sqrt(dx * dx + dy * dy));
    }

    const grow = 12, blur = 24;
    for (let i = 0; i < bins; i++) {
      let widest = 0;
      for (let k = -grow; k <= grow; k++) widest = Math.max(widest, radius[(i + k + bins) % bins]);
      expanded[i] = widest;
    }
    for (let i = 0; i < bins; i++) {
      let sum = 0;
      for (let k = -blur; k <= blur; k++) sum += expanded[(i + k + bins) % bins];
      radius[i] = sum / (2 * blur + 1);
    }
  }

  // Fade between inside (0) and outside (1) on a longer, golden-ratio cycle.
  function shade(cx, cy, r, t, phase) {
    const mix = mode === "fill-flip" ? 0.5 - 0.5 * Math.cos(phase / 1.6180339887)
                                     : Number(mode === "fill-inverse-soft");
    const ax = cx + r * CELL * 0.7 * Math.cos(t * 0.07), ay = cy + r * CELL * 0.5 * Math.sin(t * 0.07);
    const bx = cx - r * CELL * 0.7 * Math.cos(t * 0.05), by = cy - r * CELL * 0.5 * Math.sin(t * 0.05);
    const wave = TAU / (CELL * 9);

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const dx = x + 0.5 - cx / CELL, dy = y + 0.5 - cy / CELL;
        const depth = radius[direction(dx, dy)] - Math.sqrt(dx * dx + dy * dy);
        const edge = Math.max(0, Math.min(1, depth / shape.soft));
        const inside = edge * edge * (3 - 2 * edge);
        const weight = inside + mix * (1 - 2 * inside);
        const light = shape.base + shape.swell * Math.sin(0.22 * x + 0.3 * y - 0.9 * t);
        const fill = Math.fround(shape.low + (light - shape.low) * weight);

        // Superimpose waves from two slowly orbiting sources.
        const pcx = x * CELL + CELL / 2, pcy = y * CELL + CELL / 2;
        const r1 = Math.sqrt((pcx - ax) ** 2 + (pcy - ay) ** 2);
        const r2 = Math.sqrt((pcx - bx) ** 2 + (pcy - by) ** 2);
        const beat = 0.5 + 0.25 * (Math.sin(r1 * wave - t * 0.6) + Math.sin(r2 * wave - t * 0.6));
        tone[y * cols + x] = fill + settings.ripple * beat * beat * beat;
      }
    }
  }

  // Blend the four nearest grid cells, then compare against the dot's fixed rank.
  function paintDots() {
    const { data } = image;
    for (let y = 0, o = 0; y < dots.height; y++) {
      const gy = Math.max(0, (y + 0.5) * DOT / CELL - 0.5);
      const row = Math.floor(gy) * cols;
      const ky = gy - Math.floor(gy);
      for (let x = 0; x < dots.width; x++, o += 4) {
        const gx = Math.max(0, (x + 0.5) * DOT / CELL - 0.5);
        const i = row + Math.floor(gx);
        const kx = gx - Math.floor(gx);
        const top = tone[i] + (tone[i + 1] - tone[i]) * kx;
        const bottom = tone[i + cols] + (tone[i + cols + 1] - tone[i + cols]) * kx;
        const lit = top + (bottom - top) * ky > thresholds[(y % 8) * 8 + x % 8];
        data[o] = color[0]; data[o + 1] = color[1]; data[o + 2] = color[2];
        data[o + 3] = lit ? alpha : 0;
      }
    }
    dotContext.putImageData(image, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(dots, 0, 0, dots.width * DOT * dpr, dots.height * DOT * dpr);
  }

  function frame(t) {
    const cx = w / 2, cy = h / 2;
    const scale = Math.min(cx / stretch, h * 0.47) * (1 + 0.03 * Math.sin(t * 0.5));
    const phase = t * settings.speed;
    traceCurve(cx, cy, scale, phase);
    outline(cx / CELL, cy / CELL, t);
    shade(cx, cy, scale, t, phase);
    paintDots();
  }

  const start = performance.now();
  let last = 0, raf = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 1000 / settings.fps) return;
    last = now;
    frame(settings.start + playback.rate * settings.pace * (now - start) / 1000);
  }
  function run() {
    cancelAnimationFrame(raf);
    if (playback.rate === 0 || settings.pace === 0) frame(settings.start);
    else raf = requestAnimationFrame(loop);
  }

  let pending = 0;
  window.addEventListener("resize", function () {
    clearTimeout(pending);
    pending = setTimeout(function () { resize(); run(); }, 120);
  });
  playback.reducedMotion.addEventListener?.("change", run);

  resize();
  run();
  document.documentElement.classList.add("has-field");
  window.fieldFrame = frame;   // for poking at in the console
}
