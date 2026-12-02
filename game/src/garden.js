// TILL & BLOOM — garden state and rules.
// One job: the world (beds, cottage, pump, tree), the game state, and every
// rule that changes it: planting, watering, wilting, harvest, buying, days.
'use strict';

/** World geometry on the 1280x720 canvas. Beds are 4x3; the cottage, pump and
 *  tree frame them; the player walks the paths between the beds. */
const LAYOUT = {
  width: 1280, height: 720,
  hudTop: 64, hudBottom: 600,
  fence: { x: 16, y: 76, w: 1248, h: 516 },
  beds: { x0: 330, y0: 104, w: 168, h: 84, gapX: 36, gapY: 42, cols: 4, rows: 3 },
  cottage: { x: 36, y: 96, w: 260, h: 176 },
  pump: { x: 1140, y: 100, w: 104, h: 116 },
  tree: { x: 96, y: 330, w: 58, h: 150 },
  playerStart: { x: 250, y: 330 },
};

function bedRect(col, row) {
  const b = LAYOUT.beds;
  return {
    x: b.x0 + col * (b.w + b.gapX),
    y: b.y0 + row * (b.h + b.gapY),
    w: b.w, h: b.h,
  };
}

function bedIndex(col, row) {
  return row * LAYOUT.beds.cols + col;
}

