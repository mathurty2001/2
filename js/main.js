const ASSETS = {
  vehicle: "./assets/vehicle.jpg",
  facility: "./assets/facility.jpg",
};

const state = {
  battleMode: false,
  pointer: { x: 0, y: 0, down: false, id: null },
  drag: { active: false, nodeIndex: -1 },
  time: 0,
  sparks: [],
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.loading = "eager";
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function createOffscreenCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function drawPaperTexture(tex, imgs) {
  const ctx = tex.getContext("2d");
  const w = tex.width;
  const h = tex.height;

  // base paper
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#f3e9d5");
  g.addColorStop(0.5, "#efe2c7");
  g.addColorStop(1, "#e8d8b8");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // fibers / noise
  ctx.save();
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const len = rand(8, 46);
    const a = rand(0, Math.PI * 2);
    ctx.strokeStyle = `rgba(70,50,25,${rand(0.05, 0.12)})`;
    ctx.lineWidth = rand(0.3, 0.9);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  // tactical grid + triangle marks (delta-heavy)
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(20,120,130,.25)";
  const step = Math.round(Math.min(w, h) * 0.045);
  for (let x = 0; x <= w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.strokeStyle = "rgba(255,77,125,.35)";
  ctx.lineWidth = 3;
  const tri = (cx, cy, s, rot) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.9, s * 0.75);
    ctx.lineTo(-s * 0.9, s * 0.75);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  };
  tri(w * 0.12, h * 0.12, Math.min(w, h) * 0.05, 0.2);
  tri(w * 0.92, h * 0.38, Math.min(w, h) * 0.06, -0.25);
  tri(w * 0.18, h * 0.86, Math.min(w, h) * 0.06, 0.05);
  ctx.restore();

  // delta battlefield dominates: facility as desaturated backdrop collage
  const facility = imgs.facility;
  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.filter = "contrast(1.05) saturate(0.85) brightness(0.95)";
  const scale = Math.max(w / facility.width, h / facility.height) * 1.04;
  const dw = facility.width * scale;
  const dh = facility.height * scale;
  ctx.drawImage(facility, (w - dw) * 0.5, (h - dh) * 0.52, dw, dh);
  ctx.restore();

  // top vignette ink
  ctx.save();
  const v = ctx.createRadialGradient(w * 0.55, h * 0.35, 10, w * 0.55, h * 0.35, Math.max(w, h));
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(18,12,5,.35)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // tactical HUD scribbles
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(20,120,130,.35)";
  for (let i = 0; i < 10; i++) {
    const x = rand(w * 0.05, w * 0.95);
    const y = rand(h * 0.08, h * 0.92);
    const r = rand(18, 58);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r * 1.2, y);
    ctx.lineTo(x + r * 1.2, y);
    ctx.stroke();
  }
  ctx.restore();

  // vehicle sticker (prominent)
  const vehicle = imgs.vehicle;
  const stickerW = w * 0.62;
  const stickerH = h * 0.44;
  const sx = w * 0.12;
  const sy = h * 0.48;
  drawTornSticker(ctx, vehicle, sx, sy, stickerW, stickerH, {
    tint: "rgba(30,35,45,.10)",
    shadow: true,
  });

  // warning tape / delta vibe
  ctx.save();
  ctx.translate(w * 0.02, h * 0.22);
  ctx.rotate(-0.10);
  const tapeH = h * 0.075;
  const tapeW = w * 1.1;
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = "rgba(255,197,92,.92)";
  ctx.fillRect(0, 0, tapeW, tapeH);
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = "rgba(40,20,0,.8)";
  for (let i = -10; i < 70; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 22, 0);
    ctx.lineTo(i * 22 + 16, tapeH);
    ctx.lineTo(i * 22 + 30, tapeH);
    ctx.lineTo(i * 22 + 14, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = "rgba(40,20,0,.9)";
  ctx.font = `700 ${Math.round(tapeH * 0.55)}px ui-sans-serif, system-ui, "PingFang SC", "Microsoft YaHei"`;
  ctx.textBaseline = "middle";
  ctx.fillText("DELTA FIELD  ·  三角洲大战场  ·  TACTICAL ZONE", 16, tapeH * 0.54);
  ctx.restore();

  // Tongji crest-ish stamp (stylized, not an exact official logo)
  ctx.save();
  ctx.globalAlpha = 0.95;
  drawTongjiStamp(ctx, w * 0.83, h * 0.16, Math.min(w, h) * 0.12);
  ctx.restore();

  // edge wear
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = "rgba(40,25,12,.55)";
  ctx.lineWidth = 22;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, w - 32, h - 32);
  ctx.restore();
}

