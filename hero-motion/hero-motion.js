/**
 * hero-motion.js — Giulia Willcox hero motion component.
 *
 * A single dependency-free IIFE (no build step, no external libraries, no
 * fonts, no audio, no text inside the animation). It draws the refined
 * 20-second geometric loop — orange point → Penrose triangle → Möbius
 * strip → simplified wireframe sphere → back to the point — in the
 * site's own sketch language: thin cobalt lines, dashed construction
 * lines, small cobalt/orange dots.
 *
 * Public API (window.GWHeroMotion):
 *   initHeroMotion(canvasOrSelector, options) -> instance
 *   instance: { canvas, play(), pause(), setTime(seconds), getTime(),
 *               getPhase(), destroy() }
 *
 * Options (all optional):
 *   duration      seconds per loop. Default 20.
 *   mode          'figure' (default) — the full loop; 'ambient' — only the
 *                 faint construction grid + travelling orange point, for a
 *                 background layer that must never compete with content.
 *                 In ambient mode the point makes one slow orbit of the
 *                 grid per loop (it never follows the invisible figure's
 *                 path, so it cannot wander off into the text or photo).
 *   palette       { accent, accentDeep, pop, ink, faint }.
 *                 Defaults are the site tokens: accent #2848E0,
 *                 accentDeep #1D37B8, pop #E4572E, ink #111318.
 *   scale         geometry scale multiplier. Default 1.2 (the refined
 *                 ~20% larger scale). 1.0 is the original 15s-version size.
 *   opacity       overall canvas opacity multiplier (0..1). Default 1.
 *   reducedMotion 'static' (default) — draw one static frame and never
 *                 animate when prefers-reduced-motion is on; 'play' —
 *                 animate anyway (only use if the host explicitly opts in).
 *   reducedMotionTime
 *                 loop second shown as the static frame. Default 0 (the
 *                 opening point). A host may pass e.g. 6.5 to show the
 *                 composed Penrose instead — still a single still image.
 *   startPaused   start paused at t = 0. Default false.
 *   autoplay      start automatically when visible. Default true.
 *
 * Behaviour: pauses when offscreen (IntersectionObserver) and when the
 * tab is hidden (visibilitychange); resumes cleanly. All motion is a
 * periodic function of loop time, so the frame at t = duration is
 * identical to t = 0 and the loop is seamless.
 *
 * 1.0.1 (Claude review, 2026-12-04): time now resumes where it stopped
 *   after offscreen / hidden-tab pauses (it used to jump back to the last
 *   seek point); the Möbius point travels the strip's single edge
 *   (v = 1, u over 4π) with no jump at the wrap; the edge highlight
 *   covers the whole edge.
 *
 * 1.0.2 (2026-12-04, banner variant B2): three optional settings, all
 *   off by default so earlier hosts render exactly as before —
 *   centerX   horizontal centre of the figure, 0..1 of the canvas width
 *             (default 0.5);
 *   guides    alpha multiplier for the construction grid and radial
 *             lines only, 0..1 (default 1); the figures are unaffected;
 *   still     loop second to show as a permanent still frame (no
 *             animation at all, e.g. a static composition on phones).
 *
 * File:// safe: load with a plain <script src="hero-motion.js"></script>.
 * To use it as an ES module instead, wrap it: `export const GWHeroMotion
 * = window.GWHeroMotion;` — the API is unchanged.
 */
