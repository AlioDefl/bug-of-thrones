import {
  MovementManager,
  type MovementInput,
  type PlayerMovementState,
} from './MovementManager';
import { ScreenManager } from './ScreenManager';
import { Enemy } from '../game/Sprite/enemy';
import { FireballManager, type FireballState } from './FireballManager';
export class ServerMovementRuntime {
  enemies: Enemy[] = [];
  private readonly movementManager = new MovementManager();
  private readonly screenManager = new ScreenManager();
  private readonly fireballManager = new FireballManager();

  setScreenSize(width: number, height: number): void {
    this.screenManager.setSize(width, height);
  }

  setProjectileConfig(fireRate: number, fireballSize: number): void {
    this.fireballManager.setConfig(fireRate, fireballSize);
  }

  updatePlayer(player: PlayerMovementState, input: MovementInput): PlayerMovementState {
    return this.movementManager.updatePlayer(
      player,
      input,
      this.screenManager.getBounds()
    );
  }

  updateProjectiles(player: PlayerMovementState): ReadonlyArray<FireballState> {
    return this.fireballManager.updateProjectiles(player, this.screenManager.getBounds());
  }

  removeProjectilesByIds(ids: number[]): void {
    this.fireballManager.removeProjectilesByIds(ids);
  }
}
