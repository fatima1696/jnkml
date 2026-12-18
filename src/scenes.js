import { drawTealMan, drawCrimsonMan, roundRect } from './characters.js';
import {
  drawDarkStage, drawSpotlight, drawDustMotes, drawIronChain,
  drawForkRoadStage, drawWoodenSignpost, drawCrackedMirror
} from './environments.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const W = 1080;
const H = 1920;

let TIMELINE = null;
let KEY_SET = new Set();

function cleanTok(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9%]+/gi, '');
}

function easeOutCubic(x) {
  const t = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - t, 3);
}

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function renderScene(shot, u, localT, globalT) {
  let zoom = 1.0;
  let camX = 0;
  let camY = 0;
  let shakeX = 0;
  let shakeY = 0;

  if (shot.scene === 'chains_exhaustion') {
    zoom = lerp(1.0, 1.09, easeOutCubic(u));
    camX = lerp(0, 32, u);
  } else if (shot.scene === 'personal_responsibility') {
    zoom = lerp(1.08, 1.0, easeOutCubic(u));
  } else if (shot.scene === 'support_encourage') {
    zoom = lerp(1.0, 1.08, easeOutCubic(u));
  } else if (shot.scene === 'better_direction') {
    zoom = lerp(1.0, 1.11, easeOutCubic(u));
    camY = lerp(24, -18, u);
  } else if (shot.scene === 'cracked_mirror') {
    zoom = lerp(1.0, 1.10, easeOutCubic(u));
    if (u >= 0.14 && u <= 0.30) {
      const d = 1 - (u - 0.14) / 0.16;
      shakeX = Math.sin(localT * 68) * 14 * d;
      shakeY = Math.cos(localT * 58) * 10 * d;
    }
  } else if (shot.scene === 'broken_chains_sunrise') {
    zoom = lerp(1.0, 1.14, easeOutCubic(u));
    camY = lerp(26, -34, u);
  }

  ctx.save();
  ctx.translate(W / 2 + camX + shakeX, H * 0.56 + camY + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-W / 2, -H * 0.56);

  switch (shot.scene) {
    case 'chains_exhaustion': {
      drawDarkStage(ctx, globalT, 'rgba(71, 85, 105, 0.24)');
      drawSpotlight(ctx, 360, 'warm', 440, 0.44, globalT);
      drawSpotlight(ctx, 790, 'cold', 300, 0.24, globalT);
      // Heavy iron chain connecting crimson man to exhausted teal man
      const sinkY = lerp(0, 56, easeOutCubic(u));
      drawIronChain(ctx, 415, 1345 + sinkY, 735, 1410, 42 - u * 16, false, 0);
      drawCrimsonMan(ctx, { x: 785, y: 1295, scale: 0.96, t: globalT, facing: -1, mood: 'stubborn', lightTint: 'cold', armPose: 'crossed' });
      drawTealMan(ctx, { x: 345, y: 1250 + sinkY, scale: 1.04, t: globalT, facing: 1, mood: 'exhausted', lightTint: 'warm', lean: 0.12 + u * 0.08, armPose: 'pull_chain' });
      drawDustMotes(ctx, globalT, 'rgba(255, 224, 168, ', 32);
      break;
    }

    case 'personal_responsibility': {
      drawDarkStage(ctx, globalT, 'rgba(51, 65, 85, 0.28)');
      drawSpotlight(ctx, 380, 'warm', 420, 0.42, globalT);
      const pull = Math.sin(localT * 4.5) * 8;
      drawIronChain(ctx, 435 + pull, 1335, 725, 1385, 10, false, 0);
      drawCrimsonMan(ctx, { x: 790, y: 1300, scale: 0.98, t: globalT, facing: -1, mood: 'look_away', lightTint: 'cold', armPose: 'crossed' });
      drawTealMan(ctx, { x: 315 + pull, y: 1255, scale: 1.06, t: globalT, facing: 1, mood: 'strain', lightTint: 'warm', lean: -0.10, armPose: 'pull_chain' });
      drawDustMotes(ctx, globalT, 'rgba(226, 232, 240, ', 28);
      break;
    }

    case 'support_encourage': {
      drawForkRoadStage(ctx, globalT, 0.12);
      drawSpotlight(ctx, 520, 'gold', 470, 0.34, globalT);
      drawWoodenSignpost(ctx, 540, 1445, 1.05);
      drawTealMan(ctx, { x: 325, y: 1270, scale: 1.02, t: globalT, facing: 1, mood: 'calm_smile', lightTint: 'gold', armPose: 'offer_hand' });
      drawCrimsonMan(ctx, { x: 765, y: 1275, scale: 1.00, t: globalT, facing: -1, mood: 'look_away', lightTint: 'cold', armPose: 'crossed' });
      drawDustMotes(ctx, globalT, 'rgba(254, 240, 138, ', 30);
      break;
    }

    case 'better_direction': {
      drawForkRoadStage(ctx, globalT, 0.24);
      // Crimson man walking away into the cold left mist
      const walkU = easeOutCubic(u);
      const cx = lerp(420, 275, walkU);
      const cy = lerp(1285, 1145, walkU);
      const cSc = lerp(0.84, 0.56, walkU);
      drawCrimsonMan(ctx, { x: cx, y: cy, scale: cSc, t: globalT, facing: -1, mood: 'stubborn', lightTint: 'cold', armPose: 'walk', facingBack: true });
      // Teal man standing grounded at the fork pointing right toward glowing doorway
      drawTealMan(ctx, { x: 545, y: 1295, scale: 0.98, t: globalT, facing: 1, mood: 'calm', lightTint: 'gold', armPose: 'point_right' });
      drawDustMotes(ctx, globalT, 'rgba(254, 240, 138, ', 34);
      break;
    }

    case 'cracked_mirror': {
      drawDarkStage(ctx, globalT, 'rgba(30, 41, 59, 0.34)');
      drawSpotlight(ctx, 560, 'cold', 420, 0.46, globalT);
      // Teal man calmly standing back in soft shadow (not intervening)
      ctx.save();
      ctx.globalAlpha = 0.56;
      drawTealMan(ctx, { x: 225, y: 1265, scale: 0.78, t: globalT, facing: 1, mood: 'calm', lightTint: 'cold', armPose: 'relaxed' });
      ctx.restore();
      // Cracked standing mirror fracturing right on beat
      const crackP = Math.max(0, (u - 0.12) / 0.24);
      drawCrackedMirror(ctx, 735, 1190, crackP);
      // Crimson man slumped facing the mirror
      drawCrimsonMan(ctx, { x: 485, y: 1285, scale: 1.02, t: globalT, facing: 1, mood: 'sad', lightTint: 'cold', armPose: 'relaxed', slouch: 0.05 });
      drawDustMotes(ctx, globalT, 'rgba(186, 230, 253, ', 28);
      break;
    }

    case 'broken_chains_sunrise':
    default: {
      drawForkRoadStage(ctx, globalT, lerp(0.35, 0.92, easeOutCubic(u)));
      // Distant dark silhouette left behind on left cold road
      ctx.save();
      ctx.globalAlpha = 0.45;
      drawCrimsonMan(ctx, { x: 255, y: 1185, scale: 0.44, t: globalT, facing: -1, mood: 'sad', lightTint: 'cold', armPose: 'crossed' });
      ctx.restore();
      // Teal man walking calmly into the warm golden sunrise & doorway
      const walkU = easeOutCubic(u);
      const tx = lerp(520, 645, walkU);
      const ty = lerp(1365, 1175, walkU);
      const tSc = lerp(1.04, 0.72, walkU);
      drawTealMan(ctx, { x: tx, y: ty, scale: tSc, t: globalT, facing: 1, mood: 'calm', lightTint: 'gold', armPose: 'walk', facingBack: true });
      // Snapped iron chain falling apart in the foreground
      const snapGap = Math.max(0, (u - 0.08) * 1.8);
      drawIronChain(ctx, 180, 1660, 900, 1660, 28, true, Math.min(1, snapGap));
      drawDustMotes(ctx, globalT, 'rgba(254, 240, 138, ', 42);
      break;
    }
  }

  ctx.restore();
}

