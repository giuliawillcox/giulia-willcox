# Hero motion — integration & handover notes for Claude

**For:** Giulia Willcox's personal website (`giuliawillcox.xyz`, launching 2027)
**Source of truth:** `~/workspace/user/files/giuliawillcox-novo.html`
(637,021 bytes, SHA-256 `8bd30de5a4ada0e244033fe4753576ef03215984052cfaa7082fc61a442a916f`
— verified byte-identical before and after this work; it was never modified.
All deliverables are separate files.)

**Deliverables in `~/workspace/your_files/hero-integrated/`:**

| File | What it is |
|---|---|
| `giuliawillcox-hero-motion.html` | **Integrated preview (faithful, primary).** Verbatim copy of the original site + only the animation integration. |
| `giuliawillcox-hero-motion-own-version.html` | **Variant preview (suggestion).** The faithful preview + four small labelled improvements — see [Own version — improvements](#own-version--improvements). |
| `hero-motion/hero-motion.js` | Standalone, dependency-free component (IIFE) used by both previews. |
| `hero-motion/hero-motion.css` | The component's minimal styles. |
| `hero-motion/README.md` | This file. |
| `verification/faithful/` + `verification/own-version/` | Headless-Chromium screenshots of both previews (desktop phases, tablet, mobile, reduced-motion) + close-up crops of the Penrose / Möbius / sphere. |

---

## 1. Analysis — what the real site is (read from the source file, not assumed)

### Hero layout
- `.hero` padding `56px 0 96px`; `.hero-inner` is flex, `gap: 64px`, vertically centred.
- **Left:** `.hero-text` (`flex: 1`) — pill ("Rio de Janeiro · Tecnologia &
  Estratégia"), `h1` "Giulia Willcox." with an orange full stop, tagline
  ("Estratégia de *IA e produto digital*, da pesquisa à implementação."),
  lede, two CTAs (Agendar conversa → Calendly, LinkedIn) and meta links
  (Baixar CV, Lattes, ORCID).
- **Right:** `.hero-photo`, 400px wide, `aspect-ratio: 5/6`, `border-radius:
  18px`, a base64 portrait photograph. The photo is opaque and covers
  whatever is behind it.
- **The natural host:** `.hero-name` is `position: relative` and contains a
  static cube sketch, `.hero-cube` — `position: absolute; left: calc(100% +
  28px); bottom: -6px; width: 150px; height: 162px`, SVG `viewBox="0 0 130
  140"`. It sits in the 64px gap between the name and the photo, and its
  right edge already tucks over the photo's top-left corner in the original
  site (verified by screenshotting the original) — the living version
  inherits exactly that behaviour; nothing was moved to "fix" it.

### Typography
- Display: **Barlow Condensed 800**, uppercase, `clamp(64px, 10vw, 116px)`,
  `line-height: .86`. Body: **Inter Tight** 400–700. No text of any kind is
  rendered inside the animation itself.

### Palette (the real tokens — not the earlier standalone brief's)
```css
--bg: #F7F7F4;        --ink: #111318;      --muted: #4B5058;
--line: #E2E2DC;       --accent: #2848E0;   --accent-hover: #1D37B8;
--accent-soft: #E7ECFF; --pop: #E4572E;     --dark: #0E0F12;
--on-dark-accent: #8EA2FF;
```
The animation uses **only** these: `--accent` / `--accent-hover` for primary
outlines, `--pop` for the travelling point, `--ink` for fold/end-cap lines,
`--bg` is the canvas's (transparent) ground. The earlier standalone palette
(`#0B3DFF` / `#FF4D00` / `#F4F1E8`) is **not** used anywhere here.

### Sketch language (the house style the animation had to match)
- Thin strokes: **1.4–1.6px** cobalt (`#2848E0`).
- Dashed construction lines: `stroke-dasharray: 3 5` and `2 4`, opacity ~.7.
- Small cobalt/orange dots (`r: 2.6`).
- Draw-in: `.sketch .draw` uses `stroke-dashoffset` over 1.8s,
  `.late` fades in at 0.9s with 1.3s delay, triggered by an
  `IntersectionObserver` adding `.is-drawn`.
- The site already has three geometric cousins: the **hero-cube** (isometric
  cube), a **band-globe** wireframe sphere (dark band, `#8EA2FF`, with an
  orange satellite on a 26s `orbit-sat` rotation), a **traj-mobius** SVG whose
  orange dot travels the strip's single edge via `animateMotion` (18s), and
  a **pub-penrose** SVG (twin-edge triangle with offset inner triangle).
  The living animation is built as a fourth member of that family, reusing
  the same stroke weights, dashes, dots and the travelling-dot idea.

### Responsive behaviour (verified in the source)
- `max-width: 1100px`: `.hero-cube` is `display: none` — the hero sketch
  disappears entirely on tablet and phone.
- Tablet 740–1024px: gutter 40px, hero gap 40px, photo `min(34vw, 320px)`,
  h1 `clamp(60px, 9.5vw, 96px)`.
- Phone `max-width: 739px`: `.hero-inner` becomes a column, photo 100% wide,
  `aspect-ratio: 5/4`, `object-position: 50% 12%`; header collapses to a
  hamburger menu (`.nav` absolute, toggled by `.menu-toggle`).
- Header is sticky, 76px, with blur; sections are Sobre, Trajetória,
  Palestras, Publicações, Contato, plus a recommendations carousel
  (autoplay 8s, dots, prev/next, pause), a `<dialog>` lightbox, and a
  Formspree contact form. i18n is PT default with an EN toggle (`GW.set`,
  `data-i18n`, `GW.listeners`).

### What drove the integration decisions
1. The standalone brief assumed an empty right half for headlines. **The
   real hero already has text left + photo right**, so a full-bleed
   right-weighted animation would fight the photo. The animation therefore
   lives at the cube's scale and position instead.
2. The cube is the only hero element that is already a geometric sketch,
   so replacing it is an evolution, not an addition.
3. A second, ambient layer behind the hero (right side only) gives the hero
   a faint "breathing" construction grid without touching text or photo —
   the photo is opaque, so the layer is only visible in the gaps around it.
4. Anything that would have changed copy, nav, sections, the form, the
   carousel, the lightbox, i18n or the photo was out of scope.

---

## 2. Integration decision — dual placement, kept

**Decision: dual placement (cube host + ambient background layer).**

- **Primary — cube host:** the static `.hero-cube` SVG is replaced by a
  `<canvas id="gw-hero-cube" class="hero-cube …">` in exactly the same box
  (150×162, same absolute position). The original SVG is kept verbatim
  *inside* the `<canvas>` element as its no-JS fallback content, so with
  JavaScript off the site shows the original static cube, drawn in by the
  site's existing `.sketch` observer.
- **Secondary — ambient layer:** `<canvas id="gw-hero-bg"
  class="gw-hero-motion-bg">` as the first child of `<section class="hero">`,
  absolute, right 46% of the hero, `z-index: 0` behind `.hero-inner`
  (`z-index: 1`), `pointer-events: none`, opacity 0.55. It runs the same
  component in `mode: 'ambient'`: faint construction grid + the orange
  point on one slow orbit per loop. It never draws the Penrose / Möbius /
  sphere, so there is no second figure competing with the cube.

**Why dual was kept rather than falling back to cube-only:** the visual
check (screenshots in `verification/faithful/`) shows the ambient layer as
a faint dashed halo around the photo, visible only in the margins; it does
not touch the headline, the CTAs or the photo, and there is only one orange
point per layer, at very different scales. The cube remains the protagonist.

**What the 20-second loop is, inside the cube (in proportion):**
0–4s orange point + growing construction lines · 4–9.33s Penrose (delicate
twin-edge wireframe; inner triangle offset ~4° so it is visibly *not* a
nested triangle; over/under breaks at all three corners — gap cut, dashed
hidden segment, 1px ink end-cap) · 9.33–14.67s Möbius (tilt ≈ 0.98 rad,
strip visibly flips 180°, orange point travels the edge and returns on the
opposite side) · 14.67–20s simplified sphere (4 meridians + 3 parallels,
small orange nodes) contracting back to the opening point. Seamless: every
angle is a periodic function of loop time and the last 0.8s fades the
construction lines out, so t = 20 s is identical to t = 0 s.

---

## 3. The component — `hero-motion/hero-motion.js` + `hero-motion.css`

Dependency-free IIFE, no build step, no external libraries, no fonts, no
audio, no text. Loads with a plain script tag (also `file://`-safe).

```html
<script src="hero-motion/hero-motion.js"></script>
<script>
  const cube = GWHeroMotion.initHeroMotion('#gw-hero-cube', { mode: 'figure', duration: 20 });
  const bg   = GWHeroMotion.initHeroMotion('#gw-hero-bg',   { mode: 'ambient', duration: 20, opacity: 0.55 });
</script>
```

### Public API — `window.GWHeroMotion`
- `initHeroMotion(canvasOrSelector, options)` → instance
- Instance: `play()`, `pause()`, `setTime(seconds)`, `getTime()`,
  `getPhase()` (0 point · 1 Penrose · 2 Möbius · 3 sphere), `destroy()`,
  `.canvas`.
- `GWHeroMotion.defaults` — `{ duration: 20, palette: {…site tokens…} }`.

### Options
| Option | Default | Notes |
|---|---|---|
| `duration` | `20` | seconds per loop |
| `mode` | `'figure'` | `'figure'` = full loop; `'ambient'` = grid + orbiting point only |
| `palette` | site tokens | `{ accent, accentDeep, pop, ink, faint }` — defaults are `#2848E0`, `#1D37B8`, `#E4572E`, `#111318` |
| `scale` | `1.2` | geometry scale; 1.0 = first 15s-version size, 1.2 = refined +20% |
| `opacity` | `1` | overall canvas opacity multiplier |
| `reducedMotion` | `'static'` | `'static'` draws one still frame; `'play'` animates anyway (opt-in only) |
| `reducedMotionTime` | `0` | loop second shown as the static frame (e.g. `6.5` = Penrose) |
| `startPaused` / `autoplay` | `false` / `true` | |

### Accessibility & performance
- `prefers-reduced-motion: reduce` → a single static frame, no
  `requestAnimationFrame` loop at all (verified: `getTime()` frozen at 0).
  Default still is t = 0 (point + faint grid); see V3 for the Penrose still.
- Pauses when offscreen (`IntersectionObserver`, threshold 0.02) and when
  the tab is hidden (`visibilitychange`); resumes cleanly.
- Canvas is `role="img"` with an `aria-label` in the preview; the ambient
  layer is `aria-hidden="true"`. No text is drawn.
- DPR-aware (capped at 2), `ResizeObserver` re-fits the backing store.
  No layout shift: the host boxes are fixed by the site's CSS.

### Responsive behaviour
- Desktop (>1100px): cube 150×162 beside the name; ambient layer visible.
- Tablet 740–1100px: the site hides `.hero-cube`, so the figure is off;
  the ambient layer is still behind the hero (its visible part is the halo
  around the photo). The component itself does nothing special here — it
  follows the site's rule. (The variant changes this — see V2.)
- Phone (≤739px): both layers are `display: none` (site rule + component
  CSS); the animation does not run, saving battery. The hero is exactly
  the original stacked hero.

---

## 4. How to drop it into the real site (exact insertion points)

In `giuliawillcox-novo.html`, the faithful preview changes **only** these
four places (verified with `diff` against the original: four hunks, 39
diff lines with no context; everything else is byte-identical):

1. **Stylesheet** — before `</head>`:
   ```html
   <link rel="stylesheet" href="hero-motion/hero-motion.css">
   ```
2. **Ambient layer** — first child of the hero section, right after
   `<section class="hero" aria-label="Apresentação">`:
   ```html
   <canvas class="gw-hero-motion-bg" id="gw-hero-bg" aria-hidden="true"></canvas>
   ```
3. **Cube host** — replace the `<svg class="hero-cube sketch" …>…</svg>`
   inside `.hero-name` with:
   ```html
   <canvas id="gw-hero-cube" class="hero-cube gw-hero-motion-canvas" width="300" height="324"
           role="img" aria-label="Animação geométrica em loop: ponto laranja, triângulo de Penrose, fita de Möbius e esfera de arame">
     <!-- original <svg class="hero-cube sketch"> … </svg> verbatim, as no-JS fallback -->
   </canvas>
   ```
   Keep the `hero-cube` class: it carries the site's position, size and the
   `display: none` rule below 1100px. Keep the SVG inside the canvas so the
   no-JS fallback is the original cube.
4. **Scripts** — before `</body>`, after the site's own scripts:
   ```html
   <script src="hero-motion/hero-motion.js"></script>
   <script>
   (function () {
     if (!window.GWHeroMotion) return;
     if (document.getElementById('gw-hero-cube'))
       window.gwHeroCube = window.GWHeroMotion.initHeroMotion('#gw-hero-cube', { mode: 'figure', duration: 20 });
     if (document.getElementById('gw-hero-bg'))
       window.gwHeroBg = window.GWHeroMotion.initHeroMotion('#gw-hero-bg', { mode: 'ambient', duration: 20, opacity: 0.55 });
   })();
   </script>
   ```
   Copy the `hero-motion/` folder next to the HTML file, preserving the
   relative paths. The preview also contains `?gw-motion-t=<seconds>&
   gw-motion-pause=1` test hooks in its init script (screenshot seeking
   only) — **do not copy those into the live site**; they are not part of
   the component.

### What was deliberately NOT changed
Copy, navigation, information architecture, sections, links, Calendly /
LinkedIn / CV / Lattes / ORCID targets, carousel, lightbox, Formspree form,
PT/EN i18n (`GW.set`, `data-i18n`), the portrait photo (base64, untouched),
typography, palette, and every existing CSS rule except the two additions
in `hero-motion.css` (`.hero { position: relative }` so the ambient layer
has a positioning context, and `.hero-inner { position: relative; z-index:
1 }` so content stays above it). The component CSS deliberately sets **no**
width/height/display on `.gw-hero-motion-canvas` — an earlier draft did,
and it overrode the site's `.hero-cube` size and its `display: none` below
1100px (caught in screenshots, fixed, and documented in the CSS comment).

---

## 5. Improvement suggestions — optional, NOT applied to the faithful preview

These are suggestions for Giulia / Claude to consider. None of them is in
`giuliawillcox-hero-motion.html`. None changes the palette, typography,
cultural references (Bauhaus / Escher / Swiss sketch language), content or
information architecture. Each states what it would change, why it helps,
and that it is opt-in.

- **S1 — Tablet continuity (applied in the variant as V2).** The site hides
  `.hero-cube` below 1100px, so iPad loses the hero's only sketch. Show a
  smaller (110px) living sketch beside the name on tablets only. *Why:* the
  motion identity currently vanishes on the device class most likely to be
  used for portfolio browsing. *Opt-in:* one media-query override.
- **S2 — Larger cube host (applied in the variant as V1).** 150×162 →
  168×182 on desktop. *Why:* at 150px the Penrose/Möbius are small enough
  that the over/under breaks are hard to read; +12% makes them legible at a
  glance and the 64px gap absorbs it. *Opt-in:* one CSS rule.
- **S3 — Reduced-motion still = Penrose (applied in the variant as V3).**
  Pass `reducedMotionTime: 6.5` so reduced-motion users see the composed
  Penrose instead of the bare opening point. *Why:* the still is more
  representative of the piece, still a single static image. *Opt-in:* one
  option.
- **S4 — Ambient presence (applied in the variant as V4).** Raise the
  ambient layer opacity 0.55 → 0.7. *Why:* at 0.55 the halo is nearly
  invisible on bright screens; 0.7 keeps it faint but actually perceptible.
  *Opt-in:* one option value.
- **S5 — Reuse the component for the Trajetória Möbius.** The section's
  static `traj-mobius` SVG could host the same component in `figure` mode
  (duration 18, to match the existing 18s orange-dot rhythm) instead of
  only the travelling dot. *Why:* it would make the site's own Möbius live
  with the same language, and it reuses code already shipped. *Opt-in, needs
  Claude review:* it touches a second section and its `animateMotion` code
  would be removed.
- **S6 — A pause control for the animation (opt-in only).** The animation
  is decorative (`role="img"` / `aria-hidden`), so no control is required —
  but if Giulia wants one, the instance API already supports it
  (`gwHeroCube.pause()` / `.play()`); it would be a small button near the
  hero, styled as `.btn-outline`, wired to toggle. *Why:* gives
  motion-sensitive visitors explicit control beyond the OS setting. *Not
  recommended by default:* it adds UI chrome the site deliberately avoids.

---

## 6. Own version — improvements

**Status: suggestion, not the definitive site.** The faithful preview is the
primary deliverable; this variant (`giuliawillcox-hero-motion-own-version.html`)
applies S1–S4 only, each labelled `V1`–`V4` in the file so it can be reverted
by deleting one labelled `<style>` block and two option values. Diff vs the
faithful preview is 27 lines. Palette, typography, cultural references,
content and information architecture are unchanged.

| # | What changed vs the faithful version | Why it helps |
|---|---|---|
| **V1** | Cube host 150×162 → **168×182** on desktop (`.gw-own .hero-cube`). | The Penrose / Möbius read at a glance instead of only on close inspection; the 64px gap between name and photo absorbs the extra 18px. Verified: cube rect 168×182 at desktop, no overflow, no text/photo overlap beyond the site's pre-existing tuck. |
| **V2** | Cube stays visible on **tablets (740–1100px)** at 110×119 instead of being hidden by the site's rule; still hidden on phones. | The hero keeps its living sketch on iPad, where the faithful version goes quiet. Verified at 1024px: cube 110×119, ends 24px before the photo (x 530–640, photo at 664), no overflow. |
| **V3** | Reduced-motion static frame is the **Penrose (t = 6.5s)** via `reducedMotionTime: 6.5`, instead of the opening point. | Reduced-motion visitors see a complete, representative still rather than a bare dot. Verified: static frame pixel check (1,748 blue pixels, identical to seeking to 6.5s), `getTime()` frozen at 0. |
| **V4** | Ambient layer opacity **0.55 → 0.7**. | The halo around the photo is actually perceptible on bright screens while staying faint. Verified in screenshots; still behind text/photo. |

**Also fixed while building the variant (applies to both previews, in the
shared component):** in `ambient` mode the orange point used to follow the
*invisible* figure's path, so at some loop times it wandered off the grid
into the gap as a lone dot (spotted on the tablet screenshot). It now makes
one slow orbit of the construction grid per loop — echoing the site's own
`orbit-sat` motif. And a real bug was caught and fixed: the
`ResizeObserver`'s initial callback (and the `IntersectionObserver`
resume) could restart the `requestAnimationFrame` loop and repaint t = 0
over the reduced-motion still; `startLoop()` now respects the frozen
reduced-motion state and the observer re-renders the static frame.

---

## 7. Verification (headless Chromium, real browser)

Driver: `/opt/meta-chromium/chrome --headless=new` via CDP (WebSocket),
`file://` URLs, screenshots at loop times driven through the public API
(`setTime()` + `pause()`), plus click tests. Screenshots:
`verification/faithful/` and `verification/own-version/`.

**Both previews, final run after all fixes:**

| Check | Faithful | Own version |
|---|---|---|
| Desktop 1280×800: hero copy, pill, CTAs, photo, nav present & legible | ✓ | ✓ |
| Cube host rect | 150×162 @ (690, 239) | 168×182 @ (690, 219) |
| Tablet 1024px: cube | hidden (site rule) | visible 110×119, 24px clear of photo |
| Mobile 390×844: no horizontal overflow; cube + bg hidden | ✓ (scrollW = innerW = 390) | ✓ |
| Penrose @ t=6 reads as impossible (offset inner triangle, over/under breaks) | ✓ (close-up crop) | ✓ |
| Möbius @ t=11: pronounced twist/tilt, point on edge | ✓ (close-up crop) | ✓ |
| Sphere @ t=17: 4 meridians + 3 parallels, orange nodes | ✓ (close-up crop) | ✓ |
| Palette in frames: only `#2848E0` / `#1D37B8` / `#E4572E` / `#F7F7F4` / `#111318` | ✓ | ✓ |
| PT → EN toggle (tagline becomes English) and back | ✓ | ✓ |
| Mobile menu opens (`nav.open`, `aria-expanded=true`) | ✓ | ✓ |
| Carousel advances (dot `aria-current` moves, track translates) | ✓ | ✓ |
| Lightbox opens on talk image | ✓ | ✓ |
| Reduced motion: time frozen at 0, static frame drawn, no rAF loop | ✓ (t=0 still) | ✓ (Penrose still, V3) |
| Console / log errors | none captured | none captured |
| Original file untouched (SHA-256 `8bd30de5…a916f`, 637,021 bytes) | ✓ | ✓ |
| Diff vs original: only the 4 integration points (49 lines) | ✓ | — (variant diff vs faithful: 27 lines) |

**Known limits / honest notes:**
- Screenshots were taken in this sandbox, where Google Fonts / gtag are
  not reachable, so the webfonts fall back (Barlow Condensed → Arial
  Narrow); layout is unaffected and the live site will load the real fonts.
  The animation itself uses no fonts.
- The cube's right edge tucks over the photo's top-left corner — that is
  the original site's behaviour (verified by screenshotting the original:
  the static cube does exactly the same), not something this integration
  introduced.