function bedCenter(index) {
  const col = index % LAYOUT.beds.cols;
  const row = Math.floor(index / LAYOUT.beds.cols);
  const r = bedRect(col, row);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

/** Obstacles the gardener cannot walk through (beds, cottage, pump, tree). */
function obstacles() {
  const list = [];
  for (let row = 0; row < LAYOUT.beds.rows; row += 1) {
    for (let col = 0; col < LAYOUT.beds.cols; col += 1) {
      list.push(bedRect(col, row));
    }
  }
  list.push(LAYOUT.cottage);
  list.push(LAYOUT.pump);
  list.push(LAYOUT.tree);
  return list;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function emptySeeds() {
  const out = {};
  for (let i = 0; i < CROPS.length; i += 1) out[CROPS[i].id] = 0;
  return out;
}

function newBed() {
  return { crop: null, age: 0, moisture: MOISTURE_START, dryDays: 0, wilted: false };
}

function newGame(seed) {
  const rng = mulberry32(typeof seed === 'number' ? seed : (Date.now() % 2147483647));
  const seeds = emptySeeds();
  seeds.radish = 3; seeds.tomato = 2; seeds.sunflower = 1; seeds.pumpkin = 1;
  const state = {
    screen: 'title',
    seasonIndex: 0, day: 1,
    coins: START_COINS, earned: 0, earnedToday: 0,
    seeds, harvest: emptySeeds(), basket: 0,
    can: CAN_CAPACITY,
    beds: [],
    weather: 'sun', tomorrow: 'sun',
    timeLeft: DAY_SECONDS,
    selectedSeed: 'radish',
    tool: 'plant',
    message: '', messageUntil: 0,
    summary: null,
    festival: null,
    rng,
    frozen: false,
    waterFx: null,
    particles: [],
    rainDrops: [],
    now: 0,
  };
  for (let i = 0; i < 12; i += 1) state.beds.push(newBed());
  state.tomorrow = rollWeather(state);
  return state;
}

function rollWeather(state) {
  return state.rng() < RAIN_CHANCE ? 'rain' : 'sun';
}

function dayLabel(state) {
  const season = seasonByIndex(state.seasonIndex);
  return season.name + '第 ' + state.day + ' / ' + DAYS_PER_SEASON + ' 天';
}

function setMessage(state, text, seconds) {
  state.message = text;
  state.messageUntil = state.now + (seconds || 2.5);
}

function plant(state, index) {
  const bed = state.beds[index];
  if (!bed) return 'no-bed';
  if (bed.crop) return 'occupied';
  const crop = cropById(state.selectedSeed);
  if (!crop) return 'no-seed-type';
  if (state.seeds[crop.id] <= 0) return 'no-seeds';
  state.seeds[crop.id] -= 1;
  bed.crop = crop.id;
  bed.age = 0;
  bed.dryDays = 0;
  bed.wilted = false;
  burst(state, bedCenter(index).x, bedCenter(index).y - 10, '#7ec850', 8);
  return 'ok';
}

function water(state, index) {
  const bed = state.beds[index];
  if (!bed) return 'no-bed';
  if (!bed.crop) return 'empty';
  if (state.weather !== 'rain' && state.can <= 0) return 'no-water';
  if (state.weather !== 'rain') state.can -= 1;
  bed.moisture = Math.min(100, bed.moisture + WATER_AMOUNT);
  bed.dryDays = 0;
  if (bed.wilted) {
    bed.wilted = false;
    setMessage(state, '枯萎的作物被救活了！', 2);
  }
  state.waterFx = { bed: index, until: state.now + 0.7 };
  const c = bedCenter(index);
  burst(state, c.x, c.y - 20, '#5aa9e6', 10);
  return 'ok';
}

function refillCan(state) {
  if (state.can >= CAN_CAPACITY) return 'full';
  state.can = CAN_CAPACITY;
  burst(state, LAYOUT.pump.x + LAYOUT.pump.w / 2, LAYOUT.pump.y + 30, '#5aa9e6', 10);
  return 'ok';
}

function harvestBed(state, index) {
  const bed = state.beds[index];
  if (!bed || !bed.crop) return 'empty';
  const crop = cropById(bed.crop);
  if (!isRipe(crop, bed.age)) return 'not-ripe';
  const price = sellPrice(crop, state.seasonIndex);
  state.coins += price;
  state.earned += price;
  state.earnedToday += price;
  state.harvest[crop.id] += 1;
  state.basket += 1;
  if (state.rng() < SEED_REFUND_CHANCE) {
    state.seeds[crop.id] += 1;
    setMessage(state, '收获 ' + crop.name + ' +' + price + 'c，还返还了一颗种子！', 2.5);
  } else {
    setMessage(state, '收获 ' + crop.name + ' +' + price + 'c', 2);
  }
  const c = bedCenter(index);
  burst(state, c.x, c.y - 20, '#f7c531', 12);
  bed.crop = null;
  bed.age = 0;
  bed.dryDays = 0;
  bed.wilted = false;
  return 'ok';
}

function buySeed(state) {
  const crop = cropById(state.selectedSeed);
  if (!crop) return 'no-seed-type';
  if (state.coins < crop.seedCost) return 'no-coins';
  state.coins -= crop.seedCost;
  state.seeds[crop.id] += 1;
  setMessage(state, '买到 ' + crop.name + '种子 ×1（-' + crop.seedCost + 'c）', 2);
  return 'ok';
}

/** One night passes: moisture falls, crops grow only when the soil is wet
 *  enough, two dry days in a row wilt a crop. Rain waters for free. */
function endDay(state) {
  const nightRain = state.weather === 'rain';
  let wiltedCount = 0;
  let dryCount = 0;
  for (let i = 0; i < state.beds.length; i += 1) {
    const bed = state.beds[i];
    if (!bed.crop) continue;
    if (nightRain) bed.moisture = Math.min(100, bed.moisture + MOISTURE_RAIN_BOOST);
    else bed.moisture = Math.max(0, bed.moisture - MOISTURE_NIGHT_SUN);
    if (bed.moisture >= MOISTURE_GROW_MIN) {
      const crop = cropById(bed.crop);
      if (!bed.wilted && bed.age < crop.days) bed.age += 1;
      bed.dryDays = 0;
    } else {
      bed.dryDays += 1;
      dryCount += 1;
      if (bed.dryDays >= 2) {
        bed.wilted = true;
        wiltedCount += 1;
      }
    }
  }
  const finishedSeason = state.day >= DAYS_PER_SEASON;
  const lastSeason = state.seasonIndex >= SEASONS.length - 1;
  const earnedToday = state.earnedToday;
  state.earnedToday = 0;
  state.timeLeft = DAY_SECONDS;
  state.waterFx = null;
  if (finishedSeason && lastSeason) {
    state.festival = {
      win: state.earned >= GOAL_COINS,
      earned: state.earned,
      goal: GOAL_COINS,
      basket: state.basket,
      wiltedCount,
    };
    state.screen = 'festival';
    state.summary = null;
    return state.festival;
  }
  if (finishedSeason) {
    state.seasonIndex += 1;
    state.day = 1;
  } else {
    state.day += 1;
  }
  state.weather = state.tomorrow;
  state.tomorrow = rollWeather(state);
  state.summary = {
    earnedToday,
    wiltedCount,
    dryCount,
    weather: state.weather,
    coins: state.coins,
    seasonIndex: state.seasonIndex,
    day: state.day,
  };
  state.screen = 'summary';
  return state.summary;
}

function burst(state, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.rng() * Math.PI * 2;
    const speed = 30 + state.rng() * 70;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40,
      life: 0.5 + state.rng() * 0.4, age: 0, color,
      size: 2 + state.rng() * 3,
    });
  }
}

function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 160 * dt;
    if (p.age >= p.life) state.particles.splice(i, 1);
  }
}
