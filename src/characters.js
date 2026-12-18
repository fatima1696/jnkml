export function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

const RIM = {
  warm:    { edge: 'rgba(255, 224, 165, 0.78)' },
  gold:    { edge: 'rgba(254, 240, 138, 0.88)' },
  cold:    { edge: 'rgba(148, 197, 255, 0.76)' },
  crimson: { edge: 'rgba(252, 165, 165, 0.78)' },
};

export function solve2BoneIK(sx, sy, tx, ty, L1, L2, bendDir = 1) {
  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.max(8, Math.min(L1 + L2 - 1, Math.hypot(dx, dy)));
  const baseAng = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist)));
  const ang1 = baseAng + bendDir * Math.acos(cosA);
  const ex = sx + Math.cos(ang1) * L1;
  const ey = sy + Math.sin(ang1) * L1;
  const ang2 = Math.atan2(ty - ey, tx - ex);
  return { ex, ey, ang1, ang2 };
}

function drawSleeve(ctx, x0, y0, x1, y1, w0, w1, dark, light, rimEdge, cuff = false) {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const len = Math.hypot(x1 - x0, y1 - y0);
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(ang);

  const g = ctx.createLinearGradient(0, -w0, 0, w0);
  g.addColorStop(0, light);
  g.addColorStop(0.55, dark);
  g.addColorStop(1, '#09090c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, w0, Math.PI * 0.5, Math.PI * 1.5);
  ctx.lineTo(len, -w1);
  ctx.arc(len, 0, w1, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(len * 0.36, -w0 * 0.42);
  ctx.quadraticCurveTo(len * 0.54, 0, len * 0.46, w1 * 0.52);
  ctx.stroke();

  ctx.strokeStyle = rimEdge;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(4, -w0 + 1.5);
  ctx.lineTo(len - 4, -w1 + 1.5);
  ctx.stroke();

  if (cuff) {
    ctx.fillStyle = dark;
    roundRect(ctx, len - 17, -w1 - 1, 19, w1 * 2 + 2, 5);
    ctx.fill();
  }
  ctx.restore();
}

function drawHand(ctx, x, y, ang, pose = 'relaxed') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const g = ctx.createLinearGradient(0, -16, 34, 16);
  g.addColorStop(0, '#ebb494');
  g.addColorStop(1, '#bd8060');
  ctx.fillStyle = g;

  if (pose === 'grip') {
    roundRect(ctx, -8, -17, 34, 34, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110,56,36,0.48)';
    ctx.lineWidth = 2;
    for (let i = -7; i <= 7; i += 7) {
      ctx.beginPath(); ctx.moveTo(6, i); ctx.lineTo(24, i); ctx.stroke();
    }
  } else if (pose === 'point') {
    roundRect(ctx, -6, -14, 32, 28, 11);
    ctx.fill();
    roundRect(ctx, 16, -13, 42, 10, 5);
    ctx.fill();
    roundRect(ctx, 4, -20, 20, 9, 4.5);
    ctx.fill();
  } else if (pose === 'open') {
    roundRect(ctx, -6, -16, 28, 32, 11);
    ctx.fill();
    [-12, -4, 4, 11].forEach((fy, idx) => {
      roundRect(ctx, 15, fy - 3.2, [24, 29, 27, 21][idx], 6.8, 3.4);
      ctx.fill();
    });
    ctx.save();
    ctx.translate(6, -14);
    ctx.rotate(-0.62);
    roundRect(ctx, 0, -4, 20, 8.5, 4);
    ctx.fill();
    ctx.restore();
  } else {
    roundRect(ctx, -6, -13, 26, 26, 10);
    ctx.fill();
    roundRect(ctx, 13, -11, 22, 7.5, 3.8); ctx.fill();
    roundRect(ctx, 14, -2.5, 25, 7.5, 3.8); ctx.fill();
    roundRect(ctx, 13, 6, 20, 7, 3.5); ctx.fill();
  }
  ctx.restore();
}

export function drawSweatDrop(ctx, x, y, sc = 1, alpha = 0.9) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(-2, 4, 1, 0, 2, 13);
  g.addColorStop(0, '#e0f2fe');
  g.addColorStop(0.65, '#7dd3fc');
  g.addColorStop(1, 'rgba(56,189,248,0.35)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.bezierCurveTo(9, 0, 9.5, 12, 0, 12);
  ctx.bezierCurveTo(-9.5, 12, -9, 0, 0, -13);
  ctx.fill();
  ctx.restore();
}

function drawHead(ctx, { mood, t, isCrimson = false, lightTint = 'warm', facingBack = false }) {
  const rim = RIM[lightTint] || RIM.warm;

  // Neck
  const neckG = ctx.createLinearGradient(-22, -12, 24, 44);
  neckG.addColorStop(0, '#d99e7e');
  neckG.addColorStop(1, '#a86e52');
  ctx.fillStyle = neckG;
  ctx.beginPath();
  ctx.moveTo(-22, -12);
  ctx.lineTo(-25, 46);
  ctx.quadraticCurveTo(0, 58, 25, 46);
  ctx.lineTo(22, -12);
  ctx.closePath();
  ctx.fill();

  if (facingBack) {
    // Clean rear-view head & hair for walking away shots
    const hairG = ctx.createRadialGradient(-10, -110, 12, 0, -90, 92);
    hairG.addColorStop(0, isCrimson ? '#3d2b24' : '#35261f');
    hairG.addColorStop(1, '#120d0c');
    ctx.fillStyle = hairG;
    ctx.beginPath();
    ctx.ellipse(0, -88, 62, 74, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rim.edge;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, -88, 61, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
    return;
  }

  // Ears
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#d6997a';
    ctx.beginPath();
    ctx.ellipse(sx * 58, -72, 10, 18, sx * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sculpted Face Contour
  const skinG = ctx.createRadialGradient(-14, -96, 12, 0, -76, 94);
  skinG.addColorStop(0, '#f7ccb0');
  skinG.addColorStop(0.65, '#e5ad8c');
  skinG.addColorStop(1, '#bc8062');
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, -154);
  ctx.bezierCurveTo(44, -154, 60, -128, 58, -82);
  ctx.bezierCurveTo(57, -54, 48, -28, 30, -10);
  ctx.bezierCurveTo(16, 2, -16, 2, -30, -10);
  ctx.bezierCurveTo(-48, -28, -57, -54, -58, -82);
  ctx.bezierCurveTo(-60, -128, -44, -154, 0, -154);
  ctx.closePath();
  ctx.fillStyle = skinG;
  ctx.fill();
  ctx.clip();

  if (isCrimson) {
    const sg = ctx.createLinearGradient(0, -44, 0, 4);
    sg.addColorStop(0, 'rgba(40,28,26,0)');
    sg.addColorStop(1, 'rgba(40,28,26,0.22)');
    ctx.fillStyle = sg;
    ctx.fillRect(-60, -44, 120, 52);
  }
  ctx.strokeStyle = rim.edge;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -80, 57, -Math.PI * 0.85, -Math.PI * 0.15);
  ctx.stroke();
  ctx.restore();

  // Eyes with natural blink
  const blink = ((t + (isCrimson ? 1.5 : 0.3)) % 3.6) > 3.47;
  const eyeRy = blink ? 1.1 : (mood === 'strain' ? 5.6 : 7.8);
  for (const sx of [-1, 1]) {
    const ex = sx * 22;
    const ey = -78;
    if (!blink) {
      ctx.fillStyle = '#fcfaf8';
      ctx.beginPath(); ctx.ellipse(ex, ey, 12.2, eyeRy, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#34221a';
      ctx.beginPath(); ctx.arc(ex + (mood === 'look_away' ? 3 : 0), ey, 5.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#110d0c';
      ctx.beginPath(); ctx.arc(ex + (mood === 'look_away' ? 3 : 0), ey, 3.0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.arc(ex - 2, ey - 2, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#1f1716';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 13, ey + 0.5);
    ctx.quadraticCurveTo(ex, ey - eyeRy - 2, ex + 13, ey + 0.5);
    ctx.stroke();
  }

  // Eyebrows
  ctx.fillStyle = '#241915';
  const brow = (sx, yI, yO, arch) => {
    ctx.beginPath();
    ctx.moveTo(sx * 9, yI);
    ctx.quadraticCurveTo(sx * 24, arch - 3.5, sx * 38, yO);
    ctx.quadraticCurveTo(sx * 24, arch + 2.5, sx * 9, yI + 6);
    ctx.closePath();
    ctx.fill();
  };
  if (mood === 'strain' || mood === 'stubborn') {
    brow(-1, -90, -101, -98);
    brow(1, -90, -101, -98);
  } else if (mood === 'exhausted' || mood === 'sad') {
    brow(-1, -101, -93, -97);
    brow(1, -101, -93, -97);
  } else {
    brow(-1, -97, -96, -100);
    brow(1, -97, -96, -100);
  }

  // Nose
  ctx.strokeStyle = 'rgba(116,62,42,0.52)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-8, -53); ctx.quadraticCurveTo(0, -48, 8, -53);
  ctx.stroke();

  // Mouth
  ctx.strokeStyle = '#743b30';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'exhausted' || mood === 'strain') {
    ctx.moveTo(-16, -28); ctx.quadraticCurveTo(0, -34, 16, -28);
  } else if (mood === 'calm_smile') {
    ctx.moveTo(-16, -32); ctx.quadraticCurveTo(0, -25, 16, -32);
  } else {
    ctx.moveTo(-16, -30); ctx.quadraticCurveTo(0, -29, 16, -30);
  }
  ctx.stroke();

  // Hair
  const hairG = ctx.createLinearGradient(-62, -174, 62, -78);
  hairG.addColorStop(0, isCrimson ? '#382721' : '#2e211b');
  hairG.addColorStop(1, '#140f0d');
  ctx.fillStyle = hairG;
  ctx.beginPath();
  ctx.moveTo(-60, -82);
  ctx.bezierCurveTo(-70, -142, -40, -174, 6, -172);
  ctx.bezierCurveTo(54, -170, 72, -138, 60, -80);
  ctx.bezierCurveTo(52, -112, 38, -124, 14, -126);
  ctx.bezierCurveTo(-18, -128, -44, -118, -60, -82);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = rim.edge;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-30, -152); ctx.quadraticCurveTo(6, -163, 40, -146);
  ctx.stroke();

  if (mood === 'exhausted' || mood === 'strain') {
    drawSweatDrop(ctx, 42, -102 + ((t * 32) % 24), 0.88, 0.92);
  }
}

export function drawTealMan(ctx, {
  x, y, scale = 1, t = 0, facing = 1, mood = 'calm', lightTint = 'warm',
  lean = 0, facingBack = false, armPose = 'relaxed', lTarget = null, rTarget = null
}) {
  const rim = RIM[lightTint] || RIM.warm;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);
  ctx.rotate(lean);

  const breathe = Math.sin(t * 2.1) * 2.6;
  const tremor = mood === 'strain' ? Math.sin(t * 28) * 1.4 : 0;
  ctx.translate(tremor, breathe);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.ellipse(0, 345, 138, 24, 0, 0, Math.PI * 2); ctx.fill();

  // Arm IK targets
  let lh = lTarget || { x: -124, y: 270, pose: 'relaxed' };
  let rh = rTarget || { x: 124, y: 270, pose: 'relaxed' };
  if (armPose === 'pull_chain') {
    lh = { x: 118, y: 120 + Math.sin(t * 5) * 4, pose: 'grip' };
    rh = { x: 162, y: 148 + Math.sin(t * 5 + 0.5) * 4, pose: 'grip' };
  } else if (armPose === 'offer_hand') {
    lh = { x: -122, y: 265, pose: 'relaxed' };
    rh = { x: 198, y: 140 + Math.sin(t * 2.6) * 5, pose: 'open' };
  } else if (armPose === 'point_right') {
    lh = { x: -120, y: 268, pose: 'relaxed' };
    rh = { x: 215, y: 108 + Math.sin(t * 2.4) * 4, pose: 'point' };
  } else if (armPose === 'walk') {
    const sw = Math.sin(t * 5.2) * 26;
    lh = { x: -122 + sw * 0.4, y: 266 + sw * 0.35, pose: 'relaxed' };
    rh = { x: 122 - sw * 0.4, y: 266 - sw * 0.35, pose: 'relaxed' };
  }

  const lIK = solve2BoneIK(-92, 58, lh.x, lh.y, 112, 108, 1);
  const rIK = solve2BoneIK(92, 58, rh.x, rh.y, 112, 108, -1);

  drawSleeve(ctx, -92, 58, lIK.ex, lIK.ey, 30, 24, '#145a69', '#258ea3', rim.edge);
  drawSleeve(ctx, 92, 58, rIK.ex, rIK.ey, 30, 24, '#145a69', '#258ea3', rim.edge);

  // Tailored Teal Sweater Torso
  const tg = ctx.createLinearGradient(-106, 24, 106, 336);
  tg.addColorStop(0, '#2795aa');
  tg.addColorStop(0.54, '#176b7d');
  tg.addColorStop(1, '#0b3a45');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(-98, 336);
  ctx.bezierCurveTo(-110, 194, -112, 98, -92, 48);
  ctx.quadraticCurveTo(0, 16, 92, 48);
  ctx.bezierCurveTo(112, 98, 110, 194, 98, 336);
  ctx.closePath();
  ctx.fill();

  if (!facingBack) {
    ctx.fillStyle = '#1f2830';
    ctx.beginPath();
    ctx.moveTo(-34, 34); ctx.lineTo(-42, 64); ctx.lineTo(-8, 76); ctx.lineTo(0, 58);
    ctx.lineTo(8, 76); ctx.lineTo(42, 64); ctx.lineTo(34, 34);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = rim.edge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-92, 48); ctx.quadraticCurveTo(-44, 28, -32, 34);
  ctx.moveTo(32, 34); ctx.quadraticCurveTo(44, 28, 92, 48);
  ctx.stroke();

  drawSleeve(ctx, lIK.ex, lIK.ey, lh.x, lh.y, 23, 19, '#145a69', '#258ea3', rim.edge, true);
  drawSleeve(ctx, rIK.ex, rIK.ey, rh.x, rh.y, 23, 19, '#145a69', '#258ea3', rim.edge, true);
  drawHand(ctx, lh.x, lh.y, lIK.ang2, lh.pose);
  drawHand(ctx, rh.x, rh.y, rIK.ang2, rh.pose);

  ctx.save();
  ctx.rotate(mood === 'exhausted' ? 0.10 : Math.sin(t * 1.4) * 0.018);
  drawHead(ctx, { mood, t, isCrimson: false, lightTint, facingBack });
  ctx.restore();

  ctx.restore();
}

export function drawCrimsonMan(ctx, {
  x, y, scale = 1, t = 0, facing = 1, mood = 'stubborn', lightTint = 'cold',
  armPose = 'crossed', facingBack = false, slouch = 0
}) {
  const rim = RIM[lightTint] || RIM.cold;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);
  ctx.rotate(slouch);

  const breathe = Math.sin(t * 1.9 + 1.1) * 2.2;
  ctx.translate(0, breathe);

  ctx.fillStyle = 'rgba(0,0,0,0.44)';
  ctx.beginPath(); ctx.ellipse(0, 345, 144, 24, 0, 0, Math.PI * 2); ctx.fill();

  const blazerG = ctx.createLinearGradient(-114, 24, 114, 340);
  blazerG.addColorStop(0, '#be3439');
  blazerG.addColorStop(0.55, '#8c2026');
  blazerG.addColorStop(1, '#4d1014');

  if (armPose === 'walk') {
    const sw = Math.sin(t * 4.8) * 22;
    const lh = { x: -124 + sw * 0.35, y: 268 + sw * 0.3, pose: 'relaxed' };
    const rh = { x: 124 - sw * 0.35, y: 268 - sw * 0.3, pose: 'relaxed' };
    const lIK = solve2BoneIK(-96, 58, lh.x, lh.y, 114, 108, 1);
    const rIK = solve2BoneIK(96, 58, rh.x, rh.y, 114, 108, -1);
    drawSleeve(ctx, -96, 58, lIK.ex, lIK.ey, 31, 25, '#7c1c22', '#b83238', rim.edge);
    drawSleeve(ctx, 96, 58, rIK.ex, rIK.ey, 31, 25, '#7c1c22', '#b83238', rim.edge);
    ctx.fillStyle = blazerG;
    ctx.beginPath();
    ctx.moveTo(-102, 340); ctx.bezierCurveTo(-116, 194, -118, 96, -96, 46);
    ctx.quadraticCurveTo(0, 14, 96, 46); ctx.bezierCurveTo(118, 96, 116, 194, 102, 340);
    ctx.closePath(); ctx.fill();
    drawSleeve(ctx, lIK.ex, lIK.ey, lh.x, lh.y, 24, 20, '#7c1c22', '#b83238', rim.edge, true);
    drawSleeve(ctx, rIK.ex, rIK.ey, rh.x, rh.y, 24, 20, '#7c1c22', '#b83238', rim.edge, true);
    drawHand(ctx, lh.x, lh.y, lIK.ang2, 'relaxed');
    drawHand(ctx, rh.x, rh.y, rIK.ang2, 'relaxed');
  } else {
    // Torso
    ctx.fillStyle = blazerG;
    ctx.beginPath();
    ctx.moveTo(-102, 340); ctx.bezierCurveTo(-116, 194, -118, 96, -96, 46);
    ctx.quadraticCurveTo(0, 14, 96, 46); ctx.bezierCurveTo(118, 96, 116, 194, 102, 340);
    ctx.closePath(); ctx.fill();

    if (!facingBack) {
      ctx.fillStyle = '#1a171c';
      ctx.beginPath(); ctx.moveTo(-34, 34); ctx.lineTo(0, 178); ctx.lineTo(34, 34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#cc3e43';
      ctx.beginPath(); ctx.moveTo(-34, 34); ctx.lineTo(-70, 114); ctx.lineTo(-38, 122); ctx.lineTo(0, 184); ctx.lineTo(-20, 40); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(34, 34); ctx.lineTo(70, 114); ctx.lineTo(38, 122); ctx.lineTo(0, 184); ctx.lineTo(20, 40); ctx.closePath(); ctx.fill();
    }

    if (armPose === 'crossed') {
      // Arms firmly crossed across chest (refusing to budge)
      drawSleeve(ctx, -96, 58, -86, 174, 30, 24, '#7c1c22', '#b83238', rim.edge);
      drawSleeve(ctx, 96, 58, 86, 174, 30, 24, '#7c1c22', '#b83238', rim.edge);
      drawSleeve(ctx, -86, 174, 62, 162, 24, 21, '#6e181d', '#a92c32', rim.edge, true);
      drawSleeve(ctx, 86, 174, -56, 184, 24, 21, '#7c1c22', '#b83238', rim.edge, true);
    } else {
      const lh = { x: -124, y: 274, pose: 'relaxed' };
      const rh = { x: 124, y: 274, pose: 'relaxed' };
      const lIK = solve2BoneIK(-96, 58, lh.x, lh.y, 114, 108, 1);
      const rIK = solve2BoneIK(96, 58, rh.x, rh.y, 114, 108, -1);
      drawSleeve(ctx, -96, 58, lIK.ex, lIK.ey, 30, 24, '#7c1c22', '#b83238', rim.edge);
      drawSleeve(ctx, 96, 58, rIK.ex, rIK.ey, 30, 24, '#7c1c22', '#b83238', rim.edge);
      drawSleeve(ctx, lIK.ex, lIK.ey, lh.x, lh.y, 24, 20, '#7c1c22', '#b83238', rim.edge, true);
      drawSleeve(ctx, rIK.ex, rIK.ey, rh.x, rh.y, 24, 20, '#7c1c22', '#b83238', rim.edge, true);
      drawHand(ctx, lh.x, lh.y, lIK.ang2, 'relaxed');
      drawHand(ctx, rh.x, rh.y, rIK.ang2, 'relaxed');
    }
  }

  ctx.strokeStyle = rim.edge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-96, 46); ctx.quadraticCurveTo(-48, 24, -34, 34);
  ctx.moveTo(34, 34); ctx.quadraticCurveTo(48, 24, 96, 46);
  ctx.stroke();

  ctx.save();
  ctx.rotate(mood === 'look_away' ? -0.08 : 0);
  drawHead(ctx, { mood, t, isCrimson: true, lightTint, facingBack });
  ctx.restore();

  ctx.restore();
}
