import { roundRect } from './characters.js';

export function drawDarkStage(ctx, t = 0, fogTint = 'rgba(71, 85, 105, 0.22)') {
  const W = 1080, H = 1920;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#09090d');
  bg.addColorStop(0.32, '#12131a');
  bg.addColorStop(0.74, '#1b1d26');
  bg.addColorStop(1, '#0c0d12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Floor plane with subtle planks
  const fl = ctx.createLinearGradient(0, 1380, 0, H);
  fl.addColorStop(0, '#1f222d');
  fl.addColorStop(0.45, '#14161e');
  fl.addColorStop(1, '#090a0e');
  ctx.fillStyle = fl;
  ctx.fillRect(0, 1380, W, H - 1380);

  ctx.strokeStyle = 'rgba(0,0,0,0.42)';
  ctx.lineWidth = 2;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(540 + i * 95, 1380);
    ctx.lineTo(540 + i * 245, H);
    ctx.stroke();
  }

  // Drifting multi-layer atmospheric fog
  for (let i = 0; i < 4; i++) {
    const fx = ((i * 340 + t * (16 + i * 7)) % (W + 460)) - 230;
    const fy = 1280 + i * 65;
    const fg = ctx.createRadialGradient(fx, fy, 20, fx, fy, 320);
    fg.addColorStop(0, fogTint);
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 320, fy - 180, 640, 360);
  }
}

