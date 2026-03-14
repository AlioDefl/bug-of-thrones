import type { ScreenBounds } from './ScreenManager';

export interface EnemyState {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
}

export class EnemyManager {
  private enemies: EnemyState[] = [];
  private nextEnemyId = 1;
  private enemyWidth = 50;
  private enemyHeight = 50;
  private minSpawnDelayMs = 2000;
  private maxSpawnDelayMs = 3000;
  private nextSpawnAt = 0;

  setConfig(
    enemyWidth: number,
    enemyHeight: number,
    minSpawnDelayMs = 2000,
    maxSpawnDelayMs = 3000
  ): void {
    const safeEnemyWidth = Number.isFinite(enemyWidth) && enemyWidth > 0 ? enemyWidth : this.enemyWidth;
    const safeEnemyHeight = Number.isFinite(enemyHeight) && enemyHeight > 0 ? enemyHeight : this.enemyHeight;
    const safeMinSpawnDelayMs =
      Number.isFinite(minSpawnDelayMs) && minSpawnDelayMs > 0 ? minSpawnDelayMs : this.minSpawnDelayMs;
    const safeMaxSpawnDelayMs =
      Number.isFinite(maxSpawnDelayMs) && maxSpawnDelayMs > 0 ? maxSpawnDelayMs : this.maxSpawnDelayMs;

    this.enemyWidth = Math.max(1, Math.round(safeEnemyWidth));
    this.enemyHeight = Math.max(1, Math.round(safeEnemyHeight));
    this.minSpawnDelayMs = Math.max(100, Math.round(safeMinSpawnDelayMs));
    this.maxSpawnDelayMs = Math.max(this.minSpawnDelayMs, Math.round(safeMaxSpawnDelayMs));
    this.nextSpawnAt = 0;
  }

  updateEnemies(bounds: ScreenBounds, now = Date.now()): ReadonlyArray<EnemyState> {
    if (this.nextSpawnAt === 0) {
      this.scheduleNextSpawn(now);
    }

    if (now >= this.nextSpawnAt) {
      this.spawnEnemy(bounds);
      this.scheduleNextSpawn(now);
    }

    for (const enemy of this.enemies) {
      enemy.x -= enemy.speed;
    }

    this.enemies = this.enemies.filter((enemy) => enemy.x + enemy.width >= 0);
    return this.enemies;
  }

  removeEnemiesByIds(ids: number[]): void {
    if (ids.length === 0) return;

    const idsToRemove = new Set(ids);
    this.enemies = this.enemies.filter((enemy) => !idsToRemove.has(enemy.id));
  }

  getEnemies(): ReadonlyArray<EnemyState> {
    return this.enemies;
  }

  private spawnEnemy(bounds: ScreenBounds): void {
    this.enemies.push({
      id: this.nextEnemyId++,
      x: bounds.width,
      y: Math.random() * Math.max(0, bounds.height - this.enemyHeight),
      width: this.enemyWidth,
      height: this.enemyHeight,
      speed: 2 + Math.random() * 2,
    });
  }

  private scheduleNextSpawn(now: number): void {
    const delay = this.minSpawnDelayMs + Math.random() * (this.maxSpawnDelayMs - this.minSpawnDelayMs);
    this.nextSpawnAt = now + delay;
  }
}
