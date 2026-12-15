// Edit here, then run Local Publish.command. These settings apply to every page.
// A rate of 0 holds the background still and leaves photos intact.
const motion = {
  rate: 1,  // 0.5 = half speed, 1 = original, 2 = double (including scroll progress)

  field: {
    mode: "fill-flip", // or "fill-soft" (no flip), "fill-inverse-soft" (outside)
    fps: 24,
    pace: 0.5,        // animation seconds per real second
    start: 8,         // initial pose, also used for reduced motion
    speed: 0.12,      // turn and flip speed
    ripple: 0.18,     // 0 removes the waves behind the figure
    dot: 3,           // size of each dot in pixels
    alpha: 0.15,      // dot opacity, from 0 to 1
    cell: 14,         // spacing of the grid used to calculate the shape
    shape: {
      x: 3, y: 2,     // try 1 and 2 for a figure eight
      base: 0.42, low: 0.2, // brightness inside and outside the shape
      swell: 0.08,   // brightness variation inside
      soft: 1.6,     // edge softness
      wobble: 1.1,   // movement along the edge
    },
  },

  // Timings are fractions of the picture's height scrolled past the top.
  dissolve: {
    enabled: true,
    dot: 4,
    first: 0.2,  // when the top rows finish, before jitter
    gone: 0.9,   // when the last tiles disappear
    jitter: 0.15, // how much neighbouring tiles differ
    ramp: 0.2,   // how long each tile takes to clear
    mosaic: 0.12, // how far the pixelated colour leads the holes
  },
};

// Both effects use this same 8 x 8 Bayer pattern. Low numbers change first.
const ranks = [
   0, 32,  8, 40,  2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44,  4, 36, 14, 46,  6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
   3, 35, 11, 43,  1, 33,  9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47,  7, 39, 13, 45,  5, 37,
  63, 31, 55, 23, 61, 29, 53, 21,
];

// Canvas needs separate red, green and blue values. Read the CSS colours once,
// so changing the theme also changes the dots and the pixelated photo.
const theme = getComputedStyle(document.documentElement);
function themeRGB(name) {
  const hex = theme.getPropertyValue(name).trim();
  return [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));
}

// Both drawings read the current preference, including changes while a page is open.
const playback = {
  ranks,
  reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)"),
  get rate() {
    return this.reducedMotion.matches ? 0 : motion.rate;
  },
};

startField({ ...motion.field, color: themeRGB("--tan") }, playback);
if (motion.dissolve.enabled && motion.rate > 0) {
  startDissolve({
    ...motion.dissolve,
    light: themeRGB("--tone-light"),
    dark: themeRGB("--tone-dark"),
    contrast: Number(theme.getPropertyValue("--photo-contrast")),
    brightness: Number(theme.getPropertyValue("--photo-brightness")),
  }, playback);
}