- The contact form was not submitted in testing (it posts to Formspree);
  its code is byte-identical to the original, so its behaviour is
  unchanged by construction — but it was not live-tested, and this README
  does not claim otherwise.
- The component was verified in Chromium only; Safari/Firefox behaviour
  should be checked by Claude at implementation time (the code uses only
  Canvas 2D, `IntersectionObserver`, `ResizeObserver` and `matchMedia` —
  all broadly supported).

---

## 8. Claude review & integration — 2026-12-04 (component v1.0.1)

Integrated into the **current** site (`giuliawillcox-novo.html`, portrait of
29/11 — the Muse previews were built on the earlier portrait and are not
used as-is). Backup of the pre-integration site:
`backup-site-2026-12-04/`.

### Component fixes (hero-motion.js 1.0.0 → 1.0.1)
| Issue (GPT review) | Finding | Fix |
|---|---|---|
| Time continuity | After an offscreen / hidden-tab pause the loop jumped back to the last seek point (tested: hidden at 7.0 s → resumed at 6.1 s). | `stopLoop()` banks elapsed time into `offset`; `getTime()` returns `offset` while not running. Tested: resumes within one frame of where it stopped. |
| Möbius point | It ran on v = 0.75 (not the edge) for only one turn (u ∈ [0, 2π)), so it ended on the opposite side and jumped 24 px at t = 9.35 s. | Point on v = 1 for u ∈ [0, 4π): it travels the single edge, crosses to the "other side" and returns, seamless. Edge highlight now covers the whole edge. Largest step now 3.5 px / 20 ms. |

