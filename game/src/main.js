// TILL & BLOOM — boot, input, game loop, sound, screenshot staging.
// One job: run the game. It owns the canvas, the frame loop, keyboard and
// mouse input, the tiny WebAudio synth, and window.__bloom.stage, the hook
// the screenshot script uses to set a scene.
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let state = newGame();
let player = newPlayer();

function resize() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = Math.floor(1280 * scale) + 'px';
  canvas.style.height = Math.floor(720 * scale) + 'px';
}
window.addEventListener('resize', resize);
resize();

/* ---------------- sound: a tiny WebAudio synth, no files ---------------- */
let audioCtx = null;
function ac() {
  if (!audioCtx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
    } catch (e) {
      audioCtx = null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function tone(freq, dur, type, vol, delay) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + (delay || 0);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol || 0.1, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}
function sfx(name) {
  try {
    if (name === 'plant') { tone(520, 0.09); tone(780, 0.12, 'sine', 0.08, 0.07); }
    else if (name === 'water') { tone(300, 0.22, 'sine', 0.07); tone(190, 0.2, 'triangle', 0.05, 0.05); }
    else if (name === 'harvest') { tone(523, 0.1); tone(659, 0.1, 'sine', 0.1, 0.08); tone(784, 0.16, 'sine', 0.1, 0.16); }
    else if (name === 'coin') { tone(988, 0.08); tone(1319, 0.12, 'sine', 0.09, 0.07); }
    else if (name === 'error') { tone(160, 0.12, 'square', 0.05); }
    else if (name === 'click') { tone(700, 0.05, 'sine', 0.06); }
    else if (name === 'day') { tone(392, 0.12); tone(523, 0.14, 'sine', 0.09, 0.1); }
    else if (name === 'win') { tone(523, 0.12); tone(659, 0.12, 'sine', 0.1, 0.12); tone(784, 0.12, 'sine', 0.1, 0.24); tone(1047, 0.3, 'sine', 0.1, 0.36); }
  } catch (e) {
    // sound is garnish; a missing AudioContext must never break the game
  }
}

/* ---------------- flow ---------------- */
function startGame() {
  state = newGame();
  player = newPlayer();
  state.screen = 'play';
  sfx('click');
}

function finishDay() {
  if (state.screen !== 'play') return;
  const result = endDay(state);
  if (state.screen === 'festival') {
    sfx(result.win ? 'win' : 'day');
  } else {
    sfx('day');
  }
}

function advanceFromSummary() {
  if (state.screen !== 'summary') return;
  state.summary = null;
  state.screen = 'play';
  sfx('click');
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function bedAtPoint(x, y) {
  for (let row = 0; row < LAYOUT.beds.rows; row += 1) {
    for (let col = 0; col < LAYOUT.beds.cols; col += 1) {
      const r = bedRect(col, row);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return bedIndex(col, row);
      }
    }
  }
  return -1;
}

function approachPointForBed(index) {
  const c = bedCenter(index);
  // the closest point on the bed's expanded outline to the gardener
  const r = bedRect(index % LAYOUT.beds.cols, Math.floor(index / LAYOUT.beds.cols));
  const ex = { x: r.x - 26, y: r.y - 26, w: r.w + 52, h: r.h + 52 };
  const cx = Math.max(ex.x, Math.min(player.x, ex.x + ex.w));
  const cy = Math.max(ex.y, Math.min(player.y, ex.y + ex.h));
  if (cx === player.x && cy === player.y) return { x: c.x, y: r.y + r.h + 30 };
  return { x: cx, y: cy };
}

function handleClick(x, y) {
  ac();
  if (state.screen === 'title') {
    if (inRect(x, y, TITLE_START)) startGame();
    return;
  }
  if (state.screen === 'summary') {
    if (inRect(x, y, SUMMARY_CONTINUE)) advanceFromSummary();
    return;
  }
  if (state.screen === 'festival') {
    if (inRect(x, y, FESTIVAL_RESTART)) startGame();
    return;
  }
  // play screen: chips and buttons first
  for (let i = 0; i < CROPS.length; i += 1) {
    if (inRect(x, y, seedChipRect(i))) {
      state.selectedSeed = CROPS[i].id;
      sfx('click');
      return;
    }
  }
  for (let i = 0; i < TOOLS.length; i += 1) {
    if (inRect(x, y, toolChipRect(i))) {
      state.tool = TOOLS[i].id;
      sfx('click');
      return;
    }
  }
  if (inRect(x, y, END_DAY_BTN)) {
    finishDay();
    return;
  }
  const bed = bedAtPoint(x, y);
  if (bed >= 0) {
    player.moveTarget = approachPointForBed(bed);
    player.pendingAction = { kind: 'use' };
    return;
  }
  const p = LAYOUT.pump;
  if (x >= p.x - 10 && x <= p.x + p.w + 10 && y >= p.y - 10 && y <= p.y + p.h + 10) {
    player.moveTarget = { x: p.x + p.w / 2, y: p.y + p.h + 34 };
    player.pendingAction = { kind: 'refill' };
    return;
  }
  const c = LAYOUT.cottage;
  if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) {
    player.moveTarget = { x: c.x + c.w / 2, y: c.y + c.h + 30 };
    player.pendingAction = { kind: 'buy' };
    return;
  }
  player.moveTarget = { x, y };
  player.pendingAction = null;
}

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 1280;
  const y = ((e.clientY - rect.top) / rect.height) * 720;
  handleClick(x, y);
});