export function drawSpotlight(ctx, cx, tint = 'warm', spread = 420, alpha = 0.42, t = 0) {
  const sway = Math.sin(t * 0.7) * 24;
  const x = cx + sway;
  const cols = {
    warm: ['rgba(255, 214, 145, ' + alpha + ')', 'rgba(255, 196, 115, 0)'],
    gold: ['rgba(253, 224, 71, ' + (alpha + 0.06) + ')', 'rgba(251, 191, 36, 0)'],
    cold: ['rgba(147, 197, 253, ' + alpha + ')', 'rgba(59, 130, 246, 0)'],
  };
  const [c0, c1] = cols[tint] || cols.warm;
  ctx.save();
  const g = ctx.createLinearGradient(x, 120, x, 1740);
  g.addColorStop(0, c0);
  g.addColorStop(0.88, c1);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 84, 120);
  ctx.lineTo(x + 84, 120);
  ctx.lineTo(x + spread, 1740);
  ctx.lineTo(x - spread, 1740);
  ctx.closePath();
  ctx.fill();

  const pool = ctx.createRadialGradient(x, 1560, 20, x, 1560, spread * 0.85);
  pool.addColorStop(0, c0);
  pool.addColorStop(1, c1);
  ctx.fillStyle = pool;
  ctx.beginPath(); ctx.ellipse(x, 1560, spread * 0.85, 88, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawDustMotes(ctx, t = 0, color = 'rgba(255, 224, 168, ', count = 32) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const px = ((i * 179 + t * (12 + (i % 5) * 4)) % 1020) + 30;
    const py = 420 + ((i * 103 + Math.sin(t * 0.9 + i) * 42) % 1180);
    const r = 1.6 + (i % 3) * 1.1;
    ctx.fillStyle = color + (0.16 + (i % 4) * 0.08) + ')';
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawIronChain(ctx, x0, y0, x1, y1, sag = 24, snapped = false, snapGap = 0) {
  const links = 16;
  ctx.save();
  for (let i = 0; i <= links; i++) {
    const f = i / links;
    if (snapped && Math.abs(f - 0.5) < 0.08 + snapGap * 0.12) continue;
    const drop = snapped ? (Math.abs(f - 0.5) < 0.25 ? snapGap * 55 : 0) : 0;
    const lx = x0 + (x1 - x0) * f;
    const ly = y0 + (y1 - y0) * f + Math.sin(Math.PI * f) * sag + drop;
    const nx = x0 + (x1 - x0) * (f + 0.02);
    const ny = y0 + (y1 - y0) * (f + 0.02) + Math.sin(Math.PI * Math.min(1, f + 0.02)) * sag + drop;
    const ang = Math.atan2(ny - ly, nx - lx);

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    ctx.strokeStyle = i % 2 === 0 ? '#475569' : '#334155';
    ctx.lineWidth = 7.5;
    roundRect(ctx, -18, -9, 36, 18, 8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.36)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-10, -7); ctx.lineTo(10, -7); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function drawForkRoadStage(ctx, t = 0, sunriseBoost = 0) {
  const W = 1080, H = 1920;
  // Sky gradient (dark charcoal top -> misty slate -> warm amber right)
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#08090c');
  sky.addColorStop(0.28, '#10141d');
  sky.addColorStop(0.62, sunriseBoost > 0.2 ? '#2c221d' : '#18212f');
  sky.addColorStop(1, '#0e1117');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Horizon sunrise glow on right / center-right
  const glowX = sunriseBoost > 0.3 ? 620 : 840;
  const glowY = sunriseBoost > 0.3 ? 980 : 1040;
  const rad = 420 + sunriseBoost * 340;
  const sg = ctx.createRadialGradient(glowX, glowY, 20, glowX, glowY, rad);
  sg.addColorStop(0, `rgba(254, 240, 138, ${0.42 + sunriseBoost * 0.42})`);
  sg.addColorStop(0.45, `rgba(245, 158, 11, ${0.22 + sunriseBoost * 0.24})`);
  sg.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 420, W, 1280);

  // Distant mountain ridges (parallax)
  const pShift = Math.sin(t * 0.35) * 14;
  ctx.fillStyle = '#141b26';
  ctx.beginPath();
  ctx.moveTo(0, 1120);
  ctx.lineTo(220 + pShift, 980);
  ctx.lineTo(480 + pShift, 1080);
  ctx.lineTo(740 + pShift, 995);
  ctx.lineTo(1080, 1090);
  ctx.lineTo(1080, 1920);
  ctx.lineTo(0, 1920);
  ctx.closePath();
  ctx.fill();

  // Rocky ground
  const gnd = ctx.createLinearGradient(0, 1120, 0, H);
  gnd.addColorStop(0, '#1e2430');
  gnd.addColorStop(1, '#0d1016');
  ctx.fillStyle = gnd;
  ctx.fillRect(0, 1120, W, H - 1120);

  // Left cold misty path
  ctx.fillStyle = '#252e3d';
  ctx.beginPath();
  ctx.moveTo(480, 1920);
  ctx.quadraticCurveTo(460, 1460, 250, 1260);
  ctx.quadraticCurveTo(180, 1190, 290, 1120);
  ctx.lineTo(355, 1120);
  ctx.quadraticCurveTo(265, 1195, 345, 1260);
  ctx.quadraticCurveTo(560, 1450, 620, 1920);
  ctx.closePath();
  ctx.fill();

  // Right warm stone path leading to glowing doorway
  const rp = ctx.createLinearGradient(540, 1780, 840, 1120);
  rp.addColorStop(0, '#2b2829');
  rp.addColorStop(0.65, '#4b3b2c');
  rp.addColorStop(1, '#926739');
  ctx.fillStyle = rp;
  ctx.beginPath();
  ctx.moveTo(460, 1920);
  ctx.quadraticCurveTo(560, 1480, 770, 1245);
  ctx.lineTo(930, 1245);
  ctx.quadraticCurveTo(720, 1500, 660, 1920);
  ctx.closePath();
  ctx.fill();

  // Glowing Open Doorway on the right
  const dx = sunriseBoost > 0.3 ? 550 : 790;
  const dy = sunriseBoost > 0.3 ? 860 : 920;
  const dw = sunriseBoost > 0.3 ? 210 : 175;
  const dh = sunriseBoost > 0.3 ? 340 : 300;

  // Volumetric doorway light spill
  const beam = ctx.createLinearGradient(dx + dw * 0.5, dy + dh * 0.3, dx - 280, dy + dh + 180);
  beam.addColorStop(0, `rgba(254, 240, 138, ${0.42 + sunriseBoost * 0.25})`);
  beam.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(dx, dy);
  ctx.lineTo(dx + dw, dy + dh);
  ctx.lineTo(dx - 320, dy + dh + 220);
  ctx.lineTo(dx - 320, dy + 140);
  ctx.closePath();
  ctx.fill();

  // Door frame & bright inner portal
  ctx.fillStyle = '#5c3c24';
  roundRect(ctx, dx - 14, dy - 14, dw + 28, dh + 20, 6);
  ctx.fill();
  const port = ctx.createLinearGradient(dx, dy, dx, dy + dh);
  port.addColorStop(0, '#fef9c3');
  port.addColorStop(0.55, '#fde047');
  port.addColorStop(1, '#f59e0b');
  ctx.fillStyle = port;
  ctx.fillRect(dx, dy, dw, dh);

  // Open door swung inward
  ctx.fillStyle = '#8b5a34';
  ctx.beginPath();
  ctx.moveTo(dx, dy);
  ctx.lineTo(dx + dw * 0.42, dy + 18);
  ctx.lineTo(dx + dw * 0.42, dy + dh - 14);
  ctx.lineTo(dx, dy + dh);
  ctx.closePath();
  ctx.fill();

  // Cold mist drifting over left path
  for (let i = 0; i < 3; i++) {
    const mx = 160 + Math.sin(t * 0.5 + i * 2) * 50;
    const my = 1220 + i * 95;
    const mg = ctx.createRadialGradient(mx, my, 10, mx, my, 210);
    mg.addColorStop(0, 'rgba(148, 163, 184, 0.20)');
    mg.addColorStop(1, 'rgba(148, 163, 184, 0)');
    ctx.fillStyle = mg;
    ctx.fillRect(mx - 210, my - 120, 420, 240);
  }
}

export function drawWoodenSignpost(ctx, x, y, sc = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.fillStyle = '#3d281c';
  roundRect(ctx, -18, -240, 36, 260, 6);
  ctx.fill();
  // Arrow plank pointing right
  const pg = ctx.createLinearGradient(-95, -210, 120, -145);
  pg.addColorStop(0, '#5a3c29');
  pg.addColorStop(1, '#362217');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.moveTo(-98, -212);
  ctx.lineTo(84, -212);
  ctx.lineTo(128, -176);
  ctx.lineTo(84, -140);
  ctx.lineTo(-98, -140);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.38)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(84, -212); ctx.lineTo(128, -176); ctx.lineTo(84, -140);
  ctx.stroke();
  ctx.restore();
}