### Integration decisions (differs from §4)
- **No-JS fallback:** fallback content inside `<canvas>` is only shown by
  browsers *without canvas support* — not when JS is off. The static cube
  SVG therefore stays as a normal element; the canvas host
  (`#gw-hero-motion`) is shown and the SVG hidden only after the
  component starts (`html.gw-motion`). Tested with JS disabled: cube shows.
- **Host sizes (site CSS):** 168×182 ≥ 1200 px · 150×162 at 1101–1199 px
  (keeps ≥ 22 px clear of the photo; was 4 px at 1101) · 110×119 at
  740–1100 px · hidden ≤ 739 px (phone stays clean, by decision).
- **Ambient layer:** limited to the photo column (left edge = photo − 24 px,
  explicit px width set by the integration script). Never under text.
  Note: never give this canvas `width:auto` — a canvas sizes itself from
  its backing store, which the component keeps resizing (runaway width).
- **Accessibility:** both canvases are decorative (`aria-hidden="true"`),
  like the site's other sketches. One pause control (`window.GWMotion`)
  pauses every continuous animation — hero figure, ambient layer and the
  Trajetória Möbius dot (SVG `pauseAnimations()`) — with a button on the
  hero figure and on the Möbius (PT/EN labels, choice remembered in
  `localStorage`, hidden under `prefers-reduced-motion`). WCAG 2.2.2.
