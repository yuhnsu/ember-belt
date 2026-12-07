// All drawing, in one place: space, the ship, the HUD and the screens.
// The camera follows the ship; the HUD is drawn in view space so it stays
// put. Nothing here loads anything: every shape is drawn from code.
//
// Art direction (dealt, not chosen): "Ember survey" — a dying ember-orange
// star, Solace, against cold deep space; warm ember (star, flame, gold)
// against cold cyan (instruments, scan); the hull is cold white. Colours
// live in PALETTE (config.js, the one token table); planet shading is
// derived from each site's own colour with shade(), never a new literal.
import { FONT, FONT_MONO, PALETTE, RESOURCE_NAMES, VIEW, WORLD } from './config.js';
import { formatTime } from './scan.js';

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

// Lighten (f > 0, toward white) or darken (f < 0) a #rrggbb colour.
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (f < 0) {
    r *= 1 + f;
    g *= 1 + f;
    b *= 1 + f;
  } else {
    r += (255 - r) * f;
    g += (255 - g) * f;
    b += (255 - b) * f;
  }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

// Deterministic pseudo-random from a pair of numbers, for craters and
// cracks that must look the same every frame without touching the rng.
function hash2(x, y) {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function camera(state) {
  // In play the ship is centred. On the title, over and complete screens
  // the ship sits bottom-right, clear of the centred text.
  const cx = state.screen === 'play' ? VIEW.width / 2 : 1100;
  const cy = state.screen === 'play' ? VIEW.height / 2 : 650;
  const x = clamp(state.ship.x - cx, 0, WORLD.width - VIEW.width);
  const y = clamp(state.ship.y - cy, 0, WORLD.height - VIEW.height);
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(255,255,255,0.12)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
  ctx.fill();
}

// Layered parallax starfield: far stars drift slowly, near stars move with
// the world. A few bright near stars get a cross sparkle.
function drawStars(ctx, state, cam, t) {
  for (const s of state.world.stars) {
    const sx = s.x - cam.x * s.layer;
    const sy = s.y - cam.y * s.layer;
    if (sx < -6 || sx > VIEW.width + 6 || sy < -6 || sy > VIEW.height + 6) continue;
    const a = (0.45 + 0.45 * Math.sin(t / 700 + s.tw)) * (0.6 + 0.4 * s.layer);
    ctx.globalAlpha = a;
    ctx.fillStyle = s.warm ? '#ffd9a0' : '#dfe9ff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r * (s.layer === 1 ? 1.25 : 1), 0, Math.PI * 2);
    ctx.fill();
    if (s.layer === 1 && s.r > 1.6) {
      ctx.globalAlpha = a * 0.5;
      ctx.strokeStyle = '#dfe9ff';
      ctx.lineWidth = 1;
      const l = s.r * 4;
      ctx.beginPath();
      ctx.moveTo(sx - l, sy);
      ctx.lineTo(sx + l, sy);
      ctx.moveTo(sx, sy - l);
      ctx.lineTo(sx, sy + l);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawNebula(ctx, state, cam) {
  state.world.nebula.forEach((n, i) => {
    const nx = n.x - cam.x * 0.7;
    const ny = n.y - cam.y * 0.7;
    if (nx < -n.r || nx > VIEW.width + n.r || ny < -n.r || ny > VIEW.height + n.r) return;
    // Every fourth cloud is ember-warm, every fourth teal; the rest keep
    // their own hue. Two stacked gradients give the cloud a core. Drawn
    // larger than its data radius so the clouds actually cover the frame.
    const hue = i % 4 === 0 ? 28 : i % 4 === 1 ? 175 : n.hue;
    const rr = n.r * 1.35;
    const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, rr);
    g.addColorStop(0, `hsla(${hue}, 70%, 55%, ${n.a * 2.4})`);
    g.addColorStop(0.55, `hsla(${hue}, 70%, 50%, ${n.a * 1.4})`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(nx, ny, rr, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawStar(ctx, state, cam, t) {
  const s = state.world.star;
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  const pulse = 1 + 0.02 * Math.sin(t / 900);
  // Corona rays, slowly turning.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t / 24000);
  ctx.fillStyle = 'rgba(255, 179, 71, 0.10)';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s.r * 2.6, -s.r * 0.06);
    ctx.lineTo(s.r * 2.6, s.r * 0.06);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const g = ctx.createRadialGradient(x, y, 0, x, y, s.r * 2.4 * pulse);
  g.addColorStop(0, 'rgba(255, 233, 176, 0.9)');
  g.addColorStop(0.25, 'rgba(255, 179, 71, 0.45)');
  g.addColorStop(1, 'rgba(255, 179, 71, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, s.r * 2.4 * pulse, 0, Math.PI * 2);
  ctx.fill();
  // Granulation: darker blotches on the disc.
  ctx.fillStyle = PALETTE.star;
  ctx.beginPath();
  ctx.arc(x, y, s.r * 0.8 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(230, 140, 40, 0.5)';
  for (let i = 0; i < 5; i++) {
    const a = hash2(i, 7) * Math.PI * 2;
    const d = hash2(i, 13) * s.r * 0.45;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, s.r * (0.1 + hash2(i, 3) * 0.12), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.starCore;
  ctx.beginPath();
  ctx.arc(x, y, s.r * 0.62 * pulse, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, x, y + s.r + 22, 'Solace', '#ffb347');
}

function label(ctx, x, y, text, color) {
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color || PALETTE.text;
  ctx.fillText(text, x, y);
}

// Night side: a terminator shadow away from the star, clipped to the disc.
function terminator(ctx, state, x, y, r) {
  const st = state.world.star;
  let nx = x - st.x;
  let ny = y - st.y;
  const d = Math.hypot(nx, ny) || 1;
  nx /= d;
  ny /= d;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  const g = ctx.createLinearGradient(x - nx * r, y - ny * r, x + nx * r, y + ny * r);
  g.addColorStop(0, 'rgba(2,4,10,0)');
  g.addColorStop(0.55, 'rgba(2,4,10,0.18)');
  g.addColorStop(1, 'rgba(2,4,10,0.6)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// Thin lit rim on the star-facing side of a disc.
function rimLight(ctx, state, x, y, r, color) {
  const st = state.world.star;
  let nx = st.x - x;
  let ny = st.y - y;
  const d = Math.hypot(nx, ny) || 1;
  nx /= d;
  ny /= d;
  const a0 = Math.atan2(ny, nx);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, r - 1, a0 - 1.1, a0 + 1.1);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawSite(ctx, state, cam, site, t) {
  const x = site.x - cam.x;
  const y = site.y - cam.y;
  if (x < -260 || x > VIEW.width + 260 || y < -260 || y > VIEW.height + 260) return;
  if (site.body === 'gas') {
    // Banded gas giant: horizontal bands clipped to the disc, a storm
    // oval, and two rings with a bright inner edge.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, site.radius, 0, Math.PI * 2);
    ctx.clip();
    const base = ctx.createRadialGradient(x - site.radius * 0.3, y - site.radius * 0.3, 4, x, y, site.radius);
    base.addColorStop(0, shade(site.color, 0.45));
    base.addColorStop(0.6, site.color);
    base.addColorStop(1, shade(site.color, -0.45));
    ctx.fillStyle = base;
    ctx.fillRect(x - site.radius, y - site.radius, site.radius * 2, site.radius * 2);
    const bands = [
      [-0.62, 0.16, 0.35],
      [-0.3, 0.12, -0.25],
      [0.02, 0.18, 0.3],
      [0.34, 0.13, -0.3],
      [0.62, 0.15, 0.22],
    ];
    for (const [dy, h, sh] of bands) {
      ctx.fillStyle = shade(site.color, sh);
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      const by = y + dy * site.radius;
      const bh = h * site.radius;
      ctx.moveTo(x - site.radius, by - bh / 2);
      for (let px = -site.radius; px <= site.radius; px += 12) {
        ctx.lineTo(x + px, by - bh / 2 + Math.sin(px / 34 + dy * 9) * 3);
      }
      for (let px = site.radius; px >= -site.radius; px -= 12) {
        ctx.lineTo(x + px, by + bh / 2 + Math.sin(px / 34 + dy * 9) * 3);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Storm oval.
    ctx.fillStyle = shade(site.color, -0.35);
    ctx.beginPath();
    ctx.ellipse(x + site.radius * 0.3, y + site.radius * 0.32, site.radius * 0.22, site.radius * 0.11, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shade(site.color, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x + site.radius * 0.3, y + site.radius * 0.32, site.radius * 0.22, site.radius * 0.11, 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    terminator(ctx, state, x, y, site.radius);
    ctx.strokeStyle = 'rgba(244, 207, 125, 0.6)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y, site.radius * 1.5, site.radius * 0.32, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 207, 125, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, site.radius * 1.78, site.radius * 0.44, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else if (site.body === 'belt') {
    // A dead world, broken: a dashed orbit ring, dozens of shards of
    // different sizes and shapes, and a few glowing crystal glints.
    ctx.strokeStyle = 'rgba(184, 167, 230, 0.4)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.arc(x, y, site.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 42; i++) {
      const a = i * 2.399 + 0.3;
      const rr = site.radius * (0.55 + 0.45 * hash2(i, 11));
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      const sz = 2 + hash2(i, 23) * 7;
      const rot = hash2(i, 31) * Math.PI;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.beginPath();
      const n = 5 + Math.floor(hash2(i, 7) * 3);
      for (let v = 0; v < n; v++) {
        const va = (v / n) * Math.PI * 2;
        const vr = sz * (0.7 + hash2(i, v + 3) * 0.5);
        if (v === 0) ctx.moveTo(Math.cos(va) * vr, Math.sin(va) * vr);
        else ctx.lineTo(Math.cos(va) * vr, Math.sin(va) * vr);
      }
      ctx.closePath();
      ctx.fillStyle = i % 3 === 0 ? '#b8a7e6' : '#6d637f';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    // Crystal glints.
    for (let i = 0; i < 6; i++) {
      const a = hash2(i, 41) * Math.PI * 2;
      const rr = site.radius * (0.6 + hash2(i, 53) * 0.35);
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      const tw = 0.5 + 0.5 * Math.sin(t / 400 + i * 1.7);
      ctx.globalAlpha = 0.35 + 0.55 * tw;
      ctx.fillStyle = '#9ff5ff';
      ctx.beginPath();
      ctx.moveTo(px, py - 5);
      ctx.lineTo(px + 3, py);
      ctx.lineTo(px, py + 5);
      ctx.lineTo(px - 3, py);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (site.body === 'wreck') {
    // Derelict in two broken sections, exposed ribs, a blinking beacon,
    // debris drifting around it.
    const blink = 0.5 + 0.5 * Math.sin(t / 300);
    const g = ctx.createRadialGradient(x, y, 0, x, y, 90);
    g.addColorStop(0, 'rgba(255, 120, 90, 0.10)');
    g.addColorStop(1, 'rgba(255, 120, 90, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.5);
    ctx.fillStyle = '#6d7f93';
    roundRect(ctx, -46, -10, 74, 20, 7);
    ctx.fill();
    ctx.fillStyle = '#8fa3b8';
    roundRect(ctx, -16, -18, 30, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#4a5a6d';
    roundRect(ctx, 34, -7, 26, 14, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 28, 40, 0.8)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-34 + i * 20, -10);
      ctx.lineTo(-34 + i * 20, 10);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 120, 90, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(28, -4);
    ctx.lineTo(40, 8);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = `rgba(255, 90, 70, ${0.35 + 0.6 * blink})`;
    ctx.beginPath();
    ctx.arc(x - 30, y - 26, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d6f83';
    for (let i = 0; i < 7; i++) {
      const a = hash2(i, 61) * Math.PI * 2;
      const d = 52 + hash2(i, 67) * 34;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5 + hash2(i, 71) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.body === 'anomaly') {
    // A signal that answers back: three spiral arms turning slowly
    // around a pulsing core.
    const pulse = 1 + 0.12 * Math.sin(t / 320);
    const g = ctx.createRadialGradient(x, y, 0, x, y, site.radius * 1.8 * pulse);
    g.addColorStop(0, 'rgba(232, 111, 176, 0.5)');
    g.addColorStop(1, 'rgba(232, 111, 176, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, site.radius * 1.8 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 111, 176, 0.75)';
    ctx.lineWidth = 2.5;
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (let k = 0; k <= 24; k++) {
        const f = k / 24;
        const a = (arm / 3) * Math.PI * 2 + f * 2.6 + t / 2400;
        const r = site.radius * 0.25 + f * site.radius * 1.05;
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = '#e86fb0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, site.radius * 0.55 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd7ec';
    ctx.beginPath();
    ctx.arc(x, y, site.radius * 0.14 * pulse, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Rocky or icy world: lit disc with surface detail, then the
    // terminator shadow and a lit rim on the star side.
    const g = ctx.createRadialGradient(x - site.radius * 0.3, y - site.radius * 0.3, 4, x, y, site.radius);
    g.addColorStop(0, shade(site.color, 0.5));
    g.addColorStop(0.45, site.color);
    g.addColorStop(1, shade(site.color, -0.5));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, site.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, site.radius, 0, Math.PI * 2);
    ctx.clip();
    if (site.body === 'rock') {
      // Strata bands.
      const bands = [
        [-0.55, 0.1, -0.28],
        [-0.2, 0.13, 0.18],
        [0.18, 0.11, -0.22],
        [0.52, 0.1, 0.14],
      ];
      for (const [dy, h, sh] of bands) {
        ctx.fillStyle = shade(site.color, sh);
        ctx.globalAlpha = 0.5;
        ctx.fillRect(x - site.radius, y + dy * site.radius - (h * site.radius) / 2, site.radius * 2, h * site.radius);
      }
      ctx.globalAlpha = 1;
      // Craters with a lit rim on the star side.
      for (let i = 0; i < 5; i++) {
        const cx = x + (hash2(i, 83) - 0.5) * site.radius * 1.3;
        const cy = y + (hash2(i, 89) - 0.5) * site.radius * 1.3;
        const cr = site.radius * (0.08 + hash2(i, 97) * 0.09);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, cr, Math.PI * 0.9, Math.PI * 1.7);
        ctx.stroke();
      }
    } else {
      // Ice world: crack lines and glints.
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        const a0 = hash2(i, 101) * Math.PI * 2;
        const r0 = site.radius * (0.15 + hash2(i, 103) * 0.3);
        ctx.beginPath();
        let px = x + Math.cos(a0) * r0;
        let py = y + Math.sin(a0) * r0;
        ctx.moveTo(px, py);
        for (let k = 0; k < 3; k++) {
          px += (hash2(i, 107 + k) - 0.5) * site.radius * 0.7;
          py += (hash2(i, 113 + k) - 0.5) * site.radius * 0.5;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(x + (hash2(i, 127) - 0.5) * site.radius, y + (hash2(i, 131) - 0.5) * site.radius, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    terminator(ctx, state, x, y, site.radius);
    rimLight(ctx, state, x, y, site.radius, 'rgba(255,240,210,0.8)');
  }
  // Scan ring: dashed while unscanned, solid tick once surveyed.
  ctx.lineWidth = 2;
  if (site.scanned) {
    ctx.strokeStyle = 'rgba(125, 220, 138, 0.9)';
    ctx.beginPath();
    ctx.arc(x, y, site.radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.good;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('✓', x + site.radius + 14, y - site.radius - 6);
  } else {
    ctx.strokeStyle = 'rgba(111, 211, 231, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(x, y, site.radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  label(ctx, x, y + site.radius + 34, site.name, site.scanned ? PALETTE.good : PALETTE.text);
  if (!site.scanned) {
    ctx.font = `11px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'center';
    ctx.fillText(RESOURCE_NAMES[site.resource], x, y + site.radius + 50);
  }
}

function drawStation(ctx, state, cam, t) {
  const s = state.world.station;
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  const spin = t / 9000;
  // Rotating habitat ring: torus, spokes, four modules with windows.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.strokeStyle = PALETTE.stationHull;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.stationDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, s.radius - 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, s.radius + 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.stationDark;
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (s.radius - 7), Math.sin(a) * (s.radius - 7));
    ctx.lineTo(Math.cos(a) * (s.radius + 7), Math.sin(a) * (s.radius + 7));
    ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    ctx.save();
    ctx.translate(Math.cos(a) * s.radius, Math.sin(a) * s.radius);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = PALETTE.stationHull;
    roundRect(ctx, -11, -7, 22, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#ffd27d';
    ctx.fillRect(-6, -2, 3, 4);
    ctx.fillRect(3, -2, 3, 4);
    ctx.restore();
  }
  ctx.restore();
  // Fixed spine: truss, command module, solar wings, docking arm.
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = PALETTE.stationDark;
  ctx.fillRect(-5, -72, 10, 144);
  ctx.strokeStyle = PALETTE.stationHull;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const yy = -66 + i * 26;
    ctx.beginPath();
    ctx.moveTo(-5, yy);
    ctx.lineTo(5, yy + 13);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.stationHull;
  roundRect(ctx, -16, -92, 32, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd27d';
  for (let i = 0; i < 4; i++) ctx.fillRect(-12 + i * 7, -86, 4, 5);
  // Solar wings with panel grid.
  for (const side of [-1, 1]) {
    ctx.fillStyle = PALETTE.stationPanel;
    roundRect(ctx, side > 0 ? 22 : -102, -9, 80, 18, 3);
    ctx.fill();
    ctx.strokeStyle = PALETTE.stationPanelLine;
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const px = side > 0 ? 22 + i * 10 : -102 + i * 10;
      ctx.beginPath();
      ctx.moveTo(px, -9);
      ctx.lineTo(px, 9);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(side > 0 ? 22 : -102, 0);
    ctx.lineTo(side > 0 ? 102 : -22, 0);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.stationDark;
  ctx.fillRect(-4, 72, 8, 18);
  ctx.restore();
  // Blinking beacons.
  const blink = Math.floor(t / 500) % 2 === 0;
  ctx.fillStyle = blink ? '#ff5a4e' : 'rgba(255,90,78,0.25)';
  ctx.beginPath();
  ctx.arc(x, y - 94, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = blink ? 'rgba(125,220,138,0.25)' : '#7ddc8a';
  ctx.beginPath();
  ctx.arc(x, y + 92, 3, 0, Math.PI * 2);
  ctx.fill();
  // World labels only in play: on the title / over / complete screens the
  // ship sits where the label would be.
  if (state.screen === 'play') {
    label(ctx, x, y + s.radius + 52, s.name, PALETTE.accent);
    ctx.font = `11px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'center';
    ctx.fillText('DOCK — refuel', x, y + s.radius + 68);
  }
}

// Lit from the star side: a gradient along the star direction, craters
// from a deterministic hash, glints on ice.
function drawAsteroid(ctx, state, a, cam) {
  const x = a.x - cam.x;
  const y = a.y - cam.y;
  if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
  const st = state.world.star;
  let lx = st.x - a.x;
  let ly = st.y - a.y;
  const ld = Math.hypot(lx, ly) || 1;
  lx /= ld;
  ly /= ld;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a.rot);
  ctx.beginPath();
  for (let i = 0; i < a.verts.length; i++) {
    const ang = (i / a.verts.length) * Math.PI * 2;
    const r = a.r * a.verts[i];
    if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
    else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(-lx * a.r, -ly * a.r, lx * a.r, ly * a.r);
  if (a.ice) {
    g.addColorStop(0, PALETTE.iceLit);
    g.addColorStop(1, PALETTE.iceDark);
  } else {
    g.addColorStop(0, PALETTE.rockLit);
    g.addColorStop(1, PALETTE.rockDark);
  }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Craters, fixed to the rock.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 3; i++) {
    const cx = (hash2(a.x, i) - 0.5) * a.r;
    const cy = (hash2(a.y, i) - 0.5) * a.r;
    ctx.beginPath();
    ctx.arc(cx, cy, a.r * (0.12 + hash2(i, a.x) * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }
  if (a.ice && !a.mined) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.2;
    const gx = (hash2(a.x, 9) - 0.5) * a.r * 0.8;
    const gy = (hash2(a.y, 9) - 0.5) * a.r * 0.8;
    ctx.beginPath();
    ctx.moveTo(gx - 4, gy);
    ctx.lineTo(gx + 4, gy);
    ctx.moveTo(gx, gy - 4);
    ctx.lineTo(gx, gy + 4);
    ctx.stroke();
  }
  ctx.restore();
  if (a.ice && !a.mined) {
    ctx.font = '11px ' + FONT_MONO;
    ctx.fillStyle = '#9fd8e8';
    ctx.textAlign = 'center';
    ctx.fillText('ICE', x, y - a.r - 8);
  }
}

function drawShip(ctx, state, cam, t) {
  const s = state.ship;
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  // Nav line to the autopilot target.
  if (state.navTarget) {
    ctx.strokeStyle = 'rgba(111, 211, 231, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(state.navTarget.x - cam.x, state.navTarget.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(state.navTarget.x - cam.x, state.navTarget.y - cam.y, 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.angle);
  // Drawn 1.2x the collision radius: a ship must read at a glance, and
  // the hitbox stays small on purpose. Visual scale only.
  ctx.scale(1.2, 1.2);
  // Dark halo behind the hull so the white ship separates from bright
  // rings and nebulae behind it.
  const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
  halo.addColorStop(0, 'rgba(2,4,10,0.5)');
  halo.addColorStop(1, 'rgba(2,4,10,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  // Engine glow + layered flame, flickering.
  if (s.thrusting) {
    const flick = 16 + 9 * Math.sin(t / 40);
    const glow = ctx.createRadialGradient(-18, 0, 0, -18, 0, 30);
    glow.addColorStop(0, 'rgba(255, 154, 60, 0.35)');
    glow.addColorStop(1, 'rgba(255, 154, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-18, 0, 30, 0, Math.PI * 2);
    ctx.fill();
    const layers = [
      [flick + 20, 9, PALETTE.flameEdge, 0.85],
      [flick + 12, 6.5, PALETTE.flameMid, 0.95],
      [flick + 4, 4, PALETTE.flameCore, 1],
    ];
    for (const [len, half, color, alpha] of layers) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-20, -half);
      ctx.lineTo(-20 - len, 0);
      ctx.lineTo(-20, half);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Swept wings with port red / starboard green tip lights.
  for (const side of [-1, 1]) {
    ctx.fillStyle = PALETTE.shipMid;
    ctx.beginPath();
    ctx.moveTo(4, side * 7);
    ctx.lineTo(-16, side * 21);
    ctx.lineTo(-21, side * 21);
    ctx.lineTo(-8, side * 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,16,28,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const blink = 0.6 + 0.4 * Math.sin(t / 450 + (side > 0 ? Math.PI : 0));
    ctx.globalAlpha = blink;
    ctx.fillStyle = side < 0 ? '#ff5a4e' : '#7ddc8a';
    ctx.beginPath();
    ctx.arc(-19, side * 20, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Engine nacelles with nozzle bells.
  for (const side of [-1, 1]) {
    ctx.fillStyle = PALETTE.shipDark;
    roundRect(ctx, -24, side * 12 - 3.5, 20, 7, 3);
    ctx.fill();
    ctx.fillStyle = '#2c3a4a';
    ctx.beginPath();
    ctx.moveTo(-24, side * 12 - 4);
    ctx.lineTo(-29, side * 12 - 6);
    ctx.lineTo(-29, side * 12 + 6);
    ctx.lineTo(-24, side * 12 + 4);
    ctx.closePath();
    ctx.fill();
    if (s.thrusting) {
      ctx.fillStyle = PALETTE.flameCore;
      ctx.beginPath();
      ctx.arc(-29, side * 12, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Fuselage: streamlined hull, light on top, dark belly.
  const hull = ctx.createLinearGradient(0, -10, 0, 10);
  hull.addColorStop(0, PALETTE.shipLight);
  hull.addColorStop(0.55, PALETTE.shipMid);
  hull.addColorStop(1, PALETTE.shipDark);
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.lineTo(12, -7);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-22, -7);
  ctx.lineTo(-22, 7);
  ctx.lineTo(-10, 9);
  ctx.lineTo(12, 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,16,28,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Gold belly stripe and panel lines.
  ctx.strokeStyle = PALETTE.gold;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(22, 3.5);
  ctx.lineTo(-18, 3.5);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = PALETTE.shipLine;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1;
  for (const px of [0, -10]) {
    ctx.beginPath();
    ctx.moveTo(px, -8);
    ctx.lineTo(px, 8);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Canopy: glass dome with a glint.
  const can = ctx.createRadialGradient(14, -2, 1, 12, 0, 10);
  can.addColorStop(0, PALETTE.canopy);
  can.addColorStop(1, PALETTE.canopyDeep);
  ctx.fillStyle = can;
  ctx.beginPath();
  ctx.ellipse(12, 0, 9, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(14, -1.5, 3, 1.4, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Nose sensor.
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(27, 0, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (s.invulnerable > 0 && Math.floor(t / 120) % 2 === 0) {
    ctx.strokeStyle = 'rgba(229, 83, 75, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 36, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Scan progress ring.
  if (state.scan) {
    ctx.strokeStyle = 'rgba(111, 211, 231, 0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.scan;
    ctx.beginPath();
    ctx.arc(x, y, 42, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
    ctx.stroke();
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.scan;
    ctx.textAlign = 'center';
    ctx.fillText('SCANNING', x, y - 52);
  }
  if (state.mine) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, 42, -Math.PI / 2, -Math.PI / 2 + state.mine.progress * Math.PI * 2);
    ctx.stroke();
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'center';
    ctx.fillText('MINING', x, y - 52);
  }
}

function drawParticles(ctx, state, cam) {
  for (const p of state.particles) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
}

function drawHud(ctx, state) {
  const { ship, resources, discovered } = state;
  // Top bar: objective, fuel, hull, clock.
  panel(ctx, 16, 12, VIEW.width - 32, 56);
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  const total = state.world.sites.length;
  ctx.fillText(`EMBER BELT — survey ${discovered}/${total} sites, then dock at Meridian`, 32, 34);
  ctx.font = `12px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`T+ ${formatTime(state.time)}`, 32, 54);
  // Fuel and hull.
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('FUEL', 690, 30);
  bar(ctx, 740, 20, 130, 12, ship.fuel / 100, ship.fuel < 25 ? PALETTE.danger : PALETTE.gold);
  ctx.fillText(`${Math.round(ship.fuel)}`, 878, 31);
  ctx.fillText('HULL', 930, 30);
  bar(ctx, 980, 20, 130, 12, ship.hull / 100, ship.hull < 35 ? PALETTE.danger : PALETTE.good);
  ctx.fillText(`${Math.round(ship.hull)}`, 1118, 31);
  // Resources row.
  ctx.font = `12px ${FONT_MONO}`;
  let rx = 690;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('CARGO', 690, 54);
  rx = 740;
  for (const key of ['ferrum', 'helium', 'ice', 'crystal', 'data']) {
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${RESOURCE_NAMES[key]} ${resources[key] || 0}`, rx, 54);
    rx += 104;
  }
  // Discovery log, right side.
  panel(ctx, VIEW.width - 316, 84, 300, 216);
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', VIEW.width - 300, 108);
  ctx.font = `12px ${FONT}`;
  let ly = 132;
  if (state.log.length === 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Nothing found yet. Fly to a', VIEW.width - 300, ly);
    ctx.fillText('ringed site and hold E to scan.', VIEW.width - 300, ly + 18);
  }
  for (const entry of state.log.slice(0, 5)) {
    const words = entry.text.split(' ');
    let line = '';
    let yy = ly;
    let x = VIEW.width - 300 + 52;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`[${formatTime(entry.t)}]`, VIEW.width - 300, yy);
    ctx.fillStyle = PALETTE.text;
    for (const w of words) {
      if (ctx.measureText(line + w + ' ').width > 236) {
        ctx.fillText(line, x, yy);
        yy += 16;
        line = '';
      }
      line += w + ' ';
    }
    if (line) ctx.fillText(line, x, yy);
    ly = yy + 22;
    if (ly > 288) break;
  }
  // Context hint, bottom centre.
  const hint = state.hint;
  if (hint) {
    ctx.font = `600 14px ${FONT}`;
    const w = ctx.measureText(hint).width + 28;
    panel(ctx, (VIEW.width - w) / 2, VIEW.height - 52, w, 34);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(hint, VIEW.width / 2, VIEW.height - 30);
  }
  // Minimap, bottom left. Solid backing first: the translucent panel
  // used to let world labels (e.g. SS Halcyon) faintly show through.
  const mw = 190;
  const mh = 142;
  const mx = 16;
  const my = VIEW.height - mh - 16;
  ctx.fillStyle = PALETTE.spaceDeep;
  roundRect(ctx, mx, my, mw, mh, 10);
  ctx.fill();
  panel(ctx, mx, my, mw, mh);
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  ctx.fillStyle = PALETTE.star;
  ctx.beginPath();
  ctx.arc(mx + state.world.star.x * sx, my + state.world.star.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const s of state.world.sites) {
    ctx.fillStyle = s.scanned ? PALETTE.good : s.color;
    ctx.beginPath();
    ctx.arc(mx + s.x * sx, my + s.y * sy, s.scanned ? 3.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.accent;
  ctx.fillRect(mx + state.world.station.x * sx - 3, my + state.world.station.y * sy - 3, 6, 6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + state.ship.x * sx, my + state.ship.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `10px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.fillText('CHART', mx + 8, my + 14);
}

function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(4, 6, 12, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 15px ${FONT_MONO}`;
  ctx.fillText('A  S U R V E Y  O F  T H E  S H A T T E R E D  B E L T', VIEW.width / 2, 190);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText('EMBER BELT', VIEW.width / 2, 280);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `18px ${FONT}`;
  ctx.fillText('Solace is dying. Chart what is left before the light goes out.', VIEW.width / 2, 322);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `16px ${FONT}`;
  ctx.fillText('Survey all six sites, then dock at Meridian Station.', VIEW.width / 2, 360);
  ctx.fillText('Thrust costs fuel. Ice is fuel. The belt pays for the trip.', VIEW.width / 2, 388);
  const blink = 0.65 + 0.35 * Math.sin(t / 350);
  ctx.globalAlpha = blink;
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW.width / 2, 452);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT_MONO}`;
  ctx.fillText('W / ↑ thrust    A D steer    S brake    E scan / mine    Click — set course', VIEW.width / 2, 500);
  if (state.best > 0) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`Best survey so far: ${state.best}`, VIEW.width / 2, 540);
  }
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(4, 6, 12, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText(state.overReason === 'fuel' ? 'ADRIFT' : 'HULL BREACH', VIEW.width / 2, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `18px ${FONT}`;
  ctx.fillText(
    state.overReason === 'fuel'
      ? 'The tanks ran dry far from home. The belt keeps what it takes.'
      : 'The hull gave out against the rocks. The survey ends here.',
    VIEW.width / 2,
    344,
  );
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `16px ${FONT}`;
  ctx.fillText(`Surveyed ${state.discovered} of ${state.world.sites.length} sites · Score ${state.score}`, VIEW.width / 2, 384);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText('PRESS R TO FLY AGAIN', VIEW.width / 2, 440);
}

function drawComplete(ctx, state) {
  ctx.fillStyle = 'rgba(4, 6, 12, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 60px ${FONT}`;
  ctx.fillText('SURVEY COMPLETE', VIEW.width / 2, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `19px ${FONT}`;
  ctx.fillText('All six sites charted. Meridian has the full picture of the belt.', VIEW.width / 2, 256);
  panel(ctx, VIEW.width / 2 - 260, 292, 520, 190);
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('MISSION REPORT', VIEW.width / 2 - 236, 324);
  ctx.font = `15px ${FONT_MONO}`;
  const res = state.resources;
  const rows = [
    [`Sites surveyed`, `${state.discovered} / ${state.world.sites.length}`],
    [`Ferrum`, `${res.ferrum || 0}`],
    [`Helium-3`, `${res.helium || 0}`],
    [`Ice`, `${res.ice || 0}`],
    [`Crystal`, `${res.crystal || 0}`],
    [`Data`, `${res.data || 0}`],
    [`Time`, formatTime(state.time)],
    [`Fuel left`, `${Math.round(state.ship.fuel)}`],
  ];
  let y = 352;
  for (const [k, v] of rows) {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(k, VIEW.width / 2 - 236, y);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'right';
    ctx.fillText(v, VIEW.width / 2 + 236, y);
    ctx.textAlign = 'left';
    y += 17;
    if (y > 462) break;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(`SCORE  ${state.score}`, VIEW.width / 2, 528);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('PRESS R TO SURVEY AGAIN', VIEW.width / 2, 574);
}

function vignette(ctx) {
  const g = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.45, VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.75);
  g.addColorStop(0, 'rgba(2,4,10,0)');
  g.addColorStop(1, 'rgba(2,4,10,0.38)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function draw(ctx, state, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, PALETTE.spaceDeep);
  g.addColorStop(0.55, PALETTE.spaceMid);
  g.addColorStop(1, PALETTE.space);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cam = camera(state);
  drawNebula(ctx, state, cam);
  drawStars(ctx, state, cam, t);
  drawStar(ctx, state, cam, t);
  for (const s of state.world.sites) drawSite(ctx, state, cam, s, t);
  drawStation(ctx, state, cam, t);
  for (const a of state.world.asteroids) drawAsteroid(ctx, state, a, cam);
  drawParticles(ctx, state, cam);
  drawShip(ctx, state, cam, t);
  vignette(ctx);
  if (state.screen === 'play') drawHud(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state, t);
  if (state.screen === 'over') drawOver(ctx, state);
  if (state.screen === 'complete') drawComplete(ctx, state);
}