export function drawCrackedMirror(ctx, x, y, crackProgress = 1) {
  ctx.save();
  ctx.translate(x, y);
  // Stand legs
  ctx.strokeStyle = '#1e2028';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(-120, 240); ctx.lineTo(-150, 320);
  ctx.moveTo(120, 240); ctx.lineTo(150, 320);
  ctx.stroke();

  // Dark frame
  ctx.fillStyle = '#1c1f29';
  roundRect(ctx, -135, -310, 270, 560, 14);
  ctx.fill();

  // Reflective cold glass
  const gl = ctx.createLinearGradient(-115, -290, 115, 230);
  gl.addColorStop(0, '#334155');
  gl.addColorStop(0.45, '#64748b');
  gl.addColorStop(1, '#1e293b');
  ctx.fillStyle = gl;
  roundRect(ctx, -116, -290, 232, 520, 8);
  ctx.fill();

  // Diagonal reflection sheen
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(-116, -150); ctx.lineTo(116, -270); ctx.lineTo(116, -210); ctx.lineTo(-116, -90);
  ctx.closePath();
  ctx.fill();

  // Animated spiderweb cracks
  if (crackProgress > 0.01) {
    const p = Math.min(1, crackProgress);
    const cx = 12, cy = -75;
    const rays = [
      [-115, -180], [-40, -210], [60, -195], [102, -90],
      [98, 45], [55, 210], [-30, 235], [-112, 110], [-118, -30],
    ];
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.88)';
    ctx.lineCap = 'round';
    rays.forEach(([dx, dy], idx) => {
      ctx.lineWidth = idx % 2 === 0 ? 3.2 : 2.0;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + dx * p * 0.55 + (idx % 2 ? 10 : -10), cy + dy * p * 0.55);
      ctx.lineTo(cx + dx * p, cy + dy * p);
      ctx.stroke();
    });
    if (p > 0.4) {
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
      ctx.beginPath();
      ctx.arc(cx, cy, 42 * p, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}
