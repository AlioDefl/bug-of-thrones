import type { PlayerMovementState } from './MovementManager';
import type { ScreenBounds } from './ScreenManager';

export interface FireballState {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  speedX: number;
}

export class FireballManager {
  private fireballs: FireballState[] = [];
  private fireCooldown = 0;
  private fireRate = 30;
  private fireballSize = 1;
  private nextFireballId = 1;
  private readonly defaultSpeedX = 8;

  setConfig(fireRate: number, fireballSize: number): void {
    this.fireRate = Math.max(1, Math.round(fireRate));
    this.fireballSize = Math.max(1, Math.round(fireballSize));
  }

  updateProjectiles(
    player: PlayerMovementState,
    bounds: ScreenBounds
  ): ReadonlyArray<FireballState> {
    this.fireCooldown--;
    if (this.fireCooldown <= 0) {
      this.spawnFromPlayer(player);
      this.fireCooldown = this.fireRate;
    }

    for (const fireball of this.fireballs) {
      fireball.x += fireball.speedX;
    }

    this.fireballs = this.fireballs.filter((fireball) => fireball.x <= bounds.width);
    return this.fireballs;
  }

  removeProjectilesByIds(ids: number[]): void {
    if (ids.length === 0) return;

    const idsToRemove = new Set(ids);
    this.fireballs = this.fireballs.filter((fireball) => !idsToRemove.has(fireball.id));
  }

  getFireballs(): ReadonlyArray<FireballState> {
    return this.fireballs;
  }

  private spawnFromPlayer(player: PlayerMovementState): void {
    this.fireballs.push({
      id: this.nextFireballId++,
      x: player.x + player.width * 0.6,
      y: player.y + player.height * 0.45 - this.fireballSize / 2,
      width: this.fireballSize,
      height: this.fireballSize,
      speedX: this.defaultSpeedX,
    });
  }
}