(function (global) {
  'use strict';

  var DEFAULT_PALETTE = {
    accent: '#2848E0',     /* site --accent */
    accentDeep: '#1D37B8', /* site --accent-hover, primary outlines */
    pop: '#E4572E',        /* site --pop, the travelling point */
    ink: '#111318',        /* site --ink, fold / end-cap lines */
    faint: '#2848E0'       /* construction lines (drawn at low alpha) */
  };

  var DUR_DEFAULT = 20;

  /* ---------- small helpers ---------- */

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(a, b, x) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function easeOut(x) { var t = clamp(x, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function hexRgb(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgba(hex, alpha) {
    var c = hexRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + clamp(alpha, 0, 1) + ')';
  }

  /* 3D rotation (Y then X) and weak-perspective projection, in the
     geometry's own coordinate space. All angles are periodic over the
     loop, which is what makes the join seamless. */
  function rot3(x, y, z, ay, ax) {
    var x1 = x * Math.cos(ay) + z * Math.sin(ay);
    var z1 = -x * Math.sin(ay) + z * Math.cos(ay);
    var y2 = y * Math.cos(ax) - z1 * Math.sin(ax);
    var z2 = y * Math.sin(ax) + z1 * Math.cos(ax);
    return [x1, y2, z2];
  }

  function initHeroMotion(canvasOrSelector, options) {
    var canvas = typeof canvasOrSelector === 'string'
      ? document.querySelector(canvasOrSelector)
      : canvasOrSelector;
    if (!canvas || !canvas.getContext) {
      throw new Error('hero-motion: canvas not found');
    }
    var ctx = canvas.getContext('2d');
    var opts = options || {};
    var duration = opts.duration || DUR_DEFAULT;
    var mode = opts.mode || 'figure';
    var palette = {};
    var k;
    for (k in DEFAULT_PALETTE) palette[k] = DEFAULT_PALETTE[k];
    if (opts.palette) for (k in opts.palette) palette[k] = opts.palette[k];
    var scale = opts.scale == null ? 1.2 : opts.scale;
    var opacity = opts.opacity == null ? 1 : opts.opacity;
    var staticTime = opts.reducedMotionTime || 0;
    /* 1.0.2 options (defaults keep 1.0.1 output identical) */
    var centerX = opts.centerX == null ? 0.5 : clamp(opts.centerX, 0, 1);
    var guides = opts.guides == null ? 1 : clamp(opts.guides, 0, 1);
    var still = opts.still == null ? null : +opts.still;
    if (still != null) staticTime = still;

    var reduceQuery = global.matchMedia
      ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var reduced = !!(reduceQuery && reduceQuery.matches);
    var reducedStatic = (reduced && opts.reducedMotion !== 'play') || still != null;
    /* frozen = reduced-motion static mode. getTime() must report the
       frozen time (0), not wall-clock time, or callers cannot tell the
       animation is stopped. */
    var frozen = reducedStatic;

    /* Geometry, in canvas CSS pixels. R is the refined scale:
       min(w,h) * 0.30 in the first version, * 0.36 after the +20%
       refinement (0.30 * 1.2), then multiplied by opts.scale. */
    var W = 0, H = 0, CX = 0, CY = 0, R = 0, dpr = 1;

    function resize() {
      var rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      dpr = Math.min(global.devicePixelRatio || 1, 2);
      W = rect.width; H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      CX = W * centerX; CY = H * 0.52;
      R = Math.min(W, H) * 0.30 * 1.2 * scale;
    }

    function proj(x, y, z, ay, ax, s) {
      var p = rot3(x, y, z, ay, ax);
      var f = 1 / (1 + p[2] * 0.00045);
      return [CX + p[0] * f * (s || 1), CY - p[1] * f * (s || 1)];
    }
    /* Primary / secondary line widths, floored at the site's sketch
       stroke (1.4–1.6px) so the drawing stays legible at small sizes. */
    function lwPrimary() { return Math.max(1.4, 2.5 * R / 222); }
    function lwSecondary() { return Math.max(0.9, 1.5 * R / 222); }

    function line(pts, stroke, width) {
      if (!pts || pts.length < 2) return;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    }
    function dashedLine(p0, p1, stroke, width, dash) {
      ctx.save();
      ctx.setLineDash(dash || [3, 5]);
      line([p0, p1], stroke, width);
      ctx.restore();
    }
    function dot(x, y, r, fill, stroke, sw) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = sw || 1; ctx.stroke(); }
    }
    function dashedCircle(r, stroke, width, dash, gap) {
      var circ = 2 * Math.PI * r, seg = dash + gap, n = Math.max(6, Math.round(circ / seg));
      for (var i = 0; i < n; i++) {
        var a0 = 2 * Math.PI * i / n, a1 = a0 + 2 * Math.PI * (dash / seg) / n;
        var pts = [];
        for (var k = 0; k <= 6; k++) {
          var a = a0 + (a1 - a0) * k / 6;
          pts.push([CX + r * Math.cos(a), CY + r * Math.sin(a)]);
        }
        line(pts, stroke, width);
      }
    }

    /* ---------- construction grid (persistent, faint, identical every frame) ---------- */
    function drawGrid() {
      var i, a;
      dashedCircle(R * 1.18, rgba(palette.faint, 0.30 * guides), 1, 10, 8);
      dashedCircle(R * 0.62, rgba(palette.faint, 0.20 * guides), 1, 8, 8);
      dashedLine([CX - R * 1.18, CY], [CX + R * 1.18, CY], rgba(palette.ink, 0.28 * guides), 1, [3, 7]);
      dashedLine([CX, CY - R * 1.18], [CX, CY + R * 1.18], rgba(palette.ink, 0.28 * guides), 1, [3, 7]);
      for (i = 0; i < 12; i++) {
        a = Math.PI * i / 6;
        line([[CX + (R * 1.18 - 5) * Math.cos(a), CY + (R * 1.18 - 5) * Math.sin(a)],
              [CX + (R * 1.18 + 5) * Math.cos(a), CY + (R * 1.18 + 5) * Math.sin(a)]],
             rgba(palette.ink, 0.35 * guides), 1);
      }
      var corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      for (i = 0; i < 4; i++) {
        var px = CX + corners[i][0] * R * 1.18, py = CY + corners[i][1] * R * 1.18;
        line([[px - 5, py], [px + 5, py]], rgba(palette.ink, 0.30 * guides), 1);
        line([[px, py - 5], [px, py + 5]], rgba(palette.ink, 0.30 * guides), 1);
      }
    }

    /* Radial construction lines: grow 0–4s, persist faintly, fade out
       in the last 0.8s so t = duration matches t = 0 exactly. */
    function drawConstruction(t) {
      var grow = t < 4 ? easeOut(t / 4) : 1;
      grow *= 1 - smooth(duration - 0.8, duration, t);
      if (grow <= 0.01) return;
      var alpha = (t < 4 ? 0.55 * grow : 0.22 * grow) * guides;
      var L = R * 1.22 * grow, k, a;
      for (k = 0; k < 8; k++) {
        a = (k * 45 + 15) * Math.PI / 180;
        line([[CX, CY], [CX + L * Math.cos(a), CY + L * Math.sin(a)]],
             rgba(palette.accent, alpha), 1);
      }
      line([[CX - R * 1.35 * grow, CY], [CX + R * 1.35 * grow, CY]],
           rgba(palette.accent, alpha), 1);
      line([[CX, CY - R * 1.15 * grow], [CX, CY + R * 1.15 * grow]],
           rgba(palette.accent, alpha), 1);
    }

    /* ---------- Penrose triangle ---------- */
    function penroseTr(pt, t) {
      var rot = 0.05 * Math.sin(2 * Math.PI * t / duration);
      var cr = Math.cos(rot), sr = Math.sin(rot);
      var y = pt[1] * (1 + 0.02 * Math.sin(2 * Math.PI * t / duration));
      return [CX + pt[0] * cr - y * sr, CY + pt[0] * sr + y * cr];
    }
    function penrosePolys(t) {
      var outer = [penroseTr([0, -R * 0.92], t), penroseTr([0.80 * R, 0.48 * R], t),
                   penroseTr([-0.80 * R, 0.48 * R], t)];
      outer.push(outer[0]);
      /* Inner triangle: rotated ~4° about its centroid and offset, so it
         is visibly NOT a concentric nested triangle — the impossibility. */
      var cx0 = 0, cy0 = -0.10 * R, th = 0.07, inner = [];
      [[0, -R * 0.42], [0.38 * R, 0.24 * R], [-0.38 * R, 0.24 * R]].forEach(function (p) {
        var rx = p[0] - cx0, ry = p[1] - cy0;
        inner.push(penroseTr([
          rx * Math.cos(th) - ry * Math.sin(th) + cx0 + 0.13 * R,
          rx * Math.sin(th) + ry * Math.cos(th) + cy0 - 0.04 * R
        ], t));
      });
      inner.push(inner[0]);
      return { outer: outer, inner: inner };
    }
    function edgePoint(poly, side, f) {
      var p0 = poly[side], p1 = poly[side + 1];
      return [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f];
    }
    function drawPenrose(t, w) {
      if (w < 0.02) return;
      var P = penrosePolys(t), outer = P.outer, inner = P.inner;
      var i, side, f, po, pi;
      line(outer, rgba(palette.accentDeep, w), lwPrimary());
      line(inner, rgba(palette.accentDeep, w * 0.9), lwSecondary());
      /* Over/under breaks: cut a gap in one edge (destination-out, so
         the canvas stays transparent), show a dashed hidden segment
         inside the gap, and join outer to inner with a 1px ink
         end-cap — the bar going under the next bar. */
      var cuts = [[outer, 0, 0.18], [inner, 1, 0.82], [outer, 2, 0.82]];
      for (i = 0; i < cuts.length; i++) {
        var poly = cuts[i][0]; side = cuts[i][1]; f = cuts[i][2];
        var p0 = poly[side], p1 = poly[side + 1];
        var dx = p1[0] - p0[0], dy = p1[1] - p0[1];
        var L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
        var c = edgePoint(poly, side, f), gap = Math.max(14, R * 0.14);
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = Math.max(4, lwPrimary() * 2.4);
        ctx.beginPath();
        ctx.moveTo(c[0] - ux * gap / 2, c[1] - uy * gap / 2);
        ctx.lineTo(c[0] + ux * gap / 2, c[1] + uy * gap / 2);
        ctx.stroke();
        ctx.restore();
        for (var k = 0; k < 3; k++) {
          var f0 = -0.42 + k * 0.30, f1 = f0 + 0.16;
          dashedLine([c[0] + ux * gap * f0, c[1] + uy * gap * f0],
                     [c[0] + ux * gap * f1, c[1] + uy * gap * f1],
                     rgba(palette.accent, w * 0.5), 1, [2, 3]);
        }
      }
      for (i = 0; i < cuts.length; i++) {
        side = cuts[i][1]; f = cuts[i][2];
        po = edgePoint(outer, side, f); pi = edgePoint(inner, side, f);
        line([po, pi], rgba(palette.ink, w * 0.85), 1);
      }
      /* Escher fold ticks at the vertices, in the pop orange. */
      for (i = 0; i < 3; i++) {
        var v = outer[i];
        line([[v[0] - 7, v[1] + 3], [v[0] + 7, v[1] - 3]],
             rgba(palette.pop, w * 0.6), 1);
      }
    }

    /* ---------- Möbius strip ---------- */
    function mobiusAngles(t) {
      return [0.50 * Math.sin(2 * Math.PI * t / duration),
              0.98 + 0.12 * Math.sin(2 * Math.PI * t / duration + 0.9)];
    }
    function mobiusPoint(u, v, ay, ax) {
      var Rm = 0.80 * R, hw = 0.28 * R;
      var x = (Rm + v * hw * Math.cos(u / 2)) * Math.cos(u);
      var y = (Rm + v * hw * Math.cos(u / 2)) * Math.sin(u);
      var z = v * hw * Math.sin(u / 2);
      return proj(x, y, z, ay, ax);
    }
    function drawMobius(t, w) {
      if (w < 0.02) return;
      var ang = mobiusAngles(t), ay = ang[0], ax = ang[1], k, i, u, pts;
      for (k = 0; k < 36; k++) {
        u = 2 * Math.PI * k / 36; pts = [];
        [-1, -0.5, 0, 0.5, 1].forEach(function (v) { pts.push(mobiusPoint(u, v, ay, ax)); });
        line(pts, rgba(palette.accent, w * 0.38), 1);
      }
      [-0.75, -0.375, 0, 0.375, 0.75].forEach(function (v) {
        pts = [];
        for (i = 0; i <= 140; i++) pts.push(mobiusPoint(2 * Math.PI * i / 140, v, ay, ax));
        line(pts, rgba(palette.accentDeep, w * 0.65), lwSecondary());
      });
      [-1, 1].forEach(function (v) {
        pts = [];
        for (i = 0; i <= 140; i++) pts.push(mobiusPoint(2 * Math.PI * i / 140, v, ay, ax));
        line(pts, rgba(palette.accentDeep, w), lwPrimary());
      });
      /* Highlight the whole single edge (u ∈ [0, 4π] on v = 1), the path
         the orange point travels. */
      pts = [];
      for (i = 0; i <= 280; i++) pts.push(mobiusPoint(4 * Math.PI * i / 280, 1, ay, ax));
      line(pts, rgba(palette.pop, w * 0.55), lwSecondary());
      /* Twist cross-section at u = π, where the strip flips 180°. */
      pts = [];
      [-1, -0.5, 0, 0.5, 1].forEach(function (v) { pts.push(mobiusPoint(Math.PI, v, ay, ax)); });
      line(pts, rgba(palette.pop, w * 0.9), Math.max(1.2, lwSecondary()));
    }

    /* ---------- simplified sphere: 4 meridians + 3 parallels ---------- */
    function sphereScale(t) {
      return Math.max(0, smooth(13.9, 15.0, t) * (1 - smooth(19.0, 20.0, t)));
    }
    function drawSphere(t, w) {
      if (w < 0.02) return;
      var Rs = 0.91 * R * sphereScale(t);
      if (Rs < 2) return;
      var ay = 0.28 * Math.sin(2 * Math.PI * t / duration);
      var ax = 0.38 + 0.08 * Math.sin(2 * Math.PI * t / duration + 0.9);
      var k, i, pts, th, lat, rp, y0, an;
      for (k = 0; k < 4; k++) {
        var phi = k * Math.PI / 4; pts = [];
        for (i = 0; i <= 120; i++) {
          th = 2 * Math.PI * i / 120;
          pts.push(proj(Rs * Math.sin(th) * Math.cos(phi), Rs * Math.cos(th),
                        Rs * Math.sin(th) * Math.sin(phi), ay, ax));
        }
        line(pts, rgba(palette.accentDeep, w * 0.9), lwSecondary());
      }
      [-40, 0, 40].forEach(function (latDeg) {
        lat = latDeg * Math.PI / 180; rp = Rs * Math.cos(lat); y0 = Rs * Math.sin(lat); pts = [];
        for (i = 0; i <= 120; i++) {
          an = 2 * Math.PI * i / 120;
          pts.push(proj(rp * Math.cos(an), y0, rp * Math.sin(an), ay, ax));
        }
        line(pts, rgba(palette.accentDeep, w * 0.9), latDeg === 0 ? lwPrimary() : lwSecondary());
      });
      [-40, 0, 40].forEach(function (latDeg) {
        lat = latDeg * Math.PI / 180;
        [0, 90].forEach(function (phiDeg) {
          var phi = phiDeg * Math.PI / 180;
          var p = proj(Rs * Math.cos(lat) * Math.cos(phi), Rs * Math.sin(lat),
                       Rs * Math.cos(lat) * Math.sin(phi), ay, ax);
          dot(p[0], p[1], Math.max(1.6, R * 0.012), rgba(palette.pop, w * 0.9));
        });
      });
    }

    /* ---------- the travelling orange point ---------- */
    function pointAt(t, wp, wm, ws, wc) {
      var P = penrosePolys(t), verts = P.outer.slice(0, 3);
      var s = (((t - 4) / 5.33) % 1 + 1) % 1;
      var seg = Math.floor(s * 3) % 3, f = s * 3 - Math.floor(s * 3);
      var p0 = verts[seg], p1 = verts[(seg + 1) % 3];
      var Pp = [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f];
      var ang = mobiusAngles(t);
      /* The strip has ONE edge: v = ±1 are the same curve, joined after a
         full turn (point(u + 2π, v) = point(u, −v)). Travelling it means
         staying on v = 1 for u ∈ [0, 4π): the point goes round twice,
         passes to the "other side" and returns to where it started, so
         the wrap at the phase boundary is seamless (no jump). */
      var u = 4 * Math.PI * ((((t - 9.33) / 5.33) % 1 + 1) % 1);
      var Pm = mobiusPoint(u, 1, ang[0], ang[1]);
      var Rs = 0.91 * R * sphereScale(t);
      var ay2 = 0.28 * Math.sin(2 * Math.PI * t / duration);
      var ax2 = 0.38 + 0.08 * Math.sin(2 * Math.PI * t / duration + 0.9);
      var an = 2 * Math.PI * ((((t - 14.67) / 5.33) % 1 + 1) % 1);
      var Ps = proj(Rs * Math.cos(an), Rs * 0.18 * Math.sin(an), Rs * Math.sin(an), ay2, ax2);
      var tot = wc + wp + wm + ws || 1;
      var px = (wc * CX + wp * Pp[0] + wm * Pm[0] + ws * Ps[0]) / tot;
      var py = (wc * CY + wp * Pp[1] + wm * Pm[1] + ws * Ps[1]) / tot;
      var end = smooth(duration - 0.6, duration, t);
      return [px * (1 - end) + CX * end, py * (1 - end) + CY * end];
    }

    function phaseAt(t) {
      if (t < 4) return 0;
      if (t < 9.33) return 1;
      if (t < 14.67) return 2;
      return 3;
    }

    function render(t) {
      if (!W) resize();
      if (!W) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.globalAlpha = opacity;
      var wp = smooth(3.4, 4.4, t) * (1 - smooth(8.7, 9.7, t));
      var wm = smooth(8.7, 9.7, t) * (1 - smooth(13.9, 14.9, t));
      var ws = smooth(13.9, 14.9, t) * (1 - smooth(19.0, 20.0, t));
      var wc = clamp(1 - wp - wm - ws, 0, 1);
      drawGrid();
      drawConstruction(t);
      if (mode === 'figure') {
        drawPenrose(t, wp);
        drawMobius(t, wm);
        drawSphere(t, ws);
      }
      /* In ambient mode the figure is not drawn, so the point must not
         follow the figure's (invisible) path — it would wander off the
         grid into the text/photo gap as a lone dot. Instead it makes one
         slow orbit of the construction grid per loop, echoing the site's
         own orbit-sat motif (26s orbit on the band globe). */
      var pt;
      if (mode === 'ambient') {
        var oa = 2 * Math.PI * t / duration;
        pt = [CX + R * 0.32 * Math.cos(oa), CY + R * 0.32 * Math.sin(oa)];
      } else {
        pt = pointAt(t, wp, wm, ws, wc);
      }
      var r = Math.max(2.6, R * 0.04) + 0.6 * Math.sin(2 * Math.PI * t / duration - Math.PI / 2);
      dot(pt[0], pt[1], r + 6, null, rgba(palette.accent, 0.35), 1);
      dot(pt[0], pt[1], r, palette.pop, palette.ink, 1);
      ctx.restore();
    }

    /* ---------- playback ---------- */
    var raf = 0, running = false, visible = true, startStamp = 0, offset = 0;
    var paused = !!opts.startPaused;
    var ro = null, io = null;

    function now() { return (performance.now() - startStamp) / 1000; }
    /* Loop time. While the rAF loop is not running (paused, offscreen,
       tab hidden, reduced motion) time stands still at `offset`;
       stopLoop() banks the elapsed time into `offset`, so every resume
       continues exactly where the animation stopped. */
    function getTime() {
      if (frozen || paused || !running) return offset;
      return (offset + now()) % duration;
    }

    function frame() {
      raf = 0;
      if (!running) return;
      render(getTime());
      raf = requestAnimationFrame(frame);
    }
    function startLoop() {
      if (running || paused || frozen || !visible || document.hidden) return;
      running = true;
      startStamp = performance.now();
      raf = requestAnimationFrame(frame);
    }
    function stopLoop() {
      if (running) offset = (offset + now()) % duration;
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function sync() {
      if (paused || !visible || document.hidden) { stopLoop(); return; }
      startLoop();
    }

    function onVisibility() { sync(); }
    document.addEventListener('visibilitychange', onVisibility);

    if ('IntersectionObserver' in global) {
      io = new IntersectionObserver(function (entries) {
        visible = entries[0] ? entries[0].isIntersecting : true;
        sync();
      }, { threshold: 0.02 });
      io.observe(canvas);
    }
    if ('ResizeObserver' in global) {
      ro = new ResizeObserver(function () {
        resize();
        /* The observer fires once on observe(); under reduced motion that
           must re-render the static frame, not t=0. */
        render(frozen ? staticTime : getTime());
      });
      ro.observe(canvas);
    }
    if (reduceQuery && reduceQuery.addEventListener) {
      reduceQuery.addEventListener('change', function (e) {
        reduced = e.matches;
        frozen = (reduced && opts.reducedMotion !== 'play') || still != null;
        if (frozen) { stopLoop(); render(staticTime); }
        else sync();
      });
    }

    resize();
    if (reducedStatic) {
      render(staticTime); /* static frame (default t=0: point + faint construction lines) */
    } else if (!paused && opts.autoplay !== false) {
      startLoop();
    } else {
      render(0);
    }

    var instance = {
      canvas: canvas,
      play: function () {
        if (frozen) { render(staticTime); return; }
        paused = false; offset = getTime() % duration;
        startStamp = performance.now(); sync();
      },
      pause: function () {
        paused = true; stopLoop(); /* stopLoop banks the elapsed time */
        render(frozen ? staticTime : offset);
      },
      setTime: function (seconds) {
        offset = ((seconds % duration) + duration) % duration;
        startStamp = performance.now();
        render(offset);
      },
      getTime: getTime,
      getPhase: function () { return phaseAt(getTime()); },
      destroy: function () {
        stopLoop();
        document.removeEventListener('visibilitychange', onVisibility);
        if (io) io.disconnect();
        if (ro) ro.disconnect();
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
    return instance;
  }

  global.GWHeroMotion = {
    initHeroMotion: initHeroMotion,
    version: '1.0.2',
    defaults: { duration: DUR_DEFAULT, palette: DEFAULT_PALETTE }
  };
})(typeof window !== 'undefined' ? window : this);
