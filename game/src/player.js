// TILL & BLOOM — the gardener and the tools.
// One job: where the gardener stands, how they move and collide, which bed
// they face, and what Space / a click does with the tool in hand.
'use strict';

const PLAYER_SPEED = 280;
const PLAYER_W = 30;
const PLAYER_H = 46;
const REACH = 135;

const TOOLS = [
  { id: 'plant', name: '播种', en: 'Plant', key: '1' },
  { id: 'water', name: '浇水', en: 'Water', key: '2' },
  { id: 'harvest', name: '收获', en: 'Harvest', key: '3' },
];

function newPlayer() {
  return {
    x: LAYOUT.playerStart.x, y: LAYOUT.playerStart.y,
    facing: 1,
    moving: false,
    moveTarget: null,
    pendingAction: null,
    walkPhase: 0,
  };
}

function playerRect(player) {
  return {
    x: player.x - PLAYER_W / 2, y: player.y - PLAYER_H / 2,
    w: PLAYER_W, h: PLAYER_H,
  };
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Move one axis, stopping at fences and obstacles. Returns true if moved. */
function tryMove(player, dx, dy) {
  const nx = player.x + dx;
  const ny = player.y + dy;
  const f = LAYOUT.fence;
  const test = {
    x: nx - PLAYER_W / 2, y: ny - PLAYER_H / 2,
    w: PLAYER_W, h: PLAYER_H,
  };
  if (test.x < f.x + 4 || test.y < f.y + 4 ||
      test.x + test.w > f.x + f.w - 4 || test.y + test.h > f.y + f.h - 4) {
    return false;
  }
  const obs = obstacles();
  for (let i = 0; i < obs.length; i += 1) {
    if (rectsOverlap(test, obs[i])) return false;
  }
  player.x = nx;
  player.y = ny;
  return true;
}

function nearestBed(player) {
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < 12; i += 1) {
    const c = bedCenter(i);
    const dx = c.x - player.x;
    const dy = c.y - player.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < REACH && dist < bestDist) {
      best = i;
      bestDist = dist;
    }
  }
  return best;
}

function nearPump(player) {
  const p = LAYOUT.pump;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const dx = cx - player.x;
  const dy = cy - player.y;
  return Math.sqrt(dx * dx + dy * dy) < 120;
}

function nearCottageDoor(player) {
  const doorX = LAYOUT.cottage.x + LAYOUT.cottage.w / 2;
  const doorY = LAYOUT.cottage.y + LAYOUT.cottage.h;
  const dx = doorX - player.x;
  const dy = doorY - player.y;
  return Math.sqrt(dx * dx + dy * dy) < 120;
}

/** What Space does right now: pump refill wins near the pump, else the tool
 *  acts on the nearest bed in reach. Returns a short result code. */
function useTool(state, player) {
  if (state.tool === 'water' && nearPump(player)) {
    const result = refillCan(state);
    if (result === 'ok') setMessage(state, '水壶装满了（4 次）', 2);
    else if (result === 'full') setMessage(state, '水壶已经是满的', 1.5);
    return result;
  }
  const bed = nearestBed(player);
  if (bed < 0) {
    setMessage(state, '走近一块苗床再使用工具', 1.5);
    return 'too-far';
  }
  if (state.tool === 'plant') {
    const result = plant(state, bed);
    if (result === 'occupied') setMessage(state, '这块床已经种了作物', 1.5);
    else if (result === 'no-seeds') setMessage(state, '没有这种种子了，去小屋门口按 B 买', 2.5);
    return result;
  }
  if (state.tool === 'water') {
    const result = water(state, bed);
    if (result === 'empty') setMessage(state, '这块床是空的，先播种', 1.5);
    else if (result === 'no-water') setMessage(state, '水壶空了，去水泵处按 Space 装水', 2.5);
    return result;
  }
  const result = harvestBed(state, bed);
  if (result === 'empty') setMessage(state, '这块床是空的', 1.5);
  else if (result === 'not-ripe') setMessage(state, '还没成熟，再等一等', 1.5);
  return result;
}