/* ---------------- keyboard ---------------- */
const keys = new Set();

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.repeat) {
    keys.add(e.code);
    return;
  }
  keys.add(e.code);
  if (e.code === 'Enter') {
    if (state.screen === 'title') startGame();
    else if (state.screen === 'summary') advanceFromSummary();
    else if (state.screen === 'play') finishDay();
    else if (state.screen === 'festival') startGame();
    return;
  }
  if (state.screen !== 'play') return;
  if (e.code === 'Space') {
    const result = useTool(state, player);
    if (result === 'ok') sfx(state.tool === 'water' ? 'water' : state.tool === 'harvest' ? 'harvest' : 'plant');
    else sfx('error');
    return;
  }
  if (e.code === 'Digit1') { state.tool = 'plant'; sfx('click'); }
  else if (e.code === 'Digit2') { state.tool = 'water'; sfx('click'); }
  else if (e.code === 'Digit3') { state.tool = 'harvest'; sfx('click'); }
  else if (e.code === 'KeyQ') {
    const idx = CROPS.findIndex((c) => c.id === state.selectedSeed);
    state.selectedSeed = CROPS[(idx + 1) % CROPS.length].id;
    sfx('click');
  } else if (e.code === 'KeyB') {
    if (nearCottageDoor(player)) {
      const result = buySeed(state);
      if (result === 'ok') sfx('coin');
      else {
        setMessage(state, '钱不够，多种点菜去卖吧', 2);
        sfx('error');
      }
    } else {
      setMessage(state, '去小屋门口再买种子', 1.5);
      sfx('error');
    }
  }
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR' && state.screen === 'festival') startGame();
});

/* ---------------- rain ---------------- */
function ensureRain(dt) {
  if (state.weather !== 'rain' || state.screen !== 'play') {
    state.rainDrops.length = 0;
    return;
  }
  while (state.rainDrops.length < 42) {
    state.rainDrops.push({ x: Math.random() * 1280, y: Math.random() * 600 });
  }
  for (let i = 0; i < state.rainDrops.length; i += 1) {
    const d = state.rainDrops[i];
    d.y += 520 * dt;
    d.x -= 60 * dt;
    if (d.y > 600) {
      d.y = 76;
      d.x = Math.random() * 1280;
    }
  }
}

