// A mask cuts holes in the whole picture, including its grain and colour layers.
// The cover also has a canvas to show a pixelated photo just before each hole opens.
function startDissolve(settings, playback) {
  const targets = document.querySelectorAll(".cover-media, [data-dissolve]");
  if (!targets.length || !window.CSS?.supports("mask-image", "url(#media-dissolve-0)")) return;

  const { dot, first, gone, jitter, ramp } = settings;
  const { light, dark, contrast, brightness } = settings;
  const { ranks } = playback;
  const TILE = dot * 8;
  const LEVELS = ranks.length;
  const MCELL = dot * 2;

  // Stable across frames and while scrolling back up.
  function cellNoise(x, y, seed) {
    let n = (x * 374761393 + y * 668265263 + seed * 2246822519) >>> 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function svgElement(tag, attributes) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }

  // smooth value noise on the tile grid, so neighbouring tiles dissolve together
  function smoothNoise(x, y, seed) {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    let fx = x - x0, fy = y - y0;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = cellNoise(x0, y0, seed), b = cellNoise(x0 + 1, y0, seed);
    const c = cellNoise(x0, y0 + 1, seed), d = cellNoise(x0 + 1, y0 + 1, seed);
    return a + (b - a) * fx + (c - a + (a - b + d - c) * fx) * fy;
  }

  function square(x, y, size) {
    return `M${x} ${y}h${size}v${size}h-${size}Z`;
  }

  // Each level adds one dot. Use the same path for the SVG holes and canvas mosaic.
  const cells = [];
  ranks.forEach((rank, i) => {
    cells[rank] = square((i % 8) * dot, Math.floor(i / 8) * dot, dot);
  });
  const paths = [""];
  for (const cell of cells) paths.push(paths[paths.length - 1] + cell);

  const masks = svgElement("svg", { class: "media-masks", "aria-hidden": "true", focusable: "false" });
  const defs = svgElement("defs", {});
  masks.appendChild(defs);
  for (let k = 1; k < LEVELS; k++) {
    const pattern = svgElement("pattern", {
      id: `media-bayer-${k}`, width: TILE, height: TILE, patternUnits: "userSpaceOnUse"
    });
    pattern.appendChild(svgElement("path", { fill: "black", d: paths[k] }));
    defs.appendChild(pattern);
  }

  const patterns = [];
  function mosaicPattern(context, level) {
    if (!patterns[level]) {
      const tile = document.createElement("canvas");
      tile.width = tile.height = TILE;
      tile.getContext("2d").fill(new Path2D(paths[level]));
      patterns[level] = context.createPattern(tile, "repeat");
    }
    return patterns[level];
  }

  function mediaDissolve(media, index) {
    const dcanvas = media.querySelector(".cover-dither");
    const dctx = dcanvas?.getContext("2d");
    const photo = dctx && media.querySelector(".cover-photo");
    let dw = -1, dh = -1, ddpr = 0, tiles, mosaic;
    const layer = dctx && document.createElement("canvas");
    const lctx = layer?.getContext("2d");
    const id = "media-dissolve-" + index;
    const mask = svgElement("mask", { id, maskUnits: "userSpaceOnUse", x: 0, y: 0, "mask-type": "luminance" });
    const base = svgElement("rect", { fill: "white" });
    const holes = [];
    mask.appendChild(base);
    for (let k = 1; k <= LEVELS; k++) {
      holes[k] = svgElement("path", { fill: k < LEVELS ? "url(#media-bayer-" + k + ")" : "black" });
      mask.appendChild(holes[k]);
    }
    defs.appendChild(mask);

    // the photo at MCELL px, with the same crop the browser gives it, run through
    // the CSS pipeline (grayscale, contrast, brightness, then the multiply and
    // lighten tones). Returns null if the canvas won't give pixels.
    function samplePhoto(wpx, hpx) {
      if (!photo || !photo.complete || !photo.naturalWidth) return null;
      const cw = Math.ceil(wpx / MCELL), ch = Math.ceil(hpx / MCELL);
      const cv = document.createElement("canvas");
      cv.width = cw; cv.height = ch;
      const s = cv.getContext("2d", { willReadFrequently: true });
      const iw = photo.naturalWidth, ih = photo.naturalHeight;
      const scale = Math.max(wpx / iw, hpx / ih);
      const position = getComputedStyle(photo).objectPosition.split(" ");
      const ox = (wpx - iw * scale) * parseFloat(position[0]) / 100;
      const oy = (hpx - ih * scale) * parseFloat(position[1]) / 100;
      let image;
      try {
        s.drawImage(photo, ox * (cw / wpx), oy * (ch / hpx), iw * scale * (cw / wpx), ih * scale * (ch / hpx));
        image = s.getImageData(0, 0, cw, ch);
      } catch (e) { return null; }   // local files may block sampling; the cutouts still work
      const d = image.data;
      for (let i = 0; i < d.length; i += 4) {
        let g = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
        g = Math.max(0, Math.min(1, (g - 0.5) * contrast + 0.5));
        g = Math.min(1, g * brightness);
        for (let channel = 0; channel < 3; channel++) {
          d[i + channel] = Math.max(g * light[channel], dark[channel]);
        }
        d[i + 3] = 255;
      }
      s.putImageData(image, 0, 0);
      return cv;
    }

    function buildTiles(wpx, hpx) {
      const result = [];
      const cols = Math.ceil(wpx / TILE), rows = Math.ceil(hpx / TILE);
      let lo = 1, hi = 0;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const noise = smoothNoise(x / 3, y / 3, index + 1);
          lo = Math.min(lo, noise);
          hi = Math.max(hi, noise);
          result.push({ x: x * TILE, y: y * TILE, noise, fy: (y + 0.5) / rows });
        }
      }
      // The order depends on the photo size, not the scroll position.
      return result.map(({ x, y, noise, fy }) => {
        const offset = (noise - lo) / (hi - lo || 1) - 0.5;
        const end = Math.min(gone, first + (1 - first) * fy + jitter * offset);
        return { x, y, start: end - ramp, path: square(x, y, TILE) };
      });
    }

    function level(amount) {
      return amount <= 0 ? 0 : amount >= 1 ? LEVELS : Math.round(amount * LEVELS);
    }

    // undefined means "try sampling"; null means the browser blocked it.
    // Retry only when the photo loads or its crop changes, never on every scroll.
    if (photo) photo.addEventListener("load", function () { mosaic = undefined; queueMedia(); });
    return function drawMedia() {
      const rect = media.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      if (!rect.width || !rect.height) return;
      const p = Math.max(0, Math.min(1, -rect.top / rect.height * playback.rate));
      const wpx = Math.ceil(rect.width), hpx = Math.ceil(rect.height);
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (wpx !== dw || hpx !== dh || ratio !== ddpr) {
        dw = wpx; dh = hpx; ddpr = ratio;
        if (dctx) {
          dcanvas.width = Math.round(wpx * ddpr); dcanvas.height = Math.round(hpx * ddpr);
          layer.width = wpx; layer.height = hpx;
        }
        [mask, base].forEach(function (node) {
          node.setAttribute("width", wpx);
          node.setAttribute("height", hpx);
        });
        tiles = null;
        mosaic = undefined;
      }
      if (dctx) {
        dctx.setTransform(1, 0, 0, 1, 0, 0);
        dctx.clearRect(0, 0, dcanvas.width, dcanvas.height);
      }
      if (p <= 0) {
        media.style.removeProperty("mask-image");
        return;
      }
      if (!tiles) tiles = buildTiles(wpx, hpx);
      if (dctx && mosaic === undefined) mosaic = samplePhoto(wpx, hpx);
      const holesByLevel = [];
      if (lctx) {
        lctx.globalCompositeOperation = "source-over";
        lctx.clearRect(0, 0, wpx, hpx);
      }
      for (const tile of tiles) {
        const progress = p - tile.start;
        const kHole = level(progress / ramp);
        if (kHole) {
          holesByLevel[kHole] = (holesByLevel[kHole] || "") + tile.path;
        }
        if (mosaic) {
          const kMosaic = level((progress + settings.mosaic) / ramp);
          if (kMosaic > kHole) {
            lctx.fillStyle = mosaicPattern(lctx, kMosaic);
            lctx.fillRect(tile.x, tile.y, TILE, TILE);
          }
        }
      }
      for (let k = 1; k <= LEVELS; k++) holes[k].setAttribute("d", holesByLevel[k] || "");
      media.style.maskImage = holesByLevel.length ? `url(#${id})` : "";

      if (mosaic) {
        lctx.globalCompositeOperation = "source-in";
        lctx.imageSmoothingEnabled = false;
        lctx.drawImage(mosaic, 0, 0, mosaic.width * MCELL, mosaic.height * MCELL);
        dctx.imageSmoothingEnabled = false;
        dctx.drawImage(layer, 0, 0, dcanvas.width, dcanvas.height);
      }
    };
  }

  // Batch scroll events into one repaint for all the pictures on this page.
  const draws = Array.from(targets, mediaDissolve);
  let mediaRaf = 0;
  function queueMedia() {
    if (mediaRaf) return;
    mediaRaf = requestAnimationFrame(function () {
      mediaRaf = 0;
      draws.forEach(function (draw) { draw(); });
    });
  }
  document.body.appendChild(masks);
  window.addEventListener("scroll", queueMedia, { passive: true });
  window.addEventListener("resize", queueMedia);
  playback.reducedMotion.addEventListener?.("change", queueMedia);
  queueMedia();
}
