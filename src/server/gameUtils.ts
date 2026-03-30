import type { DifficultyLevel } from '../shared/types';

export interface DifficultyState {
  enemySpawnMinMs: number;
  enemySpawnMaxMs: number;
  enemySpeedMultiplier: number;
  lanceRateFrames: number;
  lanceSpeedX: number;
}

export const BASE_LANCE_RATE = 200;
export const MIN_LANCE_RATE = 70;
export const BASE_LANCE_SPEED_X = -5;
export const MAX_LANCE_SPEED_X = -12;
export const ENEMY_BASE_SPAWN_MIN_MS = 1900;
export const ENEMY_BASE_SPAWN_MAX_MS = 2800;
export const ENEMY_MIN_SPAWN_MIN_MS = 550;
export const ENEMY_MIN_SPAWN_MAX_MS = 1000;
export const ENEMY_MAX_SPEED_MULTIPLIER = 2.3;
export const DIFFICULTY_MAX_TIME_MS = 5 * 60_000;
export const DIFFICULTY_MAX_SCORE = 10_000;

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

export function difficultyLevelToScaling(level: DifficultyLevel): number {
  if (level === 'easy') return 0.75;
  if (level === 'hard') return 1.25;
  return 1.0;
}

export function computeDifficulty(elapsedMs: number, totalScore: number, scalingFactor = 1.0): DifficultyState {
  const timeProgress = clamp(elapsedMs / DIFFICULTY_MAX_TIME_MS, 0, 1);
  const scoreProgress = clamp(totalScore / DIFFICULTY_MAX_SCORE, 0, 1);
  const progress = clamp((timeProgress * 0.6 + scoreProgress * 0.4) * scalingFactor, 0, 1);

  return {
    enemySpawnMinMs: Math.round(lerp(ENEMY_BASE_SPAWN_MIN_MS, ENEMY_MIN_SPAWN_MIN_MS, progress)),
    enemySpawnMaxMs: Math.round(lerp(ENEMY_BASE_SPAWN_MAX_MS, ENEMY_MIN_SPAWN_MAX_MS, progress)),
    enemySpeedMultiplier: lerp(1, ENEMY_MAX_SPEED_MULTIPLIER, progress),
    lanceRateFrames: Math.round(lerp(BASE_LANCE_RATE, MIN_LANCE_RATE, progress)),
    lanceSpeedX: lerp(BASE_LANCE_SPEED_X, MAX_LANCE_SPEED_X, progress),
  };
}

export function sanitizeUsername(value: unknown, socketId: string): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (raw) return raw.slice(0, 32);
  return `player-${socketId.slice(0, 6)}`;
}
