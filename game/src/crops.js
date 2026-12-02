// TILL & BLOOM — crop and season data.
// One job: the numbers that define every crop and season. No state, no drawing.
'use strict';

/** Four crops on four different payoff schedules: quick radish vs slow pumpkin. */
const CROPS = [
  {
    id: 'radish', name: '萝卜', en: 'Radish',
    seedCost: 2, sell: 7, days: 2,
    leaf: '#3f8f3f', stem: '#57a857', fruit: '#e2574c', fruitDark: '#b23a30',
  },
  {
    id: 'tomato', name: '番茄', en: 'Tomato',
    seedCost: 4, sell: 16, days: 4,
    leaf: '#2f7d32', stem: '#4c9a4c', fruit: '#e23b2e', fruitDark: '#a91f16',
  },
  {
    id: 'sunflower', name: '向日葵', en: 'Sunflower',
    seedCost: 5, sell: 22, days: 5,
    leaf: '#4c9a4c', stem: '#6da34a', fruit: '#f7c531', fruitDark: '#7a4a21',
  },
  {
    id: 'pumpkin', name: '南瓜', en: 'Pumpkin',
    seedCost: 6, sell: 34, days: 7,
    leaf: '#3d8b40', stem: '#5a8f3e', fruit: '#ef8f2a', fruitDark: '#b25e12',
  },
];

/** Three seasons of six days; each season loves one crop and pays double for it. */
const SEASONS = [
  { id: 'spring', name: '春季', en: 'Spring', color: '#7ec850', deep: '#4c9a4c', fav: 'sunflower', skyTop: '#a8dcf5', skyBottom: '#dff3c0' },
  { id: 'summer', name: '夏季', en: 'Summer', color: '#f2b234', deep: '#d98e1f', fav: 'tomato', skyTop: '#8fd0f0', skyBottom: '#ffe9a8' },
  { id: 'autumn', name: '秋季', en: 'Autumn', color: '#d97b2f', deep: '#a8541c', fav: 'pumpkin', skyTop: '#f0c98f', skyBottom: '#ffd9a0' },
];

const DAYS_PER_SEASON = 6;
const TOTAL_DAYS = SEASONS.length * DAYS_PER_SEASON;
const GOAL_COINS = 150;
const DAY_SECONDS = 55;
const SEED_REFUND_CHANCE = 0.4;
const CAN_CAPACITY = 4;
const WATER_AMOUNT = 45;
const MOISTURE_START = 55;
const MOISTURE_NIGHT_SUN = 38;
const MOISTURE_NIGHT_RAIN = 18;
const MOISTURE_GROW_MIN = 30;
const MOISTURE_RAIN_BOOST = 35;
const RAIN_CHANCE = 0.3;
const START_COINS = 24;

function cropById(id) {
  for (let i = 0; i < CROPS.length; i += 1) {
    if (CROPS[i].id === id) return CROPS[i];
  }
  return null;
}

function seasonByIndex(index) {
  return SEASONS[index] || SEASONS[0];
}

/** Sell price, doubled when the crop is the current season's favourite. */
function sellPrice(crop, seasonIndex) {
  const season = seasonByIndex(seasonIndex);
  return season.fav === crop.id ? crop.sell * 2 : crop.sell;
}

/** Growth stage 0..4: 0 seed, 1 sprout, 2 young, 3 growing, 4 ripe. */
function growthStage(crop, age) {
  if (age >= crop.days) return 4;
  return Math.min(3, Math.floor((age / crop.days) * 4));
}

function isRipe(crop, age) {
  return age >= crop.days;
}