function drawCaptionsAndChrome(timeSec, frameIdx) {
  const totalFrames = TIMELINE.meta.total_frames;

  // Top dark scrim for guaranteed readability
  const scrim = ctx.createLinearGradient(0, 0, 0, 390);
  scrim.addColorStop(0, 'rgba(8, 8, 12, 0.94)');
  scrim.addColorStop(0.66, 'rgba(8, 8, 12, 0.62)');
  scrim.addColorStop(1, 'rgba(8, 8, 12, 0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, 390);

  // Hairline progress bar
  const bx = 72, by = 46, bw = W - 144;
  roundRect(ctx, bx, by, bw, 5, 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fill();
  const prog = Math.min(1, Math.max(0, frameIdx / Math.max(1, totalFrames - 1)));
  roundRect(ctx, bx, by, Math.max(6, bw * prog), 5, 3);
  ctx.fillStyle = '#fbbf24';
  ctx.fill();

  // Active word-locked caption phrase
  const phrases = TIMELINE.phrases || [];
  let active = null;
  for (const p of phrases) {
    if (timeSec >= p.start - 0.04 && timeSec <= (p.displayEnd || p.end + 0.15)) {
      active = p;
      break;
    }
  }
  if (!active || !active.words || !active.words.length) return;

  const fontSize = 54;
  const lineH = 70;
  const maxW = 910;
  const gap = 16;

  const lines = [];
  let cur = [], curW = 0;
  for (const w of active.words) {
    ctx.font = `900 ${fontSize}px Liberation Sans, DejaVu Sans, sans-serif`;
    const tw = ctx.measureText(w.text).width + 22;
    if (cur.length > 0 && curW + gap + tw > maxW) {
      lines.push({ items: cur, totalW: curW });
      cur = [{ w, tw }];
      curW = tw;
    } else {
      cur.push({ w, tw });
      curW += (cur.length > 1 ? gap : 0) + tw;
    }
  }
  if (cur.length) lines.push({ items: cur, totalW: curW });

  const startY = 218 - ((lines.length - 1) * lineH) / 2;
  lines.forEach((ln, li) => {
    let x = (W - ln.totalW) / 2;
    const y = startY + li * lineH;
    for (const item of ln.items) {
      const w = item.w;
      const isCur = timeSec >= w.start - 0.03 && timeSec <= w.end + 0.08;
      const isPast = timeSec > w.end + 0.08;
      const isKey = KEY_SET.has(cleanTok(w.text));

      ctx.save();
      ctx.font = `${isCur ? 900 : 700} ${fontSize}px Liberation Sans, DejaVu Sans, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const cx = x + item.tw / 2;

      if (isCur && isKey) {
        roundRect(ctx, x - 6, y - 35, item.tw + 12, 70, 13);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.96)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = isCur
        ? (isKey ? '#fde68a' : '#ffffff')
        : isPast
          ? 'rgba(248, 244, 236, 0.90)'
          : 'rgba(218, 212, 202, 0.45)';
      ctx.fillText(w.text, cx, y);
      ctx.restore();
      x += item.tw + gap;
    }
  });
}

window.initTimeline = (tl) => {
  TIMELINE = tl;
  KEY_SET = new Set((tl.keyWords || []).map(cleanTok));
  window.__READY__ = true;
};

window.renderFrame = (frameIdx) => {
  const fps = TIMELINE.meta.fps;
  const globalT = frameIdx / fps;
  const shots = TIMELINE.shots;
  let shot = shots[shots.length - 1];
  for (const s of shots) {
    if (frameIdx >= s.start_frame && frameIdx < s.end_frame) {
      shot = s;
      break;
    }
  }
  const localF = Math.max(0, frameIdx - shot.start_frame);
  const u = Math.min(1, localF / Math.max(1, shot.frame_count - 1));
  renderScene(shot, u, localF / fps, globalT);
  drawCaptionsAndChrome(globalT, frameIdx);
};
