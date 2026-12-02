// TILL & BLOOM — all drawing.
// One job: turn the state into pictures on the 1280x720 canvas — garden,
// cottage, pump, tree, beds and crops at five growth stages, the gardener,
// the HUD (coins, calendar, clock, seed and harvest inventory), and the
// title / summary / festival panels. Nothing here changes the state.
'use strict';

const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

/** Clickable rects, shared with main.js so clicks land where the art is. */
const TITLE_START = { x: 540, y: 470, w: 200, h: 54 };
const SUMMARY_CONTINUE = { x: 540, y: 436, w: 200, h: 50 };
const FESTIVAL_RESTART = { x: 540, y: 486, w: 200, h: 50 };
const END_DAY_BTN = { x: 1152, y: 626, w: 112, h: 56 };

function seedChipRect(i) {
  return { x: 24 + i * 136, y: 626, w: 128, h: 56 };
}
function harvestBoxRect(i) {
  return { x: 576 + i * 76, y: 626, w: 68, h: 56 };
}
function toolChipRect(i) {
  return { x: 896 + i * 80, y: 626, w: 72, h: 56 };
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function lerpColor(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const mix = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return 'rgb(' + mix[0] + ',' + mix[1] + ',' + mix[2] + ')';
}

function text(ctx, str, x, y, size, color, weight, align) {
  ctx.font = (weight || '400') + ' ' + size + 'px ' + FONT;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawSkyAndGrass(ctx, state) {
  const season = seasonByIndex(state.seasonIndex);
  const g = ctx.createLinearGradient(0, 0, 0, LAYOUT.height);
  g.addColorStop(0, season.skyTop);
  g.addColorStop(0.55, season.skyBottom);
  g.addColorStop(0.56, '#79b264');
  g.addColorStop(1, '#5d9c4e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  // mown stripes on the grass
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 8; i += 1) {
    if (i % 2 === 0) ctx.fillRect(0, LAYOUT.hudTop + i * 70, LAYOUT.width, 70);
  }
  // flower border along the bottom of the garden
  const flowers = ['#f27ba7', '#f7c531', '#ffffff', '#b678e6'];
  for (let x = 30; x < LAYOUT.width - 20; x += 46) {
    ctx.fillStyle = flowers[(x / 46 | 0) % flowers.length];
    ctx.beginPath();
    ctx.arc(x, 584, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7c531';
    ctx.beginPath();
    ctx.arc(x, 584, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFence(ctx) {
  const f = LAYOUT.fence;
  ctx.strokeStyle = '#8a6d3b';
  ctx.lineWidth = 5;
  ctx.strokeRect(f.x, f.y, f.w, f.h);
  ctx.fillStyle = '#a8844c';
  const posts = 14;
  for (let i = 0; i <= posts; i += 1) {
    const x = f.x + (f.w / posts) * i;
    ctx.fillRect(x - 3, f.y - 6, 6, 14);
    ctx.fillRect(x - 3, f.y + f.h - 8, 6, 14);
  }
  for (let i = 0; i <= 10; i += 1) {
    const y = f.y + (f.h / 10) * i;
    ctx.fillRect(f.x - 6, y - 3, 14, 6);
    ctx.fillRect(f.x + f.w - 8, y - 3, 14, 6);
  }
}

function drawPath(ctx) {
  ctx.fillStyle = '#d9c49a';
  ctx.beginPath();
  ctx.moveTo(166, 272);
  ctx.lineTo(200, 272);
  ctx.lineTo(200, 470);
  ctx.lineTo(330, 470);
  ctx.lineTo(330, 500);
  ctx.lineTo(166, 500);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.ellipse(183, 300 + i * 32, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCottage(ctx) {
  const c = LAYOUT.cottage;
  // walls
  ctx.fillStyle = '#f2e3c0';
  ctx.fillRect(c.x + 8, c.y + 60, c.w - 16, c.h - 60);
  ctx.strokeStyle = '#b89a6a';
  ctx.lineWidth = 2;
  ctx.strokeRect(c.x + 8, c.y + 60, c.w - 16, c.h - 60);
  // roof
  ctx.fillStyle = '#c65a3a';
  ctx.beginPath();
  ctx.moveTo(c.x - 6, c.y + 66);
  ctx.lineTo(c.x + c.w / 2, c.y + 2);
  ctx.lineTo(c.x + c.w + 6, c.y + 66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a84a2e';
  ctx.beginPath();
  ctx.moveTo(c.x + c.w / 2, c.y + 2);
  ctx.lineTo(c.x + c.w + 6, c.y + 66);
  ctx.lineTo(c.x + c.w - 30, c.y + 66);
  ctx.closePath();
  ctx.fill();
  // chimney
  ctx.fillStyle = '#8a6d5a';
  ctx.fillRect(c.x + c.w - 58, c.y + 8, 22, 44);
  // door (the seed shop)
  const dx = c.x + c.w / 2 - 24;
  const dy = c.y + c.h - 78;
  ctx.fillStyle = '#7a4a21';
  rr(ctx, dx, dy, 48, 78, 6);
  ctx.fill();
  ctx.fillStyle = '#f7c531';
  ctx.beginPath();
  ctx.arc(dx + 38, dy + 40, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // window
  ctx.fillStyle = '#bfe8ff';
  ctx.fillRect(c.x + 28, c.y + 88, 44, 40);
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 3;
  ctx.strokeRect(c.x + 28, c.y + 88, 44, 40);
  ctx.beginPath();
  ctx.moveTo(c.x + 50, c.y + 88);
  ctx.lineTo(c.x + 50, c.y + 128);
  ctx.moveTo(c.x + 28, c.y + 108);
  ctx.lineTo(c.x + 72, c.y + 108);
  ctx.stroke();
  // shop sign
  ctx.fillStyle = '#fff8e6';
  rr(ctx, c.x + 96, c.y + 92, 96, 30, 8);
  ctx.fill();
  ctx.strokeStyle = '#b89a6a';
  ctx.lineWidth = 2;
  rr(ctx, c.x + 96, c.y + 92, 96, 30, 8);
  ctx.stroke();
  text(ctx, '种子店', c.x + 144, c.y + 108, 16, '#7a4a21', '700', 'center');
}

function drawPump(ctx) {
  const p = LAYOUT.pump;
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(p.x + p.w / 2, p.y + p.h - 4, 44, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // body
  ctx.fillStyle = '#3f7fbf';
  rr(ctx, p.x + 28, p.y + 30, 48, 82, 8);
  ctx.fill();
  ctx.fillStyle = '#2f639a';
  ctx.fillRect(p.x + 28, p.y + 30, 48, 10);
  // spout
  ctx.strokeStyle = '#2f639a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(p.x + 28, p.y + 48);
  ctx.lineTo(p.x + 6, p.y + 48);
  ctx.lineTo(p.x + 6, p.y + 78);
  ctx.stroke();
  // handle
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(p.x + 76, p.y + 34);
  ctx.lineTo(p.x + 96, p.y + 14);
  ctx.stroke();
  // bucket + puddle
  ctx.fillStyle = '#8a6d3b';
  ctx.beginPath();
  ctx.moveTo(p.x + 2, p.y + 92);
  ctx.lineTo(p.x + 26, p.y + 92);
  ctx.lineTo(p.x + 22, p.y + 112);
  ctx.lineTo(p.x + 6, p.y + 112);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7cc0f0';
  ctx.beginPath();
  ctx.ellipse(p.x + 14, p.y + 92, 11, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '水泵', p.x + p.w / 2, p.y + 14, 14, '#1f4a6e', '700', 'center');
}

function drawTree(ctx) {
  const t = LAYOUT.tree;
  const cx = t.x + t.w / 2;
  ctx.fillStyle = '#6e4a2f';
  ctx.fillRect(cx - 12, t.y + 60, 24, 90);
  const blobs = [
    [cx - 42, t.y + 30, 40], [cx + 42, t.y + 30, 40],
    [cx, t.y - 6, 52], [cx - 18, t.y + 52, 34], [cx + 20, t.y + 52, 34],
  ];
  for (let i = 0; i < blobs.length; i += 1) {
    ctx.fillStyle = i % 2 ? '#4c9a4c' : '#5da85a';
    ctx.beginPath();
    ctx.arc(blobs[i][0], blobs[i][1], blobs[i][2], 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e2574c';
  const apples = [[cx - 30, t.y + 20], [cx + 26, t.y + 44], [cx + 2, t.y - 2], [cx - 48, t.y + 48]];
  for (let i = 0; i < apples.length; i += 1) {
    ctx.beginPath();
    ctx.arc(apples[i][0], apples[i][1], 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLeaves(ctx, cx, cy, size, color, droop) {
  ctx.fillStyle = color;
  const tilt = droop ? 0.9 : 0.35;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-tilt);
  ctx.beginPath();
  ctx.ellipse(-size * 0.45, 0, size * 0.55, size * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(tilt * 2);
  ctx.beginPath();
  ctx.ellipse(size * 0.45, 0, size * 0.55, size * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** One plant of `crop` at growth `stage`, centred at (cx, cy) on the soil. */
function drawCrop(ctx, crop, stage, cx, cy, wilted) {
  const leaf = wilted ? '#8a7a52' : crop.leaf;
  const stem = wilted ? '#7a6a44' : crop.stem;
  const fruit = wilted ? '#9a8a6a' : crop.fruit;
  const dark = wilted ? '#6e5f42' : crop.fruitDark;
  if (stage === 0) {
    ctx.fillStyle = '#4a3220';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6d3b';
    ctx.beginPath();
    ctx.arc(cx - 3, cy - 2, 1.8, 0, Math.PI * 2);
    ctx.arc(cx + 3, cy - 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.strokeStyle = stem;
  ctx.lineWidth = 3;
  if (crop.id === 'sunflower' && stage >= 3) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - 46);
    ctx.stroke();
    drawLeaves(ctx, cx, cy - 22, 14, leaf, wilted);
    if (stage === 4) {
      // big yellow head
      ctx.fillStyle = fruit;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * 13, cy - 52 + Math.sin(a) * 13, 7, 4, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(cx, cy - 52, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = leaf;
      ctx.beginPath();
      ctx.arc(cx, cy - 50, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (stage === 1) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - 10);
    ctx.stroke();
    drawLeaves(ctx, cx, cy - 12, 10, leaf, wilted);
    return;
  }
  if (stage === 2) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - 16);
    ctx.stroke();
    drawLeaves(ctx, cx, cy - 10, 14, leaf, wilted);
    drawLeaves(ctx, cx, cy - 18, 11, leaf, wilted);
    return;
  }
  // stage 3 and 4: full plant, fruit only when ripe
  if (crop.id === 'pumpkin') {
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy);
    ctx.quadraticCurveTo(cx, cy - 12, cx + 14, cy);
    ctx.stroke();
    drawLeaves(ctx, cx - 8, cy - 8, 13, leaf, wilted);
    drawLeaves(ctx, cx + 8, cy - 6, 13, leaf, wilted);
    if (stage === 4) {
      ctx.fillStyle = fruit;
      ctx.beginPath();
      ctx.ellipse(cx - 6, cy - 4, 11, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + 10, cy - 2, 8, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy - 11);
      ctx.lineTo(cx - 6, cy + 3);
      ctx.moveTo(cx + 10, cy - 8);
      ctx.lineTo(cx + 10, cy + 3);
      ctx.stroke();
    }
    return;
  }
  if (crop.id === 'tomato') {
    drawLeaves(ctx, cx, cy - 8, 18, leaf, wilted);
    drawLeaves(ctx, cx, cy - 20, 15, leaf, wilted);
    if (stage === 4) {
      ctx.fillStyle = fruit;
      const spots = [[-10, -10], [8, -16], [2, -4]];
      for (let i = 0; i < spots.length; i += 1) {
        ctx.beginPath();
        ctx.arc(cx + spots[i][0], cy + spots[i][1], 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(cx - 12, cy - 12, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  // radish: leaves above, orange root showing at the soil line when ripe
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy - 18);
  ctx.stroke();
  drawLeaves(ctx, cx, cy - 20, 15, leaf, wilted);
  if (stage === 4) {
    ctx.fillStyle = fruit;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBed(ctx, state, index, highlight) {
  const col = index % LAYOUT.beds.cols;
  const row = Math.floor(index / LAYOUT.beds.cols);
  const r = bedRect(col, row);
  const bed = state.beds[index];
  const wet = bed.moisture / 100;
  ctx.fillStyle = lerpColor('#c49a6b', '#5d4128', wet);
  rr(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  rr(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.stroke();
  // furrows
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 2; i += 1) {
    const y = r.y + (r.h / 3) * i;
    ctx.beginPath();
    ctx.moveTo(r.x + 8, y);
    ctx.lineTo(r.x + r.w - 8, y);
    ctx.stroke();
  }
  // dry cracks: jagged zigzag lines, not arrows
  if (bed.moisture < MOISTURE_GROW_MIN) {
    ctx.strokeStyle = 'rgba(60,35,15,0.55)';
    ctx.lineWidth = 1.5;
    const crack = (x0, y0) => {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + 9, y0 + 7);
      ctx.lineTo(x0 + 2, y0 + 14);
      ctx.lineTo(x0 + 11, y0 + 21);
      ctx.lineTo(x0 + 4, y0 + 28);
      ctx.stroke();
    };
    crack(r.x + 22, r.y + 10);
    crack(r.x + 118, r.y + 44);
    // droplet badge
    ctx.fillStyle = '#5aa9e6';
    ctx.beginPath();
    ctx.moveTo(r.x + r.w - 16, r.y + 6);
    ctx.quadraticCurveTo(r.x + r.w - 6, r.y + 18, r.x + r.w - 16, r.y + 24);
    ctx.quadraticCurveTo(r.x + r.w - 26, r.y + 18, r.x + r.w - 16, r.y + 6);
    ctx.fill();
  }
  // crops: three plants across the bed
  if (bed.crop) {
    const crop = cropById(bed.crop);
    const stage = growthStage(crop, bed.age);
    const cy = r.y + r.h - 16;
    drawCrop(ctx, crop, stage, r.x + 42, cy, bed.wilted);
    drawCrop(ctx, crop, stage, r.x + r.w / 2, cy - 4, bed.wilted);
    drawCrop(ctx, crop, stage, r.x + r.w - 42, cy, bed.wilted);
    if (bed.wilted) {
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.arc(r.x + r.w - 16, r.y + 16, 11, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, '!', r.x + r.w - 16, r.y + 17, 15, '#ffffff', '800', 'center');
    } else if (stage === 4) {
      // ripe glow only: the fruit itself says the bed is ready, and a label
      // would sit on top of tall crops such as sunflower heads
      const pulse = state.frozen ? 0.5 : (Math.sin(state.now * 4) + 1) / 2;
      ctx.strokeStyle = 'rgba(247,197,49,' + (0.35 + pulse * 0.45) + ')';
      ctx.lineWidth = 3;
      rr(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 9);
      ctx.stroke();
    }
  }
  if (highlight) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 12);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawWaterFx(ctx, state) {
  if (!state.waterFx) return;
  const c = bedCenter(state.waterFx.bed);
  ctx.strokeStyle = 'rgba(124,192,240,0.9)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const x = c.x - 40 + i * 20;
    ctx.beginPath();
    ctx.moveTo(x, c.y - 58);
    ctx.lineTo(x - 3, c.y - 38);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(124,192,240,0.5)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 20, 40, 6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, state) {
  for (let i = 0; i < state.particles.length; i += 1) {
    const p = state.particles[i];
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, state) {
  if (state.weather !== 'rain' || state.screen !== 'play') return;
  ctx.strokeStyle = 'rgba(174,194,224,0.7)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < state.rainDrops.length; i += 1) {
    const d = state.rainDrops[i];
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 4, d.y + 16);
    ctx.stroke();
  }
}

function drawSunIcon(ctx, x, y, r) {
  ctx.fillStyle = '#f7c531';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f7c531';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2));
    ctx.lineTo(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6));
    ctx.stroke();
  }
}

function drawCloudIcon(ctx, x, y, s) {
  ctx.fillStyle = '#e8eef5';
  ctx.beginPath();
  ctx.arc(x, y, 9 * s, 0, Math.PI * 2);
  ctx.arc(x + 10 * s, y - 3 * s, 7 * s, 0, Math.PI * 2);
  ctx.arc(x + 20 * s, y, 8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 9 * s, y, 30 * s, 7 * s);
}

function drawTopHud(ctx, state) {
  ctx.fillStyle = 'rgba(255,251,240,0.94)';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.hudTop);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(0, LAYOUT.hudTop - 2, LAYOUT.width, 2);
  text(ctx, 'TILL & BLOOM', 24, 30, 21, '#2f5d23', '800');

  const season = seasonByIndex(state.seasonIndex);
  ctx.fillStyle = season.color;
  rr(ctx, 268, 10, 196, 26, 13);
  ctx.fill();
  text(ctx, season.name + ' · 第 ' + state.day + ' / ' + DAYS_PER_SEASON + ' 天', 366, 24, 15, '#ffffff', '700', 'center');
  const fav = cropById(season.fav);
  ctx.fillStyle = '#fff3c4';
  rr(ctx, 476, 10, 218, 26, 13);
  ctx.fill();
  ctx.strokeStyle = season.deep;
  ctx.lineWidth = 1.5;
  rr(ctx, 476, 10, 218, 26, 13);
  ctx.stroke();
  text(ctx, '本季最爱：' + fav.name + ' 售价 ×2', 585, 24, 14, '#7a4a21', '700', 'center');

  // 18-day calendar dots
  for (let s = 0; s < SEASONS.length; s += 1) {
    for (let d = 1; d <= DAYS_PER_SEASON; d += 1) {
      const idx = s * DAYS_PER_SEASON + (d - 1);
      const x = 730 + idx * 15;
      const y = 23;
      const done = s < state.seasonIndex || (s === state.seasonIndex && d < state.day);
      const current = s === state.seasonIndex && d === state.day;
      ctx.fillStyle = done ? SEASONS[s].deep : SEASONS[s].color;
      ctx.globalAlpha = done ? 0.45 : 1;
      ctx.beginPath();
      ctx.arc(x, y, current ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (current) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // coins + goal
  ctx.fillStyle = '#f7c531';
  ctx.beginPath();
  ctx.arc(1022, 23, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(1022, 23, 11, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, 'c', 1022, 24, 13, '#7a4a21', '800', 'center');
  text(ctx, state.coins + 'c', 1040, 24, 20, '#5a3a12', '800');
  text(ctx, '/ 目标 ' + GOAL_COINS + 'c', 1108, 24, 13, '#7a8a6a', '400');

  // weather + clock row
  if (state.weather === 'rain') {
    drawCloudIcon(ctx, 40, 50, 0.9);
    ctx.fillStyle = '#5aa9e6';
    ctx.beginPath();
    ctx.moveTo(36, 58);
    ctx.lineTo(32, 66);
    ctx.lineTo(40, 66);
    ctx.closePath();
    ctx.fill();
    text(ctx, '雨天 · 免费浇水', 66, 52, 13, '#2f639a', '700');
  } else {
    drawSunIcon(ctx, 40, 50, 8);
    text(ctx, '晴天 · 夜间土壤 −38', 60, 52, 13, '#b8860b', '700');
  }
  text(ctx, '白天', 210, 52, 13, '#5a6a4a', '700');
  const frac = Math.max(0, state.timeLeft / DAY_SECONDS);
  ctx.fillStyle = '#e0d8c0';
  rr(ctx, 250, 44, 420, 14, 7);
  ctx.fill();
  ctx.fillStyle = frac < 0.2 ? '#e2574c' : '#f2b234';
  if (frac > 0) {
    rr(ctx, 250, 44, Math.max(14, 420 * frac), 14, 7);
    ctx.fill();
  }
  text(ctx, Math.ceil(state.timeLeft) + 's', 682, 52, 13, '#5a3a12', '700');
  // earned progress
  text(ctx, '已赚', 730, 52, 13, '#5a6a4a', '700');
  ctx.fillStyle = '#e0d8c0';
  rr(ctx, 770, 44, 300, 14, 7);
  ctx.fill();
  const ef = Math.min(1, state.earned / GOAL_COINS);
  ctx.fillStyle = '#7ec850';
  if (ef > 0) {
    rr(ctx, 770, 44, Math.max(14, 300 * ef), 14, 7);
    ctx.fill();
  }
  text(ctx, state.earned + ' / ' + GOAL_COINS + 'c', 1082, 52, 13, '#2f5d23', '700');
}

function drawBottomHud(ctx, state, player) {
  ctx.fillStyle = 'rgba(255,251,240,0.94)';
  ctx.fillRect(0, LAYOUT.hudBottom, LAYOUT.width, LAYOUT.height - LAYOUT.hudBottom);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(0, LAYOUT.hudBottom, LAYOUT.width, 2);
  text(ctx, '种子 · Q 切换 · B 在小屋买', 24, 614, 12, '#7a8a6a', '700');
  text(ctx, '收获 · 篮子 ×' + state.basket, 576, 614, 12, '#7a8a6a', '700');
  text(ctx, '工具 · 1/2/3 切换 · Space 使用', 896, 614, 12, '#7a8a6a', '700');

  for (let i = 0; i < CROPS.length; i += 1) {
    const crop = CROPS[i];
    const r = seedChipRect(i);
    const selected = state.selectedSeed === crop.id;
    ctx.fillStyle = selected ? '#fff3c4' : '#ffffff';
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#f2b234' : '#d8cdb2';
    ctx.lineWidth = selected ? 3 : 1.5;
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.stroke();
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(r.x + 18, r.y + 18, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, crop.name, r.x + 32, r.y + 18, 16, '#3a2c1e', '700');
    text(ctx, '×' + state.seeds[crop.id], r.x + 32, r.y + 40, 13, '#5a6a4a', '400');
    text(ctx, crop.seedCost + 'c', r.x + r.w - 12, r.y + 40, 13, '#b8860b', '700', 'right');
    if (selected) text(ctx, 'Q', r.x + r.w - 12, r.y + 16, 12, '#b8860b', '800', 'right');
  }

  for (let i = 0; i < CROPS.length; i += 1) {
    const crop = CROPS[i];
    const r = harvestBoxRect(i);
    ctx.fillStyle = '#ffffff';
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = '#d8cdb2';
    ctx.lineWidth = 1.5;
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.stroke();
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(r.x + 16, r.y + 28, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '×' + state.harvest[crop.id], r.x + 30, r.y + 29, 15, '#3a2c1e', '700');
  }

  for (let i = 0; i < TOOLS.length; i += 1) {
    const tool = TOOLS[i];
    const r = toolChipRect(i);
    const selected = state.tool === tool.id;
    ctx.fillStyle = selected ? '#dff3c0' : '#ffffff';
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#4c9a4c' : '#d8cdb2';
    ctx.lineWidth = selected ? 3 : 1.5;
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.stroke();
    text(ctx, tool.key, r.x + 12, r.y + 16, 11, '#7a8a6a', '800');
    text(ctx, tool.name, r.x + r.w / 2, r.y + 30, 16, '#2f5d23', '700', 'center');
    if (tool.id === 'water') {
      for (let p = 0; p < CAN_CAPACITY; p += 1) {
        ctx.fillStyle = p < state.can ? '#5aa9e6' : '#e0d8c0';
        ctx.fillRect(r.x + 14 + p * 12, r.y + 42, 9, 8);
      }
    }
  }

  // end day button
  ctx.fillStyle = '#2f7d8c';
  rr(ctx, END_DAY_BTN.x, END_DAY_BTN.y, END_DAY_BTN.w, END_DAY_BTN.h, 10);
  ctx.fill();
  text(ctx, '结束今天', END_DAY_BTN.x + END_DAY_BTN.w / 2, END_DAY_BTN.y + 22, 16, '#ffffff', '700', 'center');
  text(ctx, 'Enter', END_DAY_BTN.x + END_DAY_BTN.w / 2, END_DAY_BTN.y + 42, 11, '#bfe8ef', '400', 'center');

  text(ctx, 'WASD / 方向键 移动 · Space 使用工具 · 鼠标点击 走过去并操作 · 雨天浇水不耗水', 640, 702, 13, '#7a8a6a', '400', 'center');
  void player;
}

function drawToast(ctx, state) {
  if (!state.message || state.now >= state.messageUntil) return;
  ctx.font = '700 16px ' + FONT;
  const w = ctx.measureText(state.message).width + 36;
  ctx.fillStyle = 'rgba(47,61,35,0.92)';
  rr(ctx, (LAYOUT.width - w) / 2, 566, w, 32, 16);
  ctx.fill();
  text(ctx, state.message, LAYOUT.width / 2, 583, 16, '#ffffff', '700', 'center');
}

function drawScene(ctx, state, player) {
  drawSkyAndGrass(ctx, state);
  drawPath(ctx);
  drawFence(ctx);
  drawCottage(ctx);
  drawPump(ctx);
  drawTree(ctx);
  const target = state.screen === 'play' ? nearestBed(player) : -1;
  for (let i = 0; i < 12; i += 1) drawBed(ctx, state, i, i === target);
  drawWaterFx(ctx, state);
  if (player) drawPlayer(ctx, player, state);
  drawParticles(ctx, state);
  drawRain(ctx, state);
  drawTopHud(ctx, state);
  drawBottomHud(ctx, state, player);
  drawToast(ctx, state);
}

function dim(ctx) {
  ctx.fillStyle = 'rgba(30,45,25,0.55)';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = '#fffdf4';
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#d8cdb2';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 18);
  ctx.stroke();
}

function drawButton(ctx, rect, label, sub) {
  ctx.fillStyle = '#4c9a4c';
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sub ? 8 : 0), 19, '#ffffff', '700', 'center');
  if (sub) text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 14, 12, '#dff3c0', '400', 'center');
}

function drawTitleOverlay(ctx) {
  dim(ctx);
  panel(ctx, 390, 150, 500, 400);
  text(ctx, 'TILL & BLOOM', 640, 205, 42, '#2f5d23', '800', 'center');
  text(ctx, '微型四季菜园', 640, 245, 18, '#7a8a6a', '400', 'center');
  ctx.strokeStyle = '#d8cdb2';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(450, 268);
  ctx.lineTo(830, 268);
  ctx.stroke();
  text(ctx, '三季 × 六天，在丰收节前赚到 150c', 640, 296, 16, '#3a2c1e', '400', 'center');
  text(ctx, '萝卜 2 天 · 番茄 4 天 · 向日葵 5 天 · 南瓜 7 天', 640, 324, 15, '#5a6a4a', '400', 'center');
  text(ctx, '土壤湿度跨天保留 · 干旱两天作物枯萎', 640, 350, 15, '#5a6a4a', '400', 'center');
  text(ctx, '每季最爱作物售价 ×2 · 雨天浇水免费', 640, 376, 15, '#5a6a4a', '400', 'center');
  text(ctx, 'WASD 移动 · Space 用工具 · Q 选种子 · B 买种子', 640, 404, 14, '#7a8a6a', '400', 'center');
  text(ctx, 'Enter 结束今天 · 鼠标点击也可以走过去操作', 640, 428, 14, '#7a8a6a', '400', 'center');
  drawButton(ctx, TITLE_START, '开始种菜', '按 Enter');
}

function drawSummaryOverlay(ctx, state) {
  const s = state.summary;
  if (!s) return;
  dim(ctx);
  panel(ctx, 440, 170, 400, 340);
  const season = seasonByIndex(s.seasonIndex);
  text(ctx, dayLabel(state) + ' 到了', 640, 214, 22, '#2f5d23', '800', 'center');
  text(ctx, s.weather === 'rain' ? '今天会下雨，浇水免费' : '今天晴天，记得浇水', 640, 254, 16, s.weather === 'rain' ? '#2f639a' : '#b8860b', '700', 'center');
  ctx.strokeStyle = '#d8cdb2';
  ctx.beginPath();
  ctx.moveTo(500, 282);
  ctx.lineTo(780, 282);
  ctx.stroke();
  text(ctx, '昨天收获入账 ' + s.earnedToday + 'c', 640, 312, 16, '#3a2c1e', '400', 'center');
  text(ctx, '钱包 ' + s.coins + 'c · 累计已赚 ' + state.earned + 'c / ' + GOAL_COINS + 'c', 640, 342, 16, '#3a2c1e', '400', 'center');
  if (s.wiltedCount > 0) {
    text(ctx, s.wiltedCount + ' 株作物枯萎了，浇水可以救活', 640, 372, 15, '#c0392b', '700', 'center');
  } else if (s.dryCount > 0) {
    text(ctx, s.dryCount + ' 块床土壤偏干，浇点水吧', 640, 372, 15, '#b8860b', '700', 'center');
  } else {
    text(ctx, '土壤状态良好，继续加油', 640, 372, 15, '#4c9a4c', '700', 'center');
  }
  drawButton(ctx, SUMMARY_CONTINUE, '开始新的一天', '按 Enter');
}

function drawFestivalOverlay(ctx, state) {
  const f = state.festival;
  if (!f) return;
  dim(ctx);
  panel(ctx, 390, 130, 500, 440);
  text(ctx, '丰收节！', 640, 182, 36, '#d97b2f', '800', 'center');
  text(ctx, f.win ? '你做到了，菜园大丰收！' : '差一点就够 150c 了，再来一局吧', 640, 222, 17, f.win ? '#4c9a4c' : '#c0392b', '700', 'center');
  ctx.strokeStyle = '#d8cdb2';
  ctx.beginPath();
  ctx.moveTo(450, 248);
  ctx.lineTo(830, 248);
  ctx.stroke();
  text(ctx, '三季收获入账 ' + f.earned + 'c / 目标 ' + f.goal + 'c', 640, 282, 18, '#3a2c1e', '700', 'center');
  text(ctx, '一共收获 ' + f.basket + ' 颗作物', 640, 314, 16, '#5a6a4a', '400', 'center');
  const names = CROPS.map((c) => c.name + ' ×' + state.harvest[c.id]).join('  ');
  text(ctx, names, 640, 344, 16, '#5a6a4a', '400', 'center');
  text(ctx, '钱包剩余 ' + state.coins + 'c', 640, 374, 16, '#5a6a4a', '400', 'center');
  if (f.wiltedCount > 0) text(ctx, '最后一天还有 ' + f.wiltedCount + ' 株枯萎作物', 640, 404, 14, '#c0392b', '400', 'center');
  drawButton(ctx, FESTIVAL_RESTART, '再来一局', '按 R');
}