/* ---------------- frame loop ---------------- */
let lastT = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastT === 0 ? 0.016 : (t - lastT) / 1000);
  lastT = t;
  if (!state.frozen) {
    state.now += dt;
    if (state.screen === 'play') {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        finishDay();
      }
      if (keys.size > 0 && (keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyS') || keys.has('KeyD') ||
          keys.has('ArrowUp') || keys.has('ArrowDown') || keys.has('ArrowLeft') || keys.has('ArrowRight'))) {
        player.moveTarget = null;
        player.pendingAction = null;
        updatePlayer(player, keys, dt);
      } else if (player.moveTarget) {
        const arrived = walkToward(player, player.moveTarget.x, player.moveTarget.y, dt);
        if (arrived) {
          player.moveTarget = null;
          const action = player.pendingAction;
          player.pendingAction = null;
          if (action) {
            if (action.kind === 'use') {
              const result = useTool(state, player);
              if (result === 'ok') sfx(state.tool === 'water' ? 'water' : state.tool === 'harvest' ? 'harvest' : 'plant');
            } else if (action.kind === 'refill') {
              const result = refillCan(state);
              if (result === 'ok') { setMessage(state, '水壶装满了（4 次）', 2); sfx('water'); }
            } else if (action.kind === 'buy') {
              if (nearCottageDoor(player)) {
                const result = buySeed(state);
                if (result === 'ok') sfx('coin');
              }
            }
          }
        }
      } else {
        player.moving = false;
      }
      ensureRain(dt);
    }
    updateParticles(state, dt);
    if (state.waterFx && state.now >= state.waterFx.until) state.waterFx = null;
  }
  drawScene(ctx, state, player);
  if (state.screen === 'title') drawTitleOverlay(ctx);
  else if (state.screen === 'summary') drawSummaryOverlay(ctx, state);
  else if (state.screen === 'festival') drawFestivalOverlay(ctx, state);
}
requestAnimationFrame(frame);

/* ---------------- demo garden behind the title ---------------- */
(function demoGarden() {
  const demo = state;
  const set = (index, crop, age, moisture) => {
    demo.beds[index].crop = crop;
    demo.beds[index].age = age;
    demo.beds[index].moisture = moisture;
  };
  set(0, 'radish', 0, 70);
  set(1, 'radish', 1, 62);
  set(2, 'tomato', 2, 55);
  set(3, 'sunflower', 4, 48);
  set(4, 'pumpkin', 7, 66);
  set(5, 'tomato', 4, 58);
  demo.coins = 24;
  demo.earned = 0;
})();

/* ---------------- screenshot staging hook ---------------- */
function setBed(index, crop, age, moisture, wilted) {
  const bed = state.beds[index];
  bed.crop = crop;
  bed.age = age;
  bed.moisture = moisture;
  bed.dryDays = wilted ? 2 : 0;
  bed.wilted = !!wilted;
}

