import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDifficulty,
  difficultyLevelToScaling,
  sanitizeUsername,
  DIFFICULTY_MAX_TIME_MS,
  DIFFICULTY_MAX_SCORE,
} from '../src/server/gameUtils';
import { parseDifficultyLevel } from '../src/shared/types';

// ─── computeDifficulty ───────────────────────────────────────────────────────

test('test valeur de depart de la difficulté', () => {
  const d = computeDifficulty(0, 0);
  assert.strictEqual(d.enemySpawnMinMs, 1900, 'spawnMin de base = 1900');
  assert.strictEqual(d.enemySpawnMaxMs, 2800, 'spawnMax de base = 2800');
  assert.ok(Math.abs(d.enemySpeedMultiplier - 1.0) < 0.001, 'speedMultiplier de base ≈ 1.0');
  assert.strictEqual(d.lanceRateFrames, 200, 'lanceRate de base = 200');
  assert.ok(Math.abs(d.lanceSpeedX - (-5)) < 0.001, 'lanceSpeedX de base ≈ -5');
});

test('test valeur maximale de la difficulté', () => {
  const d = computeDifficulty(DIFFICULTY_MAX_TIME_MS, DIFFICULTY_MAX_SCORE);
  assert.strictEqual(d.enemySpawnMinMs, 550, 'spawnMin max = 550');
  assert.strictEqual(d.enemySpawnMaxMs, 1000, 'spawnMax max = 1000');
  assert.ok(Math.abs(d.enemySpeedMultiplier - 2.3) < 0.001, 'speedMultiplier max ≈ 2.3');
  assert.strictEqual(d.lanceRateFrames, 70, 'lanceRate max = 70');
  assert.ok(Math.abs(d.lanceSpeedX - (-12)) < 0.001, 'lanceSpeedX max ≈ -12');
});

test('test que les valeur negatif sont bien mit a 0', () => {
  const base = computeDifficulty(0, 0);
  const clamped = computeDifficulty(-1000, -5000);
  assert.strictEqual(clamped.enemySpawnMinMs, base.enemySpawnMinMs, 'spawnMin identique à base');
  assert.strictEqual(clamped.enemySpawnMaxMs, base.enemySpawnMaxMs, 'spawnMax identique à base');
  assert.ok(Math.abs(clamped.enemySpeedMultiplier - base.enemySpeedMultiplier) < 0.001);
});

test('test le plafond max de la difficulté', () => {
  const max = computeDifficulty(DIFFICULTY_MAX_TIME_MS, DIFFICULTY_MAX_SCORE);
  const over = computeDifficulty(DIFFICULTY_MAX_TIME_MS * 2, DIFFICULTY_MAX_SCORE * 2);
  assert.strictEqual(over.enemySpawnMinMs, max.enemySpawnMinMs, 'spawnMin plafonné');
  assert.strictEqual(over.enemySpawnMaxMs, max.enemySpawnMaxMs, 'spawnMax plafonné');
  assert.ok(Math.abs(over.enemySpeedMultiplier - max.enemySpeedMultiplier) < 0.001);
});


test('facteur de scaling en mode facile vaut 0.75', () => {
  assert.strictEqual(difficultyLevelToScaling('easy'), 0.75);
});

test('facteur de scaling en mode hard vaut 1.25', () => {
  assert.strictEqual(difficultyLevelToScaling('hard'), 1.25);
});


test('test que tout les valeurs invalides pour la difficulté sois mit a normal', () => {
  assert.strictEqual(parseDifficultyLevel('unknown'), 'normal');
  assert.strictEqual(parseDifficultyLevel(undefined), 'normal');
  assert.strictEqual(parseDifficultyLevel(42), 'normal');
});


test('tesst que le mode hard progresse plus vite que le mode facile', () => {
  const t = DIFFICULTY_MAX_TIME_MS * 0.3;
  const normal = computeDifficulty(t, 0, 1.0);
  const hard = computeDifficulty(t, 0, 1.25);
  assert.ok(hard.enemySpeedMultiplier > normal.enemySpeedMultiplier, 'hard : speedMultiplier plus élevé');
  assert.ok(hard.enemySpawnMinMs < normal.enemySpawnMinMs, 'hard : spawnMin plus court');
  assert.ok(hard.lanceSpeedX < normal.lanceSpeedX, 'hard : lanceSpeedX plus négatif');
});

// ─── sanitizeUsername ────────────────────────────────────────────────────────

test('sanitizeUsername : pseudo valide retourné tel quel', () => {
  assert.strictEqual(sanitizeUsername('alice', 'socket123'), 'alice');
});

test('sanitizeUsername : chaîne vide est transformé en le socketId', () => {
  const result = sanitizeUsername('', 'abcdef789');
  assert.strictEqual(result, 'player-abcdef');
});

test('sanitizeUsername : valeurs non string transformé en socketId', () => {
  const result = sanitizeUsername(42, 'xyz123abc');
  assert.strictEqual(result, 'player-xyz123');
});

test('sanitizeUsername : pseudo > 32 chars tronqué à 32', () => {
  const long = 'a'.repeat(40);
  const result = sanitizeUsername(long, 'socket123');
  assert.strictEqual(result.length, 32);
  assert.strictEqual(result, 'a'.repeat(32));
});