function drawTongjiStamp(ctx, cx, cy, r) {
  // outer ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.10);

  ctx.lineWidth = Math.max(2, r * 0.08);
  ctx.strokeStyle = "rgba(20,80,130,.95)";
  ctx.fillStyle = "rgba(230,245,255,.22)";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // inner ring
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = Math.max(1.5, r * 0.04);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.73, 0, Math.PI * 2);
  ctx.stroke();

  // center monogram
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = "rgba(20,80,130,.95)";
  ctx.font = `900 ${Math.round(r * 0.72)}px ui-sans-serif, system-ui, "Segoe UI"`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("TJ", 0, r * 0.02);

  // top/bottom text arcs
  arcText(ctx, "TONGJI UNIVERSITY", 0, 0, r * 0.86, -Math.PI * 0.90, -Math.PI * 0.10, {
    fontSize: Math.round(r * 0.17),
    color: "rgba(20,80,130,.92)",
    weight: 800,
  });
  arcText(ctx, "同济大学 · 1907", 0, 0, r * 0.86, Math.PI * 0.12, Math.PI * 0.88, {
    fontSize: Math.round(r * 0.17),
    color: "rgba(20,80,130,.92)",
    weight: 800,
  });

  // distressed stamp noise
  ctx.globalAlpha = 0.22;
  for (let i = 0; i < 300; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = Math.random() * r;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    ctx.fillStyle = `rgba(20,80,130,${rand(0.0, 0.35)})`;
    ctx.fillRect(x, y, rand(0.6, 1.8), rand(0.6, 1.8));
  }

  ctx.restore();
}

function arcText(ctx, text, cx, cy, radius, startAngle, endAngle, opt) {
  const fontSize = opt?.fontSize ?? 14;
  const color = opt?.color ?? "#000";
  const weight = opt?.weight ?? 700;
  const font = `${weight} ${fontSize}px ui-sans-serif, system-ui, "PingFang SC", "Microsoft YaHei"`;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const chars = [...text];
  const span = endAngle - startAngle;
  const step = span / Math.max(1, chars.length - 1);
  for (let i = 0; i < chars.length; i++) {
    const a = startAngle + step * i;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(0, -radius);
    ctx.rotate(Math.PI / 2);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function drawTornSticker(ctx, img, x, y, w, h, opt = {}) {
  const r = Math.min(w, h) * 0.08;
  const points = [];
  const count = 48;
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2;
    const jitter = rand(-0.18, 0.18);
    const rr = 1 + jitter * (0.6 + 0.4 * Math.sin(t * 3));
    points.push({ x: Math.cos(t) * rr, y: Math.sin(t) * rr });
  }

  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);

  if (opt.shadow) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.55)";
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 16;
    ctx.fillStyle = "rgba(0,0,0,.01)";
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const px = points[i].x * (w / 2 + r);
      const py = points[i].y * (h / 2 + r);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // clip torn edge
  ctx.beginPath();
  for (let i = 0; i < points.length; i++) {
    const px = points[i].x * (w / 2);
    const py = points[i].y * (h / 2);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.clip();

  // sticker backing
  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = "rgba(250,248,242,.85)";
  ctx.fillRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20);
  ctx.restore();

  // image
  ctx.save();
  ctx.filter = "contrast(1.12) saturate(1.08) brightness(1.03)";
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  // tint overlay
  if (opt.tint) {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = opt.tint;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }

  // sticker gloss edge
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = "rgba(255,255,255,.65)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-w * 0.45, -h * 0.40);
  ctx.bezierCurveTo(-w * 0.18, -h * 0.50, w * 0.08, -h * 0.34, w * 0.48, -h * 0.44);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function createMesh(cols, rows, w, h) {
  const nodes = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const u = x / (cols - 1);
      const v = y / (rows - 1);
      nodes.push({
        x: u * w,
        y: v * h,
        ox: u * w,
        oy: v * h,
        u,
        v,
        pinned: false,
        ax: 0,
        ay: 0,
      });
    }
  }
  return { cols, rows, nodes, w, h };
}