- **Removed:** the `?gw-motion-t` / `gw-motion-pause` test hooks and the
  `window.gwHeroCube` / `gwHeroBg` globals.
- Kept from the own-version: V1 (168 px), V2 (tablet), V3 (Penrose
  reduced-motion still), V4 (ambient opacity 0.7).

### Verified (Chromium, real webfonts loaded)
14 widths 744–1920 px + phone: no horizontal overflow, host clear of photo
(≥ 22 px) and of the tagline (20 px), ambient ≥ 21 px from text · no JS
errors · hidden-tab continuity · pause/resume from both buttons, persists
across reload, EN labels · reduced motion (static Penrose, no buttons) ·
no-JS (static cube) · language toggle, carousel, lightbox, form validation.
**Not verifiable here:** Safari and Firefox (no engines in this
environment) — code uses only Canvas 2D, IntersectionObserver,
ResizeObserver, matchMedia and SVG SMIL; check on real devices.

## 9. Component 1.0.2 — banner variants (2026-12-04)

Three optional settings, all off by default (versions A and B render exactly as with 1.0.1):

| Option | Meaning | Default |
|---|---|---|
| `centerX` | horizontal centre of the figure, 0..1 of the canvas width | 0.5 |
| `guides` | alpha multiplier for the construction grid and radial lines only (figures unaffected) | 1 |
| `still` | loop second shown as a permanent still frame (no animation) | — |

Also fixed: `play()` on a frozen instance now redraws the static frame instead of t = 0.

Version B2 (asymmetric banner) uses `centerX: 0.78, guides: 0.5, scale: 0.98`; banner height clamp(176px, 18vw, 240px).
On phones (≤ 739 px) it switches to `still: 6.5` (the Penrose), 132 px high, centred at 75 %, with no pause control, since nothing moves.

## 10. Version B3 — editorial opening (2026-12-04)

No component change (1.0.2). The name and the geometry share the first row of the hero: the canvas lies behind the row and the figure keeps the B2 settings (`centerX` 0.78, pushed right only if the name comes within 32 px; `guides` 0.5). Row height is clamp(168px, 16vw, 232px). The presentation (pill, tagline, intro, buttons, links) and the photo follow in the same section, top-aligned, with no divider.
Phones: the still Penrose (`still: 6.5`, `scale` 0.9, `guides` 0.4) sits in the space to the right of the name; it is hidden if that space is under 84 px. No-JS: the static cube shows beside the name.

## 11. Version B4 (2026-12-04)

B3 with one change: on desktop/tablet the figure centre sits at 52% of the content width (B3: 78%), still pushed right if the name would come within 32 px. Phones unchanged (still Penrose beside the name).