/** Walk toward a point (click-to-walk), sliding along obstacles. */
function walkToward(player, tx, ty, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 6) return true;
  const step = Math.min(dist, PLAYER_SPEED * dt);
  const vx = (dx / dist) * step;
  const vy = (dy / dist) * step;
  if (vx !== 0) player.facing = vx > 0 ? 1 : -1;
  const movedX = tryMove(player, vx, 0);
  const movedY = tryMove(player, 0, vy);
  player.moving = movedX || movedY;
  if (player.moving) player.walkPhase += dt * 10;
  return false;
}

/** Keyboard-driven movement. `keys` is a Set of e.code values. */
function updatePlayer(player, keys, dt) {
  let dx = 0;
  let dy = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
  if (dx === 0 && dy === 0) {
    player.moving = false;
    return;
  }
  const len = Math.sqrt(dx * dx + dy * dy);
  dx /= len; dy /= len;
  if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
  const step = PLAYER_SPEED * dt;
  const movedX = tryMove(player, dx * step, 0);
  const movedY = tryMove(player, 0, dy * step);
  player.moving = movedX || movedY;
  if (player.moving) player.walkPhase += dt * 10;
}

/** Draw the gardener: straw hat, teal shirt, overalls, and the tool in hand.
 *  The watering can tilts and drips while watering. */
function drawPlayer(ctx, player, state) {
  const x = player.x;
  const y = player.y;
  const bob = player.moving ? Math.sin(player.walkPhase) * 2 : 0;
  const flip = player.facing < 0 ? -1 : 1;
  ctx.save();
  ctx.translate(x, y + bob * 0.3);
  ctx.scale(flip, 1);

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 20, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // legs / boots
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(-9, 6, 7, 13);
  ctx.fillRect(2, 6, 7, 13);
  ctx.fillStyle = '#3a2c1e';
  ctx.fillRect(-10, 16, 9, 4);
  ctx.fillRect(1, 16, 9, 4);

  // overalls + shirt
  ctx.fillStyle = '#2f7d8c';
  ctx.fillRect(-11, -8, 22, 15);
  ctx.fillStyle = '#e2574c';
  ctx.fillRect(-11, -8, 22, 6);
  ctx.fillStyle = '#f7c531';
  ctx.fillRect(-2, -2, 4, 4);

  // arms
  ctx.fillStyle = '#e8b88a';
  ctx.beginPath();
  ctx.arc(13, -2, 4, 0, Math.PI * 2);
  ctx.fill();

  // head + straw hat
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(0, -16, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c85a';
  ctx.beginPath();
  ctx.ellipse(0, -21, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.arc(0, -22, 7, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#2f2f2f';
  ctx.beginPath();
  ctx.arc(-3, -16, 1.4, 0, Math.PI * 2);
  ctx.arc(3, -16, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // the tool in hand, at the gardener's right side
  if (state.tool === 'water') {
    const tilt = state.waterFx ? -0.5 : -0.15;
    ctx.save();
    ctx.translate(16, 2);
    ctx.rotate(tilt);
    ctx.fillStyle = '#3f7fbf';
    ctx.fillRect(-7, -6, 14, 12);
    ctx.fillStyle = '#2f639a';
    ctx.fillRect(-7, 4, 14, 3);
    ctx.fillStyle = '#5aa9e6';
    ctx.beginPath();
    ctx.moveTo(7, -4);
    ctx.lineTo(16, -9);
    ctx.lineTo(16, -5);
    ctx.lineTo(7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2f639a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-7, 0, 5, Math.PI / 2, Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();
    if (state.waterFx) {
      ctx.fillStyle = '#7cc0f0';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(30 + i * 3, 8 + i * 9, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (state.tool === 'plant') {
    ctx.fillStyle = '#8a6d3b';
    ctx.beginPath();
    ctx.arc(15, 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2e3c0';
    ctx.beginPath();
    ctx.arc(15, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7ec850';
    ctx.beginPath();
    ctx.arc(13, -2, 1.6, 0, Math.PI * 2);
    ctx.arc(17, -2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#a4713a';
    ctx.beginPath();
    ctx.moveTo(9, -2);
    ctx.lineTo(21, -2);
    ctx.lineTo(19, 8);
    ctx.lineTo(11, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(9, -2);
    ctx.quadraticCurveTo(15, -10, 21, -2);
    ctx.stroke();
  }
  ctx.restore();
}