function meshIndex(mesh, x, y) {
  return y * mesh.cols + x;
}

function simulateMesh(mesh, dt, opt) {
  const { nodes, cols, rows } = mesh;
  const iterations = opt.iterations ?? 6;
  const dragForce = opt.dragForce ?? 1.0;
  const gravity = opt.gravity ?? 280;
  const damping = opt.damping ?? 0.988;
  const wind = opt.wind ?? { x: 0, y: 0 };
  const anchors = opt.anchors ?? null;

  // Integrate (verlet)
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.pinned) {
      n.ox = n.x;
      n.oy = n.y;
      n.ax = 0;
      n.ay = 0;
      continue;
    }

    const vx = (n.x - n.ox) * damping;
    const vy = (n.y - n.oy) * damping;
    n.ox = n.x;
    n.oy = n.y;

    n.ax += wind.x * dragForce;
    n.ay += (gravity + wind.y * 30) * dragForce;

    n.x += vx + n.ax * dt * dt;
    n.y += vy + n.ay * dt * dt;

    n.ax = 0;
    n.ay = 0;
  }

  // Corner anchors (soft pin)
  if (anchors) {
    for (const a of anchors) {
      const n = nodes[a.i];
      const k = a.k ?? 0.22;
      n.x = lerp(n.x, a.x, k);
      n.y = lerp(n.y, a.y, k);
    }
  }

  // Constraints: structural springs
  const restX = mesh.w / (cols - 1);
  const restY = mesh.h / (rows - 1);

  for (let it = 0; it < iterations; it++) {
    // horizontal
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols - 1; x++) {
        satisfy(nodes[meshIndex(mesh, x, y)], nodes[meshIndex(mesh, x + 1, y)], restX);
      }
    }
    // vertical
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows - 1; y++) {
        satisfy(nodes[meshIndex(mesh, x, y)], nodes[meshIndex(mesh, x, y + 1)], restY);
      }
    }
    // diagonals (for shearing stiffness)
    const restD = Math.hypot(restX, restY);
    for (let y = 0; y < rows - 1; y++) {
      for (let x = 0; x < cols - 1; x++) {
        satisfy(nodes[meshIndex(mesh, x, y)], nodes[meshIndex(mesh, x + 1, y + 1)], restD);
        satisfy(nodes[meshIndex(mesh, x + 1, y)], nodes[meshIndex(mesh, x, y + 1)], restD);
      }
    }
  }
}

function satisfy(a, b, dist) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 1e-6;
  const diff = (d - dist) / d;
  const stiffness = 0.48;

  const ax = dx * diff * stiffness;
  const ay = dy * diff * stiffness;

  if (!a.pinned) {
    a.x += ax;
    a.y += ay;
  }
  if (!b.pinned) {
    b.x -= ax;
    b.y -= ay;
  }
}