function stageScene(name) {
  state = newGame(20261202);
  player = newPlayer();
  state.frozen = true;
  state.particles.length = 0;
  state.rainDrops.length = 0;
  state.waterFx = null;
  state.screen = 'play';
  if (name === 'spring') {
    state.seasonIndex = 0; state.day = 1; state.weather = 'sun'; state.timeLeft = 40;
    setBed(0, 'radish', 0, 70, false);
    setBed(1, 'radish', 1, 62, false);
    setBed(2, 'tomato', 2, 55, false);
    setBed(3, 'sunflower', 4, 48, false);
    setBed(4, 'pumpkin', 7, 66, false);
    setBed(5, 'tomato', 4, 58, false);
    setBed(6, 'sunflower', 5, 60, false);
    setBed(7, 'radish', 2, 52, false);
    state.beds[8].moisture = 18;
    state.beds[9].moisture = 24;
    state.coins = 42; state.earned = 38;
    state.seeds = { radish: 2, tomato: 3, sunflower: 2, pumpkin: 1 };
    state.harvest = { radish: 1, tomato: 0, sunflower: 0, pumpkin: 0 };
    state.basket = 1;
    state.tool = 'water';
    state.selectedSeed = 'sunflower';
    state.can = 3;
    player.x = 414; player.y = 335;
    state.waterFx = { bed: 4, until: 1e9 };
    setMessage(state, '正在给南瓜浇水…', 1e9);
  } else if (name === 'water') {
    state.seasonIndex = 0; state.day = 3; state.weather = 'sun'; state.timeLeft = 28;
    setBed(0, 'radish', 1, 30, false);
    setBed(1, 'tomato', 3, 26, false);
    setBed(2, 'radish', 1, 8, true);
    setBed(3, 'sunflower', 2, 34, false);
    setBed(5, 'tomato', 2, 12, false);
    state.beds[5].dryDays = 1;
    setBed(6, 'pumpkin', 3, 44, false);
    state.coins = 31; state.earned = 52;
    state.seeds = { radish: 1, tomato: 2, sunflower: 1, pumpkin: 0 };
    state.harvest = { radish: 2, tomato: 1, sunflower: 0, pumpkin: 0 };
    state.basket = 3;
    state.tool = 'water';
    state.selectedSeed = 'tomato';
    state.can = 2;
    player.x = 618; player.y = 335;
    state.waterFx = { bed: 5, until: 1e9 };
    setMessage(state, '这块床快干了，快浇水！', 1e9);
  } else if (name === 'summer') {
    state.seasonIndex = 1; state.day = 4; state.weather = 'sun'; state.timeLeft = 33;
    setBed(0, 'pumpkin', 7, 58, false);
    setBed(1, 'pumpkin', 7, 61, false);
    setBed(2, 'tomato', 4, 55, false);
    setBed(3, 'sunflower', 4, 49, false);
    setBed(4, 'pumpkin', 7, 64, false);
    setBed(5, 'tomato', 4, 52, false);
    setBed(6, 'radish', 2, 57, false);
    setBed(7, 'sunflower', 5, 60, false);
    state.coins = 128; state.earned = 132;
    state.seeds = { radish: 2, tomato: 1, sunflower: 1, pumpkin: 2 };
    state.harvest = { radish: 6, tomato: 5, sunflower: 3, pumpkin: 4 };
    state.basket = 18;
    state.tool = 'harvest';
    state.selectedSeed = 'tomato';
    state.can = 4;
    player.x = 414; player.y = 210;
    setMessage(state, '南瓜熟了，丰收！', 1e9);
  } else if (name === 'festival') {
    state.seasonIndex = 2; state.day = 6; state.weather = 'sun'; state.timeLeft = 12;
    setBed(0, 'pumpkin', 7, 58, false);
    setBed(1, 'pumpkin', 7, 61, false);
    setBed(4, 'pumpkin', 7, 64, false);
    setBed(5, 'tomato', 4, 52, false);
    state.coins = 190; state.earned = 168;
    state.seeds = { radish: 1, tomato: 2, sunflower: 0, pumpkin: 1 };
    state.harvest = { radish: 8, tomato: 7, sunflower: 5, pumpkin: 6 };
    state.basket = 26;
    state.tool = 'harvest';
    state.can = 4;
    player.x = 640; player.y = 470;
    state.festival = { win: true, earned: 168, goal: GOAL_COINS, basket: 26, wiltedCount: 0 };
    state.screen = 'festival';
  } else if (name === 'title') {
    state.screen = 'title';
    setBed(0, 'radish', 0, 70, false);
    setBed(1, 'radish', 1, 62, false);
    setBed(2, 'tomato', 2, 55, false);
    setBed(3, 'sunflower', 4, 48, false);
    setBed(4, 'pumpkin', 7, 66, false);
    setBed(5, 'tomato', 4, 58, false);
  } else {
    return stageScene('spring');
  }
  return state.screen;
}

window.__bloom = {
  stage: stageScene,
  get state() { return state; },
  get player() { return player; },
  get screen() { return state.screen; },
  version: 'till-bloom-1.0.0',
};
