import type { EnemyTemplate } from './EnemyManager';
import { WORLD_HEIGHT } from '../shared/types';

export const SPRITE_HEIGHT = Math.round(WORLD_HEIGHT * 0.15);
export const PLAYER_HEIGHT = Math.round(WORLD_HEIGHT * 0.22);
export const PLAYER_WIDTH = Math.round(PLAYER_HEIGHT * 1.4);
export const FIREBALL_SIZE = Math.round(SPRITE_HEIGHT * 0.5);
export const FIRE_RATE = 30;
export const LANCE_HEIGHT = Math.round(SPRITE_HEIGHT * 0.5);
export const LANCE_WIDTH = Math.round(LANCE_HEIGHT * 3);
export const KILL_POINTS = 25;
export const SURVIVAL_SCORE_INTERVAL_MS = 1000;
export const EMPTY_ROOM_TTL_MS = 10 * 60_000;
export const GOBLIN_GIANT_SHOOT_COOLDOWN = 180;
export const MOB_SHOOT_COOLDOWN = 90;
export const GOBLIN_GIANT_LANCE_SPEED = 8;
export const MAX_LIVES = 9;
export const HEART_SPAWN_CHANCE_PER_TICK = 0.0001;
export const HEART_TTL_TICKS = 60 * 8;
export const HEART_SIZE = Math.round(SPRITE_HEIGHT * 0.35);
export const INVINCIBLE_SPAWN_CHANCE_PER_TICK = 0.00015;
export const INVINCIBLE_TTL_TICKS = 60 * 10;
export const INVINCIBLE_SIZE = Math.round(SPRITE_HEIGHT * 0.4);
export const INVINCIBLE_DURATION_FRAMES = 30 * 60;

export const SPAWN_POSITIONS = [
  { x: 200, y: WORLD_HEIGHT - PLAYER_HEIGHT - 50 },
  { x: 450, y: WORLD_HEIGHT - PLAYER_HEIGHT - 50 },
];

export const ENEMY_TEMPLATES: EnemyTemplate[] = [
  {
    type: 'grunt',
    weight: 55,
    width: SPRITE_HEIGHT,
    height: SPRITE_HEIGHT,
    hp: 4,
    minSpeed: 2,
    maxSpeed: 3.2,
    behavior: {
      update(mob, context) {
        mob.x -= mob.speed * context.speedMultiplier * context.deltaFrames;
      },
    },
  },
  {
    type: 'scout',
    weight: 30,
    width: Math.round(SPRITE_HEIGHT * 0.78),
    height: Math.round(SPRITE_HEIGHT * 0.78),
    hp: 2,
    minSpeed: 3.4,
    maxSpeed: 5,
    behavior: {
      update(mob, context) {
        mob.x -= mob.speed * context.speedMultiplier * context.deltaFrames;
      },
    },
  },
  {
    type: 'waver',
    weight: 15,
    width: Math.round(SPRITE_HEIGHT * 1.2),
    height: Math.round(SPRITE_HEIGHT * 1.2),
    hp: 5,
    minSpeed: 1.8,
    maxSpeed: 2.8,
    behavior: {
      update(mob, context) {
        mob.x -= mob.speed * context.speedMultiplier * context.deltaFrames;
        const amplitude = Math.max(20, mob.height * 0.5);
        mob.y = mob.baseY + Math.sin(mob.ageMs / 240) * amplitude;
      },
    },
  },
  {
    type: 'goblin_giant',
    weight: 20,
    width: 83 * 2,
    height: 126 * 2,
    hp: 6,
    minSpeed: 1.2,
    maxSpeed: 1.8,
    behavior: {
      update(mob, context) {
        mob.x -= mob.speed * context.speedMultiplier * context.deltaFrames;
        mob.y = context.bounds.height - mob.height;
      },
    },
  },
];