function drawMeshTextured(ctx, mesh, texture, originX, originY, scale, light) {
  const { nodes, cols, rows, w, h } = mesh;
  const tw = texture.width;
  const th = texture.height;

  // Shadow under paper (single blob based on corner distortion)
  const tl = nodes[meshIndex(mesh, 0, 0)];
  const tr = nodes[meshIndex(mesh, cols - 1, 0)];
  const bl = nodes[meshIndex(mesh, 0, rows - 1)];
  const br = nodes[meshIndex(mesh, cols - 1, rows - 1)];
  const cx = (tl.x + tr.x + bl.x + br.x) * 0.25;
  const cy = (tl.y + tr.y + bl.y + br.y) * 0.25;
  const skew = Math.hypot((tr.y - tl.y), (bl.x - tl.x)) / Math.max(1, w);

  ctx.save();
  ctx.translate(originX, originY);
  ctx.scale(scale, scale);
  ctx.globalAlpha = 0.42;
  ctx.shadowColor = "rgba(0,0,0,.55)";
  ctx.shadowBlur = 52 + skew * 160;
  ctx.shadowOffsetY = 26 + skew * 80;
  ctx.fillStyle = "rgba(0,0,0,.18)";
  ctx.beginPath();
  ctx.ellipse(cx + 10, cy + 30, w * 0.50, h * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Triangles
  ctx.save();
  ctx.translate(originX, originY);
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;

  for (let y = 0; y < rows - 1; y++) {
    for (let x = 0; x < cols - 1; x++) {
      const i00 = meshIndex(mesh, x, y);
      const i10 = meshIndex(mesh, x + 1, y);
      const i01 = meshIndex(mesh, x, y + 1);
      const i11 = meshIndex(mesh, x + 1, y + 1);
      const n00 = nodes[i00];
      const n10 = nodes[i10];
      const n01 = nodes[i01];
      const n11 = nodes[i11];

      // UVs in texture space
      const u00 = n00.u * tw, v00 = n00.v * th;
      const u10 = n10.u * tw, v10 = n10.v * th;
      const u01 = n01.u * tw, v01 = n01.v * th;
      const u11 = n11.u * tw, v11 = n11.v * th;

      // two triangles: (00,10,11) and (00,11,01)
      drawTexturedTri(ctx, texture,
        u00, v00, n00.x, n00.y,
        u10, v10, n10.x, n10.y,
        u11, v11, n11.x, n11.y,
        light
      );
      drawTexturedTri(ctx, texture,
        u00, v00, n00.x, n00.y,
        u11, v11, n11.x, n11.y,
        u01, v01, n01.x, n01.y,
        light
      );
    }
  }

  ctx.restore();
}

function drawTexturedTri(ctx, img, sx0, sy0, x0, y0, sx1, sy1, x1, y1, sx2, sy2, x2, y2, light) {
  // Compute affine transform from source triangle to dest triangle
  const denom = (sx0 * (sy1 - sy2) + sx1 * (sy2 - sy0) + sx2 * (sy0 - sy1));
  if (Math.abs(denom) < 1e-6) return;

  const a = (x0 * (sy1 - sy2) + x1 * (sy2 - sy0) + x2 * (sy0 - sy1)) / denom;
  const b = (y0 * (sy1 - sy2) + y1 * (sy2 - sy0) + y2 * (sy0 - sy1)) / denom;
  const c = (x0 * (sx2 - sx1) + x1 * (sx0 - sx2) + x2 * (sx1 - sx0)) / denom;
  const d = (y0 * (sx2 - sx1) + y1 * (sx0 - sx2) + y2 * (sx1 - sx0)) / denom;
  const e = (x0 * (sx1 * sy2 - sx2 * sy1) + x1 * (sx2 * sy0 - sx0 * sy2) + x2 * (sx0 * sy1 - sx1 * sy0)) / denom;
  const f = (y0 * (sx1 * sy2 - sx2 * sy1) + y1 * (sx2 * sy0 - sx0 * sy2) + y2 * (sx0 * sy1 - sx1 * sy0)) / denom;

  // Shading: use triangle "tilt" from screen-space area changes
  const shade = triangleShade(x0, y0, x1, y1, x2, y2, light);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.closePath();
  ctx.clip();

  ctx.setTransform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);

  if (shade !== 0) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = shade > 0 ? "multiply" : "screen";
    ctx.globalAlpha = Math.min(0.24, Math.abs(shade));
    ctx.fillStyle = shade > 0 ? "rgba(0,0,0,1)" : "rgba(255,255,255,1)";
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function triangleShade(x0, y0, x1, y1, x2, y2, light) {
  // Approximate normal from 2D triangle edges: use signed area and edge directions
  const ax = x1 - x0, ay = y1 - y0;
  const bx = x2 - x0, by = y2 - y0;
  const area = ax * by - ay * bx; // signed
  const mag = Math.max(1, Math.hypot(ax, ay) + Math.hypot(bx, by));
  const tilt = clamp(area / (mag * 80), -1, 1);
  const lx = light.x, ly = light.y;
  const dir = clamp((ax * lx + ay * ly) / (Math.hypot(ax, ay) * Math.hypot(lx, ly) + 1e-6), -1, 1);
  const s = tilt * 0.55 + dir * 0.18;
  return clamp(s, -0.35, 0.35);
}

function nearestNode(mesh, x, y) {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < mesh.nodes.length; i++) {
    const n = mesh.nodes[i];
    const dx = n.x - x;
    const dy = n.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function spawnSparks(cx, cy, count = 22) {
  for (let i = 0; i < count; i++) {
    state.sparks.push({
      x: cx + rand(-8, 8),
      y: cy + rand(-8, 8),
      vx: rand(-180, 180),
      vy: rand(-260, -40),
      life: rand(0.25, 0.85),
      t: 0,
      hue: Math.random() < 0.5 ? rand(180, 210) : rand(330, 360),
      r: rand(1.2, 2.6),
    });
  }
}

function updateSparks(dt) {
  const g = 520;
  state.sparks = state.sparks.filter((p) => {
    p.t += dt;
    p.vy += g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return p.t < p.life;
  });
}

function drawSparks(ctx, scale) {
  if (!state.battleMode) return;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.globalCompositeOperation = "lighter";
  for (const p of state.sparks) {
    const a = 1 - p.t / p.life;
    ctx.globalAlpha = a * 0.9;
    ctx.fillStyle = `hsla(${p.hue} 95% 62% / 1)`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function fitRect(containerW, containerH, contentW, contentH) {
  const s = Math.min(containerW / contentW, containerH / contentH);
  return { scale: s, w: contentW * s, h: contentH * s };
}

async function main() {
  const canvas = document.getElementById("stage");
  const btnReset = document.getElementById("btnReset");
  const btnMode = document.getElementById("btnMode");

  const [vehicle, facility] = await Promise.all([
    loadImage(ASSETS.vehicle),
    loadImage(ASSETS.facility),
  ]);

  const tex = createOffscreenCanvas(1280, 860);
  drawPaperTexture(tex, { vehicle, facility });

  const mesh = createMesh(26, 18, tex.width, tex.height);

  const ctx = canvas.getContext("2d", { alpha: true, desynchronized: true });

  function resize() {
    const dpr = Math.max(1, Math.min(2.2, window.devicePixelRatio || 1));
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    state.dpr = dpr;
  }

  resize();
  window.addEventListener("resize", resize, { passive: true });

  function resetMesh() {
    for (const n of mesh.nodes) {
      n.x = n.u * mesh.w;
      n.y = n.v * mesh.h;
      n.ox = n.x;
      n.oy = n.y;
      n.pinned = false;
    }
    // hard pins: subtle top corners, let bottom breathe
    mesh.nodes[meshIndex(mesh, 0, 0)].pinned = true;
    mesh.nodes[meshIndex(mesh, mesh.cols - 1, 0)].pinned = true;
  }
  resetMesh();

  btnReset.addEventListener("click", () => {
    resetMesh();
    state.sparks.length = 0;
  });

  function setBattleMode(on) {
    state.battleMode = on;
    btnMode.textContent = `战斗模式：${on ? "开" : "关"}`;
    btnMode.classList.toggle("btnPrimary", on);
  }
  setBattleMode(false);
  btnMode.addEventListener("click", () => setBattleMode(!state.battleMode));

  // Pointer interaction
  const onPointerMove = (ev) => {
    const rect = canvas.getBoundingClientRect();
    state.pointer.x = (ev.clientX - rect.left);
    state.pointer.y = (ev.clientY - rect.top);
  };
  const onPointerDown = (ev) => {
    canvas.setPointerCapture(ev.pointerId);
    state.pointer.down = true;
    state.pointer.id = ev.pointerId;
    onPointerMove(ev);
  };
  const onPointerUp = (ev) => {
    state.pointer.down = false;
    state.pointer.id = null;
    state.drag.active = false;
    state.drag.nodeIndex = -1;
  };

  canvas.addEventListener("pointermove", onPointerMove, { passive: true });
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);

  canvas.addEventListener("dblclick", (ev) => {
    setBattleMode(!state.battleMode);
    const rect = canvas.getBoundingClientRect();
    const x = (ev.clientX - rect.left) * state.dpr;
    const y = (ev.clientY - rect.top) * state.dpr;
    spawnSparks(x / state.dpr, y / state.dpr, 36);
  });

  let last = performance.now();
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0.001, 0.033);
    last = now;
    state.time += dt;

    const dpr = state.dpr ?? 1;
    const vw = canvas.width;
    const vh = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, vw, vh);

    // Fit paper in viewport
    const margin = 120 * dpr;
    const fit = fitRect(vw - margin, vh - margin, tex.width, tex.height);
    const originX = (vw - fit.w) * 0.5;
    const originY = (vh - fit.h) * 0.46;
    const scale = fit.scale;

    // Map pointer into mesh space
    const px = (state.pointer.x * dpr - originX) / scale;
    const py = (state.pointer.y * dpr - originY) / scale;

    // Wind from pointer motion
    const windX = (px - tex.width * 0.5) / tex.width;
    const windY = (py - tex.height * 0.5) / tex.height;
    const baseWind = state.battleMode ? 520 : 320;
    const wind = { x: windX * baseWind, y: windY * baseWind * 0.15 };

    // Soft anchors at corners (keep in place but allow wobble)
    const sway = state.battleMode ? 18 : 10;
    const wobble = Math.sin(state.time * (state.battleMode ? 2.2 : 1.3));
    const ax = wobble * sway;
    const ay = Math.cos(state.time * 1.1) * (sway * 0.7);
    const anchors = [
      { i: meshIndex(mesh, 0, 0), x: 0 + ax, y: 0 + ay, k: 0.35 },
      { i: meshIndex(mesh, mesh.cols - 1, 0), x: mesh.w - ax, y: 0 + ay, k: 0.35 },
      { i: meshIndex(mesh, 0, mesh.rows - 1), x: 0 + ax * 0.5, y: mesh.h - ay * 0.2, k: 0.16 },
      { i: meshIndex(mesh, mesh.cols - 1, mesh.rows - 1), x: mesh.w - ax * 0.5, y: mesh.h - ay * 0.2, k: 0.16 },
    ];

    // Dragging: pin nearest node to pointer
    if (state.pointer.down) {
      if (!state.drag.active) {
        state.drag.active = true;
        state.drag.nodeIndex = nearestNode(mesh, px, py);
      }
      const idx = state.drag.nodeIndex;
      if (idx >= 0) {
        const n = mesh.nodes[idx];
        n.x = lerp(n.x, px, 0.65);
        n.y = lerp(n.y, py, 0.65);
        if (state.battleMode && Math.random() < 0.10) {
          spawnSparks((originX + n.x * scale) / dpr, (originY + n.y * scale) / dpr, 3);
        }
      }
    }

    simulateMesh(mesh, dt, {
      iterations: state.battleMode ? 7 : 6,
      gravity: state.battleMode ? 360 : 260,
      damping: state.battleMode ? 0.986 : 0.988,
      wind,
      anchors,
      dragForce: 1.0,
    });

    // Global scene glow
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glowA = state.battleMode ? 0.12 : 0.06;
    ctx.globalAlpha = glowA;
    ctx.fillStyle = "rgba(92,242,255,1)";
    ctx.beginPath();
    ctx.ellipse(vw * 0.35, vh * 0.35, vw * 0.28, vh * 0.18, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = glowA * 0.75;
    ctx.fillStyle = "rgba(255,77,125,1)";
    ctx.beginPath();
    ctx.ellipse(vw * 0.72, vh * 0.52, vw * 0.22, vh * 0.14, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Render deformed paper texture
    const light = {
      x: Math.cos(state.time * 0.7) * 0.8 + 0.15,
      y: Math.sin(state.time * 0.7) * 0.25 - 0.35,
    };
    drawMeshTextured(ctx, mesh, tex, originX, originY, scale, light);

    // Battle overlays (sparks + pulse)
    updateSparks(dt);
    drawSparks(ctx, dpr);

    if (state.battleMode) {
      const pulse = (Math.sin(state.time * 5.2) * 0.5 + 0.5);
      ctx.save();
      ctx.globalAlpha = 0.08 + pulse * 0.05;
      ctx.globalCompositeOperation = "overlay";
      ctx.fillStyle = "rgba(255,77,125,1)";
      ctx.fillRect(0, 0, vw, vh);
      ctx.restore();
    }

    // Hint cursor
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = state.battleMode ? "rgba(255,77,125,.55)" : "rgba(92,242,255,.42)";
    ctx.lineWidth = 1.25 * dpr;
    ctx.beginPath();
    ctx.arc(state.pointer.x * dpr, state.pointer.y * dpr, 14 * dpr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

main().catch((err) => {
  console.error(err);
  const el = document.createElement("div");
  el.style.position = "fixed";
  el.style.inset = "0";
  el.style.display = "grid";
  el.style.placeItems = "center";
  el.style.background = "#000";
  el.style.color = "#fff";
  el.style.padding = "20px";
  el.textContent = "资源加载失败：请确认 assets/vehicle.jpg 与 assets/facility.jpg 可访问。";
  document.body.appendChild(el);
});
