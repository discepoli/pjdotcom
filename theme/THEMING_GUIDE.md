# Theming guide

Edit colours and type at the top of `theme/theme.css`. Edit motion at the top of
`assets/motion.js`. Save, double-click `Local Publish.command` and refresh your preview.
The [site manual](../docs/guide/index.html#design) explains where to change each component.

## The rules the theme follows

1. Dark brown background (`#2b201c`), the banner's tan (`#d9ad87`) for the wordmark and headings.
2. One accent: marigold `#eaa221`, used for the hero panel and hovers.
3. Everything lowercase. Labels and captions are small (13px) and paired across one line.
4. Headings stay quiet: weight 500, never above 3rem, never bold.
5. The wordmark is boxed and struck through with one bar that runs a little past both ends.
6. Texture everywhere: grain, dust, and the moving geometric dither field.
7. The hero photo is toned between two browns, never shown in raw colour.
8. No rounded corners, shadows, gradients or glow. Thin 1px rules separate sections.

## The dials

| Variable | Value | What it colours |
|---|---|---|
| `--bg` | `#2b201c` | background |
| `--text` | `#ecdccb` | body text |
| `--tan` | `#d9ad87` | wordmark, page titles |
| `--muted` | `#b0957f` | labels, captions, menu |
| `--accent` | `#eaa221` | marigold: hero panel, hovers |
| `--tone-dark` / `--tone-light` | `#33231d` / `#f3cfa6` | the hero photo's shadows / highlights |
| `--frame` | `#e8d6c2` | border around the marigold panel |
| `--texture` | tan at 10% | dust specks |

Use six-digit hex values for `--tan`, `--tone-dark` and `--tone-light`.
The canvas drawings read those colours from the stylesheet. The cover photo
and its pixelated copy also share `--photo-contrast` and `--photo-brightness`.

## Both animations

`templates/base.html` loads both drawing scripts, then `assets/motion.js` starts
them. Leave that order intact. Use `rate: 1` for the original timing. `rate: 2`
doubles the background speed and halves the scroll distance needed to clear the
photo. `rate: 0` holds the background at its starting pose and leaves the photo
intact. The visitor's Reduce Motion setting has the same effect.

Both effects use an 8×8 Bayer pattern. Each dot has a fixed place in the order
so the picture reappears the same way when you scroll back up.

### Background: `field` in `assets/motion.js`

- `mode` sets the default on every page. `fill-flip` fades between the shape and
  its inverse. `fill-soft` keeps the inside bright. `fill-inverse-soft` keeps
  the outside bright. A `data-field` attribute in a trial template overrides it.
- `pace` controls the whole background. Use `0` to freeze it. `speed` controls
  only the turn and flip. `ripple` controls the strength of the waves behind it.
- `dot` sets dot size in pixels, `alpha` sets opacity and `cell` sets the spacing
  of the calculation grid. Use positive whole numbers for `dot`, `cell` and `fps`.
- `shape.x` and `shape.y` set the frequencies of the curve. Try `1` and `2`
  for a figure eight, or `5` and `4` for a knot. The original pair is `3` and `2`.
- Under `shape`, bring `base` and `low` closer for less contrast. Raise `soft`
  to soften the outline or lower `wobble` to calm the edge.

### Photo: `dissolve` in `assets/motion.js`

`enabled: false` disables the scroll effect alone. `dot` sets dot size in whole
pixels. At `rate: 1`, timings are fractions of the image's height. The first rows
finish around `first` (0.2), and the last tile clears at `gone` (0.9). `jitter`
varies the order. Keep `ramp` positive: it controls how long each tile takes to
clear. `mosaic` sets how early the photo turns into blocks of colour. Browsers
that block photo sampling still show the cutouts.

`assets/dissolve.js` targets `.cover-media` and any wrapper with `data-dissolve`.
See the [example](../docs/guide/index.html#motion) for adding it to a new image.
Videos don't animate by default.

## Grain

`assets/grain.svg`, the `opacity=".09"` value (stay between .05 and .15).
